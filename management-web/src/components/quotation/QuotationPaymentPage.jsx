import companyConfig from "../../config/companyConfig.js";
import terms from "../../config/terms.js";

function BankTable() {
  const bank = companyConfig.bankDetails;
  const rows = [
    ["Account holder", bank.accountHolder],
    ["Account number", bank.accountNumber],
    ["Branch", bank.branch],
    ["IFSC", bank.ifsc],
    ["Bank", bank.bankName],
  ].filter(([, value]) => value);
  return (
    <table className="quotation-bank-table">
      <thead><tr><th colSpan="2">BANK DETAILS FOR PAYMENT</th></tr></thead>
      <tbody>
        {rows.length ? rows.map(([label, value]) => <tr key={label}><th>{label}</th><td>{value}</td></tr>) : (
          <tr><td colSpan="2">Bank details will be provided by the company.</td></tr>
        )}
      </tbody>
    </table>
  );
}

export default function QuotationPaymentPage({ quotation }) {
  const packDate = quotation.details?.dateOfPackingAndMoving || quotation.movingDate;

  return (
    <article className="quotation-paper quotation-page quotation-terms-page quotation-payment-terms-page">
      <header className="quotation-terms-header">
        <img src={companyConfig.logo} alt="" />
        <div><h2>{companyConfig.name}</h2><span>Quotation {quotation.quoteNo}</span></div>
      </header>
      <h2 className="quotation-page-heading">PAYMENT TERMS &amp; SERVICE POLICY</h2>
      <TermList items={terms.payment} />

      <footer className="quotation-moving-footer">
        <div className="quotation-moving-footer-brand">
          <img src={companyConfig.logo} alt={`${companyConfig.name} logo`} />
          <strong>{companyConfig.name}</strong>
        </div>
        <div className="quotation-moving-footer-fields">
          <div><span>Date of Packing and Moving</span><strong>{packDate || "________________"}</strong></div>
          <div><span>Type of Vehicle</span><strong>□ Two Wheeler　 □ Four Wheeler</strong></div>
        </div>
        <BankTable />
      </footer>
    </article>
  );
}

function TermList({ items }) {
  return (
    <ol className="quotation-term-list">
      {items.map((item) => <li key={item}>{item.replaceAll("{company}", companyConfig.name)}</li>)}
    </ol>
  );
}
