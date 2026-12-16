
import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  UsersRound,
  Target,
  CalendarCheck,
  Swords,
  Sparkles,
  Code2,
  Trophy,
  Users,
  Settings,
  LogOut,
  Moon,
  Sun,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { logoutUser } from "../../services/authService";

type Theme = "light" | "dark";

const navigation = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "Groups", path: "/groups", icon: UsersRound },
  { label: "Challenges", path: "/challenges", icon: Target },
  { label: "Daily DSA + SQL", path: "/daily", icon: CalendarCheck },
  { label: "Daily Quests", path: "/quests", icon: Sparkles },
  { label: "Code Battles", path: "/battles", icon: Swords },
  { label: "Problem Library", path: "/problems", icon: Code2 },
  { label: "Leaderboard", path: "/leaderboard", icon: Trophy },
  { label: "Members", path: "/members", icon: Users },
];

export default function AppLayout() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [theme, setTheme] = useState<Theme>(() => {
    return localStorage.getItem("dailygrind-theme") === "dark"
      ? "dark"
      : "light";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("dailygrind-theme", theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((current) => current === "light" ? "dark" : "light");
  }

  async function handleLogout() {
    await logoutUser();
    navigate("/login");
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">DG</div>
          <span>
            dailygrind<span className="brand-dot">.</span>
          </span>
        </div>

        <div className="sidebar-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                `nav-item ${isActive ? "active" : ""}`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={18} />
                  <span>{label}</span>
                  {isActive && <span className="active-indicator" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `nav-item ${isActive ? "active" : ""}`
            }
          >
            <Settings size={18} />
            <span>Settings</span>
          </NavLink>

          <button
            className="nav-item logout-button"
            onClick={handleLogout}
            type="button"
          >
            <LogOut size={18} />
            <span>Sign out</span>
          </button>

          <button className="sidebar-user profile-link-button" type="button" onClick={() => navigate("/profile")}>
            <div className="avatar">
              {profile?.displayName?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="user-info">
              <strong>{profile?.displayName || "User"}</strong>
              <span>@{profile?.username || "username"}</span>
            </div>
          </button>
        </div>
      </aside>

      <div className="workspace-content">
        <header className="global-topbar">
          <button
            className="global-theme-toggle"
            onClick={toggleTheme}
            type="button"
            title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            aria-label="Toggle color theme"
          >
            {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
          </button>
        </header>

        <Outlet />
      </div>
    </div>
  );
}
