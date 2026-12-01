import companyConfig from "../../config/companyConfig.js";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function display(value) {
  return value || "—";
}

function dateLabel(value) {
  if (!value) return "—";
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(parsed);
}

function CompanyHeader() {
  return (
    <header className="billing-company-header">
      <img src={companyConfig.logo} alt={`${companyConfig.name} logo`} />
      <div>
        <h2>{companyConfig.name}</h2>
        <p>{companyConfig.tagline}</p>
        <span>{companyConfig.headOfficeAddress}</span>
        <span>{[companyConfig.email, ...companyConfig.websites].filter(Boolean).join(" · ")}</span>
        {companyConfig.gstNo && <span>GSTIN: {companyConfig.gstNo}</span>}
      </div>
    </header>
  );
}

function Signature({ employeeName }) {
  return (
    <div className="billing-signature">
      <span>For {companyConfig.name}</span>
      {companyConfig.authorisedSignatoryImage && (
        <img src={companyConfig.authorisedSignatoryImage} alt="Authorised signatory" />
      )}
      <strong>Authorised Signatory</strong>
      <small>{employeeName ? `Prepared by ${employeeName}` : " "}</small>
    </div>
  );
}

export default function BillingDocumentPreview({
  type,
  value,
  totals,
  employeeName,
  invoice,
}) {
  const isReceipt = type === "receipt";
  const number = isReceipt ? value.receiptNo : value.invoiceNo;
  const title = isReceipt ? "PAYMENT RECEIPT" : "TAX INVOICE";
  const paidAmount = Number(value.paidAmount || 0);

  return (
    <article className={`billing-document billing-document-${type}`}>
      <CompanyHeader />
      <div className="billing-document-title">
        <div>
          <span>{title}</span>
          <h1>{display(number)}</h1>
        </div>
        <span className="billing-document-copy">{isReceipt ? "Original for customer" : value.status}</span>
      </div>

      <section className="billing-parties">
        <div>
          <span className="billing-label">{isReceipt ? "Received from" : "Bill to"}</span>
          <strong>{display(value.customerName)}</strong>
          <span>{display(value.customerPhone)}</span>
          {value.customerEmail && <span>{value.customerEmail}</span>}
          {!isReceipt && <span>{display(value.billingAddress)}</span>}
        </div>
        <div className="billing-meta">
          {isReceipt ? (
            <>
              <span><b>Receipt date</b>{dateLabel(value.paymentDate)}</span>
              <span><b>Payment method</b>{display(value.paymentMethodLabel || value.paymentMethod)}</span>
              <span><b>Invoice</b>{display(invoice?.invoiceNo || value.invoiceNo)}</span>
              <span><b>Reference</b>{display(value.transactionReference)}</span>
            </>
          ) : (
            <>
              <span><b>Invoice date</b>{dateLabel(value.invoiceDate)}</span>
              <span><b>Due date</b>{dateLabel(value.dueDate)}</span>
              <span><b>Quotation</b>{display(value.quotationNo)}</span>
            </>
          )}
        </div>
      </section>

      {isReceipt ? (
        <>
          <section className="billing-receipt-amount">
            <span>Amount received</span>
            <strong>{money.format(Number(value.amount || 0))}</strong>
          </section>
          {invoice && (
            <section className="billing-receipt-balance">
              <span>Invoice total: <b>{money.format(Number(invoice.total || 0))}</b></span>
              <span>Received to date: <b>{money.format(Number(invoice.paidAmount || 0))}</b></span>
              <span>Remaining balance: <b>{money.format(Number(invoice.balance || 0))}</b></span>
            </section>
          )}
          {value.notes && <section className="billing-notes"><b>Notes</b><p>{value.notes}</p></section>}
          <p className="billing-receipt-thanks">Thank you. This receipt confirms the payment received.</p>
        </>
      ) : (
        <>
          <table className="billing-items-table">
            <thead>
              <tr><th>#</th><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>
            </thead>
            <tbody>
              {(totals?.items || []).map((item, index) => (
                <tr key={`${item.description}-${index}`}>
                  <td>{index + 1}</td>
                  <td>{item.description}</td>
                  <td>{item.qty}</td>
                  <td>{money.format(Number(item.rate || 0))}</td>
                  <td>{money.format(Number(item.amount || 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <section className="billing-totals">
            <div><span>Subtotal</span><strong>{money.format(Number(totals?.subtotal || 0))}</strong></div>
            <div><span>Discount</span><strong>− {money.format(Number(totals?.discount || 0))}</strong></div>
            <div><span>GST ({value.gstPercent || 0}%)</span><strong>{money.format(Number(totals?.gst || 0))}</strong></div>
            <div className="billing-grand-total"><span>Invoice total</span><strong>{money.format(Number(totals?.total || 0))}</strong></div>
            {paidAmount > 0 && <div><span>Payments received</span><strong>{money.format(paidAmount)}</strong></div>}
            <div><span>Balance due</span><strong>{money.format(Math.max(0, Number(totals?.total || 0) - paidAmount))}</strong></div>
          </section>
          {value.notes && <section className="billing-notes"><b>Notes and terms</b><p>{value.notes}</p></section>}
        </>
      )}

      <footer className="billing-document-footer">
        <span>{companyConfig.bankDetails.bankName ? `Bank: ${companyConfig.bankDetails.bankName}` : companyConfig.name}</span>
        <Signature employeeName={employeeName} />
      </footer>
    </article>
  );
}
