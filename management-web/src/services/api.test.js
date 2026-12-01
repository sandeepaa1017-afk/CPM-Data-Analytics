import assert from "node:assert/strict";
import test from "node:test";
import {
  createReceipt,
  getEmployees,
  getNextInvoiceNumber,
  getNextReceiptNumber,
  normalizeApiBaseUrl,
  setAccessToken,
} from "./api.js";

test("API service hostname gets the shared API path", () => {
  assert.equal(
    normalizeApiBaseUrl("https://cpm-api.onrender.com/"),
    "https://cpm-api.onrender.com/api",
  );
});

test("production API configuration must use HTTPS", () => {
  assert.throws(
    () => normalizeApiBaseUrl("http://localhost:8000", true),
    /HTTPS production API URL/,
  );
});

test("employee list is loaded from the live API without a demo fallback", async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = "";
  globalThis.fetch = async (url) => {
    requestedUrl = String(url);
    return new Response("[]", {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    assert.deepEqual(await getEmployees(), []);
    assert.equal(requestedUrl, "http://localhost:8000/api/employees");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("backend failures are surfaced instead of returning demo content", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    JSON.stringify({ detail: "Service unavailable." }),
    {
      status: 503,
      headers: { "Content-Type": "application/json" },
    },
  );
  setAccessToken(null);

  try {
    await assert.rejects(getEmployees(), /Service unavailable\./);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("billing document numbers and receipt creation use the shared API", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options = {}) => {
    requests.push({ url: String(url), options });
    const payload = String(url).endsWith("/invoices/next-number")
      ? { invoiceNo: "INV-2026-0001" }
      : String(url).endsWith("/receipts/next-number")
        ? { receiptNo: "RCT-2026-0001" }
        : { receiptNo: "RCT-2026-0001" };
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  setAccessToken(null);

  try {
    assert.deepEqual(await getNextInvoiceNumber(), { invoiceNo: "INV-2026-0001" });
    assert.deepEqual(await getNextReceiptNumber(), { receiptNo: "RCT-2026-0001" });
    await createReceipt({
      customerName: "Test Customer",
      customerPhone: "9876543210",
      amount: 500,
      paymentDate: "2026-12-01",
      paymentMethod: "upi",
      invoiceId: null,
    });
    assert.equal(requests[0].url, "http://localhost:8000/api/invoices/next-number");
    assert.equal(requests[1].url, "http://localhost:8000/api/receipts/next-number");
    assert.equal(requests[2].url, "http://localhost:8000/api/receipts");
    assert.equal(requests[2].options.method, "POST");
    assert.equal(JSON.parse(requests[2].options.body).amount, 500);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
