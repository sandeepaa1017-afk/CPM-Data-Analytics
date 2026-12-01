import {
  Copy,
  Download,
  FilePlus2,
  FileText,
  Pencil,
  Printer,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import QuotationForm from "../components/quotation/QuotationForm.jsx";
import QuotationPreview from "../components/quotation/QuotationPreview.jsx";
import InvoiceMaker from "../components/quotation/InvoiceMaker.jsx";
import PaymentReceiptMaker from "../components/quotation/PaymentReceiptMaker.jsx";
import {
  calculateQuotation,
  createEmptyQuotation,
  quotationFromResponse,
  quotationPayload,
} from "../components/quotation/quotationDefaults.js";
import companyConfig from "../config/companyConfig.js";
import {
  deleteQuotation,
  getNextQuotationNumber,
  getQuotation,
  getQuotations,
  saveQuotation,
} from "../services/api.js";
import { useAuth } from "../contexts/AuthContext.jsx";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export default function QuotationPage() {
  const { user } = useAuth();
  const [activeMaker, setActiveMaker] = useState("quotation");
  const [quotation, setQuotation] = useState(() => createEmptyQuotation());
  const [quotes, setQuotes] = useState([]);
  const [nextNumber, setNextNumber] = useState("");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");

  const totals = useMemo(() => calculateQuotation(quotation), [quotation]);

  const loadQuotes = useCallback(async () => {
    setIsLoading(true);
    setListError("");
    try {
      setQuotes(await getQuotations({ search }));
    } catch (loadError) {
      setListError(loadError.message || "Unable to load saved quotations.");
    } finally {
      setIsLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadQuotes();
  }, [loadQuotes]);

  useEffect(() => {
    let active = true;
    getNextQuotationNumber()
      .then(({ quoteNo }) => {
        if (active) setNextNumber(quoteNo);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to get the next quote number.");
      });
    return () => {
      active = false;
    };
  }, [quotation.id]);

  async function startNew() {
    setError("");
    setNotice("");
    try {
      const { quoteNo } = await getNextQuotationNumber();
      setNextNumber(quoteNo);
      setQuotation(createEmptyQuotation(quoteNo));
    } catch (loadError) {
      setError(loadError.message || "Unable to start a new quotation.");
    }
  }

  async function openQuote(id) {
    setError("");
    setNotice("");
    try {
      const saved = await getQuotation(id);
      setQuotation(quotationFromResponse(saved));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (loadError) {
      setError(loadError.message || "Unable to open this quotation.");
    }
  }

  async function persist(statusOverride) {
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = quotationPayload({
        ...quotation,
        status: statusOverride || quotation.status,
      });
      const saved = await saveQuotation(payload);
      setQuotation(quotationFromResponse(saved));
      setNextNumber(saved.quoteNo);
      setNotice(`Quotation ${saved.quoteNo} saved.`);
      await loadQuotes();
      return saved;
    } catch (saveError) {
      setError(saveError.message || "Unable to save the quotation.");
      return null;
    } finally {
      setIsSaving(false);
    }
  }

  async function duplicateQuote(id) {
    try {
      const source = quotationFromResponse(await getQuotation(id));
      const { quoteNo } = await getNextQuotationNumber();
      setQuotation({
        ...source,
        id: null,
        quoteNo,
        status: "draft",
      });
      setNextNumber(quoteNo);
      setNotice("Copy created. Save it to add a new quotation.");
    } catch (loadError) {
      setError(loadError.message || "Unable to duplicate this quotation.");
    }
  }

  async function removeQuote(quote) {
    if (!window.confirm(`Delete quotation ${quote.quoteNo} for ${quote.customerName}?`)) return;
    setError("");
    setNotice("");
    try {
      await deleteQuotation(quote.id);
      if (quotation.id === quote.id) await startNew();
      setNotice(`Quotation ${quote.quoteNo} deleted.`);
      await loadQuotes();
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete this quotation.");
    }
  }

  function printQuotation() {
    const previousTitle = document.title;
    document.title = `${quotation.quoteNo || "quotation"}-${quotation.customerName || "customer"}`;
    document.body.classList.add("quotation-printing");
    const finish = () => {
      document.body.classList.remove("quotation-printing");
      document.title = previousTitle;
      window.removeEventListener("afterprint", finish);
    };
    window.addEventListener("afterprint", finish);
    window.print();
  }

  async function downloadPdf() {
    setError("");
    setIsDownloading(true);
    try {
      const preview = document.querySelector(".quotation-preview");
      if (!preview) throw new Error("Quotation preview is not available.");
      const { default: html2pdf } = await import("html2pdf.js");
      const exportPreview = preview.cloneNode(true);
      exportPreview.style.width = "210mm";
      exportPreview.style.maxWidth = "none";
      exportPreview.style.gap = "0";
      exportPreview.querySelectorAll(".quotation-paper").forEach((page) => {
        page.style.width = "210mm";
        page.style.maxWidth = "none";
        page.style.height = "297mm";
        page.style.minHeight = "297mm";
        page.style.margin = "0";
        page.style.border = "0";
        page.style.boxShadow = "none";
        page.style.breakAfter = "page";
      });
      const safeName = [quotation.quoteNo || "draft", quotation.customerName || "customer"]
        .join("-")
        .replace(/[^a-z0-9_-]/gi, "-");
      await html2pdf()
        .set({
          filename: `quotation-${safeName}.pdf`,
          margin: 0,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            backgroundColor: "#ffffff",
            windowWidth: 794,
          },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
          pagebreak: { mode: ["css", "legacy"], avoid: [".quotation-paper"] },
        })
        .from(exportPreview)
        .save();
    } catch (pdfError) {
      setError(pdfError.message || "Unable to download the quotation PDF.");
    } finally {
      setIsDownloading(false);
    }
  }

  async function shareWhatsApp() {
    if (!quotation.customerPhone.trim()) {
      setError("Enter the customer's phone number before sharing.");
      return;
    }
    const popup = window.open("about:blank", "_blank");
    if (!popup) {
      setError("Allow pop-ups to open WhatsApp sharing.");
      return;
    }
    const saved = await persist("sent");
    if (!saved) {
      popup.close();
      return;
    }
    const total = calculateQuotation(quotation).total;
    let phone = quotation.customerPhone.replace(/\D/g, "");
    if (phone.length === 10) phone = `91${phone}`;
    if (phone.startsWith("0") && phone.length === 11) phone = `91${phone.slice(1)}`;
    const message = [
      `Hello ${quotation.customerName},`,
      `Your moving quotation ${saved.quoteNo} from ${companyConfig.name} is ready.`,
      `Estimated total: ${money.format(total)}.`,
      "Please contact us if you would like to confirm the booking.",
    ].join("\n");
    popup.location.href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }

  return (
    <section className="page-section data-page quotation-page-root">
      <header className="data-page-heading quotation-page-title">
        <div>
          <span className="eyebrow">EMPLOYEE SALES TOOL</span>
          <h1>Quotation Maker</h1>
          <p>Create quotations, invoices and payment receipts.</p>
        </div>
        {activeMaker === "quotation" && <button type="button" className="primary-action" onClick={startNew}>
          <FilePlus2 size={16} /> New quotation
        </button>}
      </header>

      <nav className="quotation-maker-tabs" aria-label="Billing document makers">
        <button type="button" className={activeMaker === "quotation" ? "is-active" : ""} aria-current={activeMaker === "quotation" ? "page" : undefined} onClick={() => setActiveMaker("quotation")}>
          <FileText size={16} /> Quotations
        </button>
        <button type="button" className={activeMaker === "invoice" ? "is-active" : ""} aria-current={activeMaker === "invoice" ? "page" : undefined} onClick={() => setActiveMaker("invoice")}>
          <FileText size={16} /> Invoices
        </button>
        <button type="button" className={activeMaker === "receipt" ? "is-active" : ""} aria-current={activeMaker === "receipt" ? "page" : undefined} onClick={() => setActiveMaker("receipt")}>
          <FileText size={16} /> Payment receipts
        </button>
      </nav>

      {activeMaker === "invoice" ? <InvoiceMaker /> : activeMaker === "receipt" ? <PaymentReceiptMaker /> : <>
      {notice && <div className="quotation-notice" role="status">{notice}</div>}
      {error && <div className="page-state page-state-error quotation-error" role="alert">{error}</div>}

      <section className="quotation-editor-layout">
        <div className="quotation-editor-panel">
          <div className="quotation-editor-actions">
            <div>
              <span className="eyebrow">{quotation.id ? "EDIT QUOTATION" : "NEW QUOTATION"}</span>
              <h2>{quotation.quoteNo || nextNumber || "Preparing number…"}</h2>
            </div>
            <div className="quotation-total-chip">
              <span>Grand total</span><strong>{money.format(totals.total)}</strong>
            </div>
          </div>
          <QuotationForm
            value={quotation}
            onChange={(next) => {
              setQuotation(next);
              setError("");
            }}
            nextNumber={nextNumber}
          />
          <div className="quotation-save-actions">
            <button type="button" className="primary-action" disabled={isSaving} onClick={() => persist()}>
              <FileText size={16} />{isSaving ? "Saving…" : "Save quotation"}
            </button>
            <button type="button" className="secondary-action" disabled={isDownloading} onClick={downloadPdf}>
              <Download size={16} />{isDownloading ? "Preparing PDF…" : "Download PDF"}
            </button>
            <button type="button" className="secondary-action" onClick={printQuotation}>
              <Printer size={16} />Print
            </button>
            <button type="button" className="secondary-action" disabled={isSaving} onClick={shareWhatsApp}>
              <Send size={16} />Share on WhatsApp
            </button>
          </div>
        </div>
        <div className="quotation-preview-panel">
          <div className="quotation-preview-heading">
            <div><span className="eyebrow">DOCUMENT PREVIEW</span><h2>Customer quotation</h2></div>
            <span>A4 · 5 pages</span>
          </div>
          <QuotationPreview quotation={quotation} employeeName={user?.name} />
        </div>
      </section>

      <section className="records-card quotation-saved-card">
        <div className="employee-history-heading">
          <div><h2>Saved quotations</h2><p>Open, update, duplicate or remove your quotations.</p></div>
          <label className="quotation-search">
            <Search size={16} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search customer or phone" />
          </label>
        </div>
        {isLoading ? (
          <div className="page-state" role="status">Loading quotations…</div>
        ) : listError ? (
          <div className="page-state page-state-error" role="alert">{listError}</div>
        ) : quotes.length === 0 ? (
          <div className="page-state"><strong>No quotations found</strong><span>Saved quotations will appear here.</span></div>
        ) : (
          <div className="table-scroll">
            <table className="data-table quotation-saved-table">
              <thead><tr><th>Quotation</th><th>Customer</th><th>Moving date</th><th>Amount</th><th>Status</th><th>Created by</th><th>Actions</th></tr></thead>
              <tbody>
                {quotes.map((quote) => (
                  <tr key={quote.id}>
                    <td><strong>{quote.quoteNo}</strong></td>
                    <td><span className="table-primary">{quote.customerName}</span><span className="table-secondary">{quote.customerPhone}</span></td>
                    <td>{quote.movingDate}</td>
                    <td>{money.format(Number(quote.total))}</td>
                    <td><span className={`quotation-status quotation-status-${quote.status}`}>{quote.status}</span></td>
                    <td>{quote.employeeName}</td>
                    <td>
                      <div className="quotation-row-actions">
                        <button className="quotation-icon-button" type="button" onClick={() => openQuote(quote.id)} aria-label={`Edit ${quote.quoteNo}`} title="Open and edit"><Pencil size={15} /></button>
                        <button className="quotation-icon-button" type="button" onClick={() => duplicateQuote(quote.id)} aria-label={`Duplicate ${quote.quoteNo}`} title="Duplicate"><Copy size={15} /></button>
                        <button className="quotation-icon-button is-danger" type="button" onClick={() => removeQuote(quote)} aria-label={`Delete ${quote.quoteNo}`} title="Delete"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </>}
    </section>
  );
}
