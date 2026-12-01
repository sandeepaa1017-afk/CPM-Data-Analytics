from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Numeric,
    PrimaryKeyConstraint,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class Invoice(Base):
    __tablename__ = "invoices"
    __table_args__ = (
        CheckConstraint(
            "status IN ('draft', 'issued')",
            name="ck_silver_invoices_status",
        ),
        PrimaryKeyConstraint("id", name="pk_silver_invoices"),
        UniqueConstraint("invoice_no", name="uq_silver_invoices_invoice_no"),
        Index("ix_silver_invoices_creator_created", "created_by_user_id", "created_at"),
        Index("ix_silver_invoices_customer_phone", "customer_phone"),
        {"schema": "silver"},
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    invoice_no: Mapped[str] = mapped_column(String(32), nullable=False)
    quotation_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey(
            "silver.quotations.id",
            name="fk_silver_invoices_quotation_id_silver_quotations",
            ondelete="SET NULL",
        ),
        nullable=True,
    )
    created_by_user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(
            "silver.users.id",
            name="fk_silver_invoices_created_by_user_id_silver_users",
            ondelete="RESTRICT",
        ),
        nullable=False,
    )
    customer_name: Mapped[str] = mapped_column(String(160), nullable=False)
    customer_phone: Mapped[str] = mapped_column(String(32), nullable=False)
    customer_email: Mapped[str | None] = mapped_column(String(254), nullable=True)
    billing_address: Mapped[str] = mapped_column(Text, nullable=False)
    invoice_date: Mapped[date] = mapped_column(Date, nullable=False)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    discount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    gst_percent: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    gst_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    notes: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("''"))
    status: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        server_default=text("'draft'"),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=text("now()"),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=text("now()"),
        onupdate=func.now(),
    )
    items: Mapped[list["InvoiceItem"]] = relationship(
        back_populates="invoice",
        cascade="all, delete-orphan",
        order_by="InvoiceItem.id",
    )


class InvoiceItem(Base):
    __tablename__ = "invoice_items"
    __table_args__ = (
        CheckConstraint("qty > 0", name="ck_silver_invoice_items_qty_positive"),
        CheckConstraint("rate >= 0", name="ck_silver_invoice_items_rate_nonnegative"),
        CheckConstraint("amount >= 0", name="ck_silver_invoice_items_amount_nonnegative"),
        PrimaryKeyConstraint("id", name="pk_silver_invoice_items"),
        Index("ix_silver_invoice_items_invoice_id", "invoice_id"),
        {"schema": "silver"},
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    invoice_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(
            "silver.invoices.id",
            name="fk_silver_invoice_items_invoice_id_silver_invoices",
            ondelete="CASCADE",
        ),
        nullable=False,
    )
    description: Mapped[str] = mapped_column(String(240), nullable=False)
    qty: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    rate: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    invoice: Mapped[Invoice] = relationship(back_populates="items")


class PaymentReceipt(Base):
    __tablename__ = "payment_receipts"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_silver_payment_receipts_amount_positive"),
        CheckConstraint(
            "payment_method IN ('cash', 'bank_transfer', 'upi', 'card', 'cheque', 'other')",
            name="ck_silver_payment_receipts_method",
        ),
        PrimaryKeyConstraint("id", name="pk_silver_payment_receipts"),
        UniqueConstraint("receipt_no", name="uq_silver_payment_receipts_receipt_no"),
        Index(
            "ix_silver_payment_receipts_creator_created",
            "created_by_user_id",
            "created_at",
        ),
        Index("ix_silver_payment_receipts_customer_phone", "customer_phone"),
        Index("ix_silver_payment_receipts_invoice_id", "invoice_id"),
        {"schema": "silver"},
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    receipt_no: Mapped[str] = mapped_column(String(32), nullable=False)
    invoice_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey(
            "silver.invoices.id",
            name="fk_silver_payment_receipts_invoice_id_silver_invoices",
            ondelete="RESTRICT",
        ),
        nullable=True,
    )
    created_by_user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(
            "silver.users.id",
            name="fk_silver_payment_receipts_created_by_user_id_silver_users",
            ondelete="RESTRICT",
        ),
        nullable=False,
    )
    customer_name: Mapped[str] = mapped_column(String(160), nullable=False)
    customer_phone: Mapped[str] = mapped_column(String(32), nullable=False)
    customer_email: Mapped[str | None] = mapped_column(String(254), nullable=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    payment_date: Mapped[date] = mapped_column(Date, nullable=False)
    payment_method: Mapped[str] = mapped_column(String(24), nullable=False)
    transaction_reference: Mapped[str] = mapped_column(
        String(120),
        nullable=False,
        server_default=text("''"),
    )
    notes: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("''"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=text("now()"),
    )
