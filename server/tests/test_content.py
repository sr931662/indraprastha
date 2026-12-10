"""Corporate content: the service taxonomy, and the rule that samples never pass as real."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from app.core.config import settings
from app.models.catalog import Credential, Testimonial
from app.models.enums import PublishState
from app.seed import RETIRED_SERVICES, SERVICES_FILE

CLIENT_SERVICES = Path(__file__).resolve().parents[2] / "client" / "src" / "data" / "services.json"


def test_service_seed_matches_the_client():
    if not CLIENT_SERVICES.exists():
        pytest.skip("client not checked out beside the server")
    assert json.loads(SERVICES_FILE.read_text("utf-8")) == json.loads(
        CLIENT_SERVICES.read_text("utf-8")
    )


async def test_eight_services_in_three_pillars(client):
    services = (await client.get("/api/services")).json()
    assert len(services) == 8
    assert {s["pillar"] for s in services} == {"design", "engineering", "development"}
    ids = {s["id"] for s in services}
    assert not ids & set(RETIRED_SERVICES)
    assert all(set(s["related"]) <= ids for s in services)


async def test_samples_are_labelled_and_hidden_in_production(client, monkeypatch):
    for path in ("/api/projects", "/api/turnkey"):
        rows = (await client.get(path)).json()
        assert rows and all(row["sample"] is True for row in rows)

    monkeypatch.setattr(settings, "show_samples", False)
    for path in ("/api/projects", "/api/turnkey", "/api/floor-plans", "/api/careers"):
        assert (await client.get(path)).json() == [], path
    assert (await client.get("/api/projects/aranya-residence")).status_code == 404
    assert (await client.get("/api/floor-plans/fp-aranya-courtyard")).status_code == 404
    facets = (await client.get("/api/meta/facets")).json()
    assert facets["projects"]["total"] == 0
    assert facets["turnkey"]["amenities"] == []
    # Services are real content and stay.
    assert len((await client.get("/api/services")).json()) == 8


def test_production_cannot_be_told_to_show_samples():
    production = settings.model_copy(update={"environment": "production", "show_samples": True})
    assert production.samples_visible is False


async def test_company_says_nothing_it_cannot_support(client, session):
    empty = (await client.get("/api/company")).json()
    assert empty == {"team": [], "credentials": [], "testimonials": [], "milestones": []}

    live = {"state": PublishState.PUBLISHED}
    rows = [
        Credential(slug="c-live", name="Test registration", issuer="Test body", **live),
        Credential(slug="c-draft", name="Draft registration"),
        Testimonial(slug="t-yes", name="A Client", quote="Good.", permission_confirmed=True, **live),
        Testimonial(slug="t-no", name="B Client", quote="Not agreed.", **live),
    ]
    session.add_all(rows)
    await session.commit()
    try:
        body = (await client.get("/api/company")).json()
        assert [c["id"] for c in body["credentials"]] == ["c-live"]
        assert [t["id"] for t in body["testimonials"]] == ["t-yes"]
    finally:
        for row in rows:
            await session.delete(row)
        await session.commit()


async def test_project_filters(client):
    completed = (await client.get("/api/projects", params={"status": "completed"})).json()
    assert completed and all(p["status"] == "completed" for p in completed)
    assert (await client.get("/api/projects", params={"status": "proposed"})).json() == []
