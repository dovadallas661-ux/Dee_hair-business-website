import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpDown, ArrowLeftRight, Heart, Trash2, X } from "lucide-react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ProductCard, formatPrice } from "./ProductCard";
import ProductOptions from "./ProductOptions";
import QuickViewModal from "./QuickViewModal";
import { isStoreFlag, useStorefront } from "./StorefrontContext";
import { StoreEmptyState } from "./PageSkeletons";
import CustomerChat from "./CustomerChat";
import { businessContact } from "./businessContact";
import SocialLinks from "./SocialLinks";
import { publicApi } from "../services/api";

const PAGE_SIZE = 12;
const normalize = (text) => String(text || "").toLowerCase();
const slugify = (text) => normalize(text).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function ProductCollection({ products, title = "Shop the collection", description }) {
  const { loading, error } = useStorefront();
  const [quickView, setQuickView] = useState(null);
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [products]);
  const pageCount = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const visible = products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return <section className="shop-section content-width">
    <div className="section-heading"><div><span className="store-eyebrow">DEE HAIRLAB</span><h1>{title}</h1>{description && <p className="collection-description">{description}</p>}</div><span className="section-count">{products.length} {products.length === 1 ? "product" : "products"}</span></div>
    {loading ? <div className="product-grid" aria-label="Loading products">{Array.from({ length: 8 }, (_, index) => <div className="product-card product-skeleton" key={index}><div className="product-image" /><div className="skeleton-lines"><i /><i /></div></div>)}</div>
      : error ? <StoreEmptyState title="Products are unavailable right now" detail="Please try again later." />
        : products.length ? <><div className="product-grid">{visible.map((product) => <ProductCard key={product.id} product={product} onQuickView={setQuickView} />)}</div>
          {pageCount > 1 && <nav className="pagination" aria-label="Product pages"><button disabled={page === 1} onClick={() => setPage((current) => current - 1)}><ArrowLeft size={16} /> Previous</button><span>Page {page} of {pageCount}</span><button disabled={page === pageCount} onClick={() => setPage((current) => current + 1)}>Next <ArrowRight size={16} /></button></nav>}</>
        : <StoreEmptyState title="No products match these choices" detail="Try removing a filter or explore the full collection." />}
    <QuickViewModal product={quickView} onClose={() => setQuickView(null)} />
  </section>;
}

