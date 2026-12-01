import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, FilePlus2, FileText, Plus, Printer, Search, Trash2 } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import {
  deleteInvoice,
  getInvoice,
  getInvoices,
  getNextInvoiceNumber,
  getQuotation,
  getQuotations,
  saveInvoice,
} from "../../services/api.js";
import BillingDocumentPreview from "./BillingDocumentPreview.jsx";
import {
  calculateInvoice,
  createEmptyInvoice,
  invoiceFromResponse,
  invoicePayload,
} from "./billingDefaults.js";
import { downloadBillingPdf, printBillingDocument } from "./billingDocumentUtils.js";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function invoiceFromQuotation(quote) {
  const items = (quote.items || []).map((item) => ({
    description: item.description,
    qty: String(item.qty),
    rate: String(item.rate),
  }));
  const surcharge = Number(quote.calculations?.surcharge || 0);
  const insurance = Number(quote.calculations?.insurance || 0);
  if (surcharge > 0) {
    items.push({ description: "Quotation surcharge", qty: "1", rate: String(surcharge) });
  }
  const hasInsuranceItem = (quote.items || []).some((item) =>
    item.description.toLowerCase().startsWith("insurance transit risk")
      && Number(item.amount || 0) > 0,
  );
  if (insurance > 0 && !hasInsuranceItem) {
    items.push({ description: "Transit insurance", qty: "1", rate: String(insurance) });
  }
  return {
    ...createEmptyInvoice(),
    quotationId: quote.id,
    customerName: quote.customerName,
    customerPhone: quote.customerPhone,
    customerEmail: quote.customerEmail || "",
    billingAddress: quote.dropAddress || quote.pickupAddress || "",
    discount: String(quote.calculations?.discount || 0),
    gstPercent: quote.details?.gstEnabled ? String(quote.gstPercent || 0) : "0",
    items: items.length ? items : createEmptyInvoice().items,
  };
}

