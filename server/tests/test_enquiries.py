"""The enquiry journeys, end to end: form, lead, documents, console."""

from __future__ import annotations

import uuid

import pytest

from app.services.enquiries import MAX_DOCUMENTS, limiter

PDF = b"%PDF-1.7\n% a very small document"


@pytest.fixture(autouse=True)
def _fresh_limiter():
    limiter.reset()
    yield
    limiter.reset()


def corporate(**extra) -> dict:
    return {
        "name": "Asha Verma",
        "email": "asha@example.org",
        "phone": "+91 98765 43210",
        "company": "Example Trust",
        "designation": "Trustee",
        "enquiryType": "Corporate & Institutional",
        "projectType": "Education",
        "projectLocation": "Lucknow",
        "message": "We need a new classroom block on an existing campus.",
        "submissionId": str(uuid.uuid4()),
        "origin": {"page": "/corporate-capability", "utm_source": "newsletter"},
        **extra,
    }


async def _lead(client, auth, reference) -> dict:
    rows = (await client.get("/api/admin/leads", params={"q": reference}, headers=auth)).json()
    rows = rows or (await client.get("/api/admin/leads", headers=auth)).json()
    return next(row for row in rows if row["reference"] == reference)


async def test_journey_answers_reach_the_console(client, auth):
    sent = await client.post("/api/enquiries", json=corporate())
    assert sent.status_code == 201, sent.text
    lead = await _lead(client, auth, sent.json()["reference"])
    assert lead["company_name"] == "Example Trust"
    assert lead["meta"] == {"designation": "Trustee", "project_location": "Lucknow"}
    assert lead["utm"] == {"utm_source": "newsletter"}
    assert lead["source_detail"] == "/corporate-capability"


async def test_double_submit_is_one_enquiry(client):
    payload = corporate()
    first = await client.post("/api/enquiries", json=payload)
    second = await client.post("/api/enquiries", json=payload)
    assert first.json()["reference"] == second.json()["reference"]


async def test_honeypot_and_rate_limit(client):
    assert (await client.post("/api/enquiries", json=corporate(website="http://spam"))).status_code == 422
    codes = [(await client.post("/api/enquiries", json=corporate())).status_code for _ in range(6)]
    assert 429 in codes


async def test_server_validates_what_the_browser_should_have(client):
    for bad in ({"email": "nope"}, {"message": "short"}, {"name": ""}, {"submissionId": "../x"}):
        assert (await client.post("/api/enquiries", json=corporate(**bad))).status_code == 422, bad


async def test_documents_are_checked_private_and_downloadable(client, auth):
    payload = corporate()
    reference = (await client.post("/api/enquiries", json=payload)).json()["reference"]

    async def attach(name, raw, submission=payload["submissionId"]):
        return await client.post(
            "/api/enquiries/documents", data={"submissionId": submission}, files={"file": (name, raw)}
        )

    assert (await attach("../../brief.pdf", PDF)).status_code == 201
    assert (await attach("brief.pdf", b"<script>alert(1)</script>")).status_code == 422
    assert (await attach("run.exe", b"MZ")).status_code == 422
    assert (await attach("brief.pdf", PDF, str(uuid.uuid4()))).status_code == 404
    for _ in range(MAX_DOCUMENTS - 1):
        assert (await attach("plan.pdf", PDF)).status_code == 201
    assert (await attach("plan.pdf", PDF)).status_code == 422

    lead = await _lead(client, auth, reference)
    document = lead["documents"][0]
    assert document["original_filename"] == "brief.pdf"
    url = f"/api/admin/leads/{lead['id']}/documents/{document['id']}"
    assert (await client.get(url)).status_code == 401
    served = await client.get(url, headers=auth)
    assert served.content == PDF
    assert served.headers["content-disposition"].startswith("attachment")
