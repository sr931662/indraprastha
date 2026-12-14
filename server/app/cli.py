"""Operational commands.

    python -m app.cli migrate          apply migrations (safe with many replicas)
    python -m app.cli init-db          create tables directly (dev/CI only)
    python -m app.cli seed             required configuration — safe every deploy
    python -m app.cli seed --demo      also load the demo catalogue
    python -m app.cli createsuperuser  add an administrator interactively
    python -m app.cli check            validate configuration and connectivity
    python -m app.cli strip-media-metadata [--apply]
                                       remove GPS/camera data from stored images
    python -m app.cli routes           list every registered endpoint

Real deployments run migrations with Alembic; `init-db` exists so a test or a
throwaway environment does not need a migration history.
"""

from __future__ import annotations

import argparse
import asyncio
import getpass
import sys

from sqlalchemy import select

from app.core.config import settings
from app.core.database import SessionLocal, create_all, drop_all, ping
from app.core.logging import configure_logging


async def cmd_migrate(_: argparse.Namespace) -> int:
    """Apply migrations under a cross-instance lock.

    Container platforms start every replica at once, so without this three
    instances run `alembic upgrade head` simultaneously against one database.
    The lock is taken with `wait=True` rather than skipped: a replica that
    loses the race must start serving *after* the schema is current, not
    against the old one.
    """
    import asyncio.subprocess as _sp

    from app.core.locks import MIGRATION_LOCK, advisory_lock

    async with advisory_lock(MIGRATION_LOCK, wait=True) as acquired:
        if not acquired:  # pragma: no cover - wait=True always acquires
            print("Could not acquire the migration lock.", file=sys.stderr)
            return 1

        # `sys.executable -m alembic`, not a bare `alembic`: the bare name
        # resolves on PATH, which in a virtualenv or a container with a system
        # Python can be a different interpreter with none of our dependencies.
        process = await _sp.create_subprocess_exec(
            sys.executable, "-m", "alembic", "upgrade", "head"
        )
        code = await process.wait()

    if code != 0:
        print("Migrations failed.", file=sys.stderr)
    return code


async def cmd_init_db(args: argparse.Namespace) -> int:
    if args.drop:
        if settings.is_production:
            print("Refusing to drop tables in production.", file=sys.stderr)
            return 1
        confirmation = input("This deletes every table. Type the environment name to confirm: ")
        if confirmation.strip() != settings.environment:
            print("Cancelled.")
            return 1
        await drop_all()
        print("Dropped all tables.")

    await create_all()
    print("Schema created.")
    return 0


async def cmd_seed(args: argparse.Namespace) -> int:
    from app import seed as seeder

    async with SessionLocal() as session:
        await seeder.seed_core(session)
        await session.commit()
        print("Core configuration seeded.")

        if args.demo:
            if settings.is_production and not args.force:
                print(
                    "Refusing to load demo content in production. Pass --force "
                    "if this really is a fresh environment.",
                    file=sys.stderr,
                )
                return 1
            if not await seeder.is_empty(session) and not args.force:
                print("Catalogue is not empty — skipping demo content. Use --force to override.")
                return 0

            counts = await seeder.seed_demo(session)
            await session.commit()
            print("Demo content seeded:", counts)

    return 0


async def cmd_create_superuser(args: argparse.Namespace) -> int:
    from app.services import auth as auth_svc

    email = args.email or input("Email: ").strip()
    name = args.name or input("Full name: ").strip()
    password = args.password or getpass.getpass("Password: ")

    if len(password) < 10:
        print("Password must be at least 10 characters.", file=sys.stderr)
        return 1

    async with SessionLocal() as session:
        user = await auth_svc.create_user(
            session,
            email=email,
            password=password,
            full_name=name,
            role_names=["administrator"],
        )
        user.is_superuser = True
        await session.commit()
        print(f"Created {user.email}.")

    return 0


