"""What of a project the public may see.

Publishing a project and disclosing everything in it are different decisions.
A published case study can still have a client who must not be named, a site
whose address must not be printed, or figures that are commercially private.

Every public path — the listing, the detail page, search, filters and the
facet totals — goes through this module, so the rules live in one place and a
hidden value is *removed from the payload*, never merely not drawn by the
browser. The admin console reads the same rules (`disclosure_report`) to show
an editor exactly what is public and why.

Defaults are closed. Each sensitive part needs its own switch, and the parts a
client must agree to (their name, their address, their words, the photographs
of their property) also need that agreement recorded. Ticking "featured" or
pressing Publish never stands in for either.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlsplit

from app.core.config import settings
from app.models.catalog import Project
from app.models.enums import ClientAuthorization


@dataclass(frozen=True)
class Rule:
    key: str
    label: str
    switch: str
    # (approval satisfied?, what is missing when it is not)
    approval: Callable[[Project], bool] | None = None
    approval_label: str | None = None


def _client_granted(p: Project) -> bool:
    return p.client_authorization == ClientAuthorization.GRANTED


RULES: tuple[Rule, ...] = (
    Rule(
        "client_name",
        "Client name",
        "show_client_name",
        _client_granted,
        "Client authorization must be 'granted'",
    ),
    Rule(
        "exact_location",
        "Exact location & map link",
        "show_exact_location",
        lambda p: bool(p.location_approved),
        "Location disclosure approval",
    ),
    Rule(
        "testimonial",
        "Client testimonial",
        "show_testimonial",
        lambda p: bool(p.testimonial_approved),
        "Testimonial approval",
    ),
    Rule(
        "gallery",
        "Project gallery",
        "show_gallery",
        lambda p: bool(p.media_approved),
        "Media publication approval",
    ),
    Rule(
        "video",
        "Video",
        "show_video",
        lambda p: bool(p.media_approved),
        "Media publication approval",
    ),
    Rule(
        "model",
        "3D model",
        "show_model",
        lambda p: bool(p.model_approved),
        "3D model publication approval",
    ),
    Rule("results", "Results & figures", "show_results"),
    Rule("area", "Project area", "show_area"),
    Rule("duration", "Project duration", "show_duration"),
    Rule("status", "Project status", "show_status"),
    Rule("documents", "Public documents", "show_documents"),
)

RULES_BY_KEY = {rule.key: rule for rule in RULES}


def can_show(project: Project, key: str) -> bool:
    rule = RULES_BY_KEY[key]
    if not getattr(project, rule.switch, False):
        return False
    return rule.approval(project) if rule.approval else True


def disclosure_report(project: Project) -> list[dict[str, Any]]:
    """For the console: each sensitive part, whether it is public, and why not."""
    report = []
    for rule in RULES:
        switched = bool(getattr(project, rule.switch, False))
        approved = rule.approval(project) if rule.approval else True
        if switched and approved:
            reason = "Public"
        elif not switched:
            reason = "Display switch is off"
        else:
            reason = f"Waiting for: {rule.approval_label}"
        report.append(
            {
                "key": rule.key,
                "label": rule.label,
                "switch": rule.switch,
                "switchOn": switched,
                "approvalRequired": rule.approval_label,
                "approved": approved,
                "public": switched and approved,
                "reason": reason,
            }
        )
    return report


# ------------------------------------------------------------------ URLs
def _protected_prefix() -> str:
    return f"{settings.media_url.rstrip('/')}/protected"


def safe_public_url(value: Any) -> str | None:
    """Return a URL only if it is safe to put on a public page.

    Refuses anything that is not plain http(s) or a site-relative path, and
    anything inside the protected media tree — that tree holds contracts and
    drawings and is reachable only through a download grant. A path typed into
    a gallery by mistake must not become a public link to it.
    """
    if not isinstance(value, str):
        return None
    url = value.strip()
    if not url:
        return None

    lowered = url.lower()
    if "/protected/" in lowered or lowered.startswith(_protected_prefix().lower()):
        return None

    if url.startswith("/") and not url.startswith("//"):
        return url

    parts = urlsplit(url)
    if parts.scheme in {"http", "https"} and parts.netloc:
        return url
    return None


def _safe_list(values: Any) -> list[str]:
    seen: list[str] = []
    for value in values or []:
        url = safe_public_url(value)
        if url and url not in seen:
            seen.append(url)
    return seen


def _safe_documents(values: Any) -> list[dict[str, str]]:
    documents = []
    for doc in values or []:
        if not isinstance(doc, dict):
            continue
        url = safe_public_url(doc.get("url"))
        title = str(doc.get("title") or "").strip()
        if url and title:
            documents.append({"title": title, "url": url})
    return documents


def _strings(values: Any) -> list[str]:
    return [str(v).strip() for v in (values or []) if isinstance(v, str) and v.strip()]


def _highlights(values: Any) -> list[dict[str, str]]:
    rows = []
    for item in values or []:
        if isinstance(item, dict) and item.get("value") and item.get("label"):
            rows.append({"value": str(item["value"]), "label": str(item["label"])})
    return rows


def _quote(value: Any) -> dict[str, str] | None:
    if isinstance(value, dict) and str(value.get("text") or "").strip():
        return {"text": str(value["text"]), "cite": str(value.get("cite") or "")}
    return None


# ------------------------------------------------------------ public views
def public_location(project: Project) -> str:
    """The place a visitor is told: the exact one only with approval."""
    if can_show(project, "exact_location") and project.location:
        return project.location
    return project.public_location or ""


def public_card(project: Project) -> dict[str, Any]:
    """Listing payload: only what a card may show."""
    return {
        "id": project.slug,
        "name": project.name,
        "client": project.client_name if can_show(project, "client_name") else "",
        "location": public_location(project),
        "city": project.city,
        "type": project.type,
        "year": project.year,
        "area": project.area if can_show(project, "area") else "",
        "duration": project.duration if can_show(project, "duration") else "",
        "servicesUsed": sorted(s.name for s in (project.services or [])),
        "featured": project.featured,
        "cover": safe_public_url(project.cover_url) or "",
        "excerpt": project.excerpt,
        "status": project.status if can_show(project, "status") else None,
        "scope": project.scope or "",
        "sectors": _strings(project.sectors),
        "sample": project.is_sample,
        "hasModel": bool(can_show(project, "model") and safe_public_url(project.model_url)),
    }


def public_detail(project: Project) -> dict[str, Any]:
    """Case-study payload. Internal fields are never read here at all:
    `requirements`, `approval_notes` and the approval record stay server-side."""
    results_on = can_show(project, "results")
    media_gallery = can_show(project, "gallery")
    cover = safe_public_url(project.cover_url)

    return {
        **public_card(project),
        "overview": project.overview,
        "challenge": project.challenge,
        "approach": project.approach,
        "architecture": project.architecture,
        "engineering": project.engineering,
        "execution": project.execution,
        "brief": project.public_brief or "",
        "publicHighlights": _strings(project.public_highlights),
        "results": project.results if results_on else "",
        "highlights": _highlights(project.highlights) if results_on else [],
        "gallery": [u for u in _safe_list(project.gallery) if u != cover] if media_gallery else [],
        "video": safe_public_url(project.video_url) if can_show(project, "video") else None,
        "model": safe_public_url(project.model_url) if can_show(project, "model") else None,
        "modelPoster": (
            safe_public_url(project.model_poster_url) if can_show(project, "model") else None
        ),
        "mapUrl": (
            safe_public_url(project.public_map_url)
            if can_show(project, "exact_location")
            else None
        ),
        "quote": _quote(project.quote) if can_show(project, "testimonial") else None,
        "documents": (
            _safe_documents(project.documents) if can_show(project, "documents") else []
        ),
    }
