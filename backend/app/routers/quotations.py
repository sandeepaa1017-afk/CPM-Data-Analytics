from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import get_db
from app.models.quotations import Quotation, QuotationItem
from app.models.silver import Employee, User
from app.schemas.quotations import QuotationInput, QuotationResponse
from app.security import AuthenticatedUser
from app.services.quotation_pricing import calculate_quotation


router = APIRouter(prefix="/api/quotations", tags=["quotations"])
ACCESS_ROLES = {"employee", "manager", "admin"}


def _ensure_access(user: User) -> None:
    if user.role not in ACCESS_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account cannot access quotations.",
        )


def _quote_number(db: Session, year: int) -> str:
    prefix = f"{year}/"
    quote_numbers = db.scalars(
        select(Quotation.quote_no).where(Quotation.quote_no.like(f"{prefix}%"))
    ).all()
    highest = 0
    for quote_no in quote_numbers:
        try:
            highest = max(highest, int(quote_no.removeprefix(prefix)))
        except ValueError:
            continue
    return f"{prefix}{highest + 1:05d}"


def _next_quote_number(db: Session, year: int) -> str:
    db.execute(
        text("SELECT pg_advisory_xact_lock(hashtext(:quote_year))"),
        {"quote_year": f"cpm-quotation-{year}"},
    )
    return _quote_number(db, year)


def _normalized_details(payload: QuotationInput) -> dict[str, Any]:
    details = dict(payload.details)
    details.update(
        {
            "discountType": payload.discount_type,
            "discountValue": str(payload.discount_value),
            "gstEnabled": payload.gst_enabled,
            "gstPercent": str(payload.gst_percent),
            "surchargePercent": str(payload.surcharge_percent),
            "insurancePercent": str(payload.insurance_percent),
            "declaredValue": str(payload.declared_value),
            "pickupPaymentPercent": str(payload.pickup_payment_percent),
            "loadType": payload.load_type,
            "lineItemOptions": [
                {
                    "partLoadAmount": (
                        str(item.part_load_amount)
                        if item.part_load_amount is not None
                        else None
                    ),
                    "fullLoadAmount": (
                        str(item.full_load_amount)
                        if item.full_load_amount is not None
                        else None
                    ),
                }
                for item in payload.items
            ],
        }
    )
    return details


def _make_items(calculations: dict[str, Any]) -> list[QuotationItem]:
    return [
        QuotationItem(
            description=item["description"],
            qty=item["qty"],
            rate=item["rate"],
            amount=item["amount"],
        )
        for item in calculations["items"]
    ]


def _response(db: Session, quote: Quotation) -> QuotationResponse:
    owner = db.get(User, quote.created_by_user_id)
    employee = db.get(Employee, quote.employee_id) if quote.employee_id else None
    employee_name = employee.name if employee else (owner.username if owner else "CPM")
    calculations: dict[str, Decimal] = {
        "subtotal": quote.subtotal,
        "discount": quote.discount,
        "surcharge": Decimal(str(quote.details.get("surchargeAmount", "0"))),
        "insurance": Decimal(str(quote.details.get("insuranceAmount", "0"))),
        "gst": Decimal(str(quote.details.get("gstAmount", "0"))),
        "total": quote.total,
        "advance": quote.advance,
        "balance": quote.total - quote.advance,
        "pickupPayment": Decimal(str(quote.details.get("pickupPayment", "0"))),
        "deliveryPayment": Decimal(str(quote.details.get("deliveryPayment", "0"))),
    }
    options = quote.details.get("lineItemOptions", [])
    items = [
        {
            "description": item.description,
            "qty": item.qty,
            "rate": item.rate,
            "amount": item.amount,
            "partLoadAmount": (
                options[index].get("partLoadAmount")
                if index < len(options)
                else None
            ),
            "fullLoadAmount": (
                options[index].get("fullLoadAmount")
                if index < len(options)
                else None
            ),
        }
        for index, item in enumerate(quote.items)
    ]
    return QuotationResponse(
        id=quote.id,
        quoteNo=quote.quote_no,
        employeeId=quote.employee_id,
        employeeName=employee_name,
        customerName=quote.customer_name,
        customerPhone=quote.customer_phone,
        customerEmail=quote.customer_email,
        pickupAddress=quote.pickup_address,
        dropAddress=quote.drop_address,
        movingDate=quote.moving_date,
        serviceType=quote.service_type,
        houseSize=quote.house_size,
        pickupFloor=quote.pickup_floor,
        pickupLift=quote.pickup_lift,
        deliveryFloor=quote.delivery_floor,
        deliveryLift=quote.delivery_lift,
        distanceKm=quote.distance_km,
        discount=quote.discount,
        gstPercent=quote.gst_percent,
        subtotal=quote.subtotal,
        total=quote.total,
        advance=quote.advance,
        notes=quote.notes,
        status=quote.status,
        details=quote.details,
        calculations=calculations,
        items=items,
        createdAt=quote.created_at,
        updatedAt=quote.updated_at,
    )


def _load_items(db: Session, quote: Quotation) -> None:
    quote.items = list(
        db.scalars(
            select(QuotationItem)
            .where(QuotationItem.quotation_id == quote.id)
            .order_by(QuotationItem.id)
        ).all()
    )


