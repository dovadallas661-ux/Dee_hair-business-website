import { useEffect } from "react";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { formatPrice } from "./ProductCard";
import { useStorefront } from "./StorefrontContext";

export default function CartDrawer({ open, onClose }) {
  const { cartDetails, cartCount, cartSubtotal, updateCartQuantity, removeFromCart } = useStorefront();
  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open, onClose]);
  if (!open) return null;
  return <div className="cart-scrim" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
      <header className="cart-drawer-head">
        <div><span className="store-eyebrow">YOUR BAG</span><h2 id="cart-title">Shopping Bag ({cartCount})</h2></div>
        <button type="button" onClick={onClose} aria-label="Close shopping bag"><X /></button>
      </header>
      <div className="cart-drawer-body">
        {cartDetails.length ? cartDetails.map((item) => {
          const images = (item.product.media || []).filter((media) => media.media_type === "image" && media.media_url);
          const image = images[0];
          return <article className="cart-line" key={`${item.productId}:${item.variationIds.join(",")}`}>
            <Link to={`/product/${encodeURIComponent(item.product.slug)}`} onClick={onClose} className="cart-line-image">
              {image ? <img src={image.media_url} alt={image.alt_text || item.product.name} /> : <div className="image-space" />}
            </Link>
            <div className="cart-line-info">
              <Link to={`/product/${encodeURIComponent(item.product.slug)}`} onClick={onClose}>{item.product.name}</Link>
              {item.selected.length > 0 && <p>{item.selected.map((option) => `${option.variation_name}: ${option.variation_value}`).join(" · ")}</p>}
              <strong>{formatPrice(item.unitPrice)}</strong>
              <div className="cart-line-actions">
                <div className="quantity-control" aria-label={`Quantity for ${item.product.name}`}>
                  <button type="button" aria-label="Decrease quantity" onClick={() => updateCartQuantity(item.productId, item.variationIds, item.quantity - 1)} disabled={item.quantity <= 1}><Minus /></button>
                  <span>{item.quantity}</span>
                  <button type="button" aria-label="Increase quantity" onClick={() => updateCartQuantity(item.productId, item.variationIds, item.quantity + 1)} disabled={item.quantity >= 10}><Plus /></button>
                </div>
                <button type="button" className="cart-remove" aria-label={`Remove ${item.product.name} from bag`} onClick={() => removeFromCart(item.productId, item.variationIds)}><Trash2 /> Remove</button>
              </div>
            </div>
          </article>;
        }) : <div className="cart-empty"><ShoppingBag /><h3>Your bag is empty</h3><p>Explore the collection and add your next look.</p><Link className="primary-link" to="/shop" onClick={onClose}>Shop the collection</Link></div>}
      </div>
      {cartDetails.length > 0 && <footer className="cart-drawer-footer">
        <div className="cart-subtotal"><span>Subtotal</span><strong>{formatPrice(cartSubtotal)}</strong></div>
        <p>Delivery fee will be confirmed before payment. Full upfront bank transfer only.</p>
        <Link className="cart-checkout" to="/checkout" onClick={onClose}>Proceed to checkout</Link>
        <button type="button" className="cart-close-link" onClick={onClose}>Continue shopping</button>
      </footer>}
    </aside>
  </div>;
}
