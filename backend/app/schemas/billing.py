from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class InvoiceItemInput(BaseModel):
    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    description: str = Field(min_length=1, max_length=240)
    qty: Decimal = Field(gt=0, le=100000)
    rate: Decimal = Field(ge=0, le=1000000000)


class InvoiceInput(BaseModel):
    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    quotation_id: int | None = Field(default=None, alias="quotationId", gt=0)
    customer_name: str = Field(alias="customerName", min_length=1, max_length=160)
    customer_phone: str = Field(alias="customerPhone", min_length=7, max_length=32)
    customer_email: str | None = Field(
        default=None,
        alias="customerEmail",
        max_length=254,
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
    )
    billing_address: str = Field(alias="billingAddress", min_length=1, max_length=2000)
    invoice_date: date = Field(alias="invoiceDate")
    due_date: date | None = Field(default=None, alias="dueDate")
    discount: Decimal = Field(default=Decimal("0"), ge=0, le=1000000000)
    gst_percent: Decimal = Field(default=Decimal("0"), alias="gstPercent", ge=0, le=100)
    status: Literal["draft", "issued"] = "draft"
    notes: str = Field(default="", max_length=10000)
    items: list[InvoiceItemInput] = Field(min_length=1, max_length=200)

    @model_validator(mode="after")
    def validate_dates(self):
        if self.due_date and self.due_date < self.invoice_date:
            raise ValueError("Due date cannot be before invoice date.")
        return self


class InvoiceItemResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    description: str
    qty: Decimal
    rate: Decimal
    amount: Decimal


class InvoiceResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: int
    invoice_no: str = Field(alias="invoiceNo")
    quotation_id: int | None = Field(alias="quotationId")
    created_by_user_id: int = Field(alias="createdByUserId")
    customer_name: str = Field(alias="customerName")
    customer_phone: str = Field(alias="customerPhone")
    customer_email: str | None = Field(alias="customerEmail")
    billing_address: str = Field(alias="billingAddress")
    invoice_date: date = Field(alias="invoiceDate")
    due_date: date | None = Field(alias="dueDate")
    subtotal: Decimal
    discount: Decimal
    gst_percent: Decimal = Field(alias="gstPercent")
    gst_amount: Decimal = Field(alias="gstAmount")
    total: Decimal
    paid_amount: Decimal = Field(alias="paidAmount")
    balance: Decimal
    status: str
    notes: str
    items: list[InvoiceItemResponse]
    created_at: datetime = Field(alias="createdAt")
    updated_at: datetime = Field(alias="updatedAt")


class PaymentReceiptInput(BaseModel):
    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    invoice_id: int | None = Field(default=None, alias="invoiceId", gt=0)
    customer_name: str = Field(alias="customerName", min_length=1, max_length=160)
    customer_phone: str = Field(alias="customerPhone", min_length=7, max_length=32)
    customer_email: str | None = Field(
        default=None,
        alias="customerEmail",
        max_length=254,
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
    )
    amount: Decimal = Field(gt=0, le=1000000000)
    payment_date: date = Field(alias="paymentDate")
    payment_method: Literal[
        "cash",
        "bank_transfer",
        "upi",
        "card",
        "cheque",
        "other",
    ] = Field(alias="paymentMethod")
    transaction_reference: str = Field(
        default="",
        alias="transactionReference",
        max_length=120,
    )
    notes: str = Field(default="", max_length=5000)


class PaymentReceiptResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: int
    receipt_no: str = Field(alias="receiptNo")
    invoice_id: int | None = Field(alias="invoiceId")
    invoice_no: str | None = Field(alias="invoiceNo")
    created_by_user_id: int = Field(alias="createdByUserId")
    customer_name: str = Field(alias="customerName")
    customer_phone: str = Field(alias="customerPhone")
    customer_email: str | None = Field(alias="customerEmail")
    amount: Decimal
    payment_date: date = Field(alias="paymentDate")
    payment_method: str = Field(alias="paymentMethod")
    transaction_reference: str = Field(alias="transactionReference")
    notes: str
    created_at: datetime = Field(alias="createdAt")
