/** Structural building blocks for storefront pages that are not public yet. */
export function StorePageLayout({ eyebrow, title, children }) {
  return <main className="store-page"><p className="store-eyebrow">{eyebrow}</p><h1>{title}</h1>{children}</main>;
}

export function StoreEmptyState({ title, detail }) {
  return <div className="store-empty"><span aria-hidden="true">✳</span><h2>{title}</h2><p>{detail}</p></div>;
}

export const storefrontPageSkeletons = {
  shop: { eyebrow: "The collection", title: "Shop" },
  category: { eyebrow: "The collection", title: "Category" },
  product: { eyebrow: "Dee HairLab", title: "Product details" },
  wishlist: { eyebrow: "Your edit", title: "Wishlist" },
  cart: { eyebrow: "Your selection", title: "Shopping bag" },
  about: { eyebrow: "Our story", title: "About Dee HairLab" },
  contact: { eyebrow: "We’re here to help", title: "Contact" },
};
