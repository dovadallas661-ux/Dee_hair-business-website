import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import api from "../services/api";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  if (localStorage.getItem("dee-hair-admin-token")) return <Navigate to="/admin" replace />;
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    const data = new FormData(event.currentTarget);
    try {
      const response = await api.post("/api/auth/login", { email: data.get("email"), password: data.get("password") });
      localStorage.setItem("dee-hair-admin-token", response.data.token);
      navigate("/admin", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="admin-login"><form onSubmit={submit}><span className="brand">DEE HAIR LAB</span><p className="eyebrow">Administrator access</p><h1>Welcome back</h1>{error && <div className="form-error">{error}</div>}<label>Email address<input name="email" type="email" required /></label><label>Password<input name="password" type="password" required /></label><button className="button button-dark" disabled={loading}>{loading ? "Signing in..." : "Sign in"}</button></form></div>
  );
}
