# Multi-stage: dependencies are built once, then copied into a slim runtime
# image that carries no compiler and no build cache.

FROM python:3.12-slim AS builder

ENV PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /build

# asyncpg and bcrypt need a compiler; the runtime stage will not.
RUN apt-get update \
 && apt-get install -y --no-install-recommends build-essential \
 && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml ./
RUN python -m venv /opt/venv \
 && /opt/venv/bin/pip install --upgrade pip \
 && /opt/venv/bin/pip install .


FROM python:3.12-slim AS runtime

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PATH="/opt/venv/bin:$PATH"

# Never run as root: a container escape should not start with root in the image.
RUN groupadd --system app && useradd --system --gid app --home /app app

WORKDIR /app
COPY --from=builder /opt/venv /opt/venv
COPY --chown=app:app . .

# Uploads must survive a redeploy, so this is a mount point, not image content.
RUN mkdir -p /app/media/public /app/media/protected && chown -R app:app /app/media
VOLUME ["/app/media"]

USER app

# Managed hosts (Render, Railway, Fly, Cloud Run) inject the port to listen on
# as $PORT and route to it. Hardcoding 8000 makes the container start fine and
# then fail every health check, because nothing is listening where the platform
# is looking. 8000 stays as the local default.
ENV PORT=8000
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import os,urllib.request,sys; sys.exit(0 if urllib.request.urlopen(f\"http://127.0.0.1:{os.environ.get('PORT','8000')}/health\", timeout=4).status==200 else 1)"

# Migrations and the required-configuration seed run before the server starts.
# Both are idempotent, so a restart or a rollback is safe.
# Run through `sh` rather than exec'ing the script directly: a checkout made on
# Windows (or a repo where the executable bit was never recorded) leaves the
# file at mode 644, and the container then dies with "permission denied"
# before it ever listens on $PORT.
ENTRYPOINT ["sh", "/app/entrypoint.sh"]

# Shell form so ${PORT} is actually expanded — the exec form passes it to
# uvicorn as the literal string "${PORT}" and the container dies on startup.
#
# One worker by default because the automation worker runs in-process; see
# AUTOMATION_ENABLED in .env.example before scaling this up.
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips '*'"]
