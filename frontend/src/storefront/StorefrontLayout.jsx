import { useState } from "react";
import { ArrowLeftRight, Heart, MessageCircle, Search, ShoppingBag, X } from "lucide-react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { useStorefront } from "./StorefrontContext";
import { businessContact, whatsappUrl } from "./businessContact";
import "./storefront-experience.css";
import CartDrawer from "./CartDrawer";

function StoreHeader({ onCartOpen }) {
  const { wishlist, compare, cartCount } = useStorefront();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  function submitSearch(event) {
    event.preventDefault();
    navigate(`/shop${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
    setSearchOpen(false); setMenuOpen(false);
  }
  return <header className="store-nav">
    <button className="mobile-menu" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}><span /><span /></button>
    <nav className={`store-links ${menuOpen ? "is-open" : ""}`} aria-label="Main navigation">
      <Link to="/" onClick={() => setMenuOpen(false)}>Home</Link><Link to="/shop" onClick={() => setMenuOpen(false)}>Shop</Link><Link to="/about" onClick={() => setMenuOpen(false)}>About</Link><Link to="/contact" onClick={() => setMenuOpen(false)}>Contact</Link>
    </nav>
    <Link className="brand-logo-slot" to="/" aria-label="Dee HairLab home"><img src={businessContact.logo} alt="Dee HairLab" /></Link>
    <div className="store-actions">
      <button aria-label="Search products" title="Search products" onClick={() => setSearchOpen((open) => !open)}>{searchOpen ? <X /> : <Search />}</button>
      <Link to="/wishlist" aria-label={`Wishlist, ${wishlist.length} saved`} title="Wishlist"><Heart /></Link>
      <Link to="/compare" aria-label={`Compare products, ${compare.length} selected`} title="Compare products"><ArrowLeftRight /></Link>
      <button type="button" aria-label={`Shopping bag, ${cartCount} items`} title="Shopping bag" onClick={onCartOpen}><ShoppingBag />{cartCount > 0 && <span className="cart-count">{cartCount}</span>}</button>
    </div>
    {searchOpen && <form className="header-search" role="search" onSubmit={submitSearch}><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the collection" aria-label="Search products"/><button type="submit">Search</button></form>}
  </header>;
}

function StoreFooter() {
  return <footer className="store-footer">
    <div className="footer-main content-width">
      <div className="footer-brand"><img className="footer-logo-space" src={businessContact.logo} alt="Dee HairLab" /><p>Questions about the collection? We’re here to help.</p></div>
      <div className="footer-column"><h2>Customer care</h2><Link to="/contact">Contact information</Link><Link to="/track">Track an order</Link><Link to="/policies/delivery">Delivery policy</Link><Link to="/policies/payment">Payment policy</Link><Link to="/policies/returns">Returns &amp; refunds</Link>{businessContact.email && <a href={`mailto:${businessContact.email}`}>{businessContact.email}</a>}{businessContact.phone && <a href={`tel:${businessContact.phone.replace(/\s/g, "")}`}>{businessContact.phone}</a>}</div>
      <div className="footer-column"><h2>Dee HairLab</h2><Link to="/about">About us</Link><Link to="/contact">Contact</Link><Link to="/policies/privacy">Privacy policy</Link><Link to="/policies/terms">Terms &amp; conditions</Link></div>
      <div className="footer-column"><h2>Stay connected</h2>{businessContact.social.instagram && <a href={businessContact.social.instagram} target="_blank" rel="noreferrer">Instagram</a>} {businessContact.social.facebook && <a href={businessContact.social.facebook} target="_blank" rel="noreferrer">Facebook</a>} {businessContact.social.tiktok && <a href={businessContact.social.tiktok} target="_blank" rel="noreferrer">TikTok</a>} {!businessContact.social.instagram && !businessContact.social.facebook && !businessContact.social.tiktok && <span>Social links have not been provided.</span>}</div>
    </div>
    <div className="footer-bottom content-width"><span>© Dee HairLab</span><span>Customer information</span></div>
  </footer>;
}

function MessagingButton() {
  const [open, setOpen] = useState(false);
  return <div className="messaging-widget">
    {open && <section className="messaging-panel" aria-labelledby="messaging-title"><div className="messaging-panel-head"><div><span className="store-eyebrow">DEE HAIRLAB</span><h2 id="messaging-title">How can we help?</h2></div><button onClick={() => setOpen(false)} aria-label="Close messaging options"><X /></button></div>
      <p>Choose a way to get in touch.</p>
      {whatsappUrl() ? <a className="messaging-whatsapp" href={whatsappUrl()} target="_blank" rel="noreferrer"><span>WhatsApp</span><small>Chat with Dee HairLab</small></a> : <button className="messaging-unavailable" disabled><span>WhatsApp</span><small>Business number is not configured</small></button>}
      <Link to="/contact#message" onClick={() => setOpen(false)}><span>Open Contact Form</span><small>Send a message through the website</small></Link>
    </section>}
    <button className="messaging-launcher" aria-label={open ? "Close messaging options" : "Open messaging options"} aria-expanded={open} onClick={() => setOpen((current) => !current)}>{open ? <X /> : <MessageCircle />}</button>
  </div>;
}

export default function StorefrontLayout() {
  const [cartOpen, setCartOpen] = useState(false);
  return <div className="storefront"><StoreHeader onCartOpen={() => setCartOpen(true)} /><div className="store-content"><Outlet /></div><StoreFooter /><MessagingButton /><CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} /></div>;
}
