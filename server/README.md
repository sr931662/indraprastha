# Indraprastha Platform API

FastAPI backend for Indraprastha Engineers & Architects: the public website API,
the floor-plan marketplace, and the internal CMS, CRM, ERP and automation
console.

**Around 175 endpoints and 72 tables.**

Content the website shows comes from here: `seed_core` installs the eight real
services; `seed --demo` adds invented projects for development, each marked
`is_sample`, which production never serves. Team, credentials, testimonials and
timeline start empty and are entered in the console. Enquiries carry their
journey's answers in `Lead.meta`, and their documents are private files under
`MEDIA_ROOT/enquiries`, readable only through the console.

---

## Quick start

```bash
cd server
python -m venv .venv && .venv/Scripts/activate      # Linux/macOS: source .venv/bin/activate
pip install -e ".[dev]"

cp .env.example .env                                # edit SECRET_KEY at minimum

python -m app.cli migrate                           # create the schema
python -m app.cli seed --demo                       # config + the demo catalogue
uvicorn app.main:app --reload
```

Then <http://127.0.0.1:8000/docs>. Sign in with the `FIRST_SUPERUSER_*` values
from your `.env`.

Point the front end at it by setting `VITE_USE_MOCKS=false` in `client/.env`.

---

## How it is organised

```
app/
  core/        config, database, security, errors, logging, DI
  models/      SQLAlchemy 2.0 models — one module per domain
  schemas/     Pydantic v2 — public (camelCase) and admin (snake_case)
  services/    business logic; routes stay thin and call into here
  automation/  event log, condition engine, action handlers, worker
  api/
    public/    no authentication — what the marketing site consumes
    admin/     authenticated; every route declares the permission it needs
  seed/        permissions, roles, workflows, and the demo catalogue
```

**Routes do not contain business rules.** A route validates, calls a service and
serialises. That is what lets the same "convert a lead" logic run from an HTTP
call, a workflow action and a test without three copies of it.

---

## The two contracts this backend honours

### 1. The client's TypeScript types

`app/schemas/public.py` mirrors `client/src/types/index.ts` field for field, in
camelCase, because that file was written first and the React app already codes
against it. Records are addressed by **slug**, which the client calls `id`.

A test asserts this directly — if a field is renamed on either side,
`test_project_card_matches_client_contract` fails.

### 2. Content protection in the marketplace

The product being sold is a drawing set. The only thing between a visitor and a
free copy is that **the server does not put the protected content in the
response**:

- `FloorPlanCard` (the listing schema) has no `rooms` field at all, so no query
  can leak one.
- A locked detail response ships room **areas** — enough to draw the silhouette
  a buyer is evaluating — with names, types and the written description removed
  before serialisation. One room stays legible as a sample.
- `licenceId` and `email` are treated as *claims*, not credentials. They are
  looked up; a mismatch simply returns the locked payload. There is no request a
  tampered client can make that unlocks anything.
- A licence code alone is inert: it is only accepted alongside the address it
  was issued to.
- Downloads are never a URL to a file. They are a **single-use, short-lived,
  audited grant**, minted only after the licence is re-checked in the database,
  and recorded so a leaked file can be traced back to the licence that fetched
  it.
- Editable CAD (`DXF`, `RVT`) is gated on the licence *tier*, not merely on
  owning a licence.
- Protected bytes live in `media/protected/`, outside the statically served
  tree. There is no URL for them.

`tests/test_marketplace.py` asserts each of these as an **absence in the
payload**, not a UI state — a locked plan that merely *renders* as locked has
already been given away.

---

## Authorisation

Permission-based, never role-name-based. Routes declare a capability:

```python
@router.post("/deals", dependencies=[require("crm.deal.write")])
```

Roles map people to capabilities and are editable at runtime, so changing who
can do what is an administrator's job rather than a deploy. `crm.*` grants a
whole module — including permissions added later. Seven roles ship by default
(administrator, editor, sales, project_manager, finance, hr, viewer).

Tokens: short-lived access, rotating refresh (presenting one twice fails — that
is what a leak looks like), and separate download grants. Sign-in failures are
indistinguishable from a missing account, so the login form is not an account
enumeration oracle. Five failed attempts locks an account for fifteen minutes.

---

## Automation

Event-sourced. Anything interesting writes to `event_log`; the worker dispatches
matching workflows and records a durable `workflow_runs` row with one step per
action.

- **Conditions are structured data**, not expressions. There is no code path
  that evaluates text an administrator typed.
- **Templating** is `{{path}}` against the run context. All three spellings work
  — `{{event.payload.email}}`, `{{payload.email}}`, `{{email}}` — because
  authors reach for all three, and a template that silently renders empty is the
  hardest automation bug to notice. A test asserts the rendered text, not just
  that the run went green.
- **Retries resume** from the last completed step, so a retry does not re-send
  an email the first attempt already sent.
- **`http_webhook` can only call a registered endpoint**, and registration
  requires https. That is what stops a workflow from becoming an SSRF primitive
  aimed at an internal address.
- **`update_field` has a column allowlist**, so a workflow cannot write to
  `is_superuser`.

Thirteen workflows ship as `is_system`: enquiry acknowledgement, lead
escalation and SLA breach, deal handover and staleness, licence delivery,
application acknowledgement, PO approval, budget threshold alerts, invoice
chasing, stock reorder and review moderation. They can be deactivated or copied,
but not deleted — the product should not be able to reach a state where an
enquiry silently goes unanswered.

---

## ERP: committed vs actual

A budget line tracks `budgeted`, `committed` and `actual` separately, and
reports `forecast = actual + committed`.

