"""project 3d models

An interactive 3D model per project, with its own display switch and its own
approval. Both default to off, so no existing project shows a model until a
model is uploaded, switched on, and the client's agreement recorded.

Revision ID: 4e8a1c7b2f90
Revises: 9b3f4c2a7d11
Created: 2026-12-29 01:00:00
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "4e8a1c7b2f90"
down_revision: str | None = "9b3f4c2a7d11"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("projects") as batch:
        batch.add_column(sa.Column("model_url", sa.String(600), nullable=True))
        batch.add_column(sa.Column("model_poster_url", sa.String(600), nullable=True))
        batch.add_column(
            sa.Column("show_model", sa.Boolean(), nullable=False, server_default=sa.false())
        )
        batch.add_column(
            sa.Column("model_approved", sa.Boolean(), nullable=False, server_default=sa.false())
        )


def downgrade() -> None:
    with op.batch_alter_table("projects") as batch:
        for name in ("model_approved", "show_model", "model_poster_url", "model_url"):
            batch.drop_column(name)