export function ShopPage() {
  const { products, categories, loading } = useStorefront();
  const [searchParams, setSearchParams] = useSearchParams();
  const [availability, setAvailability] = useState("all");
  const [category, setCategory] = useState("");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [sort, setSort] = useState("default");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const query = searchParams.get("q") || "";
  const maxPrice = useMemo(() => Math.max(0, ...products.map((item) => Number(item.price) || 0)), [products]);
  const filtered = useMemo(() => {
    const result = products.filter((item) => {
      const inStock = !isStoreFlag(item.is_sold_out);
      const categoryMatch = !category || Number(item.category_id) === Number(category);
      const queryMatch = !query || `${item.name} ${item.description || ""} ${item.category_name || ""}`.toLowerCase().includes(query.toLowerCase());
      return (availability === "all" || (availability === "in" ? inStock : !inStock)) && categoryMatch && queryMatch && (!priceMin || Number(item.price) >= Number(priceMin)) && (!priceMax || Number(item.price) <= Number(priceMax));
    });
    if (sort === "newest") result.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    if (sort === "low") result.sort((a, b) => Number(a.price) - Number(b.price));
    if (sort === "high") result.sort((a, b) => Number(b.price) - Number(a.price));
    return result;
  }, [products, availability, category, query, priceMin, priceMax, sort]);
  useEffect(() => { if (!loading && !priceMax && maxPrice) setPriceMax(String(maxPrice)); }, [loading, maxPrice, priceMax]);

  return <main className="shop-page">
    <section className="shop-intro content-width"><span className="store-eyebrow">FIND YOUR NEXT LOOK</span><h1>Shop the collection</h1><p>Explore the available Dee HairLab collection.</p></section>
    <div className="shop-toolbar content-width"><button className="filter-toggle" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen}><ArrowUpDown size={16} /> Filters &amp; sort</button>
      <label>Sort by<select value={sort} onChange={(event) => setSort(event.target.value)}><option value="default">Default sorting</option><option value="newest">Newest products</option><option value="low">Price: Low to High</option><option value="high">Price: High to Low</option></select></label>
    </div>
    <div className="shop-layout content-width">
      <aside className={`shop-filters ${filtersOpen ? "open" : ""}`}><div className="filter-title"><h2>Filter products</h2><button onClick={() => { setAvailability("all"); setCategory(""); setPriceMin(""); setPriceMax(maxPrice ? String(maxPrice) : ""); setSearchParams({}); }}>Clear filters</button></div>
        <label>Search<input value={query} onChange={(event) => setSearchParams(event.target.value ? { q: event.target.value } : {})} placeholder="Search products" /></label>
        <fieldset><legend>Availability</legend><label className="check-option"><input type="radio" name="availability" checked={availability === "all"} onChange={() => setAvailability("all")} />All products</label><label className="check-option"><input type="radio" name="availability" checked={availability === "in"} onChange={() => setAvailability("in")} />In Stock</label><label className="check-option"><input type="radio" name="availability" checked={availability === "out"} onChange={() => setAvailability("out")} />Out of Stock</label></fieldset>
        <label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Minimum price<input type="number" min="0" max={maxPrice || undefined} value={priceMin} onChange={(event) => setPriceMin(event.target.value)} placeholder="No minimum" /></label>
        <label>Maximum price<input type="number" min="0" max={maxPrice || undefined} value={priceMax} onChange={(event) => setPriceMax(event.target.value)} placeholder={formatPrice(maxPrice)} /></label>
        <p className="filter-note">Rating and colour filters are unavailable because those fields are not in the catalog data.</p>
      </aside>
      <ProductCollection products={filtered} title="Shop" />
    </div>
  </main>;
}

export function CategoryPage() {
  const { slug } = useParams();
  const { products, categories } = useStorefront();
  const category = categories.find((item) => slugify(item.slug || item.name) === slug);
  const records = category ? products.filter((item) => Number(item.category_id) === Number(category.id)) : [];
  return <ProductCollection products={records} title={category?.name || "Category"} description={category?.description || ""} />;
}

