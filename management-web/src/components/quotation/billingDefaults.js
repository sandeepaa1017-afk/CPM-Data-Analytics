function today() {
  return new Date().toISOString().slice(0, 10);
}

export function createEmptyInvoice() {
  return {
    id: null,
    quotationId: null,
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    billingAddress: "",
    invoiceDate: today(),
    dueDate: "",
    discount: "0",
    gstPercent: "18",
    status: "draft",
    notes: "",
    items: [{ description: "", qty: "1", rate: "0" }],
  };
}

export function invoicePayload(invoice) {
  return {
    quotationId: invoice.quotationId || null,
    customerName: invoice.customerName.trim(),
    customerPhone: invoice.customerPhone.trim(),
    customerEmail: invoice.customerEmail.trim() || null,
    billingAddress: invoice.billingAddress.trim(),
    invoiceDate: invoice.invoiceDate,
    dueDate: invoice.dueDate || null,
    discount: Number(invoice.discount || 0),
    gstPercent: Number(invoice.gstPercent || 0),
    status: invoice.status,
    notes: invoice.notes || "",
    items: invoice.items.map((item) => ({
      description: item.description.trim(),
      qty: Number(item.qty || 0),
      rate: Number(item.rate || 0),
    })),
  };
}

export function invoiceFromResponse(invoice) {
  return {
    ...createEmptyInvoice(),
    ...invoice,
    id: invoice.id,
    discount: String(invoice.discount || 0),
    gstPercent: String(invoice.gstPercent || 0),
    items: invoice.items.map((item) => ({
      ...item,
      qty: String(item.qty),
      rate: String(item.rate),
    })),
  };
}

export function calculateInvoice(invoice) {
  const items = (invoice.items || []).map((item) => ({
    ...item,
    amount: Math.round(Number(item.qty || 0) * Number(item.rate || 0) * 100) / 100,
  }));
  const subtotal = Math.round(items.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
  const discount = Math.min(subtotal, Number(invoice.discount || 0));
  const gst = Math.round(
    Math.max(0, subtotal - discount) * Number(invoice.gstPercent || 0),
  ) / 100;
  return {
    items,
    subtotal,
    discount,
    gst,
    total: Math.round((subtotal - discount + gst) * 100) / 100,
  };
}

export function createEmptyReceipt() {
  return {
    invoiceId: "",
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    amount: "",
    paymentDate: today(),
    paymentMethod: "upi",
    transactionReference: "",
    notes: "",
  };
}

export function receiptPayload(receipt) {
  return {
    invoiceId: receipt.invoiceId ? Number(receipt.invoiceId) : null,
    customerName: receipt.customerName.trim(),
    customerPhone: receipt.customerPhone.trim(),
    customerEmail: receipt.customerEmail.trim() || null,
    amount: Number(receipt.amount),
    paymentDate: receipt.paymentDate,
    paymentMethod: receipt.paymentMethod,
    transactionReference: receipt.transactionReference.trim(),
    notes: receipt.notes || "",
  };
}
