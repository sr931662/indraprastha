"""Publishing a project is not the same as disclosing everything in it.

These tests drive the real API: a project is created and published through the
console with confidential details filled in, and the public endpoints are then
checked for what they *send* — not what a browser would draw.
"""

from __future__ import annotations

import struct

import httpx
import pytest

from app.services.media_privacy import strip_metadata

pytestmark = pytest.mark.anyio

SECRET_CLIENT = "Zephyrine Holdings Pvt Ltd"
SECRET_ADDRESS = "Plot 47, Ridge Road, Sector 9"
SECRET_REQUIREMENTS = "Budget capped at 14 crore; owner relocating family"
SECRET_NOTE = "Release signed by MD on 3 March"

CONFIDENTIAL = {
    "name": "Disclosure Test House",
    "city": "Lucknow",
    "type": "Residential",
    "year": 2024,
    "status": "ongoing",
    "excerpt": "A courtyard house.",
    "overview": "Overview text.",
    "client_name": SECRET_CLIENT,
    "location": SECRET_ADDRESS,
    "public_location": "Gomti Nagar",
    "public_map_url": "https://maps.example.com/approved-pin",
    "area": "9,400 sq ft",
    "area_sqft": 9400,
    "duration": "22 months",
    "results": "Delivered ahead of programme.",
    "highlights": [{"value": "30%", "label": "less cooling load"}],
    "public_highlights": ["Shaded central courtyard"],
    "gallery": ["/media/public/a.jpg", "/media/protected/contract-scan.jpg"],
    "video_url": "https://video.example.com/walkthrough",
    "documents": [
        {"title": "Brochure", "url": "/media/public/brochure.pdf"},
        {"title": "Contract", "url": "/media/protected/contract.pdf"},
        {"title": "Script", "url": "javascript:alert(1)"},
    ],
    "quote": {"text": "They listened.", "cite": "The owner"},
    "requirements": SECRET_REQUIREMENTS,
    "approval_notes": SECRET_NOTE,
}


async def _create(client: httpx.AsyncClient, auth: dict, **overrides) -> dict:
    data = {**CONFIDENTIAL, **overrides}
    created = await client.post("/api/admin/content/project", json={"data": data}, headers=auth)
    assert created.status_code == 201, created.text
    record = created.json()
    published = await client.post(
        f"/api/admin/content/project/{record['id']}/publish", headers=auth
    )
    assert published.status_code == 200, published.text
    return record


async def _patch(client, auth, record, **data) -> dict:
    response = await client.patch(
        f"/api/admin/content/project/{record['id']}", json={"data": data}, headers=auth
    )
    assert response.status_code == 200, response.text
    return response.json()


async def test_published_project_discloses_nothing_sensitive_by_default(client, auth):
    record = await _create(client, auth, name="Default Closed House")
    slug = record["slug"]

    detail = await client.get(f"/api/projects/{slug}")
    assert detail.status_code == 200
    raw = detail.text
    body = detail.json()

    # Confidential values are absent from the payload, not just blank in the UI.
    for secret in (SECRET_CLIENT, SECRET_ADDRESS, SECRET_REQUIREMENTS, SECRET_NOTE):
        assert secret not in raw
    for internal in ("requirements", "approvalNotes", "clientAuthorization", "showClientName"):
        assert internal not in body

    assert body["client"] == ""
    assert body["location"] == "Gomti Nagar"  # the approved neighbourhood
    assert body["city"] == "Lucknow"
    assert body["area"] == "" and body["duration"] == ""
    assert body["status"] is None
    assert body["results"] == "" and body["highlights"] == []
    assert body["gallery"] == [] and body["video"] is None
    assert body["quote"] is None and body["mapUrl"] is None
    assert body["documents"] == []
    # Written-for-the-public fields are shown.
    assert body["publicHighlights"] == ["Shaded central courtyard"]

    card = next(p for p in (await client.get("/api/projects")).json() if p["id"] == slug)
    assert card["client"] == "" and card["status"] is None and card["area"] == ""