export function HomePage() {
  const { products, categories, loading, error, settings } = useStorefront();
  const [quickView, setQuickView] = useState(null);
  const bestSellers = useMemo(() => products.filter((product) => isStoreFlag(product.is_featured)), [products]);
  const visibleCategories = useMemo(
    () => [...categories].filter((category) => isStoreFlag(category.is_active)).sort((a, b) => Number(a.sort_order) - Number(b.sort_order)),
    [categories],
  );
  const socialSettings = {
    instagram: settings?.social?.instagram || businessContact.social.instagram,
    tiktok: settings?.social?.tiktok || businessContact.social.tiktok,
    facebook: settings?.social?.facebook || businessContact.social.facebook,
    instagram_enabled: settings?.social?.instagram_enabled,
    tiktok_enabled: settings?.social?.tiktok_enabled,
    facebook_enabled: settings?.social?.facebook_enabled,
  };
  const whatsappNumber = settings?.contact?.whatsapp || settings?.business?.whatsapp || businessContact.whatsappNumber;
  return <main>
    <section className="hero" aria-labelledby="hero-title">
      <SocialLinks socials={socialSettings} whatsappNumber={whatsappNumber} className="hero-socials" />
      <div className="hero-art" aria-hidden="true">
        <img src="/image_56ab37a6.jpg" alt="" />
      </div>
      <div className="hero-copy">
        <span className="hero-kicker">THE DEE HAIRLAB EDIT</span>
        <h1 id="hero-title">Luxury hair,<br /><em>made personal.</em></h1>
        <p>Statement wigs and premium extensions, selected for effortless volume, fluid movement and a beautifully natural finish.</p>
        <div className="hero-actions">
          <Link className="hero-primary" to="/shop">Shop the collection</Link>
          <Link className="hero-text-link" to={visibleCategories[0] ? `/category/${encodeURIComponent(visibleCategories[0].slug)}` : "/shop"}>
            {visibleCategories[0] ? `Explore ${visibleCategories[0].name}` : "Explore the collection"} <ArrowRight size={15} />
          </Link>
        </div>
      </div>
      <div className="hero-edition" aria-hidden="true"><span>01</span><i /><span>NEW EDIT</span></div>
    </section>
    <div className="marquee" aria-label="Dee HairLab"><div className="marquee-track">{Array.from({ length: 6 }, (_, index) => <span key={index}>DEE HAIRLAB <i>✳</i></span>)}</div></div>
    <section className="category-section content-width" aria-label="Hair categories"><div className="category-grid">{visibleCategories.map((category) =>
      <Link className="category-card" to={`/category/${encodeURIComponent(category.slug)}`} key={category.id} aria-label={`Shop ${category.name}`}><div className="category-image">{category.image_url && <img src={category.image_url} alt="" loading="lazy" />}</div><span>{category.name}</span></Link>,
    )}</div>{!visibleCategories.length && <p className="category-empty" role="status">No active categories are available yet.</p>}</section>
    <section className="best-sellers content-width" id="best-sellers"><div className="section-heading"><div><span className="store-eyebrow">THE DEE HAIRLAB EDIT</span><h2>Our Best Sellers</h2><p className="collection-description">Selected by Dee HairLab.</p></div></div>
      {loading ? <div className="product-grid" aria-label="Loading products">{Array.from({ length: 4 }, (_, index) => <div className="product-card product-skeleton" key={index}><div className="product-image" /><div className="skeleton-lines"><i /><i /></div></div>)}</div>
        : error ? <StoreEmptyState title="The collection is unavailable right now" detail="Please check back soon." />
          : bestSellers.length ? <div className="product-grid">{bestSellers.map((product) => <ProductCard key={product.id} product={product} onQuickView={setQuickView} />)}</div>
            : <StoreEmptyState title="No best sellers selected" detail="Explore the full collection to discover every available look." />}
      <Link className="outline-link view-all" to="/shop">VIEW ALL PRODUCTS</Link>
      <QuickViewModal product={quickView} onClose={() => setQuickView(null)} />
    </section>
    <TestimonialsSection />
    <ShopLooksSection products={products} />
  </main>;
}

