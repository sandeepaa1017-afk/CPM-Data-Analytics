import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { quickAddPresets } from "./quotationDefaults.js";

const steps = [
  ["customer", "Customer"],
  ["move", "Move details"],
  ["charges", "Charges"],
  ["extras", "Extras"],
];
const moneyFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function Field({ label, value, onChange, type = "text", required = false, ...props }) {
  return (
    <label className="quotation-field">
      <span>{label}{required && <b aria-hidden="true"> *</b>}</span>
      <input
        type={type}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        {...props}
      />
    </label>
  );
}

function SelectField({ label, value, onChange, children }) {
  return (
    <label className="quotation-field">
      <span>{label}</span>
      <select value={value ?? ""} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  );
}

export default function QuotationForm({ value, onChange, nextNumber }) {
  const [activeStep, setActiveStep] = useState(0);
  const [checklistDraft, setChecklistDraft] = useState("");

  function setField(key, nextValue) {
    onChange({ ...value, [key]: nextValue });
  }

  function setDetail(key, nextValue) {
    onChange({
      ...value,
      details: { ...value.details, [key]: nextValue },
    });
  }

  function updateItem(index, key, nextValue) {
    onChange({
      ...value,
      items: value.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: nextValue } : item,
      ),
    });
  }

  function addItem(description = "") {
    onChange({
      ...value,
      items: [
        ...value.items,
        {
          description,
          qty: "1",
          rate: "0",
          partLoadAmount: "",
          fullLoadAmount: "",
        },
      ],
    });
  }

  function removeItem(index) {
    onChange({
      ...value,
      items: value.items.filter((_, itemIndex) => itemIndex !== index),
    });
  }

  function addChecklistItem(event) {
    event.preventDefault();
    const name = checklistDraft.trim();
    if (!name) return;
    setDetail("checklistItems", [
      ...(value.details.checklistItems || []),
      { name, quantity: 1, selected: true },
    ]);
    setChecklistDraft("");
  }

  function updateChecklistItem(index, changes) {
    setDetail(
      "checklistItems",
      (value.details.checklistItems || []).map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...changes } : item,
      ),
    );
  }

  function removeChecklistItem(index) {
    setDetail(
      "checklistItems",
      (value.details.checklistItems || []).filter((_, itemIndex) => itemIndex !== index),
    );
  }

  return (
    <div className="quotation-form">
      <div className="quotation-step-indicator" aria-label="Quotation form sections">
        {steps.map(([key, label], index) => (
          <button
            type="button"
            key={key}
            className={index === activeStep ? "is-active" : ""}
            aria-current={index === activeStep ? "step" : undefined}
            onClick={() => setActiveStep(index)}
          >
            <span>{index + 1}</span>{label}
          </button>
        ))}
      </div>

      <section className={`quotation-form-step${activeStep === 0 ? " is-active" : ""}`}>
        <div className="quotation-form-heading">
          <div><span className="eyebrow">STEP 1</span><h2>Customer details</h2></div>
          <strong>{value.quoteNo || nextNumber || "Number assigned on save"}</strong>
        </div>
        <div className="quotation-fields-grid">
          <SelectField
            label="Address customer as"
            value={value.details.customerPrefix}
            onChange={(next) => setDetail("customerPrefix", next)}
          >
            {["Miss", "Mr.", "Mrs.", "M/s"].map((item) => <option key={item}>{item}</option>)}
          </SelectField>
          <Field label="Customer name" value={value.customerName} onChange={(next) => setField("customerName", next)} required autoComplete="name" />
          <Field label="Phone number" value={value.customerPhone} onChange={(next) => setField("customerPhone", next)} required type="tel" autoComplete="tel" />
          <Field label="Email (optional)" value={value.customerEmail} onChange={(next) => setField("customerEmail", next)} type="email" autoComplete="email" />
          <Field label="Customer GST no." value={value.details.customerGstNo} onChange={(next) => setDetail("customerGstNo", next)} />
          <Field label="Landmark" value={value.details.landmark} onChange={(next) => setDetail("landmark", next)} />
        </div>
        <Field label="Pickup address" value={value.pickupAddress} onChange={(next) => setField("pickupAddress", next)} required />
        <Field label="Drop / delivery address" value={value.dropAddress} onChange={(next) => setField("dropAddress", next)} required />
      </section>

      <section className={`quotation-form-step${activeStep === 1 ? " is-active" : ""}`}>
        <div className="quotation-form-heading">
          <div><span className="eyebrow">STEP 2</span><h2>Move details</h2></div>
        </div>
        <div className="quotation-fields-grid">
          <SelectField label="Service type" value={value.serviceType} onChange={(next) => setField("serviceType", next)}>
            <option value="home_shifting">Home shifting</option>
            <option value="office">Office relocation</option>
            <option value="vehicle">Vehicle transport</option>
            <option value="storage">Storage</option>
          </SelectField>
          <SelectField label="House / office size" value={value.houseSize} onChange={(next) => setField("houseSize", next)}>
            {["Studio", "1 BHK", "2 BHK", "3 BHK", "4 BHK", "5 BHK+", "Small office", "Large office"].map((item) => <option key={item}>{item}</option>)}
          </SelectField>
          <Field label="Moving date" type="date" value={value.movingDate} onChange={(next) => setField("movingDate", next)} required />
          <Field label="Delivery time" value={value.details.deliveryTime} onChange={(next) => setDetail("deliveryTime", next)} placeholder="e.g. 10:00 AM – 2:00 PM" />
          <Field label="Approx. distance (km)" type="number" min="0" step="0.1" value={value.distanceKm} onChange={(next) => setField("distanceKm", next)} />
          <Field label="Vehicle type" value={value.details.vehicleType} onChange={(next) => setDetail("vehicleType", next)} placeholder="e.g. 14 ft container" />
          <Field label="Pickup floor" value={value.pickupFloor} onChange={(next) => setField("pickupFloor", next)} />
          <label className="quotation-check-field"><input type="checkbox" checked={value.pickupLift} onChange={(event) => setField("pickupLift", event.target.checked)} /> Lift available at pickup</label>
          <Field label="Delivery floor" value={value.deliveryFloor} onChange={(next) => setField("deliveryFloor", next)} />
          <label className="quotation-check-field"><input type="checkbox" checked={value.deliveryLift} onChange={(event) => setField("deliveryLift", event.target.checked)} /> Lift available at delivery</label>
          <Field label="Services text" value={value.details.servicesText} onChange={(next) => setDetail("servicesText", next)} placeholder="Household packing and moving" />
          <Field label="Date of packing and moving" type="date" value={value.details.dateOfPackingAndMoving} onChange={(next) => setDetail("dateOfPackingAndMoving", next)} />
        </div>
      </section>

      <section className={`quotation-form-step${activeStep === 2 ? " is-active" : ""}`}>
        <div className="quotation-form-heading">
          <div><span className="eyebrow">STEP 3</span><h2>Charges and line items</h2></div>
          <SelectField label="Quote using" value={value.loadType} onChange={(next) => setField("loadType", next)}>
            <option value="part">Part load / sharing load</option>
            <option value="full">Full load</option>
          </SelectField>
        </div>
        <div className="quotation-presets">
          <span>Quick add</span>
          {quickAddPresets.map(([label, description]) => (
            <button type="button" className="secondary-action" key={label} onClick={() => addItem(description)}>
              <Plus size={14} />{label}
            </button>
          ))}
        </div>
        <div className="quotation-item-table-wrap">
          <table className="quotation-item-editor">
            <thead>
              <tr><th>S. No.</th><th>Particulars</th><th>Qty</th><th>Rate</th><th>Part load</th><th>Full load</th><th>Selected amount</th><th /></tr>
            </thead>
            <tbody>
              {value.items.map((item, index) => {
                const alternate = value.loadType === "part" ? item.partLoadAmount : item.fullLoadAmount;
                const rate = alternate === "" || alternate == null ? Number(item.rate || 0) : Number(alternate || 0);
                return (
                  <tr key={`${index}-${item.description}`}>
                    <td>{index + 1}</td>
                    <td><input aria-label={`Item ${index + 1} description`} value={item.description} onChange={(event) => updateItem(index, "description", event.target.value)} required /></td>
                    <td><input aria-label={`Item ${index + 1} quantity`} type="number" min="0.01" step="0.01" value={item.qty} onChange={(event) => updateItem(index, "qty", event.target.value)} /></td>
                    <td><input aria-label={`Item ${index + 1} rate`} type="number" min="0" step="0.01" value={item.rate} onChange={(event) => updateItem(index, "rate", event.target.value)} /></td>
                    <td><input aria-label={`Item ${index + 1} part load amount`} type="number" min="0" step="0.01" value={item.partLoadAmount} onChange={(event) => updateItem(index, "partLoadAmount", event.target.value)} /></td>
                    <td><input aria-label={`Item ${index + 1} full load amount`} type="number" min="0" step="0.01" value={item.fullLoadAmount} onChange={(event) => updateItem(index, "fullLoadAmount", event.target.value)} /></td>
                    <td>{moneyFormat.format(Number(item.qty || 1) * rate)}</td>
                    <td><button className="quotation-icon-button" type="button" onClick={() => removeItem(index)} aria-label={`Remove ${item.description || `item ${index + 1}`}`}><Trash2 size={16} /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <button type="button" className="secondary-action quotation-add-row" onClick={() => addItem()}>
          <Plus size={15} /> Add line item
        </button>
      </section>

      <section className={`quotation-form-step${activeStep === 3 ? " is-active" : ""}`}>
        <div className="quotation-form-heading">
          <div><span className="eyebrow">STEP 4</span><h2>Extras and payment terms</h2></div>
        </div>
        <div className="quotation-fields-grid">
          <SelectField label="Discount type" value={value.discountType} onChange={(next) => setField("discountType", next)}>
            <option value="flat">Flat amount</option><option value="percent">Percentage</option>
          </SelectField>
          <Field label={value.discountType === "percent" ? "Discount (%)" : "Discount (₹)"} type="number" min="0" step="0.01" value={value.discountValue} onChange={(next) => setField("discountValue", next)} />
          <Field label="Surcharge (%)" type="number" min="0" max="100" step="0.01" value={value.surchargePercent} onChange={(next) => setField("surchargePercent", next)} />
          <Field label="Insurance transit risk (%)" type="number" min="0" max="100" step="0.01" value={value.insurancePercent} onChange={(next) => setField("insurancePercent", next)} />
          <Field label="Declared value (₹)" type="number" min="0" step="0.01" value={value.declaredValue} onChange={(next) => setField("declaredValue", next)} />
          <Field label="GST (%)" type="number" min="0" max="100" step="0.01" value={value.gstPercent} onChange={(next) => setField("gstPercent", next)} />
          <label className="quotation-check-field"><input type="checkbox" checked={value.gstEnabled} onChange={(event) => setField("gstEnabled", event.target.checked)} /> Add GST to quotation total</label>
          <Field label="Token advance (₹)" type="number" min="0" step="0.01" value={value.advance} onChange={(next) => setField("advance", next)} />
          <Field label="Pickup payment split (%)" type="number" min="0" max="100" step="1" value={value.pickupPaymentPercent} onChange={(next) => setField("pickupPaymentPercent", next)} />
          <Field label="Quotation valid until" type="date" value={value.details.validityDate} onChange={(next) => setDetail("validityDate", next)} />
          <SelectField label="Quotation status" value={value.status} onChange={(next) => setField("status", next)}>
            <option value="draft">Draft</option><option value="sent">Sent</option>
          </SelectField>
          <Field label="Type of service (printed)" value={value.details.servicesText} onChange={(next) => setDetail("servicesText", next)} />
        </div>
        <Field label="Remark" value={value.details.remark} onChange={(next) => setDetail("remark", next)} />
        <label className="quotation-field">
          <span>Notes and terms</span>
          <textarea rows="3" value={value.notes} onChange={(event) => setField("notes", event.target.value)} />
        </label>
        <div className="quotation-checklist-editor">
          <h3>Selected checklist items</h3>
          <form onSubmit={addChecklistItem} className="quotation-checklist-add">
            <input aria-label="Checklist item" value={checklistDraft} onChange={(event) => setChecklistDraft(event.target.value)} placeholder="Add an item to move" />
            <button className="secondary-action" type="submit"><Plus size={15} />Add</button>
          </form>
          {(value.details.checklistItems || []).map((item, index) => (
            <div className="quotation-checklist-row" key={`${item.name}-${index}`}>
              <label><input type="checkbox" checked={item.selected !== false} onChange={(event) => updateChecklistItem(index, { selected: event.target.checked })} />{item.name}</label>
              <input aria-label={`${item.name} quantity`} type="number" min="1" value={item.quantity} onChange={(event) => updateChecklistItem(index, { quantity: Number(event.target.value) })} />
              <button className="quotation-icon-button" type="button" onClick={() => removeChecklistItem(index)} aria-label={`Remove ${item.name}`}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
        <label className="quotation-field">
          <span>Customer's item list message</span>
          <textarea rows="4" value={value.details.customerItemListMessage} onChange={(event) => setDetail("customerItemListMessage", event.target.value)} placeholder="Customer-provided inventory and special instructions" />
        </label>
      </section>

      <div className="quotation-step-controls">
        <button type="button" className="secondary-action" disabled={activeStep === 0} onClick={() => setActiveStep((step) => Math.max(0, step - 1))}>Back</button>
        <span>Section {activeStep + 1} of {steps.length}</span>
        <button type="button" className="primary-action" disabled={activeStep === steps.length - 1} onClick={() => setActiveStep((step) => Math.min(steps.length - 1, step + 1))}>Next section</button>
      </div>
    </div>
  );
}