async def test_switches_alone_do_not_override_missing_approval(client, auth):
    record = await _create(
        client,
        auth,
        name="Switched Not Approved House",
        show_client_name=True,
        show_exact_location=True,
        show_testimonial=True,
        show_gallery=True,
        show_video=True,
        client_authorization="requested",
    )
    body = (await client.get(f"/api/projects/{record['slug']}")).json()
    assert body["client"] == ""
    assert body["location"] == "Gomti Nagar"
    assert body["quote"] is None
    assert body["gallery"] == [] and body["video"] is None

    admin = (await client.get(f"/api/admin/content/project/{record['id']}", headers=auth)).json()
    report = {row["key"]: row for row in admin["disclosure"]}
    assert report["client_name"]["public"] is False
    assert report["client_name"]["reason"].startswith("Waiting for")
    assert report["area"]["reason"] == "Display switch is off"


async def test_switch_plus_approval_discloses_only_safe_assets(client, auth):
    record = await _create(client, auth, name="Fully Approved House")
    await _patch(
        client,
        auth,
        record,
        show_client_name=True,
        client_authorization="granted",
        show_exact_location=True,
        location_approved=True,
        show_testimonial=True,
        testimonial_approved=True,
        show_gallery=True,
        show_video=True,
        media_approved=True,
        show_results=True,
        show_area=True,
        show_duration=True,
        show_status=True,
        show_documents=True,
    )
    body = (await client.get(f"/api/projects/{record['slug']}")).json()

    assert body["client"] == SECRET_CLIENT
    assert body["location"] == SECRET_ADDRESS
    assert body["mapUrl"] == "https://maps.example.com/approved-pin"
    assert body["quote"]["text"] == "They listened."
    assert body["status"] == "ongoing"
    assert body["area"] == "9,400 sq ft" and body["duration"] == "22 months"
    assert body["results"] and body["highlights"]
    assert body["video"] == "https://video.example.com/walkthrough"
    # Protected files and unsafe schemes are refused even when switched on.
    assert body["gallery"] == ["/media/public/a.jpg"]
    assert body["documents"] == [{"title": "Brochure", "url": "/media/public/brochure.pdf"}]
    # Internal records never leave, whatever is switched on.
    assert SECRET_REQUIREMENTS not in str(body) and SECRET_NOTE not in str(body)


async def test_private_details_are_not_searchable_or_filterable(client, auth):
    # Names unique to this test: another test approves its own client for display.
    await _create(
        client,
        auth,
        name="Search Leak House",
        client_name="Quillfeather Estates",
        location="14 Orchard Lane",
    )

    by_client = (await client.get("/api/projects", params={"q": "Quillfeather"})).json()
    assert by_client == []
    by_address = (await client.get("/api/projects", params={"q": "Orchard Lane"})).json()
    assert by_address == []
    site_search = (await client.get("/api/search", params={"q": "Quillfeather"})).json()
    assert site_search == []

    # A hidden status cannot be inferred by filtering on it.
    ongoing = (await client.get("/api/projects", params={"status": "ongoing"})).json()
    assert all(p["name"] != "Search Leak House" for p in ongoing)

    # The neighbourhood is public, so it is searchable.
    by_area = (await client.get("/api/projects", params={"q": "Gomti"})).json()
    assert any(p["name"] == "Search Leak House" for p in by_area)


async def test_hidden_area_does_not_count_towards_public_totals(client, auth):
    before = (await client.get("/api/meta/facets")).json()["projects"]["totalAreaK"]
    await _create(client, auth, name="Huge Private Estate", area_sqft=5_000_000)
    after = (await client.get("/api/meta/facets")).json()["projects"]["totalAreaK"]
    assert after == before


async def test_console_groups_the_form_and_validates_authorization(client, auth):
    schema = (await client.get("/api/admin/content-types/project", headers=auth)).json()
    assert "Public Visibility & Client Approval" in schema["groups"]
    fields = {f["name"]: f for f in schema["fields"]}
    assert fields["show_client_name"]["group"] == "Public Visibility & Client Approval"
    assert fields["requirements"]["audience"] == "internal"
    assert fields["client_authorization"]["control"] == "select"

    bad = await client.post(
        "/api/admin/content/project",
        json={"data": {**CONFIDENTIAL, "name": "Bad Auth", "client_authorization": "yes"}},
        headers=auth,
    )
    assert bad.status_code == 422


