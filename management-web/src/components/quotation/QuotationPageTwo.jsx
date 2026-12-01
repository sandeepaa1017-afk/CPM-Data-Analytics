import companyConfig from "../../config/companyConfig.js";
import { calculateQuotation } from "./quotationDefaults.js";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export default function QuotationPageTwo({ quotation }) {
  const totals = calculateQuotation(quotation);
  const badges = companyConfig.certificationBadges.filter((badge) => badge.image);
  const gallery = companyConfig.galleryImages.filter(Boolean);

  return (
    <article className="quotation-paper quotation-page quotation-page-two">
      <h2 className="quotation-page-heading">PAYMENT SCHEDULE</h2>
      <p className="quotation-page-subtitle">
        Amounts below are calculated from the selected quotation total and payment split.
      </p>
      <div className="quotation-payment-cards">
        <section>
          <span>At Pickup</span>
          <strong>{money.format(totals.pickupPayment)}</strong>
          <small>{quotation.pickupPaymentPercent}% of balance · payable after loading</small>
        </section>
        <section>
          <span>At Delivery</span>
          <strong>{money.format(totals.deliveryPayment)}</strong>
          <small>{100 - Number(quotation.pickupPaymentPercent || 0)}% of balance · before unloading</small>
        </section>
        <section>
          <span>Token Amount</span>
          <strong>{money.format(totals.advance)}</strong>
          <small>Advance adjusted against the quotation total</small>
        </section>
      </div>

      <section className="quotation-badges-section">
        <h3>Certifications</h3>
        {badges.length ? (
          <div className="quotation-badge-grid">
            {badges.map((badge) => (
              <figure key={badge.name}>
                <img src={badge.image} alt={badge.name} />
                <figcaption>{badge.name}</figcaption>
              </figure>
            ))}
          </div>
        ) : <p className="quotation-muted">No certification badges are configured.</p>}
      </section>

      {gallery.length > 0 && (
        <section className="quotation-gallery-section">
          <h3>Our moving service</h3>
          <div className="quotation-gallery-grid">
            {gallery.map((image, index) => <img src={image} alt={`Moving service ${index + 1}`} key={image} />)}
          </div>
        </section>
      )}

      <div className="quotation-page-two-note">
        <strong>Quotation summary</strong>
        <span>{quotation.quoteNo} · {quotation.customerName || "Customer"} · {quotation.serviceType?.replaceAll("_", " ")}</span>
      </div>
    </article>
  );
}
