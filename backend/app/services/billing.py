from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from fastapi import HTTPException

from app.schemas.billing import InvoiceInput

CENT = Decimal("0.01")


def calculate_invoice(payload: InvoiceInput) -> dict[str, Any]:
    items = []
    subtotal = Decimal("0")
    for item in payload.items:
        amount = (item.qty * item.rate).quantize(CENT, rounding=ROUND_HALF_UP)
        subtotal += amount
        items.append(
            {
                "description": item.description,
                "qty": item.qty,
                "rate": item.rate,
                "amount": amount,
            }
        )
    subtotal = subtotal.quantize(CENT, rounding=ROUND_HALF_UP)
    discount = payload.discount.quantize(CENT, rounding=ROUND_HALF_UP)
    if discount > subtotal:
        raise HTTPException(
            status_code=422,
            detail="Discount cannot exceed the invoice subtotal.",
        )
    taxable = subtotal - discount
    gst = (taxable * payload.gst_percent / Decimal("100")).quantize(
        CENT,
        rounding=ROUND_HALF_UP,
    )
    return {
        "items": items,
        "subtotal": subtotal,
        "discount": discount,
        "gst": gst,
        "total": taxable + gst,
    }
