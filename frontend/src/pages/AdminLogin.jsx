import { useState } from "react";
import { Eye, EyeOff, MoveLeft, ShieldCheck } from "lucide-react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import api from "../services/api";
import "./admin-login.css";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState(() => searchParams.get("session") === "expired"
    ? "Your administrator session expired after inactivity. Please sign in again."
    : searchParams.get("logout") === "failed"
      ? "Your browser signed out, but the server could not confirm session revocation."
      : "");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (localStorage.getItem("dee-hair-admin-token")) return <Navigate to="/admin" replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    const data = new FormData(event.currentTarget);
    try {
      const response = await api.post("/api/auth/login", {
        email: data.get("email"),
        password: data.get("password"),
      });
      localStorage.setItem("dee-hair-admin-token", response.data.token);
      navigate("/admin", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to sign in. Please check your details and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-login-page">
      <div className="admin-login-shell">
        <section className="admin-login-brand" aria-label="Dee HairLab">
          <Link className="admin-login-logo-link" to="/" aria-label="Dee HairLab storefront">
            <img src="/dee-hairlab-logo-transparent.png" alt="Dee HairLab" />
          </Link>
          <div className="admin-login-brand-copy">
            <span className="admin-login-kicker">THE DEE HAIRLAB STUDIO</span>
            <h2>Beauty, with intention.</h2>
            <p>A considered space to care for the details behind every customer experience.</p>
          </div>
          <div className="admin-login-brand-footer">
            <span className="admin-login-orbit" aria-hidden="true"><i /><i /><i /></span>
            <span>Thoughtful care. Beautiful hair.</span>
          </div>
        </section>

        <section className="admin-login-form-panel">
          <Link className="admin-login-back" to="/"><MoveLeft size={16} /> Back to storefront</Link>
          <div className="admin-login-form-wrap">
            <div className="admin-login-mobile-logo">
              <img src="/dee-hairlab-logo-transparent.png" alt="Dee HairLab" />
            </div>
            <span className="admin-login-kicker">ADMINISTRATOR ACCESS</span>
            <h1>Welcome back</h1>
            <p className="admin-login-intro">Sign in to manage your Dee HairLab store.</p>

            <form onSubmit={submit}>
              {error && <div className="admin-login-error" role="alert">{error}</div>}
              <label className="admin-login-field">
                <span>Email address</span>
                <input
                  autoComplete="username"
                  name="email"
                  type="email"
                  placeholder="Enter your email address"
                  required
                />
              </label>
              <label className="admin-login-field">
                <span>Password</span>
                <span className="admin-login-password-wrap">
                  <input
                    autoComplete="current-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    required
                  />
                  <button
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="admin-login-password-toggle"
                    onClick={() => setShowPassword((visible) => !visible)}
                    type="button"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>
              <button className="admin-login-submit" type="submit" disabled={loading} aria-busy={loading}>
                {loading ? <><span className="admin-login-spinner" aria-hidden="true" /> Signing in…</> : "Sign in"}
              </button>
            </form>

            <p className="admin-login-secure"><ShieldCheck size={16} /> Secure access for authorized administrators</p>
          </div>
          <footer className="admin-login-copyright">© Dee HairLab</footer>
        </section>
      </div>
    </main>
  );
}