def _get_accessible_quote(db: Session, quote_id: int, user: User) -> Quotation:
    quote = db.get(Quotation, quote_id)
    if quote is None:
        raise HTTPException(status_code=404, detail="Quotation not found.")
    if user.role == "employee" and quote.created_by_user_id != user.id:
        raise HTTPException(status_code=404, detail="Quotation not found.")
    _load_items(db, quote)
    return quote


def _apply_payload(
    quote: Quotation,
    payload: QuotationInput,
    user: User,
    calculations: dict[str, Any],
) -> None:
    if quote.id is None:
        quote.created_by_user_id = user.id
        quote.employee_id = user.employee_id
    quote.customer_name = payload.customer_name
    quote.customer_phone = payload.customer_phone
    quote.customer_email = payload.customer_email or None
    quote.pickup_address = payload.pickup_address
    quote.drop_address = payload.drop_address
    quote.moving_date = payload.moving_date
    quote.service_type = payload.service_type
    quote.house_size = payload.house_size
    quote.pickup_floor = payload.pickup_floor
    quote.pickup_lift = payload.pickup_lift
    quote.delivery_floor = payload.delivery_floor
    quote.delivery_lift = payload.delivery_lift
    quote.distance_km = payload.distance_km
    quote.discount = calculations["discount"]
    quote.gst_percent = payload.gst_percent
    quote.subtotal = calculations["subtotal"]
    quote.total = calculations["total"]
    quote.advance = calculations["advance"]
    quote.notes = payload.notes
    quote.status = payload.status
    quote.details = _normalized_details(payload)
    quote.details["surchargeAmount"] = str(calculations["surcharge"])
    quote.details["insuranceAmount"] = str(calculations["insurance"])
    quote.details["gstAmount"] = str(calculations["gst"])
    quote.details["pickupPayment"] = str(calculations["pickupPayment"])
    quote.details["deliveryPayment"] = str(calculations["deliveryPayment"])


@router.get(
    "/next-number",
    summary="Preview the next quotation number",
)
def next_number(
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    _ensure_access(user)
    return {"quoteNo": _quote_number(db, datetime.now(timezone.utc).year)}


@router.get(
    "",
    response_model=list[QuotationResponse],
    summary="List accessible quotations",
)
def list_quotations(
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
    search: str | None = Query(default=None, max_length=160),
    from_date: date | None = Query(default=None, alias="from"),
    to_date: date | None = Query(default=None, alias="to"),
) -> list[QuotationResponse]:
    _ensure_access(user)
    statement = select(Quotation).order_by(Quotation.created_at.desc())
    if user.role == "employee":
        statement = statement.where(Quotation.created_by_user_id == user.id)
    if search:
        pattern = f"%{search.strip()}%"
        statement = statement.where(
            Quotation.customer_name.ilike(pattern)
            | Quotation.customer_phone.ilike(pattern)
        )
    if from_date:
        statement = statement.where(
            Quotation.created_at >= datetime.combine(from_date, time.min, timezone.utc)
        )
    if to_date:
        statement = statement.where(
            Quotation.created_at
            < datetime.combine(to_date + timedelta(days=1), datetime.min.time(), timezone.utc)
        )
    quotes = db.scalars(statement.limit(500)).all()
    results = []
    for quote in quotes:
        _load_items(db, quote)
        results.append(_response(db, quote))
    return results


@router.post(
    "",
    response_model=QuotationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a quotation",
)
def create_quotation(
    payload: QuotationInput,
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> QuotationResponse:
    _ensure_access(user)
    if user.role == "employee" and not user.employee_id:
        raise HTTPException(
            status_code=403,
            detail="Your employee login must be linked to an employee record.",
        )
    calculations = calculate_quotation(payload)
    quote = Quotation(quote_no="")
    try:
        quote.quote_no = _next_quote_number(db, datetime.now(timezone.utc).year)
        _apply_payload(quote, payload, user, calculations)
        db.add(quote)
        db.flush()
        quote.items = _make_items(calculations)
        db.commit()
        db.refresh(quote)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="The quotation could not be saved because its number already exists. Retry.",
        ) from exc
    _load_items(db, quote)
    return _response(db, quote)


@router.get(
    "/{quotation_id}",
    response_model=QuotationResponse,
    summary="Get a quotation",
)
def get_quotation(
    quotation_id: int,
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> QuotationResponse:
    _ensure_access(user)
    return _response(db, _get_accessible_quote(db, quotation_id, user))


@router.put(
    "/{quotation_id}",
    response_model=QuotationResponse,
    summary="Update a quotation",
)
def update_quotation(
    quotation_id: int,
    payload: QuotationInput,
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> QuotationResponse:
    _ensure_access(user)
    quote = _get_accessible_quote(db, quotation_id, user)
    calculations = calculate_quotation(payload)
    _apply_payload(quote, payload, user, calculations)
    quote.items.clear()
    quote.items.extend(_make_items(calculations))
    db.commit()
    db.refresh(quote)
    _load_items(db, quote)
    return _response(db, quote)


@router.delete(
    "/{quotation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a quotation",
)
def delete_quotation(
    quotation_id: int,
    user: AuthenticatedUser,
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    _ensure_access(user)
    quote = _get_accessible_quote(db, quotation_id, user)
    db.delete(quote)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
