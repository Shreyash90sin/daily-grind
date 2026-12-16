import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { auth } from "../lib/firebase";
import { getQuestionSources, isAdmin, saveQuestionSources } from "../lib/dailyQuestions";
import { logoutUser } from "../services/authService";

export default function Admin() {
  const nav = useNavigate();
  const [dsaUrl, setDsaUrl] = useState("https://neetcode.io/practice/practice/neetcode150");
  const [sqlUrl, setSqlUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!auth.currentUser) { nav("/admin/login"); return; }
    if (!isAdmin()) { nav("/dashboard"); return; }
    void getQuestionSources().then(s => { if (s.dsaUrl) setDsaUrl(s.dsaUrl); if (s.sqlUrl) setSqlUrl(s.sqlUrl); }).catch(e => setError(e instanceof Error ? e.message : "Could not load settings."));
  }, [nav]);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try { await saveQuestionSources({ dsaUrl, sqlUrl }); setMessage("Question sources saved. Refresh Daily DSA + SQL to load today's questions."); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not save sources."); }
    finally { setBusy(false); }
  }
  async function signOut() { await logoutUser(); nav("/admin/login"); }
  if (!isAdmin()) return <main className="page-content"><div className="notice error-notice">Admin access denied.</div></main>;
  return <main className="page-content">
    <div className="page-heading"><div><p className="eyebrow">DAILY GRIND · ADMIN</p><h1>Question source settings</h1><p>Connect problem platforms. Daily Grind selects one DSA and one SQL question per day for everyone.</p></div><button className="secondary-button" onClick={() => void signOut()}>Sign out</button></div>
    <form className="panel" onSubmit={e => void save(e)}>
      <h2>DSA source</h2><p>Paste a NeetCode 150 URL, a Codeforces problemset URL, a single LeetCode problem URL, or a public JSON/CSV feed.</p>
      <label className="field-label">DSA platform URL</label><input className="form-input" type="url" value={dsaUrl} onChange={e => setDsaUrl(e.target.value)} placeholder="https://neetcode.io/practice/practice/neetcode150" required />
      <p className="muted">NeetCode 150 is imported from NeetCode's public structured problem data. Codeforces uses its public problemset API. Individual LeetCode links are supported as one-question sources.</p>
      <hr style={{ borderColor: "var(--border, #334155)", margin: "24px 0" }} />
      <h2>SQL source</h2><p>Paste the DataLemur questions directory URL to use a built-in curated rotation, or use a public JSON/CSV feed / direct SQL challenge URL.</p>
      <label className="field-label">SQL platform URL</label><input className="form-input" type="url" value={sqlUrl} onChange={e => setSqlUrl(e.target.value)} placeholder="https://datalemur.com/questions" required />
      <p className="muted">DataLemur directory URLs use a built-in curated question bank (no scraping or CORS request). For custom JSON/CSV feeds, the host must allow browser CORS requests.</p>
      {message && <p className="notice success-notice">{message}</p>}{error && <p className="notice error-notice">{error}</p>}
      <button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save question sources"}</button>
    </form>
  </main>;
}