Reporting only on `actual` is how a project looks healthy right up to the month
the purchase orders land. Alerts fire at 80%, 95% and 100% of **forecast**.

Approving a purchase order commits the money; issuing the invoice converts that
commitment into actual. Whoever raises a purchase order cannot approve it, and
nobody can approve their own expense claim.

---

## Commands

```bash
python -m app.cli migrate           # apply migrations under a cross-instance lock
python -m app.cli check             # validate config + connectivity; non-zero if wrong
python -m app.cli routes            # list every endpoint
python -m app.cli seed              # required configuration; safe on every deploy
python -m app.cli seed --demo       # plus the demo catalogue (empty environments only)
python -m app.cli createsuperuser   # add an administrator
python -m app.cli init-db           # create tables directly (tests / throwaway envs)
```

`check` is the one to run after a deploy. It reports **every** misconfiguration
rather than just the first, so it is one fix cycle instead of five.

---

## Tests

```bash
pytest                  # 76 tests
ruff check app tests
```

They run against a throwaway SQLite file seeded with the same demo catalogue the
client ships, and they drive the automation engine explicitly with `run_once()`
rather than racing the poll interval.

`AUTOMATION_ENABLED` is left **on** in tests: the flag is a global kill switch
for the engine, not just the background loop, so switching it off would make
every automation test pass vacuously. The background poller is avoided a
different way — the test client runs the app without its lifespan, and the
worker only starts there.

---

## Running more than one instance

Container platforms scale to N replicas, and two things here would otherwise
break the moment they do. Both are handled with PostgreSQL advisory locks
(`app/core/locks.py`) — no extra table, released automatically if a process
dies, and a no-op on SQLite where there is only one process anyway.

**Migrations.** Every container runs them at startup. Three replicas booting
together means three processes applying the same DDL. `python -m app.cli migrate`
takes the lock with `wait=True`, so a replica that loses the race starts serving
*after* the schema is current rather than against the old one.

**The automation worker.** It polls for queued work, so N pollers would send the
same acknowledgement N times. It takes the lock with `wait=False`: exactly one
instance polls, the rest skip and try again next tick. Leaving
`AUTOMATION_ENABLED=true` on every replica is therefore safe.

**Still per-instance:** the rate limiter holds its window in memory, so N
replicas means roughly N× the configured limit. It is abuse dampening, not a
quota system. Move it to Redis or a Durable Object if you need a real quota.

---

## Email

`OutboundMessage` rows are written inside the request that caused them; the
worker delivers them over SMTP. A provider outage degrades into a backlog rather
than a failed checkout.

The rule is that **the queue never lies**. With no `SMTP_HOST` configured a
message is marked `suppressed` with a reason, never `sent`. An earlier version
logged the message and marked it sent, which meant a production deploy with no
SMTP silently dropped every acknowledgement while the console showed green rows.
`tests/test_mail.py` covers this.

---

## Deployment

Everything is in [`.env.example`](.env.example), annotated, with a checklist at
the bottom. In short:

1. Set `SECRET_KEY`, `FIRST_SUPERUSER_PASSWORD`, `DEBUG=false`.
2. `DATABASE_URL` → PostgreSQL. A `postgres://` URL from a managed host is
   rewritten to the async driver automatically.
3. `CORS_ORIGINS` → your real https origins (`*` is rejected with credentials on).
4. Configure SMTP, or acknowledgement emails queue forever.
5. `python -m app.cli migrate && python -m app.cli seed && python -m app.cli check`.
6. `MEDIA_ROOT` must be an absolute path on a mounted volume — the production
   check refuses a relative path or one inside the application directory,
   because a container filesystem is wiped on every redeploy.

**The app refuses to boot in production with development defaults.** A
misconfiguration that only shows up as a security hole under load is worse than
a crash at startup.

In production the interactive docs, ReDoc and the OpenAPI schema are all
disabled — they are useful in every environment except the one where they hand
an attacker a map.

### Docker

```bash
docker compose up --build     # PostgreSQL + API, migrated and seeded
```

The image runs as a non-root user, carries no compiler, and mounts `media/` as a
volume so uploads survive a redeploy.

### Scaling past one process

Safe by default — see **Running more than one instance** above. If you would
rather separate concerns, set `AUTOMATION_ENABLED=false` on the web replicas and
run one dedicated worker:

```bash
python -m app.automation.worker
```

---

## Things worth knowing before you change something

**Timestamps.** Every timestamp column is `timezone=True` and every value
written is UTC, but PostgreSQL returns aware datetimes and SQLite returns naive
ones. Comparing a stored value to `datetime.now(tz)` silently uses *local* time
— at UTC+5:30 that made every five-minute download token read as already
expired. Anything comparing a stored timestamp to "now" goes through
`as_utc()` in `app/core/types.py`.

**Lazy loads.** `lazy="selectin"` only eager-loads on a *query*. An object
reached any other way — freshly flushed, refreshed, retried — will emit its lazy
SELECT from synchronous code, which async SQLAlchemy cannot follow
(`MissingGreenlet`). The automation engine loads its collections explicitly for
exactly this reason; it used to die on every tick.

**`updated_at`.** It has a server-side `onupdate`, so once a flush issues an
UPDATE the loaded value is expired. Reading it without a refresh is the same
`MissingGreenlet`. The CMS routes refresh before serialising.

**Dialect portability.** `GUID` and `JSONType` in `app/core/types.py` map to
`UUID`/`JSONB` on PostgreSQL and `CHAR(36)`/`JSON` on SQLite. Nothing
dialect-specific belongs in a model.
