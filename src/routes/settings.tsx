import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { getMyGroups } from "../services/groupService";
import { logoutUser } from "../services/authService";
import type { CodingGroup } from "../types/group";

type GroupOption = { group: CodingGroup; role: "admin" | "member" };

export default function SettingsPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getMyGroups()
      .then((result) => { if (active) setGroups(result); })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load your groups.");
      });
    return () => { active = false; };
  }, []);

  async function signOut() {
    await logoutUser();
    navigate("/login", { replace: true });
  }

  return (
    <main className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR WORKSPACE</p>
          <h1>Settings</h1>
          <p>Manage your account details and review your Daily Grind access.</p>
        </div>
      </div>

      {error && <div className="notice error-notice">{error}</div>}

      <section className="panel">
        <div className="panel-heading">
          <div><h2><UserRound size={18} /> Account</h2><p>Your signed-in member profile.</p></div>
        </div>
        <div className="settings-detail-grid">
          <div><span className="field-label">DISPLAY NAME</span><strong>{profile?.displayName || user?.displayName || "—"}</strong></div>
          <div><span className="field-label">USERNAME</span><strong>{profile?.username ? `@${profile.username}` : "—"}</strong></div>
          <div><span className="field-label">EMAIL</span><strong>{profile?.email || user?.email || "—"}</strong></div>
          <div><span className="field-label">ACCOUNT ID</span><strong className="settings-uid">{user?.uid || "—"}</strong></div>
        </div>
        <div className="form-actions">
          <Link className="secondary-button settings-link" to="/profile">View profile <ArrowUpRight size={15} /></Link>
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div><h2><ShieldCheck size={18} /> Private groups</h2><p>You currently have access to these groups.</p></div>
        </div>
        {groups.length ? (
          <div className="settings-group-list">
            {groups.map(({ group, role }) => (
              <div className="settings-group-row" key={group.id}>
                <strong>{group.name}</strong><span className="muted">{role}</span>
              </div>
            ))}
          </div>
        ) : <p className="empty-state">No groups found for this account.</p>}
        <div className="form-actions">
          <Link className="secondary-button settings-link" to="/groups">Manage groups <ArrowUpRight size={15} /></Link>
        </div>
      </section>

      <section className="panel settings-session-panel">
        <div><h2>Session</h2><p className="muted">Sign out of this Daily Grind account on this device.</p></div>
        <button className="secondary-button" type="button" onClick={() => void signOut()}><LogOut size={15} /> Sign out</button>
      </section>
    </main>
  );
}
