"""Add invoices and payment receipt records."""

from alembic import op
import sqlalchemy as sa


revision = "0007_billing_documents"
down_revision = "0006_quotations"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "invoices",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("invoice_no", sa.String(length=32), nullable=False),
        sa.Column("quotation_id", sa.BigInteger(), nullable=True),
        sa.Column("created_by_user_id", sa.BigInteger(), nullable=False),
        sa.Column("customer_name", sa.String(length=160), nullable=False),
        sa.Column("customer_phone", sa.String(length=32), nullable=False),
        sa.Column("customer_email", sa.String(length=254), nullable=True),
        sa.Column("billing_address", sa.Text(), nullable=False),
        sa.Column("invoice_date", sa.Date(), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("subtotal", sa.Numeric(12, 2), nullable=False),
        sa.Column("discount", sa.Numeric(12, 2), nullable=False),
        sa.Column("gst_percent", sa.Numeric(5, 2), nullable=False),
        sa.Column("gst_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("total", sa.Numeric(12, 2), nullable=False),
        sa.Column("notes", sa.Text(), server_default="", nullable=False),
        sa.Column("status", sa.String(length=16), server_default="draft", nullable=False),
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
            "status IN ('draft', 'issued')",
            name="ck_silver_invoices_status",
        ),
        sa.ForeignKeyConstraint(
            ["quotation_id"],
            ["silver.quotations.id"],
            name="fk_silver_invoices_quotation_id_silver_quotations",
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["created_by_user_id"],
            ["silver.users.id"],
            name="fk_silver_invoices_created_by_user_id_silver_users",
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_silver_invoices"),
        sa.UniqueConstraint("invoice_no", name="uq_silver_invoices_invoice_no"),
        schema="silver",
    )
    op.create_index(
        "ix_silver_invoices_creator_created",
        "invoices",
        ["created_by_user_id", "created_at"],
        schema="silver",
    )
    op.create_index(
        "ix_silver_invoices_customer_phone",
        "invoices",
        ["customer_phone"],
        schema="silver",
    )
    op.create_table(
        "invoice_items",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("invoice_id", sa.BigInteger(), nullable=False),
        sa.Column("description", sa.String(length=240), nullable=False),
        sa.Column("qty", sa.Numeric(10, 2), nullable=False),
        sa.Column("rate", sa.Numeric(12, 2), nullable=False),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.CheckConstraint("qty > 0", name="ck_silver_invoice_items_qty_positive"),
        sa.CheckConstraint("rate >= 0", name="ck_silver_invoice_items_rate_nonnegative"),
        sa.CheckConstraint(
            "amount >= 0",
            name="ck_silver_invoice_items_amount_nonnegative",
        ),
        sa.ForeignKeyConstraint(
            ["invoice_id"],
            ["silver.invoices.id"],
            name="fk_silver_invoice_items_invoice_id_silver_invoices",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_silver_invoice_items"),
        schema="silver",
    )
    op.create_index(
        "ix_silver_invoice_items_invoice_id",
        "invoice_items",
        ["invoice_id"],
        schema="silver",
    )
    op.create_table(
        "payment_receipts",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("receipt_no", sa.String(length=32), nullable=False),
        sa.Column("invoice_id", sa.BigInteger(), nullable=True),
        sa.Column("created_by_user_id", sa.BigInteger(), nullable=False),
        sa.Column("customer_name", sa.String(length=160), nullable=False),
        sa.Column("customer_phone", sa.String(length=32), nullable=False),
        sa.Column("customer_email", sa.String(length=254), nullable=True),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("payment_date", sa.Date(), nullable=False),
        sa.Column("payment_method", sa.String(length=24), nullable=False),
        sa.Column(
            "transaction_reference",
            sa.String(length=120),
            server_default="",
            nullable=False,
        ),
        sa.Column("notes", sa.Text(), server_default="", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "amount > 0",
            name="ck_silver_payment_receipts_amount_positive",
        ),
        sa.CheckConstraint(
            "payment_method IN ('cash', 'bank_transfer', 'upi', 'card', 'cheque', 'other')",
            name="ck_silver_payment_receipts_method",
        ),
        sa.ForeignKeyConstraint(
            ["invoice_id"],
            ["silver.invoices.id"],
            name="fk_silver_payment_receipts_invoice_id_silver_invoices",
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["created_by_user_id"],
            ["silver.users.id"],
            name="fk_silver_payment_receipts_created_by_user_id_silver_users",
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_silver_payment_receipts"),
        sa.UniqueConstraint(
            "receipt_no",
            name="uq_silver_payment_receipts_receipt_no",
        ),
        schema="silver",
    )
    op.create_index(
        "ix_silver_payment_receipts_creator_created",
        "payment_receipts",
        ["created_by_user_id", "created_at"],
        schema="silver",
    )
    op.create_index(
        "ix_silver_payment_receipts_customer_phone",
        "payment_receipts",
        ["customer_phone"],
        schema="silver",
    )
    op.create_index(
        "ix_silver_payment_receipts_invoice_id",
        "payment_receipts",
        ["invoice_id"],
        schema="silver",
    )


def downgrade() -> None:
    op.drop_index(
        "ix_silver_payment_receipts_invoice_id",
        table_name="payment_receipts",
        schema="silver",
    )
    op.drop_index(
        "ix_silver_payment_receipts_customer_phone",
        table_name="payment_receipts",
        schema="silver",
    )
    op.drop_index(
        "ix_silver_payment_receipts_creator_created",
        table_name="payment_receipts",
        schema="silver",
    )
    op.drop_table("payment_receipts", schema="silver")
    op.drop_index(
        "ix_silver_invoice_items_invoice_id",
        table_name="invoice_items",
        schema="silver",
    )
    op.drop_table("invoice_items", schema="silver")
    op.drop_index(
        "ix_silver_invoices_customer_phone",
        table_name="invoices",
        schema="silver",
    )
    op.drop_index(
        "ix_silver_invoices_creator_created",
        table_name="invoices",
        schema="silver",
    )
    op.drop_table("invoices", schema="silver")
