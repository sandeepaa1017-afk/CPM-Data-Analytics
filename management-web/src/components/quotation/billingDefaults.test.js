import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateInvoice,
  createEmptyInvoice,
  receiptPayload,
} from "./billingDefaults.js";

test("invoice preview totals use item quantities, discounts, and GST", () => {
  const invoice = {
    ...createEmptyInvoice(),
    discount: "100",
    gstPercent: "18",
    items: [
      { description: "Transport", qty: "2", rate: "1000" },
      { description: "Packing", qty: "1", rate: "500" },
    ],
  };

  assert.deepEqual(calculateInvoice(invoice), {
    items: [
      { description: "Transport", qty: "2", rate: "1000", amount: 2000 },
      { description: "Packing", qty: "1", rate: "500", amount: 500 },
    ],
    subtotal: 2500,
    discount: 100,
    gst: 432,
    total: 2832,
  });
});

test("receipt payload supports standalone and invoice-linked payments", () => {
  const receipt = {
    customerName: " Test Customer ",
    customerPhone: "9876543210",
    customerEmail: "",
    amount: "500",
    paymentDate: "2026-12-01",
    paymentMethod: "upi",
    transactionReference: " UPI-123 ",
    notes: "",
    invoiceId: "",
  };

  assert.equal(receiptPayload(receipt).invoiceId, null);
  assert.equal(receiptPayload({ ...receipt, invoiceId: "12" }).invoiceId, 12);
  assert.equal(receiptPayload(receipt).customerName, "Test Customer");
  assert.equal(receiptPayload(receipt).amount, 500);
});
