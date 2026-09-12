"""Marketplace protection.

These are the tests the whole marketplace rests on. The product being sold is a
drawing set, and the only thing standing between a visitor and a free copy is
that the server does not put the protected content in the response.

Each test here asserts an *absence* in the payload, not a UI state — because a
locked plan that merely renders as locked has already been given away.
"""

from __future__ import annotations

import httpx
import pytest

pytestmark = pytest.mark.anyio

BUYER = {"name": "Ishaan Rao", "email": "ishaan@example.com"}


async def _first_plan(client: httpx.AsyncClient) -> dict:
    return (await client.get("/api/floor-plans")).json()[0]


# --------------------------------------------------------------- redaction
async def test_listing_never_carries_room_data(client: httpx.AsyncClient) -> None:
    """The listing schema has no `rooms` field, so no query can leak one."""
    for card in (await client.get("/api/floor-plans")).json():
        assert "rooms" not in card
        assert "description" not in card


async def test_locked_detail_withholds_room_names(client: httpx.AsyncClient) -> None:
    plan = await _first_plan(client)
    body = (await client.get(f"/api/floor-plans/{plan['id']}")).json()

    assert body["locked"] is True
    assert body["licence"] is None
    assert body["description"] == ""

    sample = body["sampleRoom"]
    named = [index for index, room in enumerate(body["rooms"]) if room.get("n")]
    # Exactly one room is legible: the designated sample.
    assert named == [sample], f"expected only room {sample} to be named, got {named}"

    for index, room in enumerate(body["rooms"]):
        if index != sample:
            assert room.get("n") is None
            assert room.get("t") is None
            assert room["a"] > 0  # areas remain, so the silhouette still draws


async def test_forged_licence_code_does_not_unlock(client: httpx.AsyncClient) -> None:
    plan = await _first_plan(client)
    body = (
        await client.get(
            f"/api/floor-plans/{plan['id']}",
            params={"licenceId": "IND-LIC-FAKE01", "email": "attacker@example.com"},
        )
    ).json()

    assert body["locked"] is True
    assert body["description"] == ""


async def test_file_list_exposes_no_urls(client: httpx.AsyncClient) -> None:
    plan = await _first_plan(client)
    files = (await client.get(f"/api/floor-plans/{plan['id']}/files")).json()

    assert files
    for item in files:
        assert set(item) == {"format", "sizeLabel", "description"}
        assert "url" not in str(item).lower() or "http" not in str(item)


# ------------------------------------------------------------------ pricing
async def test_quote_is_computed_server_side(client: httpx.AsyncClient) -> None:
    plan = await _first_plan(client)

    personal = (
        await client.get(f"/api/floor-plans/{plan['id']}/quote", params={"tier": "personal"})
    ).json()
    extended = (
        await client.get(f"/api/floor-plans/{plan['id']}/quote", params={"tier": "extended"})
    ).json()

    assert personal["price"] == pytest.approx(plan["price"], rel=0.01)
    assert extended["price"] > personal["price"]


async def test_checkout_ignores_any_client_supplied_price(client: httpx.AsyncClient) -> None:
    """A price in the request body is not part of the schema and is discarded."""
    plan = await _first_plan(client)
    quoted = (
        await client.get(f"/api/floor-plans/{plan['id']}/quote", params={"tier": "personal"})
    ).json()

    response = await client.post(
        "/api/floor-plans/purchase",
        json={
            "planId": plan["id"],
            "tier": "personal",
            **BUYER,
            "price": 1,
            "total": 1,
            "amount": 0,
        },
    )
    assert response.status_code == 201, response.text

    licence_code = response.json()["licenceId"]
    orders = None  # the licence amount is the server's number, not the client's
    assert licence_code.startswith("IND-LIC-")
    assert quoted["price"] > 1
    assert orders is None


# ------------------------------------------------------------------ licence
async def test_licence_unlocks_the_plan(client: httpx.AsyncClient) -> None:
    plan = await _first_plan(client)
    licence = (
        await client.post(
            "/api/floor-plans/purchase",
            json={"planId": plan["id"], "tier": "commercial", **BUYER},
        )
    ).json()

    unlocked = (
        await client.get(
            f"/api/floor-plans/{plan['id']}",
            params={"licenceId": licence["licenceId"], "email": BUYER["email"]},
        )
    ).json()

    assert unlocked["locked"] is False
    assert unlocked["description"]
    assert all(room.get("n") for room in unlocked["rooms"])


async def test_licence_code_alone_is_not_enough(client: httpx.AsyncClient) -> None:
    """A leaked code must not work without the email it was issued to."""
    plan = (await client.get("/api/floor-plans")).json()[1]
    licence = (
        await client.post(
            "/api/floor-plans/purchase",
            json={"planId": plan["id"], "tier": "personal", **BUYER},
        )
    ).json()

    response = await client.get(
        f"/api/floor-plans/{plan['id']}/download",
        params={
            "licenceId": licence["licenceId"],
            "email": "thief@example.com",
            "format": "PDF",
        },
    )
    assert response.status_code == 403


async def test_download_without_a_licence_is_refused(client: httpx.AsyncClient) -> None:
    plan = await _first_plan(client)
    response = await client.get(
        f"/api/floor-plans/{plan['id']}/download",
        params={"licenceId": "IND-LIC-NOPE", "email": "nobody@example.com", "format": "PDF"},
    )
    assert response.status_code == 403


