from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import get_db
from app.models.billing import Invoice, InvoiceItem, PaymentReceipt
from app.models.quotations import Quotation
from app.models.silver import User
from app.schemas.billing import (
    InvoiceInput,
    InvoiceResponse,
    PaymentReceiptInput,
    PaymentReceiptResponse,
)
from app.security import AuthenticatedUser
from app.services.billing import calculate_invoice


router = APIRouter(tags=["billing"])
ACCESS_ROLES = {"employee", "manager", "admin"}


def _ensure_access(user: User) -> None:
    if user.role not in ACCESS_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account cannot access billing documents.",
        )


def _next_number(db: Session, number_column, prefix: str) -> str:
    numbers = db.scalars(
        select(number_column).where(number_column.like(f"{prefix}%"))
    ).all()
    highest = 0
    for number in numbers:
        try:
            highest = max(highest, int(number.rsplit("-", 1)[-1]))
        except ValueError:
            continue
    return f"{prefix}{highest + 1:04d}"


def _locked_number(db: Session, number_column, prefix: str) -> str:
    db.execute(
        text("SELECT pg_advisory_xact_lock(hashtext(:document_year))"),
        {"document_year": f"cpm-document-{prefix}"},
    )
    return _next_number(db, number_column, prefix)


def _accessible_quotation(db: Session, quotation_id: int, user: User) -> Quotation:
    quotation = db.get(Quotation, quotation_id)
    if quotation is None or (
        user.role == "employee" and quotation.created_by_user_id != user.id
    ):
        raise HTTPException(status_code=404, detail="Quotation not found.")
    return quotation


def _accessible_invoice(db: Session, invoice_id: int, user: User) -> Invoice:
    invoice = db.get(Invoice, invoice_id)
    if invoice is None or (
        user.role == "employee" and invoice.created_by_user_id != user.id
    ):
        raise HTTPException(status_code=404, detail="Invoice not found.")
    return invoice


def _lock_accessible_invoice(db: Session, invoice_id: int, user: User) -> Invoice:
    invoice = db.scalar(
        select(Invoice).where(Invoice.id == invoice_id).with_for_update()
    )
    if invoice is None or (
        user.role == "employee" and invoice.created_by_user_id != user.id
    ):
        raise HTTPException(status_code=404, detail="Invoice not found.")
    return invoice


def _load_invoice_items(db: Session, invoice: Invoice) -> None:
    invoice.items = list(
        db.scalars(
            select(InvoiceItem)
            .where(InvoiceItem.invoice_id == invoice.id)
            .order_by(InvoiceItem.id)
        ).all()
    )


def _invoice_paid_amount(db: Session, invoice_id: int) -> Decimal:
    return db.scalar(
        select(func.coalesce(func.sum(PaymentReceipt.amount), 0)).where(
            PaymentReceipt.invoice_id == invoice_id
        )
    ) or Decimal("0")


def _invoice_response(db: Session, invoice: Invoice) -> InvoiceResponse:
    _load_invoice_items(db, invoice)
    paid = _invoice_paid_amount(db, invoice.id)
    return InvoiceResponse(
        id=invoice.id,
        invoiceNo=invoice.invoice_no,
        quotationId=invoice.quotation_id,
        createdByUserId=invoice.created_by_user_id,
        customerName=invoice.customer_name,
        customerPhone=invoice.customer_phone,
        customerEmail=invoice.customer_email,
        billingAddress=invoice.billing_address,
        invoiceDate=invoice.invoice_date,
        dueDate=invoice.due_date,
        subtotal=invoice.subtotal,
        discount=invoice.discount,
        gstPercent=invoice.gst_percent,
        gstAmount=invoice.gst_amount,
        total=invoice.total,
        paidAmount=paid,
        balance=max(Decimal("0"), invoice.total - paid),
        status=invoice.status,
        notes=invoice.notes,
        items=invoice.items,
        createdAt=invoice.created_at,
        updatedAt=invoice.updated_at,
    )


def _apply_invoice(
    invoice: Invoice,
    payload: InvoiceInput,
    calculations: dict,
) -> None:
    invoice.quotation_id = payload.quotation_id
    invoice.customer_name = payload.customer_name
    invoice.customer_phone = payload.customer_phone
    invoice.customer_email = payload.customer_email or None
    invoice.billing_address = payload.billing_address
    invoice.invoice_date = payload.invoice_date
    invoice.due_date = payload.due_date
    invoice.subtotal = calculations["subtotal"]
    invoice.discount = calculations["discount"]
    invoice.gst_percent = payload.gst_percent
    invoice.gst_amount = calculations["gst"]
    invoice.total = calculations["total"]
    invoice.notes = payload.notes
    invoice.status = payload.status


