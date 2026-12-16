
import { useEffect, useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";

import { auth } from "../lib/firebase";
import { getMyGroups } from "../services/groupService";
import { getProblems } from "../services/problemService";
import {
  createChallenge,
  getChallenges,
} from "../services/challengeService";
import {
  getSubmissions,
  submitDailyProof,
} from "../services/submissionService";

import type { CodingGroup } from "../types/group";
import type { Problem } from "../types/problem";
import type { DailyChallenge } from "../types/challenge";
import type { Submission } from "../types/submission";

type GroupOption = {
  group: CodingGroup;
  role: "admin" | "member";
};

const localDate = () => {
  const date = new Date();

  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export default function Challenges() {
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [groupId, setGroupId] = useState("");
  const [problems, setProblems] = useState<Problem[]>([]);
  const [challenges, setChallenges] = useState<DailyChallenge[]>([]);
  const [subs, setSubs] = useState<Submission[]>([]);

  const [problemId, setProblemId] = useState("");
  const [date, setDate] = useState(localDate());
  const [proofs, setProofs] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load(id: string) {
    setLoading(true);
    setError("");

    try {
      const [problemList, challengeList, submissionList] =
        await Promise.all([
          getProblems(id),
          getChallenges(id),
          getSubmissions(id),
        ]);

      setProblems(problemList);
      setChallenges(challengeList);
      setSubs(submissionList);

      setProblemId((current) =>
        current && problemList.some((p) => p.id === current)
          ? current
          : problemList[0]?.id || ""
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load challenges."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    getMyGroups()
      .then((groupList) => {
        setGroups(groupList);

        if (groupList.length > 0) {
          setGroupId(groupList[0].group.id);
        } else {
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load groups."
        );
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (groupId) {
      void load(groupId);
    }
  }, [groupId]);

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!groupId || !problemId) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await createChallenge(groupId, problemId, date);

      setMessage("Challenge created successfully.");
      await load(groupId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create challenge."
      );
    } finally {
      setBusy(false);
    }
  }

  async function submit(c: DailyChallenge) {
    const proofUrl = proofs[c.id]?.trim();

    if (!proofUrl || !groupId) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await submitDailyProof(
        groupId,
        c.id,
        c.problemId,
        proofUrl
      );

      setMessage(
        "Completed! Points have been added to your group score."
      );

      setProofs((current) => ({
        ...current,
        [c.id]: "",
      }));

      await load(groupId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not submit proof."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">DAILY PRACTICE</p>
          <h1>Challenges</h1>
          <p>
            Solve on the original platform, submit your proof
            link and earn points.
          </p>
        </div>

        <button
          className="secondary-button"
          type="button"
          disabled={loading || !groupId}
          onClick={() => {
            if (groupId) void load(groupId);
          }}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {groups.length > 0 && (
        <div className="panel group-select-panel">
          <label className="field-label">GROUP</label>

          <select
            className="form-input"
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
          >
            {groups.map((g) => (
              <option key={g.group.id} value={g.group.id}>
                {g.group.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {message && (
        <div className="notice success-notice">
          {message}
        </div>
      )}

      {error && (
        <div className="notice error-notice">
          {error}
        </div>
      )}

      <form
        className="panel challenge-create"
        onSubmit={(e) => void create(e)}
      >
        <div className="panel-heading">
          <div>
            <h2>Create a daily challenge</h2>
            <p>All group members can schedule questions.</p>
          </div>
        </div>

        <div className="form-grid">
          <label className="full-field">
            Choose a library problem

            <select
              className="form-input"
              required
              value={problemId}
              onChange={(e) => setProblemId(e.target.value)}
              disabled={!problems.length}
            >
              <option value="">Select a problem</option>

              {problems.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} · {p.difficulty} · {p.points} pts
                </option>
              ))}
            </select>
          </label>

          <label>
            Date

            <input
              className="form-input"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>

        <div className="form-actions">
          <button
            className="primary-button"
            type="submit"
            disabled={busy || loading || !problems.length || !groupId}
          >
            {busy ? "Please wait..." : "Create challenge"}
          </button>
        </div>

        {!problems.length && !loading && (
          <p className="helper-text">
            Add a question to the Problem Library first.
          </p>
        )}
      </form>

      {loading ? (
        <div className="panel empty-state">
          Loading challenges...
        </div>
      ) : groups.length === 0 ? (
        <div className="panel empty-state">
          Create or join a group first.
        </div>
      ) : (
        <div className="challenge-stack">
          {challenges.map((c) => {
            const mine = subs.find(
              (s) =>
                s.challengeId === c.id &&
                s.userId === auth.currentUser?.uid
            );

            const completionCount = subs.filter(
              (s) => s.challengeId === c.id
            ).length;

            return (
              <article
                className="panel challenge-card"
                key={c.id}
              >
                <div className="challenge-card-top">
                  <div>
                    <span className="eyebrow">
                      {c.challengeDate}
                    </span>

                    <h2>{c.title}</h2>

                    <p>
                      {c.description ||
                        "Solve this question on the original platform."}
                    </p>
                  </div>

                  <span
                    className={`difficulty-pill ${c.difficulty}`}
                  >
                    {c.difficulty} · {c.points} pts
                  </span>
                </div>

                {c.externalUrl && (
                  <a
                    className="primary-button"
                    href={c.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Solve problem
                    <ExternalLink size={15} />
                  </a>
                )}

                <div className="proof-submit">
                  <label>
                    {mine
                      ? "Completed — points awarded"
                      : "Paste your submission link"}
                  </label>

                  <div className="proof-input-row">
                    <input
                      className="form-input"
                      type="url"
                      placeholder="https://.../submissions/..."
                      value={proofs[c.id] || ""}
                      disabled={!!mine || busy}
                      onChange={(e) =>
                        setProofs((current) => ({
                          ...current,
                          [c.id]: e.target.value,
                        }))
                      }
                    />

                    <button
                      className="secondary-button"
                      type="button"
                      disabled={
                        busy ||
                        !proofs[c.id]?.trim() ||
                        !!mine
                      }
                      onClick={() => void submit(c)}
                    >
                      {mine
                        ? "Completed"
                        : busy
                          ? "Submitting..."
                          : "Submit & earn points"}
                    </button>
                  </div>
                </div>

                <p className="muted">
                  {completionCount} group completions
                </p>
              </article>
            );
          })}

          {challenges.length === 0 && (
            <div className="panel empty-state">
              No challenges scheduled yet.
            </div>
          )}
        </div>
      )}
    </main>
  );
}
