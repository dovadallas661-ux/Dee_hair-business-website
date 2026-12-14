import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { publicApi } from "../services/api";
import { formatPrice } from "./ProductCard";
import { useStorefront } from "./StorefrontContext";

const NIGERIAN_STATES = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","Federal Capital Territory","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];
const bankDetails = {
  bank: import.meta.env.VITE_BANK_NAME,
  accountName: import.meta.env.VITE_BANK_ACCOUNT_NAME,
  accountNumber: import.meta.env.VITE_BANK_ACCOUNT_NUMBER,
};
const ORDER_DRAFT_KEY = "dee-hairlab-order-draft-v1";

function createRequestKey() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { cartDetails, cartSubtotal, removeFromCart, settings } = useStorefront();
  const [form, setForm] = useState({ customer_name: "", customer_email: "", customer_phone: "", delivery_address: "", delivery_state: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [deliveryQuote, setDeliveryQuote] = useState(null);
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [evidenceNote, setEvidenceNote] = useState("");
  const [evidenceMessage, setEvidenceMessage] = useState("");
  const orderDraft = useRef(null);
  const configuredBank = {
    bank: settings?.payment?.bank_name || bankDetails.bank,
    accountName: settings?.payment?.account_name || bankDetails.accountName,
    accountNumber: settings?.payment?.account_number || bankDetails.accountNumber,
  };
  const bankConfigured = Boolean(configuredBank.bank && configuredBank.accountName && configuredBank.accountNumber);
  const itemsPayload = useMemo(() => cartDetails.map((item) => ({
    productId: item.productId,
    quantity: item.quantity,
    variationIds: item.variationIds,
  })), [cartDetails]);
  const getIdempotencyKey = (payload) => {
    const fingerprint = JSON.stringify(payload);
    if (orderDraft.current?.fingerprint === fingerprint) return orderDraft.current.key;
    try {
      const saved = JSON.parse(sessionStorage.getItem(ORDER_DRAFT_KEY) || "null");
      if (saved?.fingerprint === fingerprint && typeof saved.key === "string") {
        orderDraft.current = saved;
        return saved.key;
      }
    } catch { /* Session storage may be unavailable. */ }
    const draft = { fingerprint, key: createRequestKey() };
    orderDraft.current = draft;
    try { sessionStorage.setItem(ORDER_DRAFT_KEY, JSON.stringify(draft)); } catch { /* Session storage may be unavailable. */ }
    return draft.key;
  };

  useEffect(() => {
    if (!form.delivery_state) { setDeliveryQuote(null); return undefined; }
    let live = true;
    setDeliveryLoading(true);
    publicApi.post("/api/orders/delivery-quote", { delivery_state: form.delivery_state })
      .then((response) => { if (live) setDeliveryQuote(response.data.data); })
      .catch((requestError) => { if (live) setDeliveryQuote({ configured: false, message: requestError.response?.data?.message || "Delivery pricing is not configured." }); })
      .finally(() => { if (live) setDeliveryLoading(false); });
    return () => { live = false; };
  }, [form.delivery_state]);

  const setField = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!cartDetails.length) { setError("Your bag is empty."); return; }
    if (!deliveryQuote?.delivery_fee && deliveryQuote?.configured !== true) { setError(deliveryQuote?.message || "Choose a state with configured delivery pricing."); return; }
    setSubmitting(true);
    try {
      const orderPayload = { ...form, items: itemsPayload };
      const response = await publicApi.post("/api/orders", {
        ...orderPayload,
        idempotency_key: getIdempotencyKey(orderPayload),
      });
      setReceipt(response.data.data);
      orderDraft.current = null;
      try { sessionStorage.removeItem(ORDER_DRAFT_KEY); } catch { /* Session storage may be unavailable. */ }
      cartDetails.forEach((item) => removeFromCart(item.productId, item.variationIds));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The order could not be recorded. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitEvidence = async (event) => {
    event.preventDefault();
    setEvidenceMessage("");
    if (!receipt || !evidenceFile) { setEvidenceMessage("Choose payment evidence to upload."); return; }
    const data = new FormData();
    data.append("file", evidenceFile);
    data.append("email", form.customer_email);
    data.append("phone", form.customer_phone);
    data.append("note", evidenceNote);
    try {
      const response = await publicApi.post(`/api/orders/track/${encodeURIComponent(receipt.order_number)}/evidence`, data);
      setEvidenceMessage(response.data.message);
      setEvidenceFile(null);
    } catch (requestError) {
      setEvidenceMessage(requestError.response?.data?.message || "Payment evidence could not be submitted.");
    }
  };

  if (receipt) return <main className="checkout-page content-width"><section className="checkout-success"><span className="store-eyebrow">ORDER RECEIVED</span><h1>Thank you, {form.customer_name.split(" ")[0]}.</h1><p>Your order <strong>{receipt.order_number}</strong> has been recorded. Payment is pending verification; the order is not confirmed or marked paid yet.</p><div className="checkout-transfer"><h2>Bank transfer</h2>{bankConfigured ? <dl><div><dt>Bank</dt><dd>{configuredBank.bank}</dd></div><div><dt>Account name</dt><dd>{configuredBank.accountName}</dd></div><div><dt>Account number</dt><dd>{configuredBank.accountNumber}</dd></div><div><dt>Subtotal</dt><dd>{formatPrice(receipt.subtotal)}</dd></div><div><dt>Delivery fee</dt><dd>{formatPrice(receipt.delivery_fee)}</dd></div><div><dt>Full amount</dt><dd>{formatPrice(receipt.total)}</dd></div></dl> : <p>Dee HairLab has not configured the bank account details. Do not transfer funds until contact information is confirmed.</p>}<p>{deliveryQuote?.delivery_period ? `Estimated delivery: ${deliveryQuote.delivery_period}.` : "Estimated delivery timing has not been configured."}{deliveryQuote?.delivery_instructions ? ` ${deliveryQuote.delivery_instructions}` : ""}</p>{settings?.payment?.instructions && <p>{settings.payment.instructions}</p>}</div><form className="checkout-evidence" onSubmit={submitEvidence}><h2>Submit payment evidence</h2><p>Upload a transfer receipt or screenshot after making the full payment.</p><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setEvidenceFile(event.target.files?.[0] || null)} /><textarea value={evidenceNote} onChange={(event) => setEvidenceNote(event.target.value)} maxLength={500} placeholder="Optional payment note" /><button className="outline-link" type="submit" disabled={!evidenceFile}>Submit evidence</button>{evidenceMessage && <p role="status">{evidenceMessage}</p>}</form><Link className="outline-link" to="/track">Track this order</Link></section></main>;

  if (!cartDetails.length) return <main className="checkout-page content-width"><section className="checkout-empty"><span className="store-eyebrow">CHECKOUT</span><h1>Your bag is empty</h1><p>Add a product before starting checkout.</p><Link className="outline-link" to="/shop">Shop the collection</Link></section></main>;

  return <main className="checkout-page content-width">
    <button type="button" className="checkout-back" onClick={() => navigate(-1)}>← Back</button>
    <div className="checkout-heading"><span className="store-eyebrow">SECURE CHECKOUT</span><h1>Delivery details</h1></div>
    <div className="checkout-layout">
      <form className="checkout-form" onSubmit={submit}>
        <label>Customer name<input name="customer_name" value={form.customer_name} onChange={setField} required maxLength={150} autoComplete="name" /></label>
        <label>Email address<input name="customer_email" type="email" value={form.customer_email} onChange={setField} required maxLength={254} autoComplete="email" /></label>
        <label>Phone number<input name="customer_phone" type="tel" value={form.customer_phone} onChange={setField} required minLength={7} maxLength={40} autoComplete="tel" /></label>
        <label>Delivery address<textarea name="delivery_address" value={form.delivery_address} onChange={setField} required maxLength={1000} rows={4} autoComplete="street-address" /></label>
        <label>Nigerian state<select name="delivery_state" value={form.delivery_state} onChange={setField} required><option value="">Select state</option>{NIGERIAN_STATES.map((state) => <option key={state} value={state}>{state}</option>)}</select></label>
        <fieldset className="checkout-payment"><legend>Payment method</legend><label><input type="radio" checked readOnly /> Bank transfer — full upfront payment</label></fieldset>
        {error && <p className="checkout-error" role="alert">{error}</p>}
        {form.delivery_state && <div className="delivery-quote" role="status">{deliveryLoading ? "Checking delivery fee…" : deliveryQuote?.configured ? <><strong>Delivery fee:</strong> {formatPrice(deliveryQuote.delivery_fee)} <span> · 5–7 days</span></> : <p className="checkout-error">{deliveryQuote?.message || "Delivery pricing is not configured."}</p>}</div>}
        <button type="submit" className="checkout-submit" disabled={submitting || deliveryLoading || deliveryQuote?.configured !== true}>{submitting ? "Recording order…" : "Submit order"}</button>
        <p className="checkout-disclaimer">Submitting records the order. Dee HairLab must verify payment before the order is confirmed.</p>
      </form>
      <aside className="checkout-summary"><h2>Order summary</h2>{cartDetails.map((item) => <article key={`${item.productId}:${item.variationIds.join(",")}`}><div><strong>{item.product.name}</strong>{item.selected.length > 0 && <p>{item.selected.map((option) => `${option.variation_name}: ${option.variation_value}`).join(" · ")}</p>}<span>Quantity: {item.quantity}</span></div><strong>{formatPrice(item.lineTotal)}</strong></article>)}<div className="checkout-total"><span>Subtotal</span><strong>{formatPrice(cartSubtotal)}</strong></div><div className="checkout-total"><span>Delivery fee</span><strong>{deliveryQuote?.configured ? formatPrice(deliveryQuote.delivery_fee) : "Select a state"}</strong></div><div className="checkout-total"><span>Total</span><strong>{deliveryQuote?.configured ? formatPrice(cartSubtotal + deliveryQuote.delivery_fee) : "—"}</strong></div><p>Delivery pricing must be configured before checkout can be submitted.</p></aside>
    </div>
  </main>;
}
