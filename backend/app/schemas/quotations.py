from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class QuotationItemInput(BaseModel):
    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    description: str = Field(min_length=1, max_length=240)
    qty: Decimal = Field(gt=0, le=100000)
    rate: Decimal = Field(ge=0, le=1000000000)
    part_load_amount: Decimal | None = Field(
        default=None,
        alias="partLoadAmount",
        ge=0,
        le=1000000000,
    )
    full_load_amount: Decimal | None = Field(
        default=None,
        alias="fullLoadAmount",
        ge=0,
        le=1000000000,
    )


class QuotationInput(BaseModel):
    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    customer_name: str = Field(alias="customerName", min_length=1, max_length=160)
    customer_phone: str = Field(alias="customerPhone", min_length=7, max_length=32)
    customer_email: str | None = Field(
        default=None,
        alias="customerEmail",
        max_length=254,
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
    )
    pickup_address: str = Field(alias="pickupAddress", min_length=1, max_length=2000)
    drop_address: str = Field(alias="dropAddress", min_length=1, max_length=2000)
    moving_date: date = Field(alias="movingDate")
    service_type: str = Field(alias="serviceType", min_length=1, max_length=32)
    house_size: str = Field(alias="houseSize", min_length=1, max_length=32)
    pickup_floor: str = Field(alias="pickupFloor", max_length=32)
    pickup_lift: bool = Field(alias="pickupLift")
    delivery_floor: str = Field(alias="deliveryFloor", max_length=32)
    delivery_lift: bool = Field(alias="deliveryLift")
    distance_km: Decimal = Field(alias="distanceKm", ge=0, le=100000)
    discount_type: Literal["flat", "percent"] = Field(alias="discountType")
    discount_value: Decimal = Field(alias="discountValue", ge=0, le=1000000000)
    gst_percent: Decimal = Field(alias="gstPercent", ge=0, le=100)
    gst_enabled: bool = Field(alias="gstEnabled")
    surcharge_percent: Decimal = Field(alias="surchargePercent", ge=0, le=100)
    insurance_percent: Decimal = Field(alias="insurancePercent", ge=0, le=100)
    declared_value: Decimal = Field(alias="declaredValue", ge=0, le=1000000000)
    advance: Decimal = Field(ge=0, le=1000000000)
    pickup_payment_percent: Decimal = Field(
        alias="pickupPaymentPercent",
        ge=0,
        le=100,
    )
    load_type: Literal["part", "full"] = Field(alias="loadType")
    status: Literal["draft", "sent"] = "draft"
    notes: str = Field(default="", max_length=10000)
    details: dict[str, Any] = Field(default_factory=dict)
    items: list[QuotationItemInput] = Field(min_length=1, max_length=200)


class QuotationResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: int
    quote_no: str = Field(alias="quoteNo")
    employee_id: str | None = Field(alias="employeeId")
    employee_name: str = Field(alias="employeeName")
    customer_name: str = Field(alias="customerName")
    customer_phone: str = Field(alias="customerPhone")
    customer_email: str | None = Field(alias="customerEmail")
    pickup_address: str = Field(alias="pickupAddress")
    drop_address: str = Field(alias="dropAddress")
    moving_date: date = Field(alias="movingDate")
    service_type: str = Field(alias="serviceType")
    house_size: str = Field(alias="houseSize")
    pickup_floor: str = Field(alias="pickupFloor")
    pickup_lift: bool = Field(alias="pickupLift")
    delivery_floor: str = Field(alias="deliveryFloor")
    delivery_lift: bool = Field(alias="deliveryLift")
    distance_km: Decimal = Field(alias="distanceKm")
    discount: Decimal
    gst_percent: Decimal = Field(alias="gstPercent")
    subtotal: Decimal
    total: Decimal
    advance: Decimal
    notes: str
    status: str
    details: dict[str, Any]
    calculations: dict[str, Decimal]
    items: list[dict[str, Any]]
    created_at: datetime = Field(alias="createdAt")
    updated_at: datetime = Field(alias="updatedAt")
