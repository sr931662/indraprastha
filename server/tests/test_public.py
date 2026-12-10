"""The public contract the React client already codes against."""

from __future__ import annotations

import httpx
import pytest

pytestmark = pytest.mark.anyio


async def test_health(client: httpx.AsyncClient) -> None:
    response = await client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


async def test_security_headers_present(client: httpx.AsyncClient) -> None:
    response = await client.get("/api/health")
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["x-request-id"]


@pytest.mark.parametrize(
    "path",
    [
        "/api/projects",
        "/api/turnkey",
        "/api/floor-plans",
        "/api/journal",
        "/api/services",
        "/api/careers",
        "/api/search",
        "/api/meta/facets",
        "/api/settings",
        "/api/floor-plans/tiers",
    ],
)
async def test_public_listings_respond(client: httpx.AsyncClient, path: str) -> None:
    response = await client.get(path)
    assert response.status_code == 200, response.text
    assert response.json()


async def test_no_invented_people_or_offices(client: httpx.AsyncClient) -> None:
    """The demo seed once shipped both. They are entered by the practice now."""
    assert (await client.get("/api/team")).json() == []
    assert (await client.get("/api/offices")).json() == []


async def test_project_card_matches_client_contract(client: httpx.AsyncClient) -> None:
    """Field names here are what `client/src/types/index.ts` declares."""
    first = (await client.get("/api/projects")).json()[0]
    for key in (
        "id",
        "name",
        "client",
        "location",
        "city",
        "type",
        "year",
        "area",
        "servicesUsed",
        "featured",
        "cover",
        "excerpt",
    ):
        assert key in first, f"missing {key}"

    detail = await client.get(f"/api/projects/{first['id']}")
    assert detail.status_code == 200
    body = detail.json()
    assert "overview" in body and "highlights" in body and "gallery" in body


async def test_turnkey_filters_narrow_results(client: httpx.AsyncClient) -> None:
    everything = (await client.get("/api/turnkey")).json()
    ready = (await client.get("/api/turnkey", params={"status": "ready-to-sell"})).json()

    assert 0 < len(ready) <= len(everything)
    assert all(item["status"] == "ready-to-sell" for item in ready)


async def test_turnkey_amenities_filter_is_conjunctive(client: httpx.AsyncClient) -> None:
    """Two amenities means *both*, not either — a union would be useless here."""
    everything = (await client.get("/api/turnkey")).json()
    amenities = sorted({a for item in everything for a in item["amenities"]})[:2]

    filtered = (
        await client.get("/api/turnkey", params=[("amenities", a) for a in amenities])
    ).json()
    for item in filtered:
        assert set(amenities).issubset(set(item["amenities"]))


async def test_price_filter(client: httpx.AsyncClient) -> None:
    filtered = (await client.get("/api/turnkey", params={"maxPrice": 2.0})).json()
    assert all(item["priceValue"] <= 2.0 for item in filtered)


async def test_search_scores_and_filters(client: httpx.AsyncClient) -> None:
    results = (await client.get("/api/search", params={"q": "villa"})).json()
    assert results
    assert results == sorted(results, key=lambda r: -r["score"])

    plans_only = (await client.get("/api/search", params={"q": "a", "kind": "plan"})).json()
    assert all(item["kind"] == "plan" for item in plans_only)


async def test_facets_carry_counts(client: httpx.AsyncClient) -> None:
    facets = (await client.get("/api/meta/facets")).json()

    assert facets["projects"]["total"] > 0
    assert facets["turnkey"]["statusCounts"]
    assert facets["plans"]["categoryCounts"]
    assert set(facets["plans"]["formats"]) >= {"DWG", "PDF"}


async def test_unknown_slug_is_404_not_500(client: httpx.AsyncClient) -> None:
    response = await client.get("/api/projects/no-such-project")
    assert response.status_code == 404
    assert "detail" in response.json()
    assert response.json()["error"]["code"] == "not_found"


async def test_journal_detail_has_body(client: httpx.AsyncClient) -> None:
    first = (await client.get("/api/journal")).json()[0]
    body = (await client.get(f"/api/journal/{first['id']}")).json()
    assert isinstance(body["body"], list) and body["body"]


# ------------------------------------------------------------------- forms
async def test_enquiry_creates_a_lead(client: httpx.AsyncClient) -> None:
    response = await client.post(
        "/api/enquiries",
        json={
            "name": "Aarav Mehta",
            "email": "aarav@example.com",
            "phone": "+91 98100 11111",
            "enquiryType": "New Project",
            "message": "We are planning a 4,000 sq.ft. residence in Gurugram.",
        },
    )
    assert response.status_code == 201, response.text
    assert response.json()["reference"].startswith("LEAD")


async def test_enquiry_rejects_bad_email(client: httpx.AsyncClient) -> None:
    response = await client.post(
        "/api/enquiries",
        json={
            "name": "Test",
            "email": "not-an-email",
            "phone": "+91 98100 11111",
            "enquiryType": "General Enquiry",
            "message": "This message is long enough to pass validation.",
        },
    )
    assert response.status_code == 422
    assert isinstance(response.json()["detail"], list)


async def test_newsletter_is_idempotent(client: httpx.AsyncClient) -> None:
    payload = {"email": "subscriber@example.com"}
    first = await client.post("/api/newsletter", json=payload)
    second = await client.post("/api/newsletter", json=payload)

    assert first.status_code == 201
    assert second.status_code == 201
    assert first.json()["reference"] == second.json()["reference"]


async def test_application_requires_a_real_opening(client: httpx.AsyncClient) -> None:
    response = await client.post(
        "/api/careers/apply",
        json={
            "role": "not-a-real-job",
            "name": "Candidate",
            "email": "candidate@example.com",
            "phone": "+91 98100 22222",
            "experience": "5 years",
        },
    )
    assert response.status_code == 404
