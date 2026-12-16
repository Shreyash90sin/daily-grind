import { useState } from "react";
import { Eye, EyeOff, ShieldCheck, Users } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { isAdmin } from "../lib/dailyQuestions";
import { loginUser, logoutUser } from "../services/authService";

type LoginMode = "member" | "admin";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<LoginMode>(() =>
    location.pathname === "/admin/login" ? "admin" : "member"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  function changeMode(nextMode: LoginMode) {
    setMode(nextMode);
    setError("");
    setPassword("");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    try {
      setLoading(true);
      await loginUser(email.trim(), password);

      const adminAccount = isAdmin();
      if (mode === "admin" && !adminAccount) {
        await logoutUser();
        throw new Error("This account is not authorized as the Daily Grind admin.");
      }
      if (mode === "member" && adminAccount) {
        await logoutUser();
        throw new Error("This is the admin account. Select Admin Login to continue.");
      }

      navigate(mode === "admin" ? "/admin" : "/dashboard", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to log in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={styles.page}>
      <form onSubmit={handleSubmit} style={styles.card}>
        <div style={styles.brand}>DG</div>

        <h1 style={styles.title}>Welcome back</h1>
        <p style={styles.subtitle}>Sign in to continue your daily grind.</p>

        <div style={styles.modeSwitch} role="tablist" aria-label="Choose login type">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "member"}
            onClick={() => changeMode("member")}
            style={{ ...styles.modeButton, ...(mode === "member" ? styles.activeMode : {}) }}
          >
            <Users size={16} /> Member Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "admin"}
            onClick={() => changeMode("admin")}
            style={{ ...styles.modeButton, ...(mode === "admin" ? styles.activeMode : {}) }}
          >
            <ShieldCheck size={16} /> Admin Login
          </button>
        </div>

        <p style={styles.modeHint}>
          {mode === "admin"
            ? "Restricted access · Only the authorized admin account can sign in here."
            : "Sign in with your Daily Grind member account."}
        </p>

        <label style={styles.label} htmlFor="login-email">Email</label>
        <input
          id="login-email"
          style={styles.input}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="username"
          required
        />

        <label style={styles.label} htmlFor="login-password">Password</label>
        <div style={styles.passwordWrap}>
          <input
            id="login-password"
            style={{ ...styles.input, marginBottom: 0, paddingRight: 48 }}
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            autoComplete="current-password"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            style={styles.eye}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        {error && <p role="alert" style={styles.error}>{error}</p>}

        <button style={styles.button} type="submit" disabled={loading}>
          {loading ? "Signing in..." : mode === "admin" ? "Sign in as admin" : "Sign in as member"}
        </button>

        {mode === "member" && (
          <p style={styles.footer}>
            New to Daily Grind? <Link to="/signup">Create an account</Link>
          </p>
        )}
      </form>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: "24px",
    background: "#0d1821",
  },
  card: {
    width: "100%",
    maxWidth: "440px",
    padding: "36px",
    border: "1px solid #263846",
    borderRadius: "16px",
    background: "#192936",
    boxShadow: "0 18px 55px rgba(0,0,0,.22)",
  },
  brand: {
    width: "42px",
    height: "42px",
    display: "grid",
    placeItems: "center",
    borderRadius: "11px",
    background: "#123d43",
    color: "#65d9c5",
    fontWeight: 800,
    marginBottom: "26px",
  },
  title: { margin: "0 0 8px", fontSize: "26px", color: "#f3f7f8" },
  subtitle: { margin: "0 0 22px", color: "#a9bac4", fontSize: "14px" },
  modeSwitch: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "6px",
    padding: "5px",
    marginBottom: "12px",
    border: "1px solid #304552",
    borderRadius: "10px",
    background: "#111f29",
  },
  modeButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "7px",
    padding: "11px 8px",
    border: "1px solid transparent",
    borderRadius: "7px",
    background: "transparent",
    color: "#a9bac4",
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer",
  },
  activeMode: {
    color: "#6ce0cb",
    background: "#17413f",
    borderColor: "#28645e",
  },
  modeHint: { minHeight: "34px", margin: "0 0 20px", color: "#9aadb8", fontSize: "12px", lineHeight: 1.5 },
  label: { display: "block", marginBottom: "7px", fontSize: "13px", fontWeight: 600, color: "#dce6ea" },
  input: {
    boxSizing: "border-box",
    width: "100%",
    padding: "12px",
    marginBottom: "18px",
    border: "1px solid #354b58",
    borderRadius: "8px",
    outlineColor: "#62d8c4",
    background: "#101e28",
    color: "#f3f7f8",
    fontSize: "14px",
  },
  passwordWrap: { position: "relative", marginBottom: "18px" },
  eye: {
    position: "absolute",
    right: "13px",
    top: "50%",
    transform: "translateY(-50%)",
    display: "grid",
    placeItems: "center",
    padding: "4px",
    border: 0,
    background: "transparent",
    color: "#9db4bf",
    cursor: "pointer",
  },
  button: {
    width: "100%",
    padding: "13px",
    border: "none",
    borderRadius: "8px",
    background: "#1b8f83",
    color: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
  },
  error: { color: "#ffaaa6", fontSize: "13px", margin: "0 0 16px" },
  footer: { marginTop: "22px", textAlign: "center", fontSize: "13px", color: "#a9bac4" },
};
