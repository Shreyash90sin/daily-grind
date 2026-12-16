import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { registerUser } from "../services/authService";

export default function Signup() {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      await registerUser(email, password, username, displayName);
      navigate("/dashboard");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to create account.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={styles.page}>
      <form onSubmit={handleSubmit} style={styles.card}>
        <h1 style={styles.title}>Create your account</h1>
        <p style={styles.subtitle}>
          Join your friends and start competing.
        </p>

        <label style={styles.label}>Display name</label>
        <input
          style={styles.input}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Your name"
          minLength={2}
          maxLength={40}
          required
        />

        <label style={styles.label}>Username</label>
        <input
          style={styles.input}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="e.g. alex_01"
          pattern="[A-Za-z0-9_]{3,20}"
          title="3–20 characters: letters, numbers, and underscores."
          required
        />

        <label style={styles.label}>Email</label>
        <input
          style={styles.input}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
        />

        <label style={styles.label}>Password</label>
        <input
          style={styles.input}
          type={showPassword ? "text" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 6 characters"
          required
        />
        <button type="button" onClick={() => setShowPassword((v) => !v)} style={styles.eye} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button>

        <label style={styles.label}>Confirm password</label>
        <input
          style={styles.input}
          type={showConfirmPassword ? "text" : "password"}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Enter password again"
          required
        />
        <button type="button" onClick={() => setShowConfirmPassword((v) => !v)} style={styles.eye} aria-label={showConfirmPassword ? "Hide password" : "Show password"}>{showConfirmPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button>

        {error && <p style={styles.error}>{error}</p>}

        <button style={styles.button} type="submit" disabled={loading}>
          {loading ? "Creating account..." : "Create account"}
        </button>

        <p style={styles.footer}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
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
    background: "#f5f5f1",
  },
  card: {
    width: "100%",
    maxWidth: "420px",
    padding: "36px",
    border: "1px solid #e5e6df",
    borderRadius: "16px",
    background: "#ffffff",
  },
  title: {
    margin: "0 0 8px",
    fontSize: "26px",
    color: "#252923",
  },
  subtitle: {
    margin: "0 0 28px",
    color: "#777970",
    fontSize: "14px",
  },
  label: {
    display: "block",
    marginBottom: "7px",
    fontSize: "13px",
    fontWeight: 600,
    color: "#252923",
  },
  input: {
    width: "100%",
    padding: "12px",
    marginBottom: "18px",
    border: "1px solid #e5e6df",
    borderRadius: "8px",
    outlineColor: "#66765d",
    fontSize: "14px",
  },
  button: {
    width: "100%",
    padding: "13px",
    border: "none",
    borderRadius: "8px",
    background: "#66765d",
    color: "#ffffff",
    fontWeight: 600,
    cursor: "pointer",
  },
  error: {
    color: "#b85c50",
    fontSize: "13px",
    marginBottom: "16px",
  },
  eye: { background: "transparent", border: 0, color: "#66765d", cursor: "pointer", padding: 0, display: "flex", marginLeft: "auto", marginTop: -50, marginBottom: 28, position: "relative" },
  footer: {
    marginTop: "22px",
    textAlign: "center",
    fontSize: "13px",
    color: "#777970",
  },
};