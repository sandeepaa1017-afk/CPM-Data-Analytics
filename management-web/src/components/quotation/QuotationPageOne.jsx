import { calculateQuotation } from "./quotationDefaults.js";
import companyConfig from "../../config/companyConfig.js";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function show(value, fallback = "—") {
  return value == null || String(value).trim() === "" ? fallback : value;
}

function dateLabel(value) {
  if (!value) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function InfoCell({ label, children }) {
  return (
    <div className="quotation-info-cell">
      <span>{label}</span>
      <strong>{children || "—"}</strong>
    </div>
  );
}

export default function QuotationPageOne({ quotation, quoteNo }) {
  const details = quotation.details || {};
  const partTotals = calculateQuotation(quotation, "part");
  const fullTotals = calculateQuotation(quotation, "full");
  const charge = (item, index, mode) => {
    const alt = mode === "part" ? item.partLoadAmount : item.fullLoadAmount;
    const rate = alt === "" || alt == null ? Number(item.rate || 0) : Number(alt || 0);
    if (item.description?.toLowerCase().startsWith("insurance transit risk")) {
      const totals = mode === "part" ? partTotals : fullTotals;
      return totals.insurance;
    }
    return Number(item.qty || 1) * rate;
  };
  const partSums = partTotals;
  const fullSums = fullTotals;

  return (
    <article className="quotation-paper quotation-page quotation-page-one">
      <div className="quotation-jurisdiction">
        Subject to {show(companyConfig.jurisdictionCity)} Jurisdiction
      </div>
      <h1 className="quotation-document-title">QUOTATION</h1>

      <header className="quotation-company-header">
        <img src={companyConfig.logo} alt={`${companyConfig.name} logo`} />
        <div>
          <h2>{companyConfig.name}</h2>
          <p>{companyConfig.tagline}</p>
        </div>
      </header>

      <section className="quotation-company-contact">
        <div>
          <InfoCell label="Support number">{companyConfig.supportNumber}</InfoCell>
          <InfoCell label="Websites">{companyConfig.websites.join(" · ")}</InfoCell>
          <InfoCell label="Email">{companyConfig.email}</InfoCell>
        </div>
        <div>
          <InfoCell label="Head office">{companyConfig.headOfficeAddress}</InfoCell>
          <InfoCell label="Mobile">{companyConfig.mobileNumbers.join(" · ")}</InfoCell>
          <InfoCell label="Toll free">{companyConfig.tollFreeNumber}</InfoCell>
          <InfoCell label="GST / PAN / TAN">
            {[companyConfig.gstNo, companyConfig.pan, companyConfig.tan].filter(Boolean).join(" · ")}
          </InfoCell>
          <InfoCell label="Registration no.">{companyConfig.registrationNo}</InfoCell>
        </div>
      </section>

      <section className="quotation-parties-box">
        <div className="quotation-party-column">
          <h3>To, {show(details.customerPrefix, "Mr.")}</h3>
          <InfoCell label="Customer">{quotation.customerName}</InfoCell>
          <InfoCell label="Customer GST no.">{details.customerGstNo}</InfoCell>
          <InfoCell label="Phone">{quotation.customerPhone}</InfoCell>
          <InfoCell label="Landmark">{details.landmark}</InfoCell>
          <InfoCell label="Services">{details.servicesText}</InfoCell>
          <InfoCell label="Vehicle type">{details.vehicleType}</InfoCell>
        </div>
        <div className="quotation-party-column">
          <InfoCell label="Quotation no.">{quoteNo}</InfoCell>
          <InfoCell label="Date">{dateLabel(new Date().toISOString().slice(0, 10))}</InfoCell>
          <InfoCell label="From">{quotation.pickupAddress}</InfoCell>
          <InfoCell label="To">{quotation.dropAddress}</InfoCell>
          <InfoCell label="Delivery time">{details.deliveryTime}</InfoCell>
          <InfoCell label="Pickup floor / lift">
            {show(quotation.pickupFloor)} / {quotation.pickupLift ? "Lift available" : "No lift"}
          </InfoCell>
          <InfoCell label="Delivery floor / lift">
            {show(quotation.deliveryFloor)} / {quotation.deliveryLift ? "Lift available" : "No lift"}
          </InfoCell>
          <InfoCell label="Email">{quotation.customerEmail}</InfoCell>
          <InfoCell label="Moving date">{dateLabel(quotation.movingDate)}</InfoCell>
        </div>
      </section>

      <p className="quotation-thank-you">
        <strong>Dear Sir/Madam,</strong> Thank you for considering {companyConfig.name} for your move.
        We are pleased to share the following service and charge estimate based on the details provided.
      </p>

      <div className="quotation-charges-table-wrap">
        <table className="quotation-charges-table">
          <thead>
            <tr>
              <th>S. NO.</th>
              <th>PARTICULARS</th>
              <th>PART LOAD / SHARING LOAD</th>
              <th>FULL LOAD</th>
            </tr>
          </thead>
          <tbody>
            {quotation.items.map((item, index) => (
              <tr key={`${index}-${item.description}`}>
                <td>{index + 1}</td>
                <td>{show(item.description)}</td>
                <td className={quotation.loadType === "part" ? "is-selected" : ""}>
                  {money.format(charge(item, index, "part"))}
                </td>
                <td className={quotation.loadType === "full" ? "is-selected" : ""}>
                  {money.format(charge(item, index, "full"))}
                </td>
              </tr>
            ))}
            <tr className="quotation-total-row">
              <th colSpan="2">Total Amount</th>
              <td>{money.format(partSums.subtotal)}</td>
              <td>{money.format(fullSums.subtotal)}</td>
            </tr>
            <tr>
              <td colSpan="2">Surcharge ({show(quotation.surchargePercent, "0")}%)</td>
              <td>{money.format(partSums.surcharge)}</td>
              <td>{money.format(fullSums.surcharge)}</td>
            </tr>
            <tr>
              <td colSpan="2">
                GST ({show(quotation.gstPercent, "0")}%) · {quotation.gstEnabled ? "Added" : "Extra, not added in quotation"}
              </td>
              <td>{money.format(partSums.gst)}</td>
              <td>{money.format(fullSums.gst)}</td>
            </tr>
            <tr>
              <td colSpan="2">Token Advance</td>
              <td>{money.format(Number(quotation.advance || 0))}</td>
              <td>{money.format(Number(quotation.advance || 0))}</td>
            </tr>
            <tr>
              <td colSpan="2">Discount ({quotation.discountType === "percent" ? `${quotation.discountValue}%` : "Flat"})</td>
              <td>{money.format(partSums.discount)}</td>
              <td>{money.format(fullSums.discount)}</td>
            </tr>
            <tr className="quotation-grand-total-row">
              <th colSpan="2">Grand Total Amount</th>
              <th>{money.format(partSums.total)}</th>
              <th>{money.format(fullSums.total)}</th>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="quotation-page-one-footer">
        <p><strong>Remark:</strong> {show(details.remark)}</p>
        <p><strong>Approx. distance:</strong> {show(quotation.distanceKm, "0")} km</p>
        <p><strong>Validity:</strong> {dateLabel(details.validityDate)}</p>
        <p><strong>Payment split:</strong> Pickup {show(quotation.pickupPaymentPercent, "0")}% · Delivery {100 - Number(quotation.pickupPaymentPercent || 0)}%</p>
      </div>
    </article>
  );
}
