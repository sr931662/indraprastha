"""How complete a project record is, judged by what a good case study needs.

Used by the console to show progress on a project, to list incomplete records
as pending work, and to compute the "Quality First" achievement. It measures
substance, not volume: a field counts once it says something, and nothing is
gained by padding a record — which is the point of rewarding it.
"""

from __future__ import annotations

from typing import Any

# (key, label, test). Order is the order an editor would fix them in.
CHECKS: tuple[tuple[str, str], ...] = (
    ("name", "Project name"),
    ("excerpt", "Short description"),
    ("cover_url", "Cover image"),
    ("city", "City"),
    ("type", "Project type"),
    ("year", "Completion year"),
    ("overview", "Overview"),
    ("design", "Architecture or approach"),
    ("scope", "Scope of work"),
    ("gallery", "At least three gallery images"),
    ("public_highlights", "Project highlights"),
    ("public_location", "Public neighbourhood"),
)


def _filled(value: Any, minimum: int = 1) -> bool:
    if isinstance(value, str):
        return len(value.strip()) >= minimum
    if isinstance(value, (list, tuple)):
        return len([v for v in value if v]) >= minimum
    return value not in (None, 0, False)


def completeness(project: Any) -> dict[str, Any]:
    """Score 0–100 and the labels of what is missing."""
    tests = {
        "name": _filled(project.name),
        "excerpt": _filled(project.excerpt, 20),
        "cover_url": _filled(project.cover_url),
        "city": _filled(project.city),
        "type": _filled(project.type),
        "year": _filled(project.year),
        "overview": _filled(project.overview, 60),
        "design": _filled(project.architecture, 40) or _filled(project.approach, 40),
        "scope": _filled(project.scope),
        "gallery": _filled(project.gallery, 3),
        "public_highlights": _filled(project.public_highlights),
        "public_location": _filled(project.public_location),
    }
    missing = [label for key, label in CHECKS if not tests[key]]
    score = round(100 * (len(CHECKS) - len(missing)) / len(CHECKS))
    return {"score": score, "missing": missing}
