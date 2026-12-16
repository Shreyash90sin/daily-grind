import { useEffect, useState } from "react";
import { Navigate, Routes, Route, Outlet } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./lib/firebase";
import { isAdmin } from "./lib/dailyQuestions";
import { useAuth } from "./hooks/useAuth";
import Login from "./routes/login";
import Signup from "./routes/signup";
import Dashboard from "./routes/dashboard";
import Groups from "./routes/groups";
import Problems from "./routes/problems";
import Challenges from "./routes/challenges";
import Leaderboard from "./routes/leaderboard";
import Members from "./routes/members";
import Quests from "./routes/quests";
import Battles from "./routes/battles";
import Profile from "./routes/profile";
import SettingsPage from "./routes/settings";
import DailyQuestions from "./routes/dailyQuestions";
import Admin from "./routes/admin";
import AppLayout from "./components/layout/AppLayout";

function ProtectedRoute() {
  const { user, loading, profile, error } = useAuth();
  if (loading) return <div style={{ padding: 40 }}>Loading Daily Grind...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (error || !profile) {
    return <div style={{ padding: 40 }}><h2>Unable to load your profile</h2><p>{error || "Your profile is missing."}</p></div>;
  }
  return <Outlet />;
}

// Admin authentication deliberately does not load users/{uid}; the admin account
// is authorized by its Firebase Auth UID and does not need a member profile.
function AdminRoute() {
  const [state, setState] = useState<"loading" | "signed-out" | "allowed" | "denied">("loading");
  useEffect(() => onAuthStateChanged(auth, (user) => {
    if (!user) setState("signed-out");
    else setState(isAdmin() ? "allowed" : "denied");
  }), []);
  if (state === "loading") return <div style={{ padding: 40 }}>Checking admin access...</div>;
  if (state === "signed-out") return <Navigate to="/admin/login" replace />;
  if (state === "denied") return <Navigate to="/login" replace />;
  return <Admin />;
}

export default function App() {
  return <Routes>
    <Route path="/" element={<Navigate to="/dashboard" replace />} />
    <Route path="/login" element={<Login />} />
    <Route path="/signup" element={<Signup />} />
    <Route path="/admin/login" element={<Login />} />
    <Route path="/admin" element={<AdminRoute />} />
    <Route element={<ProtectedRoute />}>
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/daily" element={<DailyQuestions />} />
        <Route path="/groups" element={<Groups />} />
        <Route path="/challenges" element={<Challenges />} />
        <Route path="/problems" element={<Problems />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/members" element={<Members />} />
        <Route path="/quests" element={<Quests />} />
        <Route path="/battles" element={<Battles />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/profile/:uid" element={<Profile />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/dashboard" replace />} />
  </Routes>;
}
