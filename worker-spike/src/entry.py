"""Compatibility spike.

Goal: find out what the Workers Python runtime can actually import before
committing to converting 12 files of the real application. Every import is
attempted individually so one failure does not hide the rest.
"""

from workers import WorkerEntrypoint
from fastapi import FastAPI

app = FastAPI()

PROBES = [
    "pydantic",
    "pydantic_core",
    "fastapi",
    "starlette",
    "sqlalchemy",
    "sqlalchemy.orm",
    "bcrypt",
    "asyncpg",
    "jwt",
    "multipart",
    "slugify",
    "greenlet",
    "sqlalchemy.ext.asyncio",
]


@app.get("/")
async def probe() -> dict:
    results = {}
    for name in PROBES:
        try:
            module = __import__(name)
            results[name] = getattr(module, "__version__", "ok")
        except Exception as exc:
            results[name] = f"FAIL: {type(exc).__name__}: {exc}"
    return {"runtime": "cloudflare-python-workers", "imports": results}


class Default(WorkerEntrypoint):
    async def fetch(self, request):
        import asgi

        return await asgi.fetch(app, request, self.env)
