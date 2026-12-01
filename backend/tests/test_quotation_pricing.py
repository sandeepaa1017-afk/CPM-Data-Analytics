from decimal import Decimal

import pytest
from fastapi import HTTPException

from app.schemas.quotations import QuotationInput
from app.services.quotation_pricing import calculate_quotation


def quotation_payload(**overrides):
    payload = {
        "customerName": "Test Customer",
        "customerPhone": "9876543210",
        "pickupAddress": "Pickup",
        "dropAddress": "Delivery",
        "movingDate": "2026-12-01",
        "serviceType": "home_shifting",
        "houseSize": "2 BHK",
        "pickupFloor": "Ground",
        "pickupLift": False,
        "deliveryFloor": "Ground",
        "deliveryLift": False,
        "distanceKm": 10,
        "discountType": "percent",
        "discountValue": 10,
        "gstPercent": 18,
        "gstEnabled": True,
        "surchargePercent": 5,
        "insurancePercent": 2,
        "declaredValue": 1000,
        "advance": 40,
        "pickupPaymentPercent": 80,
        "loadType": "part",
        "items": [
            {
                "description": "Transportation",
                "qty": 10,
                "rate": 25,
                "partLoadAmount": 20,
                "fullLoadAmount": 30,
            },
            {
                "description": "Insurance transit risk",
                "qty": 1,
                "rate": 0,
            },
        ],
    }
    payload.update(overrides)
    return QuotationInput.model_validate(payload)


def test_calculate_quotation_uses_selected_load_and_server_totals():
    result = calculate_quotation(quotation_payload())

    assert result["items"][0]["rate"] == Decimal("20.00")
    assert result["subtotal"] == Decimal("200.00")
    assert result["discount"] == Decimal("20.00")
    assert result["surcharge"] == Decimal("10.00")
    assert result["insurance"] == Decimal("20.00")
    assert result["gst"] == Decimal("37.80")
    assert result["total"] == Decimal("247.80")
    assert result["balance"] == Decimal("207.80")
    assert result["pickupPayment"] == Decimal("166.24")
    assert result["deliveryPayment"] == Decimal("41.56")


def test_calculate_quotation_rejects_discount_above_subtotal():
    payload = quotation_payload(discountType="flat", discountValue=250)

    with pytest.raises(HTTPException) as error:
        calculate_quotation(payload)

    assert error.value.status_code == 422
