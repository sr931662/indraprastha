"""project disclosure controls

Separates publishing a project from disclosing what is in it: per-field display
switches, a client approval record, public-facing summaries, and an internal
requirements field.

Every new column has a server default that keeps existing rows *closed*: no
switch is on and no approval is recorded, so applying this migration reveals
nothing that was not already public. Nothing is dropped or renamed.

Revision ID: 9b3f4c2a7d11
Revises: 6d060d3ebc65
Created: 2026-12-15 12:00:00
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

import app.core.types
from alembic import op

revision: str = "9b3f4c2a7d11"
down_revision: str | None = "6d060d3ebc65"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

SWITCHES = (
    "show_client_name",
    "show_exact_location",
    "show_testimonial",
    "show_results",
    "show_duration",
    "show_area",
    "show_documents",
    "show_status",
    "show_video",
    "show_gallery",
    "media_approved",
    "testimonial_approved",
    "location_approved",
)


def upgrade() -> None:
    with op.batch_alter_table("projects") as batch:
        batch.add_column(
            sa.Column("public_location", sa.String(200), nullable=False, server_default=sa.text("''"))
        )
        batch.add_column(sa.Column("public_map_url", sa.String(600), nullable=True))
        batch.add_column(sa.Column("public_brief", sa.Text(), nullable=False, server_default=sa.text("''")))
        batch.add_column(
            sa.Column("public_highlights", app.core.types.JSONType(), nullable=True)
        )
        batch.add_column(sa.Column("results", sa.Text(), nullable=False, server_default=sa.text("''")))
        batch.add_column(sa.Column("requirements", sa.Text(), nullable=False, server_default=sa.text("''")))
        for name in SWITCHES:
            batch.add_column(
                sa.Column(name, sa.Boolean(), nullable=False, server_default=sa.false())
            )
        batch.add_column(
            sa.Column(
                "client_authorization", sa.String(20), nullable=False, server_default="none"
            )
        )
        batch.add_column(
            sa.Column("approval_notes", sa.Text(), nullable=False, server_default=sa.text("''"))
        )


def downgrade() -> None:
    with op.batch_alter_table("projects") as batch:
        for name in (
            "approval_notes",
            "client_authorization",
            *reversed(SWITCHES),
            "requirements",
            "results",
            "public_highlights",
            "public_brief",
            "public_map_url",
            "public_location",
        ):
            batch.drop_column(name)