function ShopLooksSection({ products }) {
  const rail = useRef(null);
  const section = useRef(null);
  const videoRefs = useRef([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [sectionVisible, setSectionVisible] = useState(false);
  const [failedIds, setFailedIds] = useState([]);
  const [loadingIds, setLoadingIds] = useState([]);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const videos = products.flatMap((product) => (product.media || [])
    .filter((media) => media.media_type === "video" && media.media_url)
    .map((media) => ({ ...media, product })));
  const currentIndex = videos.length ? Math.min(activeIndex, videos.length - 1) : -1;
  useEffect(() => {
    if (!section.current || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(([entry]) => setSectionVisible(entry.isIntersecting), { threshold: 0.05 });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    videoRefs.current.forEach((video, index) => {
      if (!video) return;
      if (sectionVisible && index === currentIndex && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        video.muted = true;
        const playback = video.play();
        if (playback?.catch) playback.catch(() => setAutoplayBlocked(true));
      } else {
        video.pause();
      }
    });
    return () => videoRefs.current.forEach((video) => video?.pause());
  }, [currentIndex, sectionVisible, videos.length]);
  const move = (direction) => {
    const next = Math.max(0, Math.min(videos.length - 1, currentIndex + direction));
    setActiveIndex(next);
    rail.current?.children[next]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  };
  const handleScroll = () => {
    if (!rail.current || !videos.length) return;
    const cards = Array.from(rail.current.children);
    const center = rail.current.getBoundingClientRect().left + rail.current.clientWidth / 2;
    const nearest = cards.reduce((best, card, index) => {
      const rect = card.getBoundingClientRect();
      return Math.abs(rect.left + rect.width / 2 - center) < best.distance
        ? { index, distance: Math.abs(rect.left + rect.width / 2 - center) }
        : best;
    }, { index: currentIndex, distance: Number.POSITIVE_INFINITY });
    setActiveIndex(nearest.index);
  };
  return <section ref={section} className="real-looks content-width" aria-labelledby="shop-looks-title">
    <div className="section-heading"><div><span className="store-eyebrow">REAL HAIR, REAL STYLE</span><h2 id="shop-looks-title">Real Shop Looks</h2><p className="collection-description">See the collection in motion.</p></div>
      {videos.length > 1 && <div className="carousel-controls"><button type="button" onClick={() => move(-1)} aria-label="Previous videos" disabled={currentIndex <= 0}><ArrowLeft /></button><button type="button" onClick={() => move(1)} aria-label="Next videos" disabled={currentIndex >= videos.length - 1}><ArrowRight /></button></div>}
    </div>
    {videos.length ? <div className="look-track" ref={rail} onScroll={handleScroll}>{videos.map((item, index) => <article className={`look-card${index === currentIndex ? " is-active" : ""}`} key={item.id}>
      <video ref={(node) => { videoRefs.current[index] = node; }} controls muted playsInline preload={index === currentIndex ? "metadata" : "none"} aria-label={`${item.product.name} video`}
        onLoadStart={() => setLoadingIds((current) => [...new Set([...current, item.id])])}
        onCanPlay={() => setLoadingIds((current) => current.filter((id) => id !== item.id))}
        onError={() => { setLoadingIds((current) => current.filter((id) => id !== item.id)); setFailedIds((current) => [...new Set([...current, item.id])]); }}
        onPlay={() => { setActiveIndex(index); setAutoplayBlocked(false); }}>
        <source src={item.media_url} type={item.mime_type || undefined} />Video playback is not supported by this browser.
      </video>
      {loadingIds.includes(item.id) && <p className="video-loading" role="status">Loading video…</p>}
      {failedIds.includes(item.id) && <p className="video-error" role="alert">This video could not be loaded.</p>}
      {autoplayBlocked && index === currentIndex && !failedIds.includes(item.id) && <p className="video-loading">Select play to watch.</p>}
      <Link to={`/product/${encodeURIComponent(item.product.slug)}`}>{item.product.name}</Link>
    </article>)}</div>
      : <div className="looks-empty"><span className="look-play" aria-hidden="true">▶</span><p>Product videos will appear here when they are added to the catalog.</p></div>}
  </section>;
}

function TestimonialsSection() {
  return <section className="testimonials content-width" aria-labelledby="testimonials-title"><span className="store-eyebrow">THE DEE HAIRLAB EXPERIENCE</span><h2 id="testimonials-title">Customer Reviews</h2><div className="testimonial-frame"><span className="testimonial-ornament">“</span><p>Approved product reviews are shown on their individual product pages.</p><span className="testimonial-line" /></div><Link className="outline-link" to="/shop">Explore products and submit a review</Link></section>;
}

function ReviewStars({ rating }) {
  const value = Math.max(0, Math.min(5, Number(rating) || 0));
  return <span className="review-stars" role="img" aria-label={`${value} out of 5 stars`}>{Array.from({ length: 5 }, (_, index) => <span key={index} aria-hidden="true">{index < value ? "★" : "☆"}</span>)}</span>;
}

export function ProductPage() {
  const { slug } = useParams();
  const { products, wishlist, toggleWishlist, compare, toggleCompare, loading, error, addToCart } = useStorefront();
  const product = products.find((item) => item.slug === slug);
  const [imageIndex, setImageIndex] = useState(0);
  const [optionAdjustment, setOptionAdjustment] = useState(0);
  const [selectedOptionIds, setSelectedOptionIds] = useState([]);
  const [canAddOptions, setCanAddOptions] = useState(false);
  const [reviewForm, setReviewForm] = useState({ reviewer_name: "", reviewer_email: "", rating: "5", content: "", order_number: "" });
  const [reviews, setReviews] = useState([]);
  const [reviewLoadError, setReviewLoadError] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  useEffect(() => {
    if (!product?.id) return;
    let live = true;
    publicApi.get(`/api/reviews/product/${product.id}`).then((response) => {
      if (live) {
        setReviews(response.data?.data || []);
        setReviewLoadError("");
      }
    }).catch(() => {
      if (live) setReviewLoadError("Approved reviews could not be loaded. Please try again later.");
    });
    return () => { live = false; };
  }, [product?.id]);
  const submitReview = async (event) => {
    event.preventDefault();
    setReviewMessage("");
    try {
      const response = await publicApi.post("/api/reviews", { product_id: product.id, ...reviewForm, rating: Number(reviewForm.rating) });
      setReviewMessage(response.data.message);
      setReviewForm({ reviewer_name: "", reviewer_email: "", rating: "5", content: "", order_number: "" });
    } catch (requestError) {
      setReviewMessage(requestError.response?.data?.message || "Review could not be submitted.");
    }
  };
  const images = (product?.media || []).filter((item) => item.media_type === "image" && item.media_url);
  if (loading) return <main className="content-width detail-loading"><StoreEmptyState title="Loading product" detail="Fetching the current catalog record." /></main>;
  if (error || !product) return <main className="content-width detail-loading"><StoreEmptyState title="Product not found" detail="This product may no longer be available." /><Link className="outline-link" to="/shop">Browse the collection</Link></main>;
  const soldOut = isStoreFlag(product.is_sold_out);
  return <main className="product-detail content-width">
    <div className="detail-gallery"><div className="detail-image">{images.length ? <img src={images[imageIndex]?.media_url} alt={images[imageIndex]?.alt_text || product.name} /> : <div className="image-space" aria-label="Product image not available" />}</div>{images.length > 1 && <div className="detail-thumbs">{images.map((item, index) => <button key={item.id} aria-pressed={imageIndex === index} onClick={() => setImageIndex(index)}><img src={item.media_url} alt={item.alt_text || `${product.name}, image ${index + 1}`} /></button>)}</div>}</div>
    <div className="detail-info"><span className="store-eyebrow">{product.category_name || "DEE HAIRLAB"}</span><h1>{product.name}</h1><strong className="detail-price">{formatPrice(product.price)}</strong><p className={`availability ${soldOut ? "unavailable" : "available"}`}>{soldOut ? "Out of Stock" : "In Stock"}</p><p className="detail-description">{product.description || "No product description is available yet."}</p>
      <ProductOptions product={product} onSelectionChange={(value) => {
        setOptionAdjustment(value.adjustment || 0);
        setSelectedOptionIds((value.selectedItems || []).map((item) => item.id));
        const groups = value.groups || {};
        const complete = value.loaded && Object.values(groups).every((items) => items.some((item) => item.is_available)
          ? (value.selectedItems || []).some((selected) => items.some((item) => item.id === selected.id))
          : true);
        setCanAddOptions(value.loaded && complete);
      }} />
      {optionAdjustment !== 0 && <strong className="detail-price">Selected options: {formatPrice(Number(product.price) + optionAdjustment)}</strong>}
      <div className="detail-actions">{soldOut ? <span className="outline-link disabled-link">Currently unavailable</span> : <button type="button" className="primary-link" disabled={!canAddOptions} onClick={() => addToCart(product, selectedOptionIds)}>Add to shopping bag</button>}<Link className="outline-link" to={`/contact?product=${encodeURIComponent(product.name)}#message`}>Ask about this product</Link><button type="button" className={`icon-action ${wishlist.includes(Number(product.id)) ? "is-saved" : ""}`} onClick={() => toggleWishlist(product.id)} aria-pressed={wishlist.includes(Number(product.id))}><Heart fill={wishlist.includes(Number(product.id)) ? "currentColor" : "none"} /> Wishlist</button><button type="button" className={`icon-action ${compare.includes(Number(product.id)) ? "is-saved" : ""}`} onClick={() => toggleCompare(product.id)} aria-pressed={compare.includes(Number(product.id))}><ArrowLeftRight /> Compare</button></div>
      <p className="delivery-note">Delivery and payment information will be provided by Dee HairLab.</p>
    </div>
    <div className="detail-description-block"><h2>Product details</h2><p>{product.description || "No additional product details are available."}</p><h3>Available specifications</h3><p>Only catalog fields are shown. Length, texture, and colour are not currently recorded as structured product details.</p></div>
    <section className="product-reviews" aria-labelledby="product-reviews-title">
      <div className="section-heading"><div><span className="store-eyebrow">CUSTOMER REVIEWS</span><h2 id="product-reviews-title">Approved reviews</h2></div></div>
      {reviewLoadError ? <p className="review-feedback" role="alert">{reviewLoadError}</p>
        : reviews.length ? <div className="review-list">{reviews.map((review) => <article className="review-card" key={review.id}>
          <div className="review-card-heading"><strong>{review.reviewer_name}</strong>{review.is_verified_purchase === 1 && <span className="review-verified">Verified purchase</span>}</div>
          <ReviewStars rating={review.rating} />
          <p>{review.content}</p>
        </article>)}</div>
          : <p className="review-empty">No approved reviews are available yet.</p>}
      <form className="review-form" onSubmit={submitReview}>
        <div><span className="store-eyebrow">SHARE YOUR EXPERIENCE</span><h3>Submit a review</h3><p>Your review will appear after it has been approved.</p></div>
        <label>Name<input value={reviewForm.reviewer_name} onChange={(event) => setReviewForm({ ...reviewForm, reviewer_name: event.target.value })} required /></label>
        <label>Email<input type="email" value={reviewForm.reviewer_email} onChange={(event) => setReviewForm({ ...reviewForm, reviewer_email: event.target.value })} required /></label>
        <label>Rating<select value={reviewForm.rating} onChange={(event) => setReviewForm({ ...reviewForm, rating: event.target.value })}>{[5,4,3,2,1].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}</select></label>
        <label className="review-content-field">Review<textarea maxLength={3000} value={reviewForm.content} onChange={(event) => setReviewForm({ ...reviewForm, content: event.target.value })} required /></label>
        <label className="review-content-field">Order reference (optional)<input value={reviewForm.order_number} onChange={(event) => setReviewForm({ ...reviewForm, order_number: event.target.value })} placeholder="Use only if you purchased this product" /></label>
        {reviewMessage && <p className="review-feedback" role="status">{reviewMessage}</p>}
        <button className="outline-link" type="submit">Submit for approval</button>
      </form>
    </section>
    <section className="related-products"><div className="section-heading"><div><span className="store-eyebrow">MORE TO EXPLORE</span><h2>Related products</h2></div></div><ProductCollection products={products.filter((item) => item.id !== product.id && item.category_id && item.category_id === product.category_id)} title="Related products" /></section>
  </main>;
}

export function WishlistPage() {
  const { products, wishlist, toggleWishlist } = useStorefront();
  const [quickView, setQuickView] = useState(null);
  const saved = products.filter((item) => wishlist.includes(Number(item.id)));
  return <main className="content-width utility-page"><div className="section-heading"><div><span className="store-eyebrow">YOUR SAVED COLLECTION</span><h1>Wishlist</h1></div></div>{saved.length ? <div className="product-grid">{saved.map((product) => <div className="wishlist-item" key={product.id}><ProductCard product={product} onQuickView={setQuickView} /><button className="remove-saved" onClick={() => toggleWishlist(product.id)}><Trash2 size={15} /> Remove</button></div>)}</div> : <StoreEmptyState title="Your wishlist is waiting" detail="Save a product with the heart icon and it will be kept on this device." />}<QuickViewModal product={quickView} onClose={() => setQuickView(null)} /></main>;
}

export function ComparePage() {
  const { products, compare, toggleCompare, getVariations } = useStorefront();
  const items = products.filter((product) => compare.includes(Number(product.id)));
  const [options, setOptions] = useState({});
  const itemKey = items.map((item) => item.id).join(",");
  useEffect(() => { let live = true; Promise.all(items.map((item) => getVariations(item.id))).then((values) => { if (live) setOptions(Object.fromEntries(items.map((item, index) => [item.id, values[index]]))); }); return () => { live = false; }; }, [itemKey, getVariations]);
  const rows = [
    ["Product", (item) => <Link to={`/product/${encodeURIComponent(item.slug)}`}>{item.name}</Link>],
    ["Price", (item) => formatPrice(item.price)],
    ["Category", (item) => item.category_name || "Not specified"],
    ["Availability", (item) => isStoreFlag(item.is_sold_out) ? "Out of Stock" : "In Stock"],
    ["Description", (item) => item.description || "Not specified"],
    ["Available options", (item) => (options[item.id] || []).filter((option) => option.is_available).map((option) => `${option.variation_name}: ${option.variation_value}`).join(", ") || "No available options"],
  ];
  return <main className="content-width utility-page"><div className="section-heading"><div><span className="store-eyebrow">SIDE-BY-SIDE</span><h1>Compare products</h1></div></div>
    {!items.length ? <StoreEmptyState title="No products to compare" detail="Add products from a product card. You can compare up to three at a time." /> : <div className="compare-scroll"><table className="compare-table"><thead><tr><th scope="col">Details</th>{items.map((item) => <th key={item.id} scope="col"><span>{item.name}</span><button onClick={() => toggleCompare(item.id)} aria-label={`Remove ${item.name} from comparison`}><X size={15} /></button></th>)}</tr></thead><tbody>{rows.map(([label, render]) => <tr key={label}><th scope="row">{label}</th>{items.map((item) => <td key={item.id}>{render(item)}</td>)}</tr>)}</tbody></table></div>}
  </main>;
}

export function TrackOrderPage() {
  const [form, setForm] = useState({ order_reference: "", email: "", phone: "" });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setLoading(true); setError(""); setResult(null);
    try {
      const response = await publicApi.post("/api/orders/track", form);
      setResult(response.data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The order could not be retrieved.");
    } finally { setLoading(false); }
  };
  return <main className="content-width utility-page track-page">
    <div className="section-heading"><div><span className="store-eyebrow">GUEST ORDER TRACKING</span><h1>Track your order</h1></div></div>
    <form className="track-form" onSubmit={submit}>
      <label>Order reference<input value={form.order_reference} onChange={(event) => setForm({ ...form, order_reference: event.target.value })} placeholder="DHL-..." required /></label>
      <label>Email address<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
      <label>Phone number<input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
      <p className="collection-description">Provide the email or phone number used at checkout.</p>
      {error && <p className="checkout-error" role="alert">{error}</p>}
      <button className="primary-link" type="submit" disabled={loading}>{loading ? "Checking…" : "Track order"}</button>
    </form>
    {result && <section className="track-result">
      <h2>{result.order.order_number}</h2>
      <p><strong>Order date:</strong> {new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(result.order.created_at))}</p>
      <p><strong>Payment:</strong> {result.order.payment_verification}</p>
      <p><strong>Order status:</strong> {result.order.status}</p>
      <p><strong>Delivery:</strong> {result.order.delivery_address}, {result.order.delivery_state}</p>
      <p><strong>Total:</strong> {formatPrice(result.order.total)} (delivery {formatPrice(result.order.delivery_fee)})</p>
      <h3>Items</h3>
      {result.items.map((item, index) => <article key={index}><strong>{item.product_name}</strong><span>Quantity: {item.quantity}</span><span>{formatPrice(item.line_total)}</span></article>)}
      <h3>Status history</h3>
      {result.history.map((item, index) => <p key={index}>{item.status} · {item.payment_verification} · {new Date(item.created_at).toLocaleString()}</p>)}
    </section>}
  </main>;
}

const policies = {
  delivery: { title: "Delivery Policy", paragraphs: [
    "Dee HairLab delivers across Nigeria.",
    "Customers pay the configured delivery fee for their delivery state.",
    "The expected delivery period is 5–7 days, with a maximum of one week.",
    "Special orders are discussed with customer service because requirements may differ.",
  ] },
  payment: { title: "Payment Policy", paragraphs: [
    "Bank transfer is the only accepted payment method.",
    "Full upfront payment is required. Part-payment is not accepted.",
    "Submitting an order does not confirm payment. Customers provide transfer evidence for administrator review.",
    "Dee HairLab manually verifies payment before confirming the order.",
  ] },
  returns: { title: "Returns, Refunds and Exchanges Policy", paragraphs: [
    "No returns, exchanges or refunds are offered unless an applicable owner-approved exception is confirmed in writing.",
    "Special orders must be discussed through customer service before purchase.",
  ] },
  privacy: { title: "Privacy Policy", paragraphs: [
    "Dee HairLab processes customer name, contact, delivery and order details to fulfil orders and provide customer support.",
    "Payment evidence and conversation records are protected and accessible only to authorised staff.",
    "Guest tracking is verified with the order reference and associated email or phone details.",
  ] },
  terms: { title: "Terms and Conditions", paragraphs: [
    "Product availability, delivery pricing and order status are determined by verified business records.",
    "Bank transfer payment is required in full before an order is marked verified.",
    "Policies marked as special arrangements require direct confirmation from Dee HairLab.",
  ] },
};

export function PolicyPage({ policy }) {
  const { settings } = useStorefront();
  const item = policies[policy];
  if (!item) return <main className="content-width utility-page"><h1>Policy not found</h1></main>;
  const policyKey = policy === "returns" ? "returns" : policy;
  const saved = settings?.policies?.[policyKey];
  const paragraphs = saved ? [saved] : item.paragraphs;
  return <main className="content-width utility-page policy-page"><span className="store-eyebrow">DEE HAIRLAB POLICY</span><h1>{item.title}</h1>{paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</main>;
}

export function AboutPage() {
  const { settings } = useStorefront();
  const logo = settings?.business?.logo_url || businessContact.fullLogo;
  const description = settings?.business?.description || "At Dee HairLab, we believe beautiful hair should feel effortless and accessible. Our goal is to help every customer express their style and confidence through carefully selected hair collections.";
  return <main className="about-page content-width"><section className="about-intro"><span className="store-eyebrow">OUR STORY</span><h1 className="about-logo-heading"><img src={logo} alt="Dee HairLab" /></h1><div className="about-copy"><p>{description}</p>{settings?.business?.address && <p>{settings.business.address}</p>}<p className="starter-note">{settings?.business?.working_hours || "Working hours will appear here when configured."}</p></div></section><div className="about-art" aria-hidden="true" /><section className="about-values"><span className="store-eyebrow">OUR APPROACH</span><h2>{settings?.business?.tagline || "Find a look that feels like you."}</h2><Link className="outline-link" to="/shop">Explore the collection</Link></section></main>;
}

export function ContactPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { settings } = useStorefront();
  const email = settings?.contact?.email || settings?.business?.email || businessContact.email;
  const phone = settings?.contact?.phone || settings?.business?.phone || businessContact.phone;
  const whatsapp = String(settings?.contact?.whatsapp || settings?.business?.whatsapp || businessContact.whatsappNumber || "").replace(/\D/g, "");
  useEffect(() => { if (location.hash === "#message") document.getElementById("message")?.scrollIntoView({ behavior: "smooth" }); }, [location.hash]);
  const initialMessage = searchParams.get("product") ? `Hello, I’d like to ask about ${searchParams.get("product")}.` : "";
  return <main className="contact-page content-width"><section className="contact-intro"><span className="store-eyebrow">CUSTOMER CARE</span><h1>We’d love to hear from you.</h1><p>Questions about a product or your next look? Send us a message or reach out directly.</p></section>
    <div className="contact-layout"><aside className="contact-details"><h2>Get in touch</h2><p>{settings?.contact?.support_instructions || "Our team is happy to help with product and order enquiries."}</p><div className="contact-detail-card"><span>Email</span>{email ? <a href={`mailto:${email}`}>{email}</a> : <strong>Not configured</strong>}</div><div className="contact-detail-card"><span>Phone</span>{phone ? <a href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a> : <strong>Not configured</strong>}</div><div className="contact-detail-card"><span>WhatsApp</span>{whatsapp ? <a className="whatsapp-contact-button" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">Chat with us on WhatsApp</a> : <button className="whatsapp-contact-button" type="button" disabled>WhatsApp number not configured</button>}</div>{settings?.contact?.working_hours && <div className="contact-detail-card"><span>Working hours</span><strong>{settings.contact.working_hours}</strong></div>}</aside>
      <div id="message"><CustomerChat initialMessage={initialMessage} /></div>
    </div>
  </main>;
}
