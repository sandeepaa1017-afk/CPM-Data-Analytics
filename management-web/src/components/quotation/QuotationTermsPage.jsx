import companyConfig from "../../config/companyConfig.js";
import terms from "../../config/terms.js";

function TermList({ items, start = 1, redFrom }) {
  return (
    <ol className="quotation-term-list" start={start}>
      {items.map((item, index) => (
        <li className={redFrom != null && index >= redFrom ? "is-emphasized" : ""} key={item}>
          {item.replaceAll("{company}", companyConfig.name)}
        </li>
      ))}
    </ol>
  );
}

export default function QuotationTermsPage() {
  return (
    <article className="quotation-paper quotation-page quotation-terms-page">
      <header className="quotation-terms-header">
        <img src={companyConfig.logo} alt="" />
        <div><h2>{companyConfig.name}</h2><span>Service information for customers</span></div>
      </header>
      <h2 className="quotation-page-heading">GENERAL TERMS AND CONDITIONS</h2>
      <TermList items={terms.general} redFrom={terms.general.length - 3} />
      <h2 className="quotation-page-heading quotation-subsection-heading">TRANSIT RISK COVERAGE</h2>
      <ol className="quotation-term-list quotation-alpha-list" type="A">
        {terms.transitRisk.map((item) => <li key={item}>{item.replaceAll("{company}", companyConfig.name)}</li>)}
      </ol>
      <footer className="quotation-terms-page-footer">
        {companyConfig.name} · {companyConfig.websites.join(" · ")}
      </footer>
    </article>
  );
}
