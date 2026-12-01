"""Add employee quotations and their line items."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "0006_quotations"
down_revision = "0005_manager_push_sync"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "quotations",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("quote_no", sa.String(length=32), nullable=False),
        sa.Column("employee_id", sa.String(length=64), nullable=True),
        sa.Column("created_by_user_id", sa.BigInteger(), nullable=False),
        sa.Column("customer_name", sa.String(length=160), nullable=False),
        sa.Column("customer_phone", sa.String(length=32), nullable=False),
        sa.Column("customer_email", sa.String(length=254), nullable=True),
        sa.Column("pickup_address", sa.Text(), nullable=False),
        sa.Column("drop_address", sa.Text(), nullable=False),
        sa.Column("moving_date", sa.Date(), nullable=False),
        sa.Column("service_type", sa.String(length=32), nullable=False),
        sa.Column("house_size", sa.String(length=32), nullable=False),
        sa.Column("pickup_floor", sa.String(length=32), nullable=False),
        sa.Column("pickup_lift", sa.Boolean(), nullable=False),
        sa.Column("delivery_floor", sa.String(length=32), nullable=False),
        sa.Column("delivery_lift", sa.Boolean(), nullable=False),
        sa.Column("distance_km", sa.Numeric(10, 2), nullable=False),
        sa.Column("discount", sa.Numeric(12, 2), nullable=False),
        sa.Column("gst_percent", sa.Numeric(5, 2), nullable=False),
        sa.Column("subtotal", sa.Numeric(12, 2), nullable=False),
        sa.Column("total", sa.Numeric(12, 2), nullable=False),
        sa.Column("advance", sa.Numeric(12, 2), nullable=False),
        sa.Column("notes", sa.Text(), server_default="", nullable=False),
        sa.Column("status", sa.String(length=16), server_default="draft", nullable=False),
        sa.Column(
            "details",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('draft', 'sent')",
            name="ck_silver_quotations_status",
        ),
        sa.ForeignKeyConstraint(
            ["employee_id"],
            ["silver.employees.id"],
            name="fk_silver_quotations_employee_id_silver_employees",
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["created_by_user_id"],
            ["silver.users.id"],
            name="fk_silver_quotations_created_by_user_id_silver_users",
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_silver_quotations"),
        sa.UniqueConstraint("quote_no", name="uq_silver_quotations_quote_no"),
        schema="silver",
    )
    op.create_index(
        "ix_silver_quotations_creator_created",
        "quotations",
        ["created_by_user_id", "created_at"],
        schema="silver",
    )
    op.create_index(
        "ix_silver_quotations_customer_phone",
        "quotations",
        ["customer_phone"],
        schema="silver",
    )
    op.create_table(
        "quotation_items",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("quotation_id", sa.BigInteger(), nullable=False),
        sa.Column("description", sa.String(length=240), nullable=False),
        sa.Column("qty", sa.Numeric(10, 2), nullable=False),
        sa.Column("rate", sa.Numeric(12, 2), nullable=False),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.CheckConstraint("qty > 0", name="ck_silver_quotation_items_qty_positive"),
        sa.CheckConstraint(
            "rate >= 0",
            name="ck_silver_quotation_items_rate_nonnegative",
        ),
        sa.CheckConstraint(
            "amount >= 0",
            name="ck_silver_quotation_items_amount_nonnegative",
        ),
        sa.ForeignKeyConstraint(
            ["quotation_id"],
            ["silver.quotations.id"],
            name="fk_silver_quotation_items_quotation_id_silver_quotations",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_silver_quotation_items"),
        schema="silver",
    )
    op.create_index(
        "ix_silver_quotation_items_quotation_id",
        "quotation_items",
        ["quotation_id"],
        schema="silver",
    )


def downgrade() -> None:
    op.drop_index(
        "ix_silver_quotation_items_quotation_id",
        table_name="quotation_items",
        schema="silver",
    )
    op.drop_table("quotation_items", schema="silver")
    op.drop_index(
        "ix_silver_quotations_customer_phone",
        table_name="quotations",
        schema="silver",
    )
    op.drop_index(
        "ix_silver_quotations_creator_created",
        table_name="quotations",
        schema="silver",
    )
    op.drop_table("quotations", schema="silver")
