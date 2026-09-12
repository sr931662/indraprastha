"""Condition evaluation and safe string templating for workflows.

Deliberately *not* an expression language. Workflows are configured by operators
through a UI, so conditions are structured data (`{field, operator, value}`) and
templates only substitute values. Nothing here can execute arbitrary code —
`eval` on operator-supplied strings would be a remote code execution hole.
"""

from __future__ import annotations

import re
from typing import Any

from app.models.enums import ConditionOperator

_TEMPLATE_PATTERN = re.compile(r"\{\{\s*([a-zA-Z0-9_.\[\]]+)\s*\}\}")


def resolve_path(context: dict[str, Any], path: str) -> Any:
    """Walk a dotted path: `lead.budget_band`, `event.payload.score`, `items[0]`."""
    current: Any = context

    for raw_part in path.split("."):
        part = raw_part.strip()
        if not part:
            return None

        # Optional trailing index, e.g. `lines[0]`.
        index: int | None = None
        if part.endswith("]") and "[" in part:
            part, _, idx_text = part.partition("[")
            try:
                index = int(idx_text.rstrip("]"))
            except ValueError:
                return None

        current = (
            current.get(part) if isinstance(current, dict) else getattr(current, part, None)
        )

        if index is not None:
            if isinstance(current, list | tuple) and -len(current) <= index < len(current):
                current = current[index]
            else:
                return None

        if current is None:
            return None

    return current


def _coerce_pair(left: Any, right: Any) -> tuple[Any, Any]:
    """Make a numeric-looking string comparable with a number."""
    if isinstance(left, bool) or isinstance(right, bool):
        return left, right
    if isinstance(left, int | float) and isinstance(right, str):
        try:
            return left, float(right)
        except ValueError:
            return left, right
    if isinstance(right, int | float) and isinstance(left, str):
        try:
            return float(left), right
        except ValueError:
            return left, right
    return left, right


def evaluate_condition(condition: dict[str, Any], context: dict[str, Any]) -> bool:
    """Evaluate one `{field, operator, value}` clause."""
    field = condition.get("field")
    if not field:
        return True

    operator = condition.get("operator", ConditionOperator.EQ)
    expected = condition.get("value")
    actual = resolve_path(context, str(field))

    if operator == ConditionOperator.IS_SET:
        return actual is not None and actual != ""
    if operator == ConditionOperator.IS_EMPTY:
        return actual is None or actual == "" or actual == [] or actual == {}

    if operator == ConditionOperator.IN:
        return actual in expected if isinstance(expected, list | tuple) else False
    if operator == ConditionOperator.NOT_IN:
        return actual not in expected if isinstance(expected, list | tuple) else True

    if operator == ConditionOperator.CONTAINS:
        if actual is None:
            return False
        if isinstance(actual, list | tuple | set):
            return expected in actual
        return str(expected).lower() in str(actual).lower()

    if operator == ConditionOperator.EQ:
        left, right = _coerce_pair(actual, expected)
        return left == right
    if operator == ConditionOperator.NEQ:
        left, right = _coerce_pair(actual, expected)
        return left != right

    # Ordered comparisons: a missing value is never greater or less than anything.
    if actual is None or expected is None:
        return False

    left, right = _coerce_pair(actual, expected)
    try:
        if operator == ConditionOperator.GT:
            return left > right
        if operator == ConditionOperator.GTE:
            return left >= right
        if operator == ConditionOperator.LT:
            return left < right
        if operator == ConditionOperator.LTE:
            return left <= right
    except TypeError:
        # Comparing incomparable types is a configuration error, not a crash.
        return False

    return False


def evaluate_conditions(
    conditions: list[dict[str, Any]] | None,
    context: dict[str, Any],
    mode: str = "all",
) -> bool:
    """`all` = AND, `any` = OR. No conditions means always true."""
    if not conditions:
        return True

    results = (evaluate_condition(c, context) for c in conditions)
    return any(results) if mode == "any" else all(results)


def render_template(template: str, context: dict[str, Any]) -> str:
    """Substitute `{{ path }}` placeholders. Unknown paths render as empty."""
    if not template or "{{" not in template:
        return template

    def _replace(match: re.Match[str]) -> str:
        value = resolve_path(context, match.group(1))
        return "" if value is None else str(value)

    return _TEMPLATE_PATTERN.sub(_replace, template)


def render_config(config: Any, context: dict[str, Any]) -> Any:
    """Recursively render every string in an action's config."""
    if isinstance(config, str):
        return render_template(config, context)
    if isinstance(config, dict):
        return {key: render_config(value, context) for key, value in config.items()}
    if isinstance(config, list):
        return [render_config(item, context) for item in config]
    return config


def template_variables(template: str) -> list[str]:
    """Placeholders used by a template — powers the admin editor's hints."""
    return sorted(set(_TEMPLATE_PATTERN.findall(template or "")))