def _invoice_item_models(calculations: dict) -> list[InvoiceItem]:
    return [
        InvoiceItem(
            description=item["description"],
            qty=item["qty"],
            rate=item["rate"],
            amount=item["amount"],
        )
        for item in calculations["items"]
    ]


def _receipt_response(db: Session, receipt: PaymentReceipt) -> PaymentReceiptResponse:
    invoice = db.get(Invoice, receipt.invoice_id) if receipt.invoice_id else None
    return PaymentReceiptResponse(
        id=receipt.id,
        receiptNo=receipt.receipt_no,
        invoiceId=receipt.invoice_id,
        invoiceNo=invoice.invoice_no if invoice else None,
        createdByUserId=receipt.created_by_user_id,
        customerName=receipt.customer_name,
        customerPhone=receipt.customer_phone,
        customerEmail=receipt.customer_email,
        amount=receipt.amount,
        paymentDate=receipt.payment_date,
        paymentMethod=receipt.payment_method,
        transactionReference=receipt.transaction_reference,
        notes=receipt.notes,
        createdAt=receipt.created_at,
    )


def _number_prefix(kind: str) -> str:
    return f"{kind}-{datetime.now(timezone.utc).year}-"


def _apply_date_filters(statement, model, from_date: date | None, to_date: date | None):
    if from_date:
        statement = statement.where(
            model.created_at >= datetime.combine(from_date, time.min, timezone.utc)
        )
    if to_date:
        statement = statement.where(
            model.created_at
            < datetime.combine(to_date + timedelta(days=1), time.min, timezone.utc)
        )
    return statement


