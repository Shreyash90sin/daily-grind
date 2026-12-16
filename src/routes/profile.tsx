
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ExternalLink, Trophy, Target, Flame, Code2 } from "lucide-react";
import { auth, db } from "../lib/firebase";
import { doc, getDoc } from "firebase/firestore";

import {
  getMyGroups,
  getGroupMembers,
} from "../services/groupService";

import { getSubmissions } from "../services/submissionService";

import type { GroupMember, UserProfile } from "../types/user";
import type { Submission } from "../types/submission";

export default function Profile() {
  const { uid } = useParams();
  const target = uid || auth.currentUser?.uid || "";

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [member, setMember] = useState<GroupMember | null>(null);
  const [subs, setSubs] = useState<Submission[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);
      setError("");

      try {
        const groups = await getMyGroups();

        let foundMember: GroupMember | null = null;
        let allSubmissions: Submission[] = [];

        for (const group of groups) {
          const [members, submissions] = await Promise.all([
            getGroupMembers(group.group.id),
            getSubmissions(group.group.id),
          ]);

          foundMember =
            foundMember ||
            members.find((m) => m.uid === target) ||
            null;

          allSubmissions = allSubmissions.concat(
            submissions.filter((s) => s.userId === target)
          );
        }

        allSubmissions.sort(
          (a, b) =>
            (b.createdAt?.toMillis() || 0) -
            (a.createdAt?.toMillis() || 0)
        );

        let userProfile: UserProfile | null = null;

        if (target === auth.currentUser?.uid && target) {
          const snapshot = await getDoc(doc(db, "users", target));

          if (snapshot.exists()) {
            userProfile = snapshot.data() as UserProfile;
          }
        }

        if (active) {
          setMember(foundMember);
          setSubs(allSubmissions);
          setProfile(userProfile);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load profile."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [target]);

  const completedByDay = new Map<string, Set<string>>();
  for (const submission of subs) {
    if (!submission.createdAt || !submission.questionCategory) continue;
    const date = submission.dailyDate || (() => {
      const d = submission.createdAt!.toDate();
      return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    })();
    const categories = completedByDay.get(date) || new Set<string>();
    categories.add(submission.questionCategory);
    completedByDay.set(date, categories);
  }
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  const todayKey = () => `${cursor.getFullYear()}-${String(cursor.getMonth()+1).padStart(2,"0")}-${String(cursor.getDate()).padStart(2,"0")}`;
  // A day counts only when both the DSA and SQL questions were completed.
  while (["dsa", "sql"].every(category => completedByDay.get(todayKey())?.has(category))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const points = subs.reduce(
    (total, submission) => total + submission.pointsAwarded,
    0
  );

  const easy = subs.filter(
    (s) => s.pointsAwarded === 10
  ).length;

  const medium = subs.filter(
    (s) => s.pointsAwarded === 20
  ).length;

  const hard = subs.filter(
    (s) => s.pointsAwarded === 30
  ).length;

  const displayName =
    profile?.displayName || member?.displayName || "Member";

  const username =
    profile?.username || member?.username || "";

  return (
    <main className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">PLAYER PROFILE</p>
          <h1>{displayName}</h1>
          <p>@{username}</p>
        </div>
      </div>

      {error && (
        <div className="notice error-notice">{error}</div>
      )}

      {loading ? (
        <div className="panel empty-state">
          Loading profile...
        </div>
      ) : (
        <>
          <div className="profile-stats-grid">
            <div className="panel stat-card">
              <span>
                <Code2 size={16} /> Questions solved
              </span>
              <strong>{subs.length}</strong>
            </div>

            <div className="panel stat-card">
              <span>
                <Trophy size={16} /> Total points
              </span>
              <strong>{points}</strong>
            </div>

            <div className="panel stat-card">
              <span>
                <Target size={16} /> Easy / Medium / Hard
              </span>
              <strong>
                {easy} / {medium} / {hard}
              </strong>
            </div>

            <div className="panel stat-card">
              <span>
                <Flame size={16} /> Current streak
              </span>
              <strong>{streak} days</strong>
            </div>
          </div>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Submission history</h2>
                <p>
                  Every recorded completion across your groups.
                </p>
              </div>
            </div>

            {subs.length > 0 ? (
              subs.map((submission) => (
                <div
                  className="history-row"
                  key={`${submission.groupId}_${submission.id}`}
                >
                  <div>
                    <strong>
                      {submission.sourceType === "battle"
                        ? "Code battle"
                        : "Daily challenge"}
                    </strong>

                    <span className="muted">
                      {submission.createdAt
                        ?.toDate()
                        .toLocaleString() || "Recently"}
                    </span>
                  </div>

                  <div>
                    <span className="difficulty-pill">
                      +{submission.pointsAwarded} pts
                    </span>

                    {submission.submissionUrl && (
                      <a
                        className="proof-link"
                        href={submission.submissionUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Proof link
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state">
                No submissions recorded yet.
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
