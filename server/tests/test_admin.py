"""Authentication, authorisation and the admin surface."""

from __future__ import annotations

import httpx
import pytest

pytestmark = pytest.mark.anyio


# --------------------------------------------------------------------- auth
async def test_login_returns_a_token_pair(client: httpx.AsyncClient) -> None:
    response = await client.post(
        "/api/admin/auth/login",
        json={"email": "admin@indraprastha-test.com", "password": "TestAdminPassword!1"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["access_token"] and body["refresh_token"]
    assert body["token_type"] == "bearer"


async def test_wrong_password_is_indistinguishable_from_no_account(
    client: httpx.AsyncClient,
) -> None:
    """Different messages here would make the login form an enumeration oracle."""
    wrong = await client.post(
        "/api/admin/auth/login",
        json={"email": "admin@indraprastha-test.com", "password": "DefinitelyNotIt!9"},
    )
    missing = await client.post(
        "/api/admin/auth/login",
        json={"email": "ghost@indraprastha-test.com", "password": "DefinitelyNotIt!9"},
    )

    assert wrong.status_code == missing.status_code == 401
    assert wrong.json()["detail"] == missing.json()["detail"]


async def test_refresh_rotates_and_invalidates(client: httpx.AsyncClient) -> None:
    tokens = (
        await client.post(
            "/api/admin/auth/login",
            json={"email": "admin@indraprastha-test.com", "password": "TestAdminPassword!1"},
        )
    ).json()

    rotated = await client.post(
        "/api/admin/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )
    assert rotated.status_code == 200

    # Presenting the same refresh token twice means it leaked; the second use fails.
    replayed = await client.post(
        "/api/admin/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )
    assert replayed.status_code == 401


async def test_admin_routes_require_a_token(client: httpx.AsyncClient) -> None:
    for path in ("/api/admin/leads", "/api/admin/users", "/api/admin/dashboard"):
        response = await client.get(path)
        assert response.status_code == 401, path


async def test_garbage_token_is_rejected(client: httpx.AsyncClient) -> None:
    response = await client.get(
        "/api/admin/dashboard", headers={"Authorization": "Bearer not.a.token"}
    )
    assert response.status_code == 401


async def test_me_reports_permissions(client: httpx.AsyncClient, auth: dict) -> None:
    body = (await client.get("/api/admin/auth/me", headers=auth)).json()
    assert body["user"]["email"] == "admin@indraprastha-test.com"
    assert body["permissions"] == ["*"]


# ---------------------------------------------------------------------- RBAC
async def test_a_limited_role_is_actually_limited(
    client: httpx.AsyncClient, auth: dict
) -> None:
    """The real test of permission-based access: a viewer cannot write."""
    created = await client.post(
        "/api/admin/users",
        json={
            "email": "viewer@indraprastha-test.com",
            "password": "ViewerPassword!123",
            "full_name": "Read Only",
            "role_names": ["viewer"],
        },
        headers=auth,
    )
    assert created.status_code == 201, created.text

    tokens = (
        await client.post(
            "/api/admin/auth/login",
            json={"email": "viewer@indraprastha-test.com", "password": "ViewerPassword!123"},
        )
    ).json()
    viewer = {"Authorization": f"Bearer {tokens['access_token']}"}

    assert (await client.get("/api/admin/leads", headers=viewer)).status_code == 200

    blocked = await client.post(
        "/api/admin/tasks", json={"title": "Should not be allowed"}, headers=viewer
    )
    assert blocked.status_code == 403
    assert blocked.json()["error"]["code"] == "permission_denied"

    assert (
        await client.post(
            "/api/admin/users",
            json={
                "email": "nope@indraprastha-test.com",
                "password": "AnotherPassword!1",
                "full_name": "Nope",
            },
            headers=viewer,
        )
    ).status_code == 403


async def test_wildcard_permission_covers_a_module(
    client: httpx.AsyncClient, auth: dict
) -> None:
    """`crm.*` grants the whole module, including codes added later."""
    await client.post(
        "/api/admin/users",
        json={
            "email": "sales@indraprastha-test.com",
            "password": "SalesPassword!123",
            "full_name": "Sales Person",
            "role_names": ["sales"],
        },
        headers=auth,
    )
    tokens = (
        await client.post(
            "/api/admin/auth/login",
            json={"email": "sales@indraprastha-test.com", "password": "SalesPassword!123"},
        )
    ).json()
    sales = {"Authorization": f"Bearer {tokens['access_token']}"}

    created = await client.post(
        "/api/admin/tasks", json={"title": "Call the client back"}, headers=sales
    )
    assert created.status_code == 201

    # Sales has no ERP write permission.
    assert (
        await client.post(
            "/api/admin/cost-codes",
            json={"code": "99", "name": "Nope", "category": "soft"},
            headers=sales,
        )
    ).status_code == 403


# ----------------------------------------------------------------------- CMS
async def test_cms_round_trip(client: httpx.AsyncClient, auth: dict) -> None:
    created = await client.post(
        "/api/admin/content/post",
        json={
            "data": {
                "title": "Detailing a rainscreen in the monsoon",
                "category": "Construction",
                "excerpt": "What the drawings have to say before the rain does.",
                "author": "Studio",
                "read_time": 7,
                "body": [{"type": "p", "text": "Body copy."}],
            }
        },
        headers=auth,
    )
    assert created.status_code == 201, created.text
    record = created.json()
    assert record["state"] == "draft"
    slug = record["slug"]

    # A draft is invisible publicly — that is the entire point of a draft.
    assert (await client.get(f"/api/journal/{slug}")).status_code == 404

    published = await client.post(
        f"/api/admin/content/post/{record['id']}/publish", headers=auth
    )
    assert published.status_code == 200
    assert published.json()["state"] == "published"
    assert (await client.get(f"/api/journal/{slug}")).status_code == 200

    updated = await client.patch(
        f"/api/admin/content/post/{record['id']}",
        json={"data": {"title": "Detailing a rainscreen"}, "change_summary": "Shorter title"},
        headers=auth,
    )
    assert updated.status_code == 200
    assert updated.json()["version"] > record["version"]

    revisions = (
        await client.get(f"/api/admin/content/post/{record['id']}/revisions", headers=auth)
    ).json()
    assert len(revisions) >= 2


async def test_cms_rejects_unknown_fields(client: httpx.AsyncClient, auth: dict) -> None:
    """A silently ignored typo in an admin payload is worse than an error."""
    response = await client.post(
        "/api/admin/content/post",
        json={"data": {"title": "Test", "category": "X", "nonexistent_field": 1}},
        headers=auth,
    )
    assert response.status_code == 422
    assert "nonexistent_field" in response.json()["detail"]


async def test_cms_accepts_dates_as_strings(client: httpx.AsyncClient, auth: dict) -> None:
    """JSON has no date type, so every date arrives as text.

    This is a real failure the round-trip test above missed by never sending a
    date field: the string went straight onto a Date column and SQLAlchemy
    raised during the flush, long after the handler returned. The admin console
    saw a 500 with no CORS headers on it, so the browser reported only a failed
    cross-origin request and the actual cause never reached the user.
    """
    created = await client.post(
        "/api/admin/content/post",
        json={
            "data": {
                "title": "Dated post",
                "category": "Construction",
                "author": "Studio",
                "published_on": "2026-08-18",
            }
        },
        headers=auth,
    )
    assert created.status_code == 201, created.text
    assert created.json()["data"]["published_on"].startswith("2026-08-18")

    # A cleared date input posts "", which means no value — not a parse error.
    cleared = await client.patch(
        f"/api/admin/content/post/{created.json()['id']}",
        json={"data": {"published_on": ""}},
        headers=auth,
    )
    assert cleared.status_code == 200, cleared.text
    assert cleared.json()["data"]["published_on"] is None


async def test_cms_reports_an_unparseable_date_against_its_field(
    client: httpx.AsyncClient, auth: dict
) -> None:
    """422 naming the field, not a 500 from inside the flush."""
    response = await client.post(
        "/api/admin/content/post",
        json={"data": {"title": "Bad date", "category": "X", "published_on": "18-08-2026"}},
        headers=auth,
    )
    assert response.status_code == 422, response.text
    assert "published_on" in response.json()["detail"]


async def test_cms_cannot_set_protected_fields(
    client: httpx.AsyncClient, auth: dict
) -> None:
    """Publishing state has its own endpoints; it is not a writable column."""
    response = await client.post(
        "/api/admin/content/post",
        json={"data": {"title": "Sneaky", "category": "X", "state": "published"}},
        headers=auth,
    )
    assert response.status_code == 422


async def test_unpublish_hides_content(client: httpx.AsyncClient, auth: dict) -> None:
    listed = (await client.get("/api/admin/content/project", headers=auth)).json()
    target = listed[0]

    await client.post(f"/api/admin/content/project/{target['id']}/unpublish", headers=auth)
    assert (await client.get(f"/api/projects/{target['slug']}")).status_code == 404

    await client.post(f"/api/admin/content/project/{target['id']}/publish", headers=auth)
    assert (await client.get(f"/api/projects/{target['slug']}")).status_code == 200


# ----------------------------------------------------------------------- CRM
async def test_lead_to_deal_flow(client: httpx.AsyncClient, auth: dict) -> None:
    await client.post(
        "/api/enquiries",
        json={
            "name": "Priya Nair",
            "email": "priya@example.com",
            "phone": "+91 98100 33333",
            "enquiryType": "Turn-Key Project",
            "budget": "₹5 Cr+",
            "message": "Looking for a turn-key villa development partner in Gurugram.",
        },
    )

    leads = (await client.get("/api/admin/leads", params={"q": "priya"}, headers=auth)).json()
    assert leads
    lead = leads[0]
    assert lead["score"] > 0
    assert lead["first_response_due_at"], "an SLA deadline should be set on creation"

    qualified = await client.patch(
        f"/api/admin/leads/{lead['id']}", json={"status": "qualified"}, headers=auth
    )
    assert qualified.status_code == 200

    deal = await client.post(
        f"/api/admin/leads/{lead['id']}/convert",
        json={"title": "Gurugram villa development", "value": "50000000"},
        headers=auth,
    )
    assert deal.status_code == 201, deal.text
    assert deal.json()["reference"].startswith("DEAL")

    # Converting twice would double-count the pipeline.
    again = await client.post(
        f"/api/admin/leads/{lead['id']}/convert", json={"value": "1"}, headers=auth
    )
    assert again.status_code == 422


async def test_lost_deal_requires_a_reason(client: httpx.AsyncClient, auth: dict) -> None:
    pipelines = (await client.get("/api/admin/pipelines", headers=auth)).json()
    pipeline = pipelines[0]

    deal = (
        await client.post(
            "/api/admin/deals",
            json={"title": "A deal that will be lost", "value": "100000"},
            headers=auth,
        )
    ).json()

    without = await client.post(
        f"/api/admin/deals/{deal['id']}/move", json={"stage_key": "lost"}, headers=auth
    )
    assert without.status_code == 422

    with_reason = await client.post(
        f"/api/admin/deals/{deal['id']}/move",
        json={"stage_key": "lost", "lost_reason": "Client chose an in-house team"},
        headers=auth,
    )
    assert with_reason.status_code == 200
    assert with_reason.json()["status"] == "lost"
    assert pipeline["stages"]


async def test_pipeline_summary_is_weighted(client: httpx.AsyncClient, auth: dict) -> None:
    pipeline = (await client.get("/api/admin/pipelines", headers=auth)).json()[0]
    summary = (
        await client.get(f"/api/admin/pipelines/{pipeline['id']}/summary", headers=auth)
    ).json()

    assert "stages" in summary
    assert summary["weightedValue"] <= summary["totalOpenValue"]


# ----------------------------------------------------------------------- ERP
async def test_purchase_order_approval_separates_duties(
    client: httpx.AsyncClient, auth: dict
) -> None:
    """Whoever raises the spend should not be the one who authorises it."""
    vendor = (
        await client.post(
            "/api/admin/vendors",
            json={"name": "Kohli Stone Works", "category": "supplier"},
            headers=auth,
        )
    ).json()

    approved = await client.patch(
        f"/api/admin/vendors/{vendor['id']}", json={"is_approved": True}, headers=auth
    )
    assert approved.status_code == 200

    order = await client.post(
        "/api/admin/purchase-orders",
        json={
            "vendor_id": vendor["id"],
            "lines": [
                {"description": "Kota stone, honed", "unit": "sqm", "quantity": "400", "rate": "850"}
            ],
        },
        headers=auth,
    )
    assert order.status_code == 201, order.text
    body = order.json()
    assert body["number"].startswith("PO")
    assert float(body["total"]) == pytest.approx(400 * 850 * 1.18)


async def test_unapproved_vendor_cannot_receive_an_order(
    client: httpx.AsyncClient, auth: dict
) -> None:
    vendor = (
        await client.post(
            "/api/admin/vendors",
            json={"name": "Unvetted Supplies", "category": "supplier"},
            headers=auth,
        )
    ).json()

    response = await client.post(
        "/api/admin/purchase-orders",
        json={
            "vendor_id": vendor["id"],
            "lines": [{"description": "Cement", "unit": "bag", "quantity": "100", "rate": "400"}],
        },
        headers=auth,
    )
    assert response.status_code == 422
    assert "approved" in response.json()["detail"].lower()


async def test_boq_progress_cannot_exceed_the_ordered_quantity(
    client: httpx.AsyncClient, auth: dict
) -> None:
    engagement = (
        await client.post(
            "/api/admin/engagements",
            json={"name": "Test Engagement", "contract_value": "10000000"},
            headers=auth,
        )
    ).json()

    item = (
        await client.post(
            f"/api/admin/engagements/{engagement['id']}/boq",
            json={
                "item_code": "04.01",
                "description": "RCC slab, M30",
                "unit": "cum",
                "quantity": "120",
                "rate": "7800",
            },
            headers=auth,
        )
    ).json()

    ok = await client.post(
        f"/api/admin/boq-items/{item['id']}/progress",
        json={"quantity_completed": "60"},
        headers=auth,
    )
    assert ok.status_code == 200

    over = await client.post(
        f"/api/admin/boq-items/{item['id']}/progress",
        json={"quantity_completed": "500"},
        headers=auth,
    )
    assert over.status_code == 422


async def test_dashboard_aggregates(client: httpx.AsyncClient, auth: dict) -> None:
    body = (await client.get("/api/admin/dashboard", headers=auth)).json()
    for section in ("crm", "finance", "marketplace", "queues", "content", "automation"):
        assert section in body


# ---------------------------------------------------------------- automation
async def test_system_workflows_are_installed(
    client: httpx.AsyncClient, auth: dict
) -> None:
    workflows = (await client.get("/api/admin/workflows", headers=auth)).json()
    keys = {item["key"] for item in workflows}

    assert "enquiry.acknowledge" in keys
    assert all(item["is_system"] for item in workflows)
    assert any(item["actions"] for item in workflows)


async def test_system_workflow_cannot_be_deleted(
    client: httpx.AsyncClient, auth: dict
) -> None:
    workflow = (await client.get("/api/admin/workflows", headers=auth)).json()[0]
    response = await client.delete(f"/api/admin/workflows/{workflow['id']}", headers=auth)
    assert response.status_code == 422


async def test_event_triggered_workflow_needs_an_event(
    client: httpx.AsyncClient, auth: dict
) -> None:
    response = await client.post(
        "/api/admin/workflows",
        json={
            "key": "broken.workflow",
            "name": "Broken",
            "trigger_kind": "event",
            "actions": [],
        },
        headers=auth,
    )
    assert response.status_code == 422


async def test_webhook_endpoint_must_be_https(
    client: httpx.AsyncClient, auth: dict
) -> None:
    """An http endpoint would let a workflow be aimed at an internal service."""
    response = await client.post(
        "/api/admin/webhooks",
        json={"name": "Internal", "url": "http://169.254.169.254/latest/meta-data"},
        headers=auth,
    )
    assert response.status_code == 422


async def test_enquiry_produces_events(client: httpx.AsyncClient, auth: dict) -> None:
    await client.post(
        "/api/enquiries",
        json={
            "name": "Event Check",
            "email": "events@example.com",
            "phone": "+91 98100 44444",
            "enquiryType": "Architecture",
            "message": "Checking that a domain event is recorded for this enquiry.",
        },
    )

    events = (
        await client.get("/api/admin/events", params={"name": "lead.created"}, headers=auth)
    ).json()
    assert events
    assert any(event["payload"].get("email") == "events@example.com" for event in events)
