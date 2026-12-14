import { useEffect, useState } from "react";
import { ArrowLeftRight, Heart, MessageCircle, Moon, Search, ShoppingBag, Sun, X } from "lucide-react";
import { createPortal } from "react-dom";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { useStorefront } from "./StorefrontContext";
import { businessContact } from "./businessContact";
import "./storefront-experience.css";
import CartDrawer from "./CartDrawer";
import ChristmasAtmosphere from "./ChristmasAtmosphere";
import SocialLinks from "./SocialLinks";

function readTheme() {
  try { return localStorage.getItem("dee-hairlab-theme") === "dark" ? "dark" : "light"; }
  catch { return "light"; }
}

function StoreHeader({ onCartOpen, theme, onThemeToggle }) {
  const { wishlist, compare, cartCount, settings, christmas } = useStorefront();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    if (!menuOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);
  function submitSearch(event) {
    event.preventDefault();
    navigate(`/shop${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
    setSearchOpen(false); setMenuOpen(false);
  }
  const logo = settings?.business?.logo_url || businessContact.logo;
  return <header className="store-nav">
    <button className="mobile-menu" aria-label="Open navigation" aria-expanded={menuOpen} aria-controls="mobile-store-navigation" onClick={() => setMenuOpen(true)}><span /><span /></button>
    <nav className="store-links" aria-label="Main navigation">
      <Link to="/" onClick={() => setMenuOpen(false)}>Home</Link><Link to="/shop" onClick={() => setMenuOpen(false)}>Shop</Link><Link to="/about" onClick={() => setMenuOpen(false)}>About</Link><Link to="/contact" onClick={() => setMenuOpen(false)}>Contact</Link>{christmas?.is_enabled && <span className="christmas-nav-accent" aria-hidden="true">✦</span>}
    </nav>
    <Link className="brand-logo-slot" to="/" aria-label="Dee HairLab home"><img src={logo} alt="Dee HairLab" /></Link>
    <div className="store-actions">
      <button type="button" className="theme-toggle" aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} onClick={onThemeToggle}>{theme === "dark" ? <Sun /> : <Moon />}</button>
      <button aria-label="Search products" title="Search products" onClick={() => setSearchOpen((open) => !open)}>{searchOpen ? <X /> : <Search />}</button>
      <Link to="/wishlist" aria-label={`Wishlist, ${wishlist.length} saved`} title="Wishlist"><Heart /></Link>
      <Link to="/compare" aria-label={`Compare products, ${compare.length} selected`} title="Compare products"><ArrowLeftRight /></Link>
      <button type="button" aria-label={`Shopping bag, ${cartCount} items`} title="Shopping bag" onClick={onCartOpen}><ShoppingBag />{cartCount > 0 && <span className="cart-count">{cartCount}</span>}</button>
    </div>
    {searchOpen && <form className="header-search" role="search" onSubmit={submitSearch}><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the collection" aria-label="Search products"/><button type="submit">Search</button></form>}
    {createPortal(<div className={`mobile-nav-overlay${menuOpen ? " is-open" : ""}`} data-theme={theme}>
      <button className="mobile-nav-scrim" type="button" aria-label="Close navigation" tabIndex={menuOpen ? 0 : -1} onClick={() => setMenuOpen(false)} />
      <nav id="mobile-store-navigation" className="mobile-nav-panel" aria-label="Mobile navigation" aria-hidden={!menuOpen} inert={!menuOpen}>
        <div className="mobile-nav-head"><span className="store-eyebrow">DEE HAIRLAB</span><button type="button" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><X /></button></div>
        <div className="mobile-nav-links">
          <Link to="/" onClick={() => setMenuOpen(false)}>Home</Link>
          <Link to="/shop" onClick={() => setMenuOpen(false)}>Shop</Link>
          <Link to="/about" onClick={() => setMenuOpen(false)}>About</Link>
          <Link to="/contact" onClick={() => setMenuOpen(false)}>Contact</Link>
          {christmas?.is_enabled && <span className="christmas-nav-accent" aria-hidden="true">✦</span>}
        </div>
      </nav>
    </div>, document.body)}
  </header>;
}

function StoreFooter() {
  const { settings } = useStorefront();
  const logo = settings?.business?.logo_url || businessContact.logo;
  const email = settings?.contact?.email || settings?.business?.email || businessContact.email;
  const phone = settings?.contact?.phone || settings?.business?.phone || businessContact.phone;
  const socials = settings?.social || {};
  const configuredSocials = {
    instagram: socials.instagram || businessContact.social.instagram,
    tiktok: socials.tiktok || businessContact.social.tiktok,
    facebook: socials.facebook || businessContact.social.facebook,
    instagram_enabled: socials.instagram_enabled,
    tiktok_enabled: socials.tiktok_enabled,
    facebook_enabled: socials.facebook_enabled,
  };
  const whatsapp = settings?.contact?.whatsapp || settings?.business?.whatsapp || businessContact.whatsappNumber;
  return <footer className="store-footer">
    <div className="footer-main content-width">
      <div className="footer-brand"><img className="footer-logo-space" src={logo} alt="Dee HairLab" /><p>{settings?.appearance?.footer_text || "Questions about the collection? We’re here to help."}</p></div>
      <div className="footer-column"><h2>Customer care</h2><Link to="/contact">Contact information</Link><Link to="/track">Track an order</Link><Link to="/policies/delivery">Delivery policy</Link><Link to="/policies/payment">Payment policy</Link><Link to="/policies/returns">Returns &amp; refunds</Link>{email && <a href={`mailto:${email}`}>Email us</a>}{phone && <a href={`tel:${phone.replace(/\s/g, "")}`}>Call us</a>}</div>
      <div className="footer-column"><h2>Dee HairLab</h2><Link to="/about">About us</Link><Link to="/contact">Contact</Link><Link to="/policies/privacy">Privacy policy</Link><Link to="/policies/terms">Terms &amp; conditions</Link></div>
      <div className="footer-column"><h2>Stay connected</h2><SocialLinks socials={configuredSocials} whatsappNumber={whatsapp} className="footer-socials" />{!configuredSocials.instagram && !configuredSocials.facebook && !configuredSocials.tiktok && !whatsapp && <span>Social links have not been provided.</span>}</div>
    </div>
    <div className="footer-bottom content-width"><span>© Dee HairLab</span><span>Customer information</span></div>
  </footer>;
}

function MessagingButton({ theme, christmas }) {
  const { settings } = useStorefront();
  const [open, setOpen] = useState(false);
  const whatsappNumber = String(settings?.contact?.whatsapp || settings?.business?.whatsapp || businessContact.whatsappNumber || "").replace(/\D/g, "");
  const configuredWhatsapp = whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Hello Dee HairLab, I would like to make an enquiry.")}` : "";
  return createPortal(<div className="storefront storefront-overlay-root" data-theme={theme} data-christmas={christmas ? "on" : "off"}><div className="messaging-widget">
    {open && <section className="messaging-panel" aria-labelledby="messaging-title"><div className="messaging-panel-head"><div><span className="store-eyebrow">DEE HAIRLAB</span><h2 id="messaging-title">How can we help?</h2></div><button onClick={() => setOpen(false)} aria-label="Close messaging options"><X /></button></div>
      <p>Choose a way to get in touch.</p>
      {configuredWhatsapp ? <a className="messaging-whatsapp" href={configuredWhatsapp} target="_blank" rel="noreferrer"><span>WhatsApp</span><small>Chat with Dee HairLab</small></a> : <button className="messaging-unavailable" disabled><span>WhatsApp</span><small>Business number is not configured</small></button>}
      <Link to="/contact#message" onClick={() => setOpen(false)}><span>Open Contact Form</span><small>Send a message through the website</small></Link>
    </section>}
    <button className="messaging-launcher" aria-label={open ? "Close messaging options" : "Open messaging options"} aria-expanded={open} onClick={() => setOpen((current) => !current)}>{open ? <X /> : <MessageCircle />}</button>
  </div></div>, document.body);
}

export default function StorefrontLayout() {
  const { christmas } = useStorefront();
  const [cartOpen, setCartOpen] = useState(false);
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    try { localStorage.setItem("dee-hairlab-theme", next); } catch { /* Storage can be unavailable. */ }
  };
  return <div className="storefront" data-theme={theme} data-christmas={christmas?.is_enabled ? "on" : "off"}>
    {christmas?.is_enabled && <><ChristmasAtmosphere configuration={christmas} />{christmas.announcement && <div className="christmas-announcement" role="status">{christmas.announcement}</div>}</>}
    <StoreHeader onCartOpen={() => setCartOpen(true)} theme={theme} onThemeToggle={toggleTheme} /><div className="store-content"><Outlet /></div><StoreFooter />
    {createPortal(<div className="storefront storefront-overlay-root" data-theme={theme} data-christmas={christmas?.is_enabled ? "on" : "off"}><CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} /></div>, document.body)}
    <MessagingButton theme={theme} christmas={christmas?.is_enabled} /></div>;
}
