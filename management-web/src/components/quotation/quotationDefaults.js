export const fixedChargeDescriptions = [
  "Transportation (door to door/godown to godown)",
  "Car transportation",
  "Packing cost",
  "Loading",
  "Unloading",
  "Packing/Unpacking",
  "Documentation",
  "Warehouse (per day extra)",
  "Green tax/Labour union/Mathadi (by party)",
  "Extra item (rate per item)",
  "Insurance transit risk (% on declared value)",
];

export const quickAddPresets = [
  ["Packing material", "Packing material"],
  ["Loading", "Loading"],
  ["Unloading", "Unloading"],
  ["Transport", "Transportation"],
  ["Vehicle transport", "Car transportation"],
  ["Insurance", "Insurance transit risk"],
  ["Storage", "Warehouse storage"],
];

export function createEmptyQuotation(quoteNo = "") {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: null,
    quoteNo,
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    pickupAddress: "",
    dropAddress: "",
    movingDate: today,
    serviceType: "home_shifting",
    houseSize: "1 BHK",
    pickupFloor: "Ground",
    pickupLift: false,
    deliveryFloor: "Ground",
    deliveryLift: false,
    distanceKm: "0",
    discountType: "flat",
    discountValue: "0",
    gstPercent: "18",
    gstEnabled: false,
    surchargePercent: "0",
    insurancePercent: "0",
    declaredValue: "0",
    advance: "0",
    pickupPaymentPercent: "80",
    loadType: "full",
    status: "draft",
    notes: "",
    details: {
      customerPrefix: "Mr.",
      customerGstNo: "",
      landmark: "",
      servicesText: "Household shifting",
      vehicleType: "",
      deliveryTime: "",
      validityDate: today,
      dateOfPackingAndMoving: today,
      remark: "80% payment at loading point after packing",
      checklistItems: [],
      customerItemListMessage: "",
      partLoadDeliveryPercent: "20",
    },
    items: fixedChargeDescriptions.map((description) => ({
      description,
      qty: "1",
      rate: "0",
      partLoadAmount: "",
      fullLoadAmount: "",
    })),
  };
}

export function quotationPayload(quotation) {
  const details = quotation.details || {};
  return {
    id: quotation.id || undefined,
    customerName: quotation.customerName.trim(),
    customerPhone: quotation.customerPhone.trim(),
    customerEmail: quotation.customerEmail.trim() || null,
    pickupAddress: quotation.pickupAddress.trim(),
    dropAddress: quotation.dropAddress.trim(),
    movingDate: quotation.movingDate,
    serviceType: quotation.serviceType,
    houseSize: quotation.houseSize,
    pickupFloor: quotation.pickupFloor,
    pickupLift: Boolean(quotation.pickupLift),
    deliveryFloor: quotation.deliveryFloor,
    deliveryLift: Boolean(quotation.deliveryLift),
    distanceKm: Number(quotation.distanceKm || 0),
    discountType: quotation.discountType,
    discountValue: Number(quotation.discountValue || 0),
    gstPercent: Number(quotation.gstPercent || 0),
    gstEnabled: Boolean(quotation.gstEnabled),
    surchargePercent: Number(quotation.surchargePercent || 0),
    insurancePercent: Number(quotation.insurancePercent || 0),
    declaredValue: Number(quotation.declaredValue || 0),
    advance: Number(quotation.advance || 0),
    pickupPaymentPercent: Number(quotation.pickupPaymentPercent || 0),
    loadType: quotation.loadType,
    status: quotation.status || "draft",
    notes: quotation.notes || "",
    details,
    items: (quotation.items || []).map((item) => ({
      description: item.description.trim(),
      qty: Number(item.qty || 1),
      rate: Number(item.rate || 0),
      partLoadAmount:
        item.partLoadAmount === "" || item.partLoadAmount == null
          ? null
          : Number(item.partLoadAmount),
      fullLoadAmount:
        item.fullLoadAmount === "" || item.fullLoadAmount == null
          ? null
          : Number(item.fullLoadAmount),
    })),
  };
}

export function quotationFromResponse(quote) {
  return {
    ...createEmptyQuotation(quote.quoteNo),
    ...quote,
    id: quote.id,
    details: {
      ...createEmptyQuotation(quote.quoteNo).details,
      ...(quote.details || {}),
    },
    discountType: quote.details?.discountType || "flat",
    discountValue: quote.details?.discountValue || String(quote.discount || 0),
    gstEnabled: Boolean(quote.details?.gstEnabled),
    surchargePercent: quote.details?.surchargePercent || "0",
    insurancePercent: quote.details?.insurancePercent || "0",
    declaredValue: quote.details?.declaredValue || "0",
    pickupPaymentPercent: quote.details?.pickupPaymentPercent || "80",
    loadType: quote.details?.loadType || "full",
    distanceKm: String(quote.distanceKm || 0),
    gstPercent: String(quote.details?.gstPercent ?? quote.gstPercent ?? 0),
    advance: String(quote.advance || 0),
    items: (quote.items || []).map((item) => ({
      ...item,
      qty: String(item.qty),
      rate: String(item.rate),
      partLoadAmount:
        item.partLoadAmount == null ? "" : String(item.partLoadAmount),
      fullLoadAmount:
        item.fullLoadAmount == null ? "" : String(item.fullLoadAmount),
    })),
  };
}

export function calculateQuotation(quotation, loadType = quotation.loadType) {
  const itemAmounts = (quotation.items || []).map((item) => {
    const alternate = loadType === "part" ? item.partLoadAmount : item.fullLoadAmount;
    const rate = alternate === "" || alternate == null
      ? Number(item.rate || 0)
      : Number(alternate || 0);
    return {
      ...item,
      rate,
      amount: Math.round(Number(item.qty || 1) * rate * 100) / 100,
    };
  });
  const insuranceItems = itemAmounts.filter((item) =>
    item.description?.toLowerCase().startsWith("insurance transit risk"),
  );
  const subtotal = Math.round(
    itemAmounts
      .filter((item) => !item.description?.toLowerCase().startsWith("insurance transit risk"))
      .reduce((sum, item) => sum + item.amount, 0) * 100,
  ) / 100;
  const discount = quotation.discountType === "percent"
    ? subtotal * Number(quotation.discountValue || 0) / 100
    : Number(quotation.discountValue || 0);
  const surcharge = subtotal * Number(quotation.surchargePercent || 0) / 100;
  const insuranceLineTotal = insuranceItems.reduce((sum, item) => sum + item.amount, 0);
  const insurance = insuranceLineTotal > 0
    ? insuranceLineTotal
    : Number(quotation.declaredValue || 0) * Number(quotation.insurancePercent || 0) / 100;
  const taxable = Math.max(0, subtotal - discount + surcharge + insurance);
  const gst = quotation.gstEnabled
    ? taxable * Number(quotation.gstPercent || 0) / 100
    : 0;
  const total = Math.round((taxable + gst) * 100) / 100;
  const advance = Number(quotation.advance || 0);
  const balance = Math.max(0, total - advance);
  const pickupPayment =
    Math.round(balance * Number(quotation.pickupPaymentPercent || 0)) / 100;

  return {
    items: itemAmounts,
    subtotal,
    discount: Math.round(discount * 100) / 100,
    surcharge: Math.round(surcharge * 100) / 100,
    insurance: Math.round(insurance * 100) / 100,
    gst: Math.round(gst * 100) / 100,
    total,
    advance,
    balance,
    pickupPayment,
    deliveryPayment: Math.round((balance - pickupPayment) * 100) / 100,
  };
}
