from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from fastapi import HTTPException, status

from app.schemas.quotations import QuotationInput


CENT = Decimal("0.01")
ZERO = Decimal("0")


def money(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def calculate_quotation(payload: QuotationInput) -> dict[str, Any]:
    calculated_items: list[dict[str, Any]] = []
    subtotal = ZERO
    insurance_line_total = ZERO
    for item in payload.items:
        selected_rate = (
            item.part_load_amount
            if payload.load_type == "part"
            else item.full_load_amount
        )
        rate = selected_rate if selected_rate is not None else item.rate
        amount = money(item.qty * rate)
        is_insurance = item.description.casefold().startswith("insurance transit risk")
        if is_insurance:
            insurance_line_total += amount
        else:
            subtotal += amount
        calculated_items.append(
            {
                "description": item.description,
                "qty": item.qty,
                "rate": money(rate),
                "amount": amount,
                "partLoadAmount": (
                    money(item.part_load_amount)
                    if item.part_load_amount is not None
                    else None
                ),
                "fullLoadAmount": (
                    money(item.full_load_amount)
                    if item.full_load_amount is not None
                    else None
                ),
            }
        )
    subtotal = money(subtotal)

    if payload.discount_type == "percent":
        if payload.discount_value > 100:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Percentage discount cannot exceed 100%.",
            )
        discount = money(subtotal * payload.discount_value / Decimal("100"))
    else:
        discount = money(payload.discount_value)
    if discount > subtotal:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Discount cannot exceed the quotation subtotal.",
        )

    surcharge = money(subtotal * payload.surcharge_percent / Decimal("100"))
    insurance = money(
        insurance_line_total
        if insurance_line_total > ZERO
        else payload.declared_value * payload.insurance_percent / Decimal("100")
    )
    taxable = money(subtotal - discount + surcharge + insurance)
    gst = (
        money(taxable * payload.gst_percent / Decimal("100"))
        if payload.gst_enabled
        else ZERO
    )
    total = money(taxable + gst)
    if payload.advance > total:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Advance amount cannot exceed the quotation total.",
        )

    balance = money(total - payload.advance)
    pickup = money(balance * payload.pickup_payment_percent / Decimal("100"))
    delivery = money(balance - pickup)
    return {
        "items": calculated_items,
        "subtotal": subtotal,
        "discount": discount,
        "surcharge": surcharge,
        "insurance": insurance,
        "gst": gst,
        "total": total,
        "advance": money(payload.advance),
        "balance": balance,
        "pickupPayment": pickup,
        "deliveryPayment": delivery,
    }