# ------------------------------------------------------------ image metadata
def _jpeg_with_exif(orientation: int) -> bytes:
    tiff = (
        b"II*\x00\x08\x00\x00\x00"
        + struct.pack("<H", 2)
        + struct.pack("<HHIHH", 0x0112, 3, 1, orientation, 0)
        + struct.pack("<HHII", 0x8825, 4, 1, 0)  # GPS IFD pointer
        + struct.pack("<I", 0)
        + b"GPS 26.8467N 80.9462E"
    )
    app1 = b"Exif\x00\x00" + tiff
    xmp = b"http://ns.adobe.com/xap/1.0/\x00<x:xmpmeta>Lucknow</x:xmpmeta>"
    jfif = b"JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"

    def segment(marker: int, payload: bytes) -> bytes:
        return b"\xff" + bytes([marker]) + struct.pack(">H", len(payload) + 2) + payload

    return (
        b"\xff\xd8"
        + segment(0xE0, jfif)
        + segment(0xE1, app1)
        + segment(0xE1, xmp)
        + segment(0xFE, b"Shot on a phone at the client's house")
        + segment(0xDB, b"\x00" * 65)
        + b"\xff\xda\x00\x08\x01\x01\x00\x00\x3f\x00"
        + b"\x12\x34\x56"
        + b"\xff\xd9"
    )


def test_jpeg_metadata_is_stripped_but_orientation_kept():
    original = _jpeg_with_exif(orientation=6)
    cleaned = strip_metadata(original, "image/jpeg")

    assert b"GPS 26.8467N" not in cleaned
    assert b"Lucknow" not in cleaned
    assert b"client's house" not in cleaned
    assert b"JFIF" in cleaned
    # Scan data is untouched.
    assert cleaned.endswith(b"\x12\x34\x56\xff\xd9")
    # Orientation 6 (rotate 90°) survives in a minimal EXIF block.
    assert b"Exif\x00\x00MM" in cleaned
    assert struct.pack(">HHIHH", 0x0112, 3, 1, 6, 0) in cleaned


def test_upright_jpeg_keeps_no_exif_at_all():
    cleaned = strip_metadata(_jpeg_with_exif(orientation=1), "image/jpeg")
    assert b"Exif" not in cleaned


def test_png_text_chunks_are_removed():
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + b"\x00\x00\x00\x00"

    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", b"\x00" * 13)
        + chunk(b"tEXt", b"Location\x00Ridge Road")
        + chunk(b"IDAT", b"pixels")
        + chunk(b"IEND", b"")
    )
    cleaned = strip_metadata(png, "image/png")
    assert b"Ridge Road" not in cleaned
    assert b"IDAT" in cleaned and b"pixels" in cleaned and b"IEND" in cleaned


def test_webp_exif_chunk_is_removed():
    def chunk(kind: bytes, data: bytes) -> bytes:
        return kind + struct.pack("<I", len(data)) + data + (b"\x00" if len(data) % 2 else b"")

    body = (
        chunk(b"VP8X", bytes([0x0C]) + b"\x00" * 9)
        + chunk(b"VP8 ", b"frame!")
        + chunk(b"EXIF", b"GPS here")
    )
    webp = b"RIFF" + struct.pack("<I", len(body) + 4) + b"WEBP" + body
    cleaned = strip_metadata(webp, "image/webp")
    assert b"GPS here" not in cleaned
    assert cleaned[20] & 0x08 == 0  # VP8X EXIF flag cleared
    assert struct.unpack("<I", cleaned[4:8])[0] == len(cleaned) - 8


def test_unparseable_files_are_returned_unchanged():
    junk = b"\xff\xd8not really a jpeg"
    assert strip_metadata(junk, "image/jpeg") == junk
    assert strip_metadata(b"<svg/>", "image/svg+xml") == b"<svg/>"