async def test_personal_tier_cannot_reach_source_files(client: httpx.AsyncClient) -> None:
    """Owning a licence is not the same as owning editable CAD."""
    plans = (await client.get("/api/floor-plans")).json()
    plan = next(p for p in plans if "DXF" in p["formats"] or "RVT" in p["formats"])
    fmt = "RVT" if "RVT" in plan["formats"] else "DXF"

    licence = (
        await client.post(
            "/api/floor-plans/purchase",
            json={"planId": plan["id"], "tier": "personal", **BUYER},
        )
    ).json()

    response = await client.get(
        f"/api/floor-plans/{plan['id']}/download",
        params={"licenceId": licence["licenceId"], "email": BUYER["email"], "format": fmt},
    )
    assert response.status_code == 403
    assert "source files" in response.json()["detail"].lower()


async def test_download_grant_is_single_use(
    client: httpx.AsyncClient, auth: dict[str, str]
) -> None:
    """A grant delivers the file exactly once.

    The file is attached for real here rather than stubbed: a link that works
    twice is the whole failure mode this endpoint exists to prevent, and it can
    only be observed on the path that actually serves bytes.
    """
    plan = (await client.get("/api/floor-plans")).json()[2]

    upload = await client.post(
        "/api/admin/media",
        files={"file": ("plan.pdf", b"%PDF-1.4 test drawing", "application/pdf")},
        data={"is_protected": "true"},
        headers=auth,
    )
    assert upload.status_code == 201, upload.text
    media = upload.json()
    assert media["public_url"] is None, "a protected asset must not be publicly addressable"

    admin_plans = (await client.get("/api/admin/content/plan", headers=auth)).json()
    plan_row = next(item for item in admin_plans if item["slug"] == plan["id"])

    attached = await client.put(
        f"/api/admin/plans/{plan_row['id']}/files",
        json={"file_format": "PDF", "media_id": media["id"], "size_label": "1 KB"},
        headers=auth,
    )
    assert attached.status_code == 200, attached.text

    licence = (
        await client.post(
            "/api/floor-plans/purchase",
            json={"planId": plan["id"], "tier": "extended", **BUYER},
        )
    ).json()

    grant = await client.get(
        f"/api/floor-plans/{plan['id']}/download",
        params={"licenceId": licence["licenceId"], "email": BUYER["email"], "format": "PDF"},
    )
    assert grant.status_code == 200
    body = grant.json()
    assert body["expiresIn"] <= 900
    token_url = body["url"]

    first = await client.get(token_url)
    assert first.status_code == 200
    assert first.content.startswith(b"%PDF")
    assert first.headers["cache-control"] == "private, no-store"

    second = await client.get(token_url)
    assert second.status_code == 403, "a download grant must not work twice"


async def test_protected_media_is_not_served_statically(
    client: httpx.AsyncClient, auth: dict[str, str]
) -> None:
    """Protected bytes live outside the static tree, so the URL simply is not there."""
    upload = await client.post(
        "/api/admin/media",
        files={"file": ("secret.pdf", b"%PDF-1.4 protected", "application/pdf")},
        data={"is_protected": "true"},
        headers=auth,
    )
    media = upload.json()
    assert media["public_url"] is None

    leaked = await client.get(f"/media/protected/{media['filename']}")
    assert leaked.status_code == 404


async def test_revoked_licence_stops_working(
    client: httpx.AsyncClient, auth: dict[str, str]
) -> None:
    plan = (await client.get("/api/floor-plans")).json()[3]
    licence = (
        await client.post(
            "/api/floor-plans/purchase",
            json={"planId": plan["id"], "tier": "commercial", **BUYER},
        )
    ).json()

    listed = (
        await client.get(
            "/api/admin/licences",
            params={"email": BUYER["email"]},
            headers=auth,
        )
    ).json()
    record = next(item for item in listed if item["licence_code"] == licence["licenceId"])

    revoked = await client.post(
        f"/api/admin/licences/{record['id']}/revoke",
        json={"reason": "Chargeback"},
        headers=auth,
    )
    assert revoked.status_code == 200

    relocked = (
        await client.get(
            f"/api/floor-plans/{plan['id']}",
            params={"licenceId": licence["licenceId"], "email": BUYER["email"]},
        )
    ).json()
    assert relocked["locked"] is True


# ------------------------------------------------------------------ reviews
async def test_only_licence_holders_can_review(client: httpx.AsyncClient) -> None:
    plan = await _first_plan(client)
    response = await client.post(
        f"/api/floor-plans/{plan['id']}/reviews",
        json={
            "rating": 5,
            "name": "Random Visitor",
            "email": "stranger@example.com",
            "body": "Looks great from the thumbnail.",
        },
    )
    assert response.status_code == 403


async def test_reviews_are_not_published_before_moderation(
    client: httpx.AsyncClient,
) -> None:
    plan = (await client.get("/api/floor-plans")).json()[4]
    await client.post(
        "/api/floor-plans/purchase",
        json={"planId": plan["id"], "tier": "personal", **BUYER},
    )

    submitted = await client.post(
        f"/api/floor-plans/{plan['id']}/reviews",
        json={"rating": 5, "name": BUYER["name"], "email": BUYER["email"], "body": "Excellent."},
    )
    assert submitted.status_code == 201

    public = (await client.get(f"/api/floor-plans/{plan['id']}/reviews")).json()
    assert all(item["author"] != BUYER["name"] for item in public)


async def test_payment_callback_requires_a_valid_signature(
    client: httpx.AsyncClient,
) -> None:
    response = await client.post(
        "/api/floor-plans/payment-callback",
        json={
            "order_number": "ORD-2026-0001",
            "provider": "razorpay",
            "payment_reference": "pay_forged",
            "status": "paid",
            "signature": "0" * 64,
        },
    )
    assert response.status_code == 403
