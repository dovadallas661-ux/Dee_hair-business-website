import { useMemo, useState } from "react";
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

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { cartDetails, cartSubtotal, removeFromCart } = useStorefront();
  const [form, setForm] = useState({ customer_name: "", customer_email: "", customer_phone: "", delivery_address: "", delivery_state: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(null);
  const bankConfigured = Boolean(bankDetails.bank && bankDetails.accountName && bankDetails.accountNumber);
  const itemsPayload = useMemo(() => cartDetails.map((item) => ({
    productId: item.productId,
    quantity: item.quantity,
    variationIds: item.variationIds,
  })), [cartDetails]);

  const setField = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!cartDetails.length) { setError("Your bag is empty."); return; }
    setSubmitting(true);
    try {
      const response = await publicApi.post("/api/orders", { ...form, items: itemsPayload });
      setReceipt(response.data.data);
      cartDetails.forEach((item) => removeFromCart(item.productId, item.variationIds));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The order could not be recorded. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) return <main className="checkout-page content-width"><section className="checkout-success"><span className="store-eyebrow">ORDER RECEIVED</span><h1>Thank you, {form.customer_name.split(" ")[0]}.</h1><p>Your order <strong>{receipt.order_number}</strong> has been recorded. Payment is pending verification; the order is not confirmed or marked paid yet.</p><div className="checkout-transfer"><h2>Bank transfer</h2>{bankConfigured ? <dl><div><dt>Bank</dt><dd>{bankDetails.bank}</dd></div><div><dt>Account name</dt><dd>{bankDetails.accountName}</dd></div><div><dt>Account number</dt><dd>{bankDetails.accountNumber}</dd></div><div><dt>Amount</dt><dd>{formatPrice(receipt.total)}</dd></div></dl> : <p>Dee HairLab will confirm the bank account details before payment.</p>}<p>Delivery fee: not calculated yet. It will be confirmed before payment. Pay the full total shown by Dee HairLab only.</p></div><Link className="outline-link" to="/shop">Continue shopping</Link></section></main>;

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
        <button type="submit" className="checkout-submit" disabled={submitting}>{submitting ? "Recording order…" : "Submit order"}</button>
        <p className="checkout-disclaimer">Submitting records the order. Dee HairLab must verify payment before the order is confirmed.</p>
      </form>
      <aside className="checkout-summary"><h2>Order summary</h2>{cartDetails.map((item) => <article key={`${item.productId}:${item.variationIds.join(",")}`}><div><strong>{item.product.name}</strong>{item.selected.length > 0 && <p>{item.selected.map((option) => `${option.variation_name}: ${option.variation_value}`).join(" · ")}</p>}<span>Quantity: {item.quantity}</span></div><strong>{formatPrice(item.lineTotal)}</strong></article>)}<div className="checkout-total"><span>Subtotal</span><strong>{formatPrice(cartSubtotal)}</strong></div><div className="checkout-total"><span>Delivery fee</span><strong>To be confirmed</strong></div><p>Delivery fees are not estimated or invented. Dee HairLab will confirm the fee before payment.</p></aside>
    </div>
  </main>;
}
