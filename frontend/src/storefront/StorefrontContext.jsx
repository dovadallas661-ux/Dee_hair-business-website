import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import api from "../services/api";

const StorefrontContext = createContext(null);
const WISHLIST_KEY = "dee-hairlab-wishlist-v1";
const COMPARE_KEY = "dee-hairlab-compare-v1";
const CART_KEY = "dee-hairlab-cart-v1";
const rows = (response) => Array.isArray(response?.data?.data) ? response.data.data : [];
const flag = (value) => value === true || value === 1 || value === "1";
const readIds = (key) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.map(Number).filter(Number.isFinite) : [];
  } catch { return []; }
};
const readCart = () => {
  try {
    const value = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item) => Number.isInteger(Number(item.productId)) && Number(item.productId) > 0 &&
      Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0 && Number(item.quantity) <= 10 &&
      Array.isArray(item.variationIds)).map((item) => ({
        productId: Number(item.productId),
        quantity: Number(item.quantity),
        variationIds: [...new Set(item.variationIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))],
      })).slice(0, 50);
  } catch { return []; }
};
const cartKey = (productId, variationIds) => `${Number(productId)}:${[...new Set(variationIds.map(Number))].sort((a, b) => a - b).join(",")}`;

export function StorefrontProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [settings, setSettings] = useState({});
  const [christmas, setChristmas] = useState(null);
  const [wishlist, setWishlist] = useState(() => readIds(WISHLIST_KEY));
  const [compare, setCompare] = useState(() => readIds(COMPARE_KEY).slice(0, 3));
  const [cart, setCart] = useState(() => readCart());
  const [variations, setVariations] = useState({});
  const [variationErrors, setVariationErrors] = useState({});
  const variationPromises = useRef(new Map());

  useEffect(() => {
    let live = true;
    Promise.all([api.get("/api/products"), api.get("/api/categories")])
      .then(([productResponse, categoryResponse]) => {
        if (!live) return;
        setProducts(rows(productResponse).filter((product) => !flag(product.is_archived)));
        setCategories(rows(categoryResponse).filter((category) => category.is_active === undefined || flag(category.is_active)));
      })
      .catch(() => { if (live) setError(true); })
      .finally(() => { if (live) setLoading(false); });
    api.get("/api/settings/public")
      .then((settingsResponse) => { if (live) setSettings(settingsResponse?.data?.data || {}); })
      .catch(() => { /* Public settings fall back to existing verified frontend configuration. */ });
    api.get("/api/christmas/public")
      .then((response) => { if (live) setChristmas(response?.data?.data || null); })
      .catch(() => { if (live) setChristmas(null); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (loading) return;
    setCart((current) => current.filter((item) => {
      const product = products.find((entry) => Number(entry.id) === item.productId);
      return product && !flag(product.is_sold_out) && !flag(product.is_archived);
    }));
  }, [loading, products]);

  useEffect(() => { try { localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist)); } catch { /* Storage can be unavailable. */ } }, [wishlist]);
  useEffect(() => { try { localStorage.setItem(COMPARE_KEY, JSON.stringify(compare)); } catch { /* Storage can be unavailable. */ } }, [compare]);
  useEffect(() => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* Storage can be unavailable. */ } }, [cart]);

  const getVariations = useCallback((productId) => {
    const id = Number(productId);
    if (!id) return Promise.resolve([]);
    if (variationPromises.current.has(id)) return variationPromises.current.get(id);
    const request = api.get(`/api/product-variations/${id}`)
      .then((response) => {
        const result = rows(response).map((item) => ({
          ...item,
          id: Number(item.id),
          product_id: Number(item.product_id),
          price_adjustment: Number(item.price_adjustment) || 0,
          is_available: flag(item.is_available),
        }));
        setVariations((current) => ({ ...current, [id]: result }));
        setVariationErrors((current) => { const next = { ...current }; delete next[id]; return next; });
        return result;
      })
      .catch(() => {
        setVariations((current) => ({ ...current, [id]: [] }));
        setVariationErrors((current) => ({ ...current, [id]: true }));
        variationPromises.current.delete(id);
        return [];
      });
    variationPromises.current.set(id, request);
    return request;
  }, []);

  useEffect(() => {
    cart.forEach((item) => { void getVariations(item.productId); });
  }, [cart, getVariations]);

  const toggleWishlist = useCallback((id) => setWishlist((current) => current.includes(Number(id))
    ? current.filter((item) => item !== Number(id))
    : [...current, Number(id)]), []);
  const toggleCompare = useCallback((id) => setCompare((current) => {
    const productId = Number(id);
    if (current.includes(productId)) return current.filter((item) => item !== productId);
    if (current.length >= 3) return current;
    return [...current, productId];
  }), []);
  const addToCart = useCallback((product, variationIds = [], quantity = 1) => {
    if (flag(product.is_sold_out) || flag(product.is_archived)) return { ok: false, message: "This product is sold out or unavailable." };
    const safeQuantity = Math.max(1, Math.min(10, Number(quantity) || 1));
    setCart((current) => {
      const key = cartKey(product.id, variationIds);
      const found = current.find((item) => cartKey(item.productId, item.variationIds) === key);
      if (found) return current.map((item) => cartKey(item.productId, item.variationIds) === key
        ? { ...item, quantity: Math.min(10, item.quantity + safeQuantity) } : item);
      return [...current, { productId: Number(product.id), quantity: safeQuantity, variationIds: [...new Set(variationIds.map(Number))] }].slice(0, 50);
    });
    return { ok: true, message: "Added to your bag." };
  }, []);
  const updateCartQuantity = useCallback((productId, variationIds, quantity) => {
    const safeQuantity = Math.max(1, Math.min(10, Number(quantity) || 1));
    const key = cartKey(productId, variationIds);
    setCart((current) => current.map((item) => cartKey(item.productId, item.variationIds) === key
      ? { ...item, quantity: safeQuantity } : item));
  }, []);
  const removeFromCart = useCallback((productId, variationIds) => {
    const key = cartKey(productId, variationIds);
    setCart((current) => current.filter((item) => cartKey(item.productId, item.variationIds) !== key));
  }, []);
  const cartDetails = useMemo(() => cart.map((item) => {
    const product = products.find((entry) => Number(entry.id) === item.productId);
    if (!product) return null;
    const selected = (variations[item.productId] || []).filter((entry) => item.variationIds.includes(Number(entry.id)));
    const adjustment = selected.reduce((total, entry) => total + (Number(entry.price_adjustment) || 0), 0);
    return { ...item, product, selected, unitPrice: (Number(product.price) || 0) + adjustment, lineTotal: ((Number(product.price) || 0) + adjustment) * item.quantity };
  }).filter(Boolean).filter((item) => !flag(item.product.is_sold_out) && !flag(item.product.is_archived)), [cart, products, variations]);
  const cartSubtotal = useMemo(() => cartDetails.reduce((total, item) => total + item.lineTotal, 0), [cartDetails]);
  const cartCount = useMemo(() => cartDetails.reduce((total, item) => total + item.quantity, 0), [cartDetails]);

  const value = useMemo(() => ({
    products, categories, loading, error, settings, christmas, wishlist, compare, variations, variationErrors,
    getVariations, toggleWishlist, toggleCompare, cart, cartDetails, cartCount, cartSubtotal,
    addToCart, updateCartQuantity, removeFromCart,
  }), [products, categories, loading, error, settings, christmas, wishlist, compare, variations, variationErrors, getVariations, toggleWishlist, toggleCompare, cart, cartDetails, cartCount, cartSubtotal, addToCart, updateCartQuantity, removeFromCart]);
  return <StorefrontContext.Provider value={value}>{children}</StorefrontContext.Provider>;
}

export function useStorefront() {
  const value = useContext(StorefrontContext);
  if (!value) throw new Error("useStorefront must be used inside StorefrontProvider");
  return value;
}

export function isStoreFlag(value) { return flag(value); }
