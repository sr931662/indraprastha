"""The command-centre endpoint: real numbers, gated section by section."""

from __future__ import annotations

import httpx
import pytest

pytestmark = pytest.mark.anyio


async def _login_as(client: httpx.AsyncClient, auth: dict, role: str) -> dict:
    email = f"{role}-overview@indraprastha-test.com"
    created = await client.post(
        "/api/admin/users",
        json={
            "email": email,
            "password": "OverviewPassword!1",
            "full_name": f"Overview {role}",
            "role_names": [role],
        },
        headers=auth,
    )
    assert created.status_code in (201, 409), created.text
    tokens = (
        await client.post(
            "/api/admin/auth/login", json={"email": email, "password": "OverviewPassword!1"}
        )
    ).json()
    return {"Authorization": f"Bearer {tokens['access_token']}"}


async def test_overview_reports_real_counts(client, auth):
    body = (await client.get("/api/admin/overview", headers=auth)).json()

    projects = body["content"]["projects"]
    listed = (
        await client.get("/api/admin/content/project", params={"pageSize": 100}, headers=auth)
    ).json()
    assert projects["total"] == len(listed)
    assert projects["published"] == sum(1 for p in listed if p["state"] == "published")

    assert len(body["content"]["publicationsByWeek"]) == 12
    assert sum(c["count"] for c in body["content"]["categories"]) == projects["total"]
    assert len(body["enquiries"]["byWeek"]) == 12
    assert set(body["enquiries"]["byStatus"]) == {
        "new",
        "contacted",
        "qualified",
        "unqualified",
        "converted",
    }
    assert {"inReview", "incomplete", "mediaAwaitingApproval", "drafts"} <= set(body["pending"])
    assert body["achievements"]["studioPublishedProjects"] == projects["published"]
    assert isinstance(body["activity"], list)


async def test_publishing_counts_towards_my_achievements(client, auth):
    before = (await client.get("/api/admin/overview", headers=auth)).json()["achievements"]
    created = await client.post(
        "/api/admin/content/project",
        json={
            "data": {
                "name": "Achievement House",
                "city": "Agra",
                "type": "Residential",
                "year": 2025,
            }
        },
        headers=auth,
    )
    record = created.json()
    assert record["completeness"]["score"] < 100
    assert "Cover image" in record["completeness"]["missing"]
    await client.post(f"/api/admin/content/project/{record['id']}/publish", headers=auth)

    after = (await client.get("/api/admin/overview", headers=auth)).json()["achievements"]
    assert after["myPublishedProjects"] == before["myPublishedProjects"] + 1
    assert after["studioStreakWeeks"] >= 1


async def test_sections_follow_the_callers_permissions(client, auth):
    editor = await _login_as(client, auth, "editor")
    body = (await client.get("/api/admin/overview", headers=editor)).json()
    assert "content" in body
    assert "enquiries" not in body
    assert all(row["entityType"] != "lead" for row in body.get("activity", []))


async def test_project_form_is_described_in_ten_sections(client, auth):
    schema = (await client.get("/api/admin/content-types/project", headers=auth)).json()
    assert len(schema["groups"]) == 10
    used = {f["group"] for f in schema["fields"]}
    assert used <= set(schema["groups"])
