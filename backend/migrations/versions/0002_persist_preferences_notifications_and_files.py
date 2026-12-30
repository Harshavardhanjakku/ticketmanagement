"""Persist user preferences, notifications, and attachment bytes.

Revision ID: 0002_persist_user_data
Revises: 0001_initial_schema
"""

from alembic import op
import sqlalchemy as sa

revision = "0002_persist_user_data"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("attachments", sa.Column("file_data", sa.LargeBinary(), nullable=True))

    op.create_table(
        "user_preferences",
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("theme", sa.String(length=10), nullable=False),
        sa.Column("compact_tables", sa.Boolean(), nullable=False),
        sa.Column("default_page_size", sa.Integer(), nullable=False),
        sa.Column("email_on_assignment", sa.Boolean(), nullable=False),
        sa.Column("email_on_status_change", sa.Boolean(), nullable=False),
        sa.Column("email_on_comment", sa.Boolean(), nullable=False),
        sa.Column("critical_alerts", sa.Boolean(), nullable=False),
        sa.Column("weekly_digest", sa.Boolean(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id"),
    )

    notification_type = sa.Enum(
        "INFO", "STATUS", "COMMENT", "ASSIGNMENT", "ALERT",
        name="notification_type", native_enum=False,
    )
    op.create_table(
        "notifications",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("ticket_id", sa.String(length=36), nullable=True),
        sa.Column("title", sa.String(length=180), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("type", notification_type, nullable=False),
        sa.Column("is_read", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["ticket_id"], ["tickets.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_notifications_user_id", "notifications", ["user_id"], unique=False)
    op.create_index("ix_notifications_ticket_id", "notifications", ["ticket_id"], unique=False)
    op.create_index("ix_notifications_is_read", "notifications", ["is_read"], unique=False)


def downgrade():
    op.drop_table("notifications")
    op.drop_table("user_preferences")
    op.drop_column("attachments", "file_data")
