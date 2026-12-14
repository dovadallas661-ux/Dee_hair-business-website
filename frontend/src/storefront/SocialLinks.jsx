const platforms = {
  instagram: { label: "Instagram", host: "instagram.com", Icon: InstagramIcon },
  tiktok: { label: "TikTok", host: "tiktok.com", Icon: TikTokIcon },
  facebook: { label: "Facebook", host: "facebook.com", Icon: FacebookIcon },
};

function InstagramIcon({ size = 18 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.8" r="1" fill="currentColor" stroke="none" />
  </svg>;
}

function FacebookIcon({ size = 18 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M13.5 21v-8h2.8l.4-3.1h-3.2v-2c0-.9.3-1.5 1.6-1.5h1.7V3.6a22 22 0 0 0-2.5-.1c-2.5 0-4.2 1.5-4.2 4.3v2.1H7.3V13h2.8v8h3.4Z" />
  </svg>;
}

function TikTokIcon({ size = 18 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.6 7.1a6.8 6.8 0 0 1-4.1-1.4v8.1a6 6 0 1 1-6-6c.4 0 .8 0 1.2.1v3.4a2.7 2.7 0 1 0 1.5 2.4V2.5h3.4c.2 2.2 1.8 3.9 4 4.2v.4Z" />
  </svg>;
}

function WhatsAppIcon({ size = 18 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 11.6a8 8 0 0 1-11.8 7L4 20l1.4-4.1A8 8 0 1 1 20 11.6Z" />
    <path d="M9 8.5c.6 2 2 3.4 4.2 4.2l1-.9c.2-.2.5-.2.7-.1l1.3.6c.3.1.4.4.3.7-.3 1-1 1.5-2 1.5-2.7-.1-5.8-3.2-5.9-5.9 0-1 .5-1.7 1.5-2 .3-.1.6 0 .7.3l.6 1.3c.1.2.1.5-.1.7l-.9.6Z" />
  </svg>;
}

function validPlatformUrl(value, host) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    return ["https:", "http:"].includes(url.protocol) &&
      (hostname === host || hostname.endsWith(`.${host}`)) ? url.href : "";
  } catch {
    return "";
  }
}

function enabled(value) {
  return value !== false && value !== "false" && value !== 0 && value !== "0";
}

export default function SocialLinks({ socials = {}, whatsappNumber = "", className = "" }) {
  const links = Object.entries(platforms)
    .map(([key, { label, host, Icon }]) => ({
      key,
      label,
      Icon,
      href: enabled(socials[`${key}_enabled`]) ? validPlatformUrl(socials[key], host) : "",
    }))
    .filter((link) => link.href);
  const digits = String(whatsappNumber || "").replace(/\D/g, "");
  if (digits) {
    links.push({
      key: "whatsapp",
      label: "WhatsApp",
      Icon: WhatsAppIcon,
      href: `https://wa.me/${digits}`,
    });
  }
  if (!links.length) return null;
  return <nav className={`social-links ${className}`.trim()} aria-label="Social media">
    {links.map(({ key, label, Icon, href }) => <a key={key} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}>
      <Icon size={18} />
      <span>{label}</span>
    </a>)}
  </nav>;
}
