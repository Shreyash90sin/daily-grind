import { auth, db } from "../lib/firebase";
import { collection, getDocs } from "firebase/firestore";
import { getGroupMembers } from "./groupService";

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  username: string;
  points: number;
  solved: number;
}

/** Reads the same group-scoped submission records used by member profiles. */
export async function getLeaderboard(groupId: string): Promise<LeaderboardEntry[]> {
  if (!auth.currentUser) throw new Error("Sign in to continue.");

  const [members, submissions] = await Promise.all([
    getGroupMembers(groupId),
    getDocs(collection(db, "groups", groupId, "submissions")),
  ]);

  const totals = new Map<string, { points: number; solved: number }>();

  for (const submission of submissions.docs) {
    const data = submission.data();
    const status = String(data.status ?? data.reviewStatus ?? "").toLowerCase();
    if (status !== "accepted" && status !== "approved") continue;

    // `userId` and `pointsAwarded` are the current schema. The fallbacks keep
    // older records readable if they were written with the earlier field names.
    const userId = String(data.userId ?? data.uid ?? "");
    if (!userId) continue;

    const rawPoints = Number(data.pointsAwarded ?? data.points ?? 0);
    const points = Number.isFinite(rawPoints) && rawPoints > 0 ? rawPoints : 0;
    const current = totals.get(userId) ?? { points: 0, solved: 0 };
    current.points += points;
    current.solved += 1;
    totals.set(userId, current);
  }

  return members
    .map((member) => ({
      uid: member.uid,
      displayName: member.displayName || member.username || "Member",
      username: member.username || "",
      ...(totals.get(member.uid) ?? { points: 0, solved: 0 }),
    }))
    .sort((a, b) =>
      b.points - a.points ||
      b.solved - a.solved ||
      a.displayName.localeCompare(b.displayName),
    );
}
