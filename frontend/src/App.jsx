import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Admin from "./pages/Admin";
import AdminLogin from "./pages/AdminLogin";
import api from "./services/api";
import StorefrontLayout from "./storefront/StorefrontLayout";
import { StorefrontProvider } from "./storefront/StorefrontContext";
import { AboutPage, CategoryPage, ComparePage, ContactPage, HomePage, PolicyPage, ProductPage, ShopPage, TrackOrderPage, WishlistPage } from "./storefront/StorePages";
import CheckoutPage from "./storefront/CheckoutPage";

function AdminGuard({ children }) {
  const [status, setStatus] = useState(() => localStorage.getItem("dee-hair-admin-token") ? "checking" : "anonymous");
  const [verificationError, setVerificationError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!localStorage.getItem("dee-hair-admin-token")) {
      setStatus("anonymous");
      return undefined;
    }
    let active = true;
    setStatus("checking");
    api.get("/api/auth/session")
      .then(() => { if (active) { setVerificationError(""); setStatus("authenticated"); } })
      .catch((error) => {
        if (!active) return;
        if (error.response?.status === 401) setStatus("anonymous");
        else {
          const statusCode = error.response?.status;
          setVerificationError(!error.response
            ? "The administrator API could not be reached. Check the connection and try again."
            : statusCode === 404
              ? "The backend does not provide the administrator session endpoint. The backend session update must be deployed before admin access can be verified."
              : statusCode >= 500
                ? "Administrator session verification failed on the server. Check the session migration and backend logs."
                : `Administrator session could not be verified (HTTP ${statusCode}).`);
          setStatus("error");
        }
      });
    return () => { active = false; };
  }, [retry]);
  if (status === "checking") return <main className="admin-session-check" role="status">Verifying administrator session…</main>;
  if (status === "error") return <main className="admin-session-check" role="alert"><p>{verificationError || "Administrator access could not be verified. Check your connection and try again."}</p><button type="button" onClick={() => setRetry((current) => current + 1)}>Retry</button></main>;
  return status === "authenticated" ? children : <Navigate to="/admin/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/*" element={<AdminGuard><Admin /></AdminGuard>} />
        <Route element={<StorefrontProvider><StorefrontLayout /></StorefrontProvider>}>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/category/:slug" element={<CategoryPage />} />
          <Route path="/product/:slug" element={<ProductPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/track" element={<TrackOrderPage />} />
          <Route path="/policies/delivery" element={<PolicyPage policy="delivery" />} />
          <Route path="/policies/payment" element={<PolicyPage policy="payment" />} />
          <Route path="/policies/returns" element={<PolicyPage policy="returns" />} />
          <Route path="/policies/privacy" element={<PolicyPage policy="privacy" />} />
          <Route path="/policies/terms" element={<PolicyPage policy="terms" />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