async def cmd_check(_: argparse.Namespace) -> int:
    """Pre-flight: the checks worth running before a deploy is declared healthy."""
    ok = True

    print(f"environment      {settings.environment}")
    print(f"database         {settings.database_url.split('@')[-1]}")
    print(f"media root       {settings.media_root}")
    print(f"automation       {'on' if settings.automation_enabled else 'off'}")
    print(f"mail             {'configured' if settings.mail_enabled else 'NOT configured'}")
    print(f"payments         {settings.payment_provider}")

    reachable = await ping()
    print(f"db reachable     {'yes' if reachable else 'NO'}")
    ok = ok and reachable

    problems = settings.validate_production()
    if problems:
        label = "ERROR" if settings.is_production else "warning"
        for problem in problems:
            print(f"{label:<16} {problem}")
        ok = ok and not settings.is_production

    if reachable:
        from app.models.auth import User

        async with SessionLocal() as session:
            result = await session.execute(select(User).where(User.is_superuser.is_(True)))
            admins = len(result.scalars().all())
            print(f"administrators   {admins}")
            if admins == 0:
                print("warning          no administrator exists; run `seed` or `createsuperuser`")

    print("\nRESULT:", "ok" if ok else "problems found")
    return 0 if ok else 1


async def cmd_strip_media(args: argparse.Namespace) -> int:
    """Remove GPS/camera metadata from images uploaded before uploads did it.

    Dry run by default: it reports what it would change. Pass --apply to
    rewrite the files. Pixels are never re-encoded. The stored checksum is left
    alone — it only de-duplicates uploads, and a stale one means at worst that
    re-uploading the original stores a second, clean copy.
    """
    from app.services.media_privacy import strip_metadata

    types = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}
    changed = scanned = 0
    for path in sorted(settings.media_root.rglob("*")):
        mime = types.get(path.suffix.lower())
        if not mime or not path.is_file():
            continue
        scanned += 1
        original = path.read_bytes()
        cleaned = strip_metadata(original, mime)
        if cleaned != original:
            changed += 1
            print(f"{'cleaned' if args.apply else 'would clean'}  {path.relative_to(settings.media_root)}")
            if args.apply:
                path.write_bytes(cleaned)

    print(f"\n{scanned} images scanned, {changed} {'cleaned' if args.apply else 'carry metadata'}.")
    if changed and not args.apply:
        print("Run again with --apply to rewrite them.")
    return 0


async def cmd_routes(_: argparse.Namespace) -> int:
    from app.main import app

    rows = []
    for path, methods in sorted(app.openapi()["paths"].items()):
        for method in methods:
            if method in {"get", "post", "put", "patch", "delete"}:
                rows.append((method.upper(), path))

    for method, path in sorted(rows, key=lambda r: (r[1], r[0])):
        print(f"{method:<7} {path}")
    print(f"\n{len(rows)} endpoints")
    return 0


COMMANDS = {
    "migrate": cmd_migrate,
    "init-db": cmd_init_db,
    "seed": cmd_seed,
    "createsuperuser": cmd_create_superuser,
    "check": cmd_check,
    "strip-media-metadata": cmd_strip_media,
    "routes": cmd_routes,
}


def main() -> int:
    parser = argparse.ArgumentParser(prog="app.cli", description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)

    subparsers.add_parser("migrate", help="Apply migrations under a lock")
    init_db = subparsers.add_parser("init-db", help="Create tables directly")
    init_db.add_argument("--drop", action="store_true", help="Drop everything first")

    seed = subparsers.add_parser("seed", help="Seed configuration and optional demo content")
    seed.add_argument("--demo", action="store_true", help="Also load the demo catalogue")
    seed.add_argument("--force", action="store_true", help="Seed demo content even if data exists")

    superuser = subparsers.add_parser("createsuperuser", help="Add an administrator")
    superuser.add_argument("--email")
    superuser.add_argument("--name")
    superuser.add_argument("--password")

    subparsers.add_parser("check", help="Validate configuration and connectivity")
    strip = subparsers.add_parser(
        "strip-media-metadata", help="Remove GPS/camera metadata from stored images"
    )
    strip.add_argument("--apply", action="store_true", help="Rewrite files (default: dry run)")
    subparsers.add_parser("routes", help="List every endpoint")

    args = parser.parse_args()
    configure_logging()
    return asyncio.run(COMMANDS[args.command](args))


if __name__ == "__main__":
    raise SystemExit(main())
