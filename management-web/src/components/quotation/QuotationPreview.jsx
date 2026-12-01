import { useMemo } from "react";
import QuotationChecklistPage from "./QuotationChecklistPage.jsx";
import QuotationPageOne from "./QuotationPageOne.jsx";
import QuotationPageTwo from "./QuotationPageTwo.jsx";
import QuotationPaymentPage from "./QuotationPaymentPage.jsx";
import QuotationTermsPage from "./QuotationTermsPage.jsx";
import { quotationTheme } from "../../config/quotationTheme.js";

export default function QuotationPreview({ quotation, employeeName }) {
  const quoteNo = quotation.quoteNo || "Number assigned on save";
  const theme = useMemo(() => quotationTheme, []);

  return (
    <section className="quotation-preview" style={theme} aria-label="Quotation preview">
      <QuotationPageOne quotation={quotation} quoteNo={quoteNo} />
      <QuotationPageTwo quotation={quotation} />
      <QuotationTermsPage />
      <QuotationPaymentPage quotation={quotation} />
      <QuotationChecklistPage quotation={quotation} employeeName={employeeName} />
    </section>
  );
}
