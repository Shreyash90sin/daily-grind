
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Code2,
  Trophy,
  Flame,
  Target,
  Zap,
  BookOpen,
  ArrowUpRight,
} from "lucide-react";

import { useAuth } from "../hooks/useAuth";
import { getMyGroups } from "../services/groupService";
import { getTodayQuestions, getMyDailyQuestionCompletions, type DailyQuestion } from "../lib/dailyQuestions";

export default function Dashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [dailyQuestions, setDailyQuestions] = useState<DailyQuestion[]>([]);
  const [dailyDone, setDailyDone] = useState<Set<string>>(new Set());
  const [dailyLoading, setDailyLoading] = useState(true);
  const [dailyError, setDailyError] = useState("");

  useEffect(() => {
    let active = true;
    const loadDailyPractice = async () => {
      setDailyLoading(true);
      setDailyError("");
      try {
        const [questions, groups] = await Promise.all([getTodayQuestions(), getMyGroups()]);
        const groupId = groups[0]?.group.id;
        const completed = groupId
          ? await getMyDailyQuestionCompletions(groupId, localDateKey())
          : new Set<string>();
        if (active) {
          setDailyQuestions(questions);
          setDailyDone(completed);
        }
      } catch (error) {
        if (active) setDailyError(error instanceof Error ? error.message : "Unable to load today's questions.");
      } finally {
        if (active) setDailyLoading(false);
      }
    };
    void loadDailyPractice();
    return () => { active = false; };
  }, []);

  return (
    <main className="dashboard-main">
      <header className="topbar">
        <div>
          <span className="eyebrow">YOUR WORKSPACE</span>
          <h2>Overview</h2>
        </div>

        <div className="topbar-actions">
          <span className="date-label">
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </span>
        </div>
      </header>

      <section className="welcome-section">
        <div className="welcome-content">
          <div className="welcome-tag">
            <span className="status-dot" />
            YOUR DAILY PROGRESS
          </div>

          <h1>
            Welcome back, {profile?.displayName?.split(" ")[0] || "there"}.
          </h1>

          <p>
            Consistency is the difference between knowing and mastering.
          </p>
        </div>

        <div className="welcome-art">
          <Code2 size={58} strokeWidth={1.2} />
          <span className="art-decoration">{"{ }"}</span>
        </div>
      </section>

      <div className="section-heading">
        <div>
          <h3>Your statistics</h3>
          <p>A snapshot of your coding journey.</p>
        </div>
      </div>

      <section className="stats-grid">
        <StatCard
          icon={<Trophy size={19} />}
          label="Total points"
          value="—"
          note="Points earned"
        />

        <StatCard
          icon={<BookOpen size={19} />}
          label="Problems solved"
          value="—"
          note="Completed problems"
        />

        <StatCard
          icon={<Flame size={19} />}
          label="Current streak"
          value="—"
          note="Consecutive active days"
        />

        <StatCard
          icon={<Zap size={19} />}
          label="Leaderboard rank"
          value="—"
          note="Your group position"
        />
      </section>

      <div className="section-heading">
        <div>
          <h3>Today's daily questions</h3>
          <p>One DSA problem and one SQL challenge. Finish both to protect your streak.</p>
        </div>
        <button className="secondary-button" onClick={() => navigate("/daily")}>
          Open daily practice <ArrowUpRight size={15} />
        </button>
      </div>

      {dailyError && <div className="notice error-notice">{dailyError}</div>}
      {dailyLoading ? (
        <div className="panel"><p>Loading today's questions...</p></div>
      ) : dailyQuestions.length === 0 ? (
        <div className="panel empty-state">
          <h4>Daily questions aren't available yet</h4>
          <p>Check the admin's DSA and SQL source settings.</p>
          <button className="secondary-button" onClick={() => navigate("/daily")}>Open daily practice</button>
        </div>
      ) : (
        <section className="content-grid" style={{ marginBottom: 28 }}>
          {dailyQuestions.map((question) => (
            <article className="panel" key={question.category}>
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">{question.category.toUpperCase()} QUESTION</span>
                  <h3>{question.title}</h3>
                  <p>{question.platform} · {question.difficulty} · {question.difficulty === "easy" ? 10 : question.difficulty === "medium" ? 20 : 30} points</p>
                </div>
                <span className="status-pill open">{dailyDone.has(question.category) ? "Completed" : "Pending"}</span>
              </div>
              <a href={question.url} target="_blank" rel="noreferrer">Open question <ArrowUpRight size={14} /></a>
              <div style={{ marginTop: 18 }}>
                <button className="secondary-button" onClick={() => navigate("/daily")}>
                  {dailyDone.has(question.category) ? "View submission" : "Submit proof"}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      <div className="section-heading">
        <div>
          <h3>Your workspace</h3>
          <p>Pick up where you left off.</p>
        </div>
      </div>

      <section className="content-grid">
        <div className="panel challenge-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">DAILY PRACTICE</span>
              <h3>Today's challenge</h3>
            </div>

            <div className="panel-icon">
              <Target size={20} />
            </div>
          </div>

          <div className="empty-state">
            <div className="empty-icon">
              <Code2 size={25} />
            </div>

            <h4>No challenge assigned yet</h4>

            <p>
              Your group's daily challenge will appear here once one is
              created.
            </p>

            <button
              className="secondary-button"
              onClick={() => navigate("/challenges")}
            >
              Explore challenges <ArrowUpRight size={15} />
            </button>
          </div>
        </div>

        <div className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR JOURNEY</span>
              <h3>Recent activity</h3>
            </div>

            <div className="panel-icon">
              <Zap size={20} />
            </div>
          </div>

          <div className="empty-state compact">
            <div className="empty-icon">
              <BookOpen size={23} />
            </div>

            <h4>No activity yet</h4>
            <p>Your submissions will appear here.</p>
          </div>
        </div>
      </section>

      <footer className="dashboard-footer">
        <span>DAILY GRIND</span>
        <span>·</span>
        Built for consistency.
      </footer>
    </main>
  );
}

function StatCard({
  icon,
  label,
  value,
  note,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <div className="stat-icon">{icon}</div>
      </div>

      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

function localDateKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
