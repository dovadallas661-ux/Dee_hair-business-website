import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpDown, ArrowLeftRight, Heart, Trash2, X } from "lucide-react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ProductCard, formatPrice } from "./ProductCard";
import ProductOptions from "./ProductOptions";
import QuickViewModal from "./QuickViewModal";
import { isStoreFlag, useStorefront } from "./StorefrontContext";
import { StoreEmptyState } from "./PageSkeletons";
import CustomerChat from "./CustomerChat";
import { businessContact, whatsappUrl } from "./businessContact";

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
  const { products, categories, loading, error } = useStorefront();
  const [quickView, setQuickView] = useState(null);
  const bestFirst = useMemo(() => [...products].sort((a, b) => Number(isStoreFlag(b.is_featured)) - Number(isStoreFlag(a.is_featured))), [products]);
  const categoryNames = ["Long Hair", "Short Hair", "Curly Hair", "Bouncy Hair"];
  const categoryCards = categoryNames.map((name) => categories.find((item) => slugify(item.name) === slugify(name) || slugify(item.slug) === slugify(name) || (name === "Bouncy Hair" && ["bouncy", "bouncy-hair"].includes(slugify(item.name || item.slug)))));
  return <main>
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-art" aria-hidden="true">
        <img src="/dee-hairlab-hero.svg" alt="" />
      </div>
      <div className="hero-copy">
        <span className="hero-kicker">THE DEE HAIRLAB EDIT</span>
        <h1 id="hero-title">Luxury hair,<br /><em>made personal.</em></h1>
        <p>Statement wigs and premium extensions, selected for effortless volume, fluid movement and a beautifully natural finish.</p>
        <div className="hero-actions">
          <Link className="hero-primary" to="/shop">Shop the collection</Link>
          <Link className="hero-text-link" to="/category/long-hair">Explore long hair <ArrowRight size={15} /></Link>
        </div>
      </div>
      <div className="hero-edition" aria-hidden="true"><span>01</span><i /><span>NEW EDIT</span></div>
    </section>
    <div className="marquee" aria-label="Dee HairLab"><div className="marquee-track">{Array.from({ length: 6 }, (_, index) => <span key={index}>DEE HAIRLAB <i>✳</i></span>)}</div></div>
    <section className="category-section content-width" aria-label="Hair categories"><div className="category-grid">{categoryNames.map((name, index) => {
      const category = categoryCards[index];
      const slug = category?.slug || slugify(name);
      return <Link className="category-card" to={`/category/${encodeURIComponent(slug)}`} key={name} aria-label={`Shop ${name}`}><div className="category-image">{category?.image_url && <img src={category.image_url} alt="" loading="lazy" />}</div><span>{name}</span></Link>;
    })}</div>{!categoryCards.some(Boolean) && <p className="category-empty" role="status">No matching active categories are available yet.</p>}</section>
    <section className="best-sellers content-width" id="best-sellers"><div className="section-heading"><div><span className="store-eyebrow">THE DEE HAIRLAB EDIT</span><h2>Our Best Sellers</h2><p className="collection-description">Featured products appear first. This catalog does not contain verified sales rankings.</p></div></div>
      {loading ? <div className="product-grid" aria-label="Loading products">{Array.from({ length: 4 }, (_, index) => <div className="product-card product-skeleton" key={index}><div className="product-image" /><div className="skeleton-lines"><i /><i /></div></div>)}</div>
        : error ? <StoreEmptyState title="The collection is unavailable right now" detail="Please check back soon." />
          : bestFirst.length ? <div className="product-grid">{bestFirst.map((product) => <ProductCard key={product.id} product={product} onQuickView={setQuickView} />)}</div>
            : <StoreEmptyState title="A beautiful collection is on its way" detail="There are no available products to show just yet." />}
      <Link className="outline-link view-all" to="/shop">VIEW ALL PRODUCTS</Link>
      <QuickViewModal product={quickView} onClose={() => setQuickView(null)} />
    </section>
    <TestimonialsSection />
    <ShopLooksSection products={products} />
  </main>;
}

