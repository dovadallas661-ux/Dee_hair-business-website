import { useEffect, useMemo, useState } from "react";
import { formatPrice } from "./ProductCard";
import { useStorefront } from "./StorefrontContext";

export function groupVariations(items) {
  return items.reduce((groups, item) => {
    if (!groups[item.variation_name]) groups[item.variation_name] = [];
    groups[item.variation_name].push(item);
    return groups;
  }, {});
}

export default function ProductOptions({ product, onSelectionChange }) {
  const { getVariations, variationErrors } = useStorefront();
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [selection, setSelection] = useState({});
  useEffect(() => {
    let alive = true;
    setItems([]); setLoaded(false); setSelection({});
    getVariations(product.id).then((result) => { if (alive) { setItems(result); setLoaded(true); } });
    return () => { alive = false; };
  }, [product.id, getVariations]);

  const groups = useMemo(() => groupVariations(items), [items]);
  const selectedItems = Object.values(groups).map((group) => group.find((item) => item.id === selection[item.variation_name])).filter(Boolean);
  const adjustment = selectedItems.reduce((total, item) => total + item.price_adjustment, 0);
  useEffect(() => { onSelectionChange?.({ selection, selectedItems, adjustment, groups, loaded }); }, [selection, items, loaded]);

  if (!loaded) return <p className="options-loading">Loading available options…</p>;
  if (variationErrors[product.id]) return <p className="options-empty">Product options could not be loaded. Please try again later.</p>;
  if (!items.length) return <p className="options-empty">No product options are configured.</p>;
  if (!items.some((item) => item.is_available)) return <p className="options-empty">All configured product options are currently unavailable.</p>;
  return <div className="product-options">{Object.entries(groups).map(([name, values]) => <label key={name}>{name}<select value={selection[name] || ""} onChange={(event) => setSelection((current) => ({ ...current, [name]: Number(event.target.value) || "" }))}>
    <option value="">Choose {name.toLowerCase()}</option>{values.map((item) => <option key={item.id} value={item.id} disabled={!item.is_available}>{item.variation_value}{item.price_adjustment ? ` (${item.price_adjustment > 0 ? "+" : "−"}${formatPrice(Math.abs(item.price_adjustment))})` : ""}{item.is_available ? "" : " — unavailable"}</option>)}
  </select></label>)}</div>;
}