async def test_uploaded_public_image_is_served(client, auth):
    """The URL the upload returns must actually serve the file."""
    png = (
        b"\x89PNG\r\n\x1a\n"
        + struct.pack(">I", 13)
        + b"IHDR"
        + b"\x00" * 13
        + b"\x00\x00\x00\x00"
        + struct.pack(">I", 0)
        + b"IEND"
        + b"\xaeB`\x82"
    )
    uploaded = await client.post(
        "/api/admin/media", files={"file": ("served.png", png, "image/png")}, headers=auth
    )
    assert uploaded.status_code == 201, uploaded.text
    url = uploaded.json()["public_url"]
    served = await client.get(url)
    assert served.status_code == 200
    assert served.content.startswith(b"\x89PNG")


# ---------------------------------------------------------------- 3D models
def _glb(doc: dict, binary: bytes = b"\x00\x01\x02\x03") -> bytes:
    import json

    body = json.dumps(doc).encode()
    body += b" " * (-len(body) % 4)
    bin_chunk = struct.pack("<II", len(binary), 0x004E4942) + binary
    total = 12 + 8 + len(body) + len(bin_chunk)
    return (
        b"glTF"
        + struct.pack("<II", 2, total)
        + struct.pack("<II", len(body), 0x4E4F534A)
        + body
        + bin_chunk
    )


def test_glb_names_and_authorship_are_removed():
    import json

    original = _glb(
        {
            "asset": {
                "version": "2.0",
                "generator": "Blender 4.2 (C:/Users/sharma)",
                "copyright": "Sharma family",
            },
            "nodes": [
                {"name": "Sharma_master_bedroom", "mesh": 0, "extras": {"owner": "Mr Sharma"}}
            ],
            "meshes": [{"name": "Sharma house", "primitives": []}],
            "materials": [
                {"name": "wall", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1]}}
            ],
        }
    )
    cleaned = strip_metadata(original, "model/gltf-binary")
    assert b"Sharma" not in cleaned and b"sharma" not in cleaned
    length, _ = struct.unpack("<II", cleaned[12:20])
    doc = json.loads(cleaned[20 : 20 + length])
    assert doc["asset"] == {"version": "2.0"}
    assert doc["nodes"] == [{"mesh": 0}]
    assert doc["materials"][0]["pbrMetallicRoughness"]["baseColorFactor"] == [1, 1, 1, 1]
    assert struct.unpack("<I", cleaned[8:12])[0] == len(cleaned)
    assert cleaned.endswith(b"\x00\x01\x02\x03")  # geometry untouched


async def test_model_needs_its_own_approval(client, auth):
    record = await _create(
        client,
        auth,
        name="Model Approval House",
        model_url="/media/public/house.glb",
        model_poster_url="/media/public/house.webp",
        show_gallery=True,
        media_approved=True,
        show_model=True,
    )
    body = (await client.get(f"/api/projects/{record['slug']}")).json()
    # Photo approval is not model approval.
    assert body["model"] is None and body["hasModel"] is False

    await _patch(client, auth, record, model_approved=True)
    body = (await client.get(f"/api/projects/{record['slug']}")).json()
    assert body["model"] == "/media/public/house.glb"
    assert body["modelPoster"] == "/media/public/house.webp"
    card = next(p for p in (await client.get("/api/projects")).json() if p["id"] == record["slug"])
    assert card["hasModel"] is True


async def test_glb_upload_is_checked_and_cleaned(client, auth):
    model = _glb(
        {
            "asset": {"version": "2.0", "generator": "Exporter for client X"},
            "nodes": [{"name": "Client X lobby"}],
        }
    )
    uploaded = await client.post(
        "/api/admin/media",
        files={"file": ("house.glb", model, "application/octet-stream")},
        headers=auth,
    )
    assert uploaded.status_code == 201, uploaded.text
    assert uploaded.json()["kind"] == "model"
    served = await client.get(uploaded.json()["public_url"])
    assert served.status_code == 200
    assert b"Client X" not in served.content

    fake = await client.post(
        "/api/admin/media",
        files={"file": ("evil.glb", b"MZ not a model", "application/octet-stream")},
        headers=auth,
    )
    assert fake.status_code in (400, 409, 422)
