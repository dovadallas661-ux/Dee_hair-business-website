import { useMemo, useState } from "react";
import { ArrowLeftRight, Eye, Heart, SlidersHorizontal } from "lucide-react";
import { Link } from "react-router-dom";
import { isStoreFlag, useStorefront } from "./StorefrontContext";

export function formatPrice(value) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(value) || 0);
}

export function isNewProduct(product) {
  if (!product.created_at) return false;
  const created = new Date(product.created_at).getTime();
  return Number.isFinite(created) && Date.now() - created >= 0 && Date.now() - created <= 30 * 24 * 60 * 60 * 1000;
}

export function ProductCard({ product, onQuickView }) {
  const { wishlist, toggleWishlist, compare, toggleCompare, variations, getVariations } = useStorefront();
  const [imageIndex, setImageIndex] = useState(0);
  const images = useMemo(() => (product.media || []).filter((item) => item.media_type === "image" && item.media_url), [product.media]);
  const featured = isStoreFlag(product.is_featured);
  const soldOut = isStoreFlag(product.is_sold_out);
  const optionsAvailable = (variations[product.id] || []).some((item) => item.is_available);
  const saved = wishlist.includes(Number(product.id));
  const compared = compare.includes(Number(product.id));

  return <article className="product-card" onMouseEnter={() => { void getVariations(product.id); }} onFocusCapture={() => { void getVariations(product.id); }}>
    <div className="product-image">
      <Link className="product-image-link" to={`/product/${encodeURIComponent(product.slug)}`} aria-label={`View ${product.name}`}>
        {images.length ? <img src={images[imageIndex]?.media_url} alt={images[imageIndex]?.alt_text || product.name} loading="lazy" /> : <div className="image-space" aria-label="Product image not available" />}
      </Link>
      <div className="product-badges">{isNewProduct(product) && <span className="product-badge new-badge">New</span>}{featured && <span className="product-badge featured-badge">Featured</span>}{soldOut && <span className="product-badge sold-badge">Sold out</span>}</div>
      <div className="product-actions">
        <button type="button" onClick={() => onQuickView(product)}><Eye size={16} /> Quick View</button>
        <button type="button" aria-label={saved ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`} aria-pressed={saved} onClick={() => toggleWishlist(product.id)}><Heart size={17} fill={saved ? "currentColor" : "none"} /></button>
        <button type="button" aria-label={compared ? `Remove ${product.name} from comparison` : `Compare ${product.name}`} aria-pressed={compared} aria-disabled={!compared && compare.length >= 3} title={!compared && compare.length >= 3 ? "Compare up to three products; remove one first" : "Compare product"} onClick={() => { if (compared || compare.length < 3) toggleCompare(product.id); }}><ArrowLeftRight size={16} /></button>
        {optionsAvailable && <button type="button" className="options-action" onClick={() => onQuickView(product)}><SlidersHorizontal size={15} /> Select Options</button>}
      </div>
      {images.length > 1 && <div className="image-dots" aria-label={`${images.length} product images`}>{images.map((image, index) => <button key={image.id} aria-label={`Show image ${index + 1}`} aria-pressed={imageIndex === index} onClick={() => setImageIndex(index)} />)}</div>}
    </div>
    <div className="product-info"><div><Link to={`/product/${encodeURIComponent(product.slug)}`}>{product.name}</Link>{product.category_name && <p>{product.category_name}</p>}</div><strong>{formatPrice(product.price)}</strong></div>
    <p className={`availability ${soldOut ? "unavailable" : "available"}`}>{soldOut ? "Out of Stock" : "In Stock"}</p>
  </article>;
}
