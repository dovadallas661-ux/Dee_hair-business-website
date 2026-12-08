import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Heart, X } from "lucide-react";
import { Link } from "react-router-dom";
import ProductOptions from "./ProductOptions";
import { formatPrice } from "./ProductCard";
import { isStoreFlag, useStorefront } from "./StorefrontContext";

export default function QuickViewModal({ product, onClose }) {
  const { wishlist, toggleWishlist, addToCart } = useStorefront();
  const [imageIndex, setImageIndex] = useState(0);
  const [selection, setSelection] = useState({ adjustment: 0, selectedItems: [], groups: {}, loaded: false });
  const images = (product?.media || []).filter((item) => item.media_type === "image" && item.media_url);
  useEffect(() => {
    if (!product) return undefined;
    const onKey = (event) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    document.body.classList.add("modal-open");
    return () => { window.removeEventListener("keydown", onKey); document.body.classList.remove("modal-open"); };
  }, [product, onClose]);
  if (!product) return null;
  const unavailable = isStoreFlag(product.is_sold_out) || (selection.loaded && Object.keys(selection.groups).length > 0 && Object.values(selection.groups).every((items) => items.every((item) => !item.is_available)));
  const canAsk = Object.values(selection.groups).every((items) => !items.some((item) => item.is_available) || selection.selectedItems.some((selected) => selected.variation_name === items[0]?.variation_name));

  return <div className="modal-scrim" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="quick-view" role="dialog" aria-modal="true" aria-labelledby="quick-title">
      <button className="modal-close" onClick={onClose} aria-label="Close quick view"><X /></button>
      <div className="quick-gallery"><div className="quick-image">{images.length ? <img src={images[imageIndex]?.media_url} alt={images[imageIndex]?.alt_text || product.name} /> : <div className="image-space" aria-label="Product image not available" />}</div>
        {images.length > 1 && <div className="gallery-controls"><button onClick={() => setImageIndex((i) => (i + images.length - 1) % images.length)} aria-label="Previous image"><ArrowLeft /></button><span>{imageIndex + 1} / {images.length}</span><button onClick={() => setImageIndex((i) => (i + 1) % images.length)} aria-label="Next image"><ArrowRight /></button></div>}
      </div>
      <div className="quick-details"><span className="store-eyebrow">QUICK VIEW</span><h2 id="quick-title">{product.name}</h2><strong className="quick-price">{formatPrice(Number(product.price) + selection.adjustment)}</strong><p className={`availability ${unavailable ? "unavailable" : "available"}`}>{unavailable ? "Out of Stock" : "In Stock"}</p>
        {product.description ? <p className="quick-description">{product.description}</p> : <p className="quick-description muted">No product description is available yet.</p>}
        {product.category_name && <p className="quick-category">Category: {product.category_name}</p>}
        <ProductOptions product={product} onSelectionChange={setSelection} />
        <button type="button" className={`wishlist-toggle ${wishlist.includes(Number(product.id)) ? "is-saved" : ""}`} onClick={() => toggleWishlist(product.id)}><Heart size={17} fill={wishlist.includes(Number(product.id)) ? "currentColor" : "none"} />{wishlist.includes(Number(product.id)) ? "Saved to Wishlist" : "Add to Wishlist"}</button>
        {Object.keys(selection.groups).length > 0 && <p className="options-hint">{canAsk ? "Your selected options are ready." : "Choose an available option to continue."}</p>}
        <button type="button" className="quick-add-cart" disabled={unavailable || !canAsk} onClick={() => { const result = addToCart(product, selection.selectedItems.map((item) => item.id)); if (result.ok) onClose(); }}>Add to shopping bag</button>
        <Link className="primary-link" to={`/product/${encodeURIComponent(product.slug)}`} onClick={onClose}>View full product details</Link>
      </div>
    </section>
  </div>;
}
