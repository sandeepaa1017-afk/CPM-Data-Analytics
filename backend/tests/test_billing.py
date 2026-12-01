from decimal import Decimal

import pytest
from fastapi import HTTPException

from app.schemas.billing import InvoiceInput, PaymentReceiptInput
from app.services.billing import calculate_invoice


def invoice_payload(**overrides):
    payload = {
        "customerName": "Test Customer",
        "customerPhone": "9876543210",
        "billingAddress": "Chennai",
        "invoiceDate": "2026-12-01",
        "dueDate": "2026-12-10",
        "discount": 100,
        "gstPercent": 18,
        "items": [
            {"description": "Transport", "qty": 2, "rate": 1000},
            {"description": "Packing", "qty": 1, "rate": 500},
        ],
    }
    payload.update(overrides)
    return InvoiceInput.model_validate(payload)


def test_invoice_totals_are_calculated_from_line_items():
    result = calculate_invoice(invoice_payload())

    assert result["subtotal"] == Decimal("2500.00")
    assert result["discount"] == Decimal("100.00")
    assert result["gst"] == Decimal("432.00")
    assert result["total"] == Decimal("2832.00")
    assert result["items"][0]["amount"] == Decimal("2000.00")


def test_invoice_rejects_discount_larger_than_subtotal():
    with pytest.raises(HTTPException) as error:
        calculate_invoice(invoice_payload(discount=2501))

    assert error.value.status_code == 422


def test_invoice_due_date_cannot_precede_invoice_date():
    with pytest.raises(ValueError, match="Due date cannot be before invoice date"):
        invoice_payload(dueDate="2026-11-30")


def test_payment_receipt_can_be_standalone_or_linked():
    shared = {
        "customerName": "Test Customer",
        "customerPhone": "9876543210",
        "amount": 500,
        "paymentDate": "2026-12-01",
        "paymentMethod": "upi",
    }

    assert PaymentReceiptInput.model_validate(shared).invoice_id is None
    assert PaymentReceiptInput.model_validate(
        {**shared, "invoiceId": 10}
    ).invoice_id == 10