export default function InvoiceMaker() {
  const { user } = useAuth();
  const documentRef = useRef(null);
  const [invoice, setInvoice] = useState(() => createEmptyInvoice());
  const [invoices, setInvoices] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [nextNumber, setNextNumber] = useState("");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const totals = useMemo(() => calculateInvoice(invoice), [invoice]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [savedInvoices, savedQuotations, next] = await Promise.all([
        getInvoices({ search }),
        getQuotations(),
        getNextInvoiceNumber(),
      ]);
      setInvoices(savedInvoices);
      setQuotations(savedQuotations);
      setNextNumber(next.invoiceNo);
    } catch (loadError) {
      setError(loadError.message || "Unable to load invoices.");
    } finally {
      setIsLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function setField(key, value) {
    setInvoice((current) => ({ ...current, [key]: value }));
    setError("");
  }

  function updateItem(index, key, value) {
    setInvoice((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item,
      ),
    }));
    setError("");
  }

  function addItem() {
    setInvoice((current) => ({
      ...current,
      items: [...current.items, { description: "", qty: "1", rate: "0" }],
    }));
  }

  function removeItem(index) {
    setInvoice((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  async function startNew() {
    setError("");
    setNotice("");
    try {
      const next = await getNextInvoiceNumber();
      setNextNumber(next.invoiceNo);
      setInvoice(createEmptyInvoice());
    } catch (loadError) {
      setError(loadError.message || "Unable to prepare a new invoice.");
    }
  }

  async function startFromQuotation(quotationId) {
    if (!quotationId) {
      setInvoice((current) => ({ ...current, quotationId: null }));
      return;
    }
    setError("");
    try {
      const quote = await getQuotation(quotationId);
      setInvoice((current) => ({
        ...invoiceFromQuotation(quote),
        id: current.id,
        invoiceNo: current.invoiceNo,
      }));
      setNotice(`Quotation ${quote.quoteNo} copied into the invoice form.`);
    } catch (loadError) {
      setError(loadError.message || "Unable to load the selected quotation.");
    }
  }

  async function openInvoice(id) {
    setError("");
    setNotice("");
    try {
      setInvoice(invoiceFromResponse(await getInvoice(id)));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (loadError) {
      setError(loadError.message || "Unable to open the invoice.");
    }
  }

  async function persist(event) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await saveInvoice({ ...invoicePayload(invoice), id: invoice.id });
      setInvoice(invoiceFromResponse(saved));
      setNextNumber(saved.invoiceNo);
      setNotice(`Invoice ${saved.invoiceNo} saved.`);
      await loadData();
    } catch (saveError) {
      setError(saveError.message || "Unable to save the invoice.");
    } finally {
      setIsSaving(false);
    }
  }

  async function removeInvoice() {
    if (!invoice.id || !window.confirm(`Delete invoice ${invoice.invoiceNo}?`)) return;
    setError("");
    try {
      await deleteInvoice(invoice.id);
      setInvoice(createEmptyInvoice());
      setNotice("Invoice deleted.");
      await loadData();
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete the invoice.");
    }
  }

  async function downloadPdf() {
    setIsDownloading(true);
    setError("");
    try {
      await downloadBillingPdf(
        documentRef.current,
        `invoice-${invoice.invoiceNo || nextNumber || "draft"}.pdf`,
      );
    } catch (pdfError) {
      setError(pdfError.message || "Unable to download the invoice PDF.");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div className="billing-maker">
      <header className="billing-maker-heading">
        <div><span className="eyebrow">CUSTOMER BILLING</span><h2>Invoice Maker</h2><p>Create a standalone invoice or start from a saved quotation.</p></div>
        <button type="button" className="primary-action" onClick={startNew}><FilePlus2 size={16} />New invoice</button>
      </header>
      {notice && <div className="quotation-notice" role="status">{notice}</div>}
      {error && <div className="page-state page-state-error quotation-error" role="alert">{error}</div>}

      <div className="billing-editor-layout">
        <form className="billing-form-panel" onSubmit={persist}>
          <div className="billing-panel-title"><div><span className="eyebrow">INVOICE</span><h3>{invoice.invoiceNo || nextNumber || "Preparing number…"}</h3></div><strong>{money.format(totals.total)}</strong></div>
          <label className="quotation-field">
            <span>Create from saved quotation</span>
            <select value={invoice.quotationId || ""} onChange={(event) => startFromQuotation(event.target.value)}>
              <option value="">Standalone invoice</option>
              {quotations.map((quote) => <option key={quote.id} value={quote.id}>{quote.quoteNo} · {quote.customerName}</option>)}
            </select>
          </label>
          <div className="quotation-fields-grid">
            <label className="quotation-field"><span>Customer name *</span><input value={invoice.customerName} onChange={(event) => setField("customerName", event.target.value)} required maxLength="160" /></label>
            <label className="quotation-field"><span>Phone number *</span><input type="tel" value={invoice.customerPhone} onChange={(event) => setField("customerPhone", event.target.value)} required minLength="7" maxLength="32" /></label>
            <label className="quotation-field"><span>Email</span><input type="email" value={invoice.customerEmail} onChange={(event) => setField("customerEmail", event.target.value)} /></label>
            <label className="quotation-field"><span>Invoice date *</span><input type="date" value={invoice.invoiceDate} onChange={(event) => setField("invoiceDate", event.target.value)} required /></label>
            <label className="quotation-field"><span>Due date</span><input type="date" value={invoice.dueDate || ""} onChange={(event) => setField("dueDate", event.target.value)} min={invoice.invoiceDate} /></label>
            <label className="quotation-field"><span>Status</span><select value={invoice.status} onChange={(event) => setField("status", event.target.value)}><option value="draft">Draft</option><option value="issued">Issued</option></select></label>
          </div>
          <label className="quotation-field"><span>Billing address *</span><textarea rows="2" value={invoice.billingAddress} onChange={(event) => setField("billingAddress", event.target.value)} required maxLength="2000" /></label>

          <div className="billing-line-items-heading"><h3>Invoice items</h3><button type="button" className="secondary-action" onClick={addItem}><Plus size={15} />Add item</button></div>
          <div className="quotation-item-table-wrap">
            <table className="quotation-item-editor billing-item-editor">
              <thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th><th /></tr></thead>
              <tbody>
                {invoice.items.map((item, index) => (
                  <tr key={`${index}-${item.description}`}>
                    <td><input aria-label={`Invoice item ${index + 1} description`} value={item.description} onChange={(event) => updateItem(index, "description", event.target.value)} required maxLength="240" /></td>
                    <td><input aria-label={`Invoice item ${index + 1} quantity`} type="number" min="0.01" step="0.01" value={item.qty} onChange={(event) => updateItem(index, "qty", event.target.value)} required /></td>
                    <td><input aria-label={`Invoice item ${index + 1} rate`} type="number" min="0" step="0.01" value={item.rate} onChange={(event) => updateItem(index, "rate", event.target.value)} required /></td>
                    <td>{money.format(totals.items[index]?.amount || 0)}</td>
                    <td><button className="quotation-icon-button is-danger" type="button" onClick={() => removeItem(index)} aria-label={`Remove invoice item ${index + 1}`} disabled={invoice.items.length === 1}><Trash2 size={15} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="quotation-fields-grid billing-tax-fields">
            <label className="quotation-field"><span>Discount (₹)</span><input type="number" min="0" step="0.01" value={invoice.discount} onChange={(event) => setField("discount", event.target.value)} /></label>
            <label className="quotation-field"><span>GST (%)</span><input type="number" min="0" max="100" step="0.01" value={invoice.gstPercent} onChange={(event) => setField("gstPercent", event.target.value)} /></label>
          </div>
          <label className="quotation-field"><span>Notes / payment terms</span><textarea rows="3" value={invoice.notes} onChange={(event) => setField("notes", event.target.value)} maxLength="10000" /></label>
          <div className="billing-save-actions">
            <button type="submit" className="primary-action" disabled={isSaving}><FileText size={16} />{isSaving ? "Saving…" : "Save invoice"}</button>
            <button type="button" className="secondary-action" disabled={isDownloading} onClick={downloadPdf}><Download size={16} />Download PDF</button>
            <button type="button" className="secondary-action" onClick={printBillingDocument}><Printer size={16} />Print</button>
            {invoice.id && <button type="button" className="secondary-action is-danger" onClick={removeInvoice}><Trash2 size={16} />Delete</button>}
          </div>
        </form>

        <section className="billing-document-panel">
          <div className="quotation-preview-heading"><div><span className="eyebrow">DOCUMENT PREVIEW</span><h2>Invoice</h2></div><span>A4</span></div>
          <div ref={documentRef} className="billing-print-document">
            <BillingDocumentPreview type="invoice" value={{ ...invoice, invoiceNo: invoice.invoiceNo || nextNumber }} totals={totals} employeeName={user?.name} />
          </div>
        </section>
      </div>

      <section className="records-card quotation-saved-card">
        <div className="employee-history-heading">
          <div><h2>Saved invoices</h2><p>Invoices with payments recorded cannot be deleted.</p></div>
          <label className="quotation-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search invoice, customer or phone" /></label>
        </div>
        {isLoading ? <div className="page-state">Loading invoices…</div> : invoices.length === 0 ? <div className="page-state"><strong>No invoices found</strong><span>Saved invoices will appear here.</span></div> : (
          <div className="table-scroll"><table className="data-table quotation-saved-table"><thead><tr><th>Invoice</th><th>Customer</th><th>Date</th><th>Total</th><th>Balance</th><th>Actions</th></tr></thead>
            <tbody>{invoices.map((saved) => <tr key={saved.id}><td><strong>{saved.invoiceNo}</strong></td><td><span className="table-primary">{saved.customerName}</span><span className="table-secondary">{saved.customerPhone}</span></td><td>{saved.invoiceDate}</td><td>{money.format(Number(saved.total))}</td><td>{money.format(Number(saved.balance))}</td><td><button className="quotation-icon-button" type="button" onClick={() => openInvoice(saved.id)} aria-label={`Open ${saved.invoiceNo}`}><FileText size={15} /></button></td></tr>)}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
