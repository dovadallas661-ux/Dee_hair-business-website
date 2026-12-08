import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Admin from "./pages/Admin";
import AdminLogin from "./pages/AdminLogin";
import StorefrontLayout from "./storefront/StorefrontLayout";
import { StorefrontProvider } from "./storefront/StorefrontContext";
import { AboutPage, CategoryPage, ComparePage, ContactPage, HomePage, ProductPage, ShopPage, WishlistPage } from "./storefront/StorePages";
import CheckoutPage from "./storefront/CheckoutPage";

function AdminGuard({ children }) {
  return localStorage.getItem("dee-hair-admin-token")
    ? children
    : <Navigate to="/admin/login" replace />;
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
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