@router.get("/api/invoices/next-number")
def next_invoice_number(
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    _ensure_access(user)
    return {
        "invoiceNo": _next_number(
            db,
            Invoice.invoice_no,
            _number_prefix("INV"),
        )
    }


@router.get("/api/invoices", response_model=list[InvoiceResponse])
def list_invoices(
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
    search: str | None = Query(default=None, max_length=160),
    from_date: date | None = Query(default=None, alias="from"),
    to_date: date | None = Query(default=None, alias="to"),
) -> list[InvoiceResponse]:
    _ensure_access(user)
    statement = select(Invoice).order_by(Invoice.created_at.desc())
    if user.role == "employee":
        statement = statement.where(Invoice.created_by_user_id == user.id)
    if search:
        pattern = f"%{search.strip()}%"
        statement = statement.where(
            Invoice.customer_name.ilike(pattern)
            | Invoice.customer_phone.ilike(pattern)
            | Invoice.invoice_no.ilike(pattern)
        )
    statement = _apply_date_filters(statement, Invoice, from_date, to_date)
    return [_invoice_response(db, invoice) for invoice in db.scalars(statement.limit(500))]


@router.post(
    "/api/invoices",
    response_model=InvoiceResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_invoice(
    payload: InvoiceInput,
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceResponse:
    _ensure_access(user)
    if user.role == "employee" and not user.employee_id:
        raise HTTPException(
            status_code=403,
            detail="Your employee login must be linked to an employee record.",
        )
    if payload.quotation_id:
        _accessible_quotation(db, payload.quotation_id, user)
    calculations = calculate_invoice(payload)
    invoice = Invoice(invoice_no="")
    try:
        invoice.invoice_no = _locked_number(
            db,
            Invoice.invoice_no,
            _number_prefix("INV"),
        )
        invoice.created_by_user_id = user.id
        _apply_invoice(invoice, payload, calculations)
        db.add(invoice)
        db.flush()
        invoice.items = _invoice_item_models(calculations)
        db.commit()
        db.refresh(invoice)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="The invoice number already exists. Retry the save.",
        ) from exc
    return _invoice_response(db, invoice)


@router.get("/api/invoices/{invoice_id}", response_model=InvoiceResponse)
def get_invoice(
    invoice_id: int,
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceResponse:
    _ensure_access(user)
    return _invoice_response(db, _accessible_invoice(db, invoice_id, user))


@router.put("/api/invoices/{invoice_id}", response_model=InvoiceResponse)
def update_invoice(
    invoice_id: int,
    payload: InvoiceInput,
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceResponse:
    _ensure_access(user)
    invoice = _lock_accessible_invoice(db, invoice_id, user)
    if payload.quotation_id:
        _accessible_quotation(db, payload.quotation_id, user)
    calculations = calculate_invoice(payload)
    if calculations["total"] < _invoice_paid_amount(db, invoice.id):
        raise HTTPException(
            status_code=409,
            detail="Invoice total cannot be lower than payments already recorded.",
        )
    _apply_invoice(invoice, payload, calculations)
    invoice.items.clear()
    invoice.items.extend(_invoice_item_models(calculations))
    db.commit()
    db.refresh(invoice)
    return _invoice_response(db, invoice)


@router.delete("/api/invoices/{invoice_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_invoice(
    invoice_id: int,
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    _ensure_access(user)
    invoice = _lock_accessible_invoice(db, invoice_id, user)
    if _invoice_paid_amount(db, invoice.id) > 0:
        raise HTTPException(
            status_code=409,
            detail="An invoice with recorded payments cannot be deleted.",
        )
    db.delete(invoice)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/api/receipts/next-number")
def next_receipt_number(
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    _ensure_access(user)
    return {
        "receiptNo": _next_number(
            db,
            PaymentReceipt.receipt_no,
            _number_prefix("RCT"),
        )
    }


@router.get("/api/receipts", response_model=list[PaymentReceiptResponse])
def list_receipts(
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
    search: str | None = Query(default=None, max_length=160),
    from_date: date | None = Query(default=None, alias="from"),
    to_date: date | None = Query(default=None, alias="to"),
) -> list[PaymentReceiptResponse]:
    _ensure_access(user)
    statement = select(PaymentReceipt).order_by(PaymentReceipt.created_at.desc())
    if user.role == "employee":
        statement = statement.where(PaymentReceipt.created_by_user_id == user.id)
    if search:
        pattern = f"%{search.strip()}%"
        statement = statement.where(
            PaymentReceipt.customer_name.ilike(pattern)
            | PaymentReceipt.customer_phone.ilike(pattern)
            | PaymentReceipt.receipt_no.ilike(pattern)
        )
    statement = _apply_date_filters(statement, PaymentReceipt, from_date, to_date)
    return [_receipt_response(db, receipt) for receipt in db.scalars(statement.limit(500))]


@router.post(
    "/api/receipts",
    response_model=PaymentReceiptResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_receipt(
    payload: PaymentReceiptInput,
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> PaymentReceiptResponse:
    _ensure_access(user)
    if user.role == "employee" and not user.employee_id:
        raise HTTPException(
            status_code=403,
            detail="Your employee login must be linked to an employee record.",
        )
    invoice = (
        _lock_accessible_invoice(db, payload.invoice_id, user)
        if payload.invoice_id
        else None
    )
    if invoice:
        already_paid = _invoice_paid_amount(db, invoice.id)
        if payload.amount > invoice.total - already_paid:
            raise HTTPException(
                status_code=422,
                detail="Payment exceeds the invoice's outstanding balance.",
            )
    receipt = PaymentReceipt(
        receipt_no="",
        invoice_id=invoice.id if invoice else None,
        created_by_user_id=user.id,
        customer_name=invoice.customer_name if invoice else payload.customer_name,
        customer_phone=invoice.customer_phone if invoice else payload.customer_phone,
        customer_email=invoice.customer_email if invoice else payload.customer_email,
        amount=payload.amount,
        payment_date=payload.payment_date,
        payment_method=payload.payment_method,
        transaction_reference=payload.transaction_reference,
        notes=payload.notes,
    )
    try:
        receipt.receipt_no = _locked_number(
            db,
            PaymentReceipt.receipt_no,
            _number_prefix("RCT"),
        )
        db.add(receipt)
        db.commit()
        db.refresh(receipt)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="The receipt number already exists. Retry the save.",
        ) from exc
    return _receipt_response(db, receipt)


@router.get("/api/receipts/{receipt_id}", response_model=PaymentReceiptResponse)
def get_receipt(
    receipt_id: int,
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> PaymentReceiptResponse:
    _ensure_access(user)
    receipt = db.get(PaymentReceipt, receipt_id)
    if receipt is None or (
        user.role == "employee" and receipt.created_by_user_id != user.id
    ):
        raise HTTPException(status_code=404, detail="Payment receipt not found.")
    return _receipt_response(db, receipt)
