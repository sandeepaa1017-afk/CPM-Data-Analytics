import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, FilePlus2, FileText, Printer, Search } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import {
  createReceipt,
  getInvoices,
  getNextReceiptNumber,
  getReceipts,
} from "../../services/api.js";
import BillingDocumentPreview from "./BillingDocumentPreview.jsx";
import { createEmptyReceipt, receiptPayload } from "./billingDefaults.js";
import { downloadBillingPdf, printBillingDocument } from "./billingDocumentUtils.js";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const paymentMethods = [
  ["upi", "UPI"],
  ["cash", "Cash"],
  ["bank_transfer", "Bank transfer"],
  ["card", "Card"],
  ["cheque", "Cheque"],
  ["other", "Other"],
];

export default function PaymentReceiptMaker() {
  const { user } = useAuth();
  const documentRef = useRef(null);
  const [receipt, setReceipt] = useState(() => createEmptyReceipt());
  const [savedReceipt, setSavedReceipt] = useState(null);
  const [receipts, setReceipts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [nextNumber, setNextNumber] = useState("");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const selectedInvoice = useMemo(
    () => invoices.find((invoice) => String(invoice.id) === String(receipt.invoiceId)),
    [invoices, receipt.invoiceId],
  );
  const previewValue = savedReceipt || {
    ...receipt,
    receiptNo: nextNumber,
    invoiceNo: selectedInvoice?.invoiceNo,
    paymentMethodLabel:
      paymentMethods.find(([value]) => value === receipt.paymentMethod)?.[1]
      || receipt.paymentMethod,
  };
  const linkedInvoice = savedReceipt
    ? invoices.find((invoice) => invoice.id === savedReceipt.invoiceId)
    : selectedInvoice;

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [savedReceipts, savedInvoices, next] = await Promise.all([
        getReceipts({ search }),
        getInvoices(),
        getNextReceiptNumber(),
      ]);
      setReceipts(savedReceipts);
      setInvoices(savedInvoices);
      setNextNumber(next.receiptNo);
    } catch (loadError) {
      setError(loadError.message || "Unable to load payment receipts.");
    } finally {
      setIsLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function setField(key, value) {
    setReceipt((current) => ({ ...current, [key]: value }));
    setError("");
  }

  function chooseInvoice(invoiceId) {
    const invoice = invoices.find((item) => String(item.id) === invoiceId);
    setReceipt((current) => ({
      ...current,
      invoiceId,
      customerName: invoice?.customerName || "",
      customerPhone: invoice?.customerPhone || "",
      customerEmail: invoice?.customerEmail || "",
      amount: "",
    }));
    setSavedReceipt(null);
    setError("");
  }

  async function startNew() {
    setReceipt(createEmptyReceipt());
    setSavedReceipt(null);
    setNotice("");
    setError("");
    try {
      const next = await getNextReceiptNumber();
      setNextNumber(next.receiptNo);
    } catch (loadError) {
      setError(loadError.message || "Unable to prepare a new receipt.");
    }
  }

  async function persist(event) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await createReceipt(receiptPayload(receipt));
      setSavedReceipt({
        ...saved,
        paymentMethodLabel:
          paymentMethods.find(([value]) => value === saved.paymentMethod)?.[1]
          || saved.paymentMethod,
      });
      setNotice(`Payment receipt ${saved.receiptNo} recorded.`);
      await loadData();
    } catch (saveError) {
      setError(saveError.message || "Unable to record the payment receipt.");
    } finally {
      setIsSaving(false);
    }
  }

  function openReceipt(saved) {
    setSavedReceipt({
      ...saved,
      paymentMethodLabel:
        paymentMethods.find(([value]) => value === saved.paymentMethod)?.[1]
        || saved.paymentMethod,
    });
    setReceipt({
      ...createEmptyReceipt(),
      invoiceId: saved.invoiceId ? String(saved.invoiceId) : "",
      customerName: saved.customerName,
      customerPhone: saved.customerPhone,
      customerEmail: saved.customerEmail || "",
      amount: String(saved.amount),
      paymentDate: saved.paymentDate,
      paymentMethod: saved.paymentMethod,
      transactionReference: saved.transactionReference || "",
      notes: saved.notes || "",
    });
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function downloadPdf() {
    setIsDownloading(true);
    setError("");
    try {
      await downloadBillingPdf(
        documentRef.current,
        `payment-receipt-${previewValue.receiptNo || nextNumber || "draft"}.pdf`,
      );
    } catch (pdfError) {
      setError(pdfError.message || "Unable to download the payment receipt PDF.");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div className="billing-maker">
      <header className="billing-maker-heading">
        <div><span className="eyebrow">CUSTOMER BILLING</span><h2>Payment Receipt Maker</h2><p>Record linked invoice payments or issue a standalone receipt. Saved receipts are retained as payment records.</p></div>
        <button type="button" className="primary-action" onClick={startNew}><FilePlus2 size={16} />New receipt</button>
      </header>
      {notice && <div className="quotation-notice" role="status">{notice}</div>}
      {error && <div className="page-state page-state-error quotation-error" role="alert">{error}</div>}

      <div className="billing-editor-layout">
        <form className="billing-form-panel" onSubmit={persist}>
          <div className="billing-panel-title"><div><span className="eyebrow">PAYMENT RECEIPT</span><h3>{savedReceipt?.receiptNo || nextNumber || "Preparing number…"}</h3></div>{receipt.amount && <strong>{money.format(Number(receipt.amount))}</strong>}</div>
          <label className="quotation-field">
            <span>Apply to invoice (optional)</span>
            <select value={receipt.invoiceId} onChange={(event) => chooseInvoice(event.target.value)} disabled={Boolean(savedReceipt)}>
              <option value="">Standalone receipt</option>
              {invoices.filter((invoice) => Number(invoice.balance) > 0).map((invoice) => <option key={invoice.id} value={invoice.id}>{invoice.invoiceNo} · {invoice.customerName} · balance {money.format(Number(invoice.balance))}</option>)}
            </select>
          </label>
          {selectedInvoice && !savedReceipt && <div className="billing-balance-callout">Outstanding on {selectedInvoice.invoiceNo}: <strong>{money.format(Number(selectedInvoice.balance))}</strong></div>}
          <div className="quotation-fields-grid">
            <label className="quotation-field"><span>Customer name *</span><input value={receipt.customerName} onChange={(event) => setField("customerName", event.target.value)} required maxLength="160" readOnly={Boolean(selectedInvoice)} /></label>
            <label className="quotation-field"><span>Phone number *</span><input type="tel" value={receipt.customerPhone} onChange={(event) => setField("customerPhone", event.target.value)} required minLength="7" maxLength="32" readOnly={Boolean(selectedInvoice)} /></label>
            <label className="quotation-field"><span>Email</span><input type="email" value={receipt.customerEmail} onChange={(event) => setField("customerEmail", event.target.value)} readOnly={Boolean(selectedInvoice)} /></label>
            <label className="quotation-field"><span>Amount received (₹) *</span><input type="number" min="0.01" step="0.01" max={selectedInvoice ? Number(selectedInvoice.balance) : undefined} value={receipt.amount} onChange={(event) => setField("amount", event.target.value)} required /></label>
            <label className="quotation-field"><span>Payment date *</span><input type="date" value={receipt.paymentDate} onChange={(event) => setField("paymentDate", event.target.value)} required /></label>
            <label className="quotation-field"><span>Payment method *</span><select value={receipt.paymentMethod} onChange={(event) => setField("paymentMethod", event.target.value)}>{paymentMethods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="quotation-field"><span>Transaction / cheque reference</span><input value={receipt.transactionReference} onChange={(event) => setField("transactionReference", event.target.value)} maxLength="120" /></label>
          </div>
          <label className="quotation-field"><span>Notes</span><textarea rows="3" value={receipt.notes} onChange={(event) => setField("notes", event.target.value)} maxLength="5000" /></label>
          <div className="billing-save-actions">
            <button type="submit" className="primary-action" disabled={isSaving || Boolean(savedReceipt)}><FileText size={16} />{savedReceipt ? "Receipt recorded" : isSaving ? "Recording…" : "Record payment"}</button>
            <button type="button" className="secondary-action" disabled={isDownloading} onClick={downloadPdf}><Download size={16} />Download PDF</button>
            <button type="button" className="secondary-action" onClick={printBillingDocument}><Printer size={16} />Print</button>
          </div>
        </form>

        <section className="billing-document-panel">
          <div className="quotation-preview-heading"><div><span className="eyebrow">DOCUMENT PREVIEW</span><h2>Payment receipt</h2></div><span>A4</span></div>
          <div ref={documentRef} className="billing-print-document">
            <BillingDocumentPreview type="receipt" value={previewValue} employeeName={user?.name} invoice={linkedInvoice} />
          </div>
        </section>
      </div>

      <section className="records-card quotation-saved-card">
        <div className="employee-history-heading">
          <div><h2>Recorded payments</h2><p>Payment receipts cannot be edited or deleted to preserve the payment record.</p></div>
          <label className="quotation-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search receipt, customer or phone" /></label>
        </div>
        {isLoading ? <div className="page-state">Loading receipts…</div> : receipts.length === 0 ? <div className="page-state"><strong>No payment receipts found</strong><span>Recorded payments will appear here.</span></div> : (
          <div className="table-scroll"><table className="data-table quotation-saved-table"><thead><tr><th>Receipt</th><th>Customer</th><th>Payment date</th><th>Method</th><th>Amount</th><th>Invoice</th><th>View</th></tr></thead>
            <tbody>{receipts.map((saved) => <tr key={saved.id}><td><strong>{saved.receiptNo}</strong></td><td><span className="table-primary">{saved.customerName}</span><span className="table-secondary">{saved.customerPhone}</span></td><td>{saved.paymentDate}</td><td>{paymentMethods.find(([value]) => value === saved.paymentMethod)?.[1] || saved.paymentMethod}</td><td>{money.format(Number(saved.amount))}</td><td>{saved.invoiceNo || "—"}</td><td><button className="quotation-icon-button" type="button" onClick={() => openReceipt(saved)} aria-label={`View ${saved.receiptNo}`}><FileText size={15} /></button></td></tr>)}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