function ShopLooksSection({ products }) {
  const rail = useRef(null);
  const videos = products.flatMap((product) => (product.media || [])
    .filter((media) => media.media_type === "video" && media.media_url)
    .map((media) => ({ ...media, product })));
  const move = (direction) => rail.current?.scrollBy({ left: direction * (rail.current.clientWidth * 0.8), behavior: "smooth" });
  return <section className="real-looks content-width" aria-labelledby="shop-looks-title">
    <div className="section-heading"><div><span className="store-eyebrow">REAL HAIR, REAL STYLE</span><h2 id="shop-looks-title">Real Shop Looks</h2><p className="collection-description">See the collection in motion.</p></div>
      {videos.length > 1 && <div className="carousel-controls"><button type="button" onClick={() => move(-1)} aria-label="Previous videos"><ArrowLeft /></button><button type="button" onClick={() => move(1)} aria-label="Next videos"><ArrowRight /></button></div>}
    </div>
    {videos.length ? <div className="look-track" ref={rail}>{videos.map((item) => <article className="look-card" key={item.id}><video controls preload="none" playsInline poster={item.thumbnail_url || undefined}><source src={item.media_url} type={item.mime_type || undefined} />Video playback is not supported by this browser.</video><Link to={`/product/${encodeURIComponent(item.product.slug)}`}>{item.product.name}</Link></article>)}</div>
      : <div className="looks-empty"><span className="look-play" aria-hidden="true">▶</span><p>Product videos will appear here when they are added to the catalog.</p></div>}
  </section>;
}

function TestimonialsSection() {
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  return <section className="testimonials content-width" aria-labelledby="testimonials-title"><span className="store-eyebrow">THE DEE HAIRLAB EXPERIENCE</span><h2 id="testimonials-title">Customer Testimonials</h2><div className="testimonial-frame"><span className="testimonial-ornament">“</span><p>Genuine customer stories will appear here after they have been reviewed.</p><span className="testimonial-line" /></div>
    <form className="testimonial-form" onSubmit={(event) => event.preventDefault()}><h3>Share your experience</h3><label>Your name<input value={name} onChange={(event) => setName(event.target.value)} required /></label><label>Your testimonial<textarea value={text} onChange={(event) => setText(event.target.value)} required /></label><p className="form-unavailable">Testimonial submission is unavailable until a review and approval service is connected. Nothing is sent or published.</p><button type="submit" disabled>Submit testimonial</button></form>
  </section>;
}

export function ProductPage() {
  const { slug } = useParams();
  const { products, wishlist, toggleWishlist, compare, toggleCompare, loading, error, addToCart } = useStorefront();
  const product = products.find((item) => item.slug === slug);
  const [imageIndex, setImageIndex] = useState(0);
  const [optionAdjustment, setOptionAdjustment] = useState(0);
  const [selectedOptionIds, setSelectedOptionIds] = useState([]);
  const [canAddOptions, setCanAddOptions] = useState(false);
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

export function AboutPage() {
  return <main className="about-page content-width"><section className="about-intro"><span className="store-eyebrow">OUR STORY</span><h1 className="about-logo-heading"><img src={businessContact.logo} alt="Dee HairLab" /></h1><div className="about-copy"><p>At Dee HairLab, we believe beautiful hair should feel effortless and accessible. Our goal is to help every customer express their style and confidence through carefully selected hair collections. We combine elegance, versatility and affordability to make finding your next look an enjoyable experience.</p><p className="starter-note">Editable starter introduction</p></div></section><div className="about-art" aria-hidden="true" /><section className="about-values"><span className="store-eyebrow">OUR APPROACH</span><h2>Find a look that feels like you.</h2><Link className="outline-link" to="/shop">Explore the collection</Link></section></main>;
}

export function ContactPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  useEffect(() => { if (location.hash === "#message") document.getElementById("message")?.scrollIntoView({ behavior: "smooth" }); }, [location.hash]);
  const initialMessage = searchParams.get("product") ? `Hello, I’d like to ask about ${searchParams.get("product")}.` : "";
  return <main className="contact-page content-width"><section className="contact-intro"><span className="store-eyebrow">CUSTOMER CARE</span><h1>We’d love to hear from you.</h1><p>Questions about a product or your next look? Send us a message or reach out directly.</p></section>
    <div className="contact-layout"><aside className="contact-details"><h2>Get in touch</h2><p>Our team is happy to help with product and order enquiries.</p><div className="contact-detail-card"><span>Email</span>{businessContact.email ? <a href={`mailto:${businessContact.email}`}>{businessContact.email}</a> : <strong>Not configured</strong>}</div><div className="contact-detail-card"><span>Phone</span>{businessContact.phone ? <a href={`tel:${businessContact.phone.replace(/\s/g, "")}`}>{businessContact.phone}</a> : <strong>Not configured</strong>}</div><div className="contact-detail-card"><span>WhatsApp</span>{whatsappUrl() ? <a className="whatsapp-contact-button" href={whatsappUrl()} target="_blank" rel="noreferrer">Chat with us on WhatsApp</a> : <button className="whatsapp-contact-button" type="button" disabled>WhatsApp number not configured</button>}</div></aside>
      <div id="message"><CustomerChat initialMessage={initialMessage} /></div>
    </div>
  </main>;
}
