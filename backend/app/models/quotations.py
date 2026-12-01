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
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class Quotation(Base):
    __tablename__ = "quotations"
    __table_args__ = (
        CheckConstraint(
            "status IN ('draft', 'sent')",
            name="ck_silver_quotations_status",
        ),
        PrimaryKeyConstraint("id", name="pk_silver_quotations"),
        UniqueConstraint("quote_no", name="uq_silver_quotations_quote_no"),
        Index(
            "ix_silver_quotations_creator_created",
            "created_by_user_id",
            "created_at",
        ),
        Index("ix_silver_quotations_customer_phone", "customer_phone"),
        {"schema": "silver"},
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    quote_no: Mapped[str] = mapped_column(String(32), nullable=False)
    employee_id: Mapped[str | None] = mapped_column(
        String(64),
        ForeignKey(
            "silver.employees.id",
            name="fk_silver_quotations_employee_id_silver_employees",
            ondelete="RESTRICT",
        ),
        nullable=True,
    )
    created_by_user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(
            "silver.users.id",
            name="fk_silver_quotations_created_by_user_id_silver_users",
            ondelete="RESTRICT",
        ),
        nullable=False,
    )
    customer_name: Mapped[str] = mapped_column(String(160), nullable=False)
    customer_phone: Mapped[str] = mapped_column(String(32), nullable=False)
    customer_email: Mapped[str | None] = mapped_column(String(254), nullable=True)
    pickup_address: Mapped[str] = mapped_column(Text, nullable=False)
    drop_address: Mapped[str] = mapped_column(Text, nullable=False)
    moving_date: Mapped[date] = mapped_column(Date, nullable=False)
    service_type: Mapped[str] = mapped_column(String(32), nullable=False)
    house_size: Mapped[str] = mapped_column(String(32), nullable=False)
    pickup_floor: Mapped[str] = mapped_column(String(32), nullable=False)
    pickup_lift: Mapped[bool] = mapped_column(nullable=False)
    delivery_floor: Mapped[str] = mapped_column(String(32), nullable=False)
    delivery_lift: Mapped[bool] = mapped_column(nullable=False)
    distance_km: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    discount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    gst_percent: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    advance: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    notes: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("''"))
    status: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        server_default=text("'draft'"),
    )
    details: Mapped[dict] = mapped_column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))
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
    items: Mapped[list["QuotationItem"]] = relationship(
        back_populates="quotation",
        cascade="all, delete-orphan",
        order_by="QuotationItem.id",
    )


class QuotationItem(Base):
    __tablename__ = "quotation_items"
    __table_args__ = (
        CheckConstraint("qty > 0", name="ck_silver_quotation_items_qty_positive"),
        CheckConstraint("rate >= 0", name="ck_silver_quotation_items_rate_nonnegative"),
        CheckConstraint("amount >= 0", name="ck_silver_quotation_items_amount_nonnegative"),
        PrimaryKeyConstraint("id", name="pk_silver_quotation_items"),
        Index("ix_silver_quotation_items_quotation_id", "quotation_id"),
        {"schema": "silver"},
    )

    id: Mapped[int] = mapped_column(
        BigInteger,
        Identity(),
        primary_key=True,
    )
    quotation_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(
            "silver.quotations.id",
            name="fk_silver_quotation_items_quotation_id_silver_quotations",
            ondelete="CASCADE",
        ),
        nullable=False,
    )
    description: Mapped[str] = mapped_column(String(240), nullable=False)
    qty: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    rate: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    quotation: Mapped[Quotation] = relationship(back_populates="items")
