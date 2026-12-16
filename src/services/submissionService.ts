
import { auth, db } from "../lib/firebase";
import {
  collection,
  doc,
  getDocs,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import type { Submission } from "../types/submission";
import {
  DIFFICULTY_POINTS,
  type Difficulty,
} from "../types/problem";

function uid(): string {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Sign in to continue.");
  }

  return user.uid;
}

function validProof(value: string): string {
  let url: URL;

  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Paste a valid submission URL.");
  }

  if (url.protocol !== "https:") {
    throw new Error("Submission URL must use HTTPS.");
  }

  return url.toString();
}

function getPoints(difficulty: unknown): number {
  if (typeof difficulty !== "string") {
    throw new Error("Problem difficulty is missing or invalid.");
  }

  const normalized = difficulty.toLowerCase() as Difficulty;

  const points = DIFFICULTY_POINTS[normalized];

  if (typeof points !== "number") {
    throw new Error(
      `Unsupported problem difficulty: ${difficulty}`
    );
  }

  return points;
}

export async function getSubmissions(
  groupId: string
): Promise<Submission[]> {
  uid();

  const snapshot = await getDocs(
    collection(db, "groups", groupId, "submissions")
  );

  return snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  } as Submission));
}

export async function submitDailyProof(
  groupId: string,
  challengeId: string,
  problemId: string,
  submissionUrl: string
): Promise<void> {
  const userId = uid();
  const proof = validProof(submissionUrl);

  const submissionId = `daily_${challengeId}_${userId}`;

  const submissionRef = doc(
    db,
    "groups",
    groupId,
    "submissions",
    submissionId
  );

  const challengeRef = doc(
    db,
    "groups",
    groupId,
    "challenges",
    challengeId
  );

  const problemRef = doc(
    db,
    "groups",
    groupId,
    "problems",
    problemId
  );

  await runTransaction(db, async (transaction) => {
    const [oldSnapshot, challengeSnapshot, problemSnapshot] =
      await Promise.all([
        transaction.get(submissionRef),
        transaction.get(challengeRef),
        transaction.get(problemRef),
      ]);

    if (!challengeSnapshot.exists()) {
      throw new Error("Challenge not found.");
    }

    if (!problemSnapshot.exists()) {
      throw new Error("Problem not found.");
    }

    const challenge = challengeSnapshot.data();
    const problem = problemSnapshot.data();

    if (challenge.problemId !== problemId) {
      throw new Error("Challenge and problem do not match.");
    }

    if (oldSnapshot.exists()) {
      throw new Error(
        "You have already submitted this challenge."
      );
    }

    const points = getPoints(problem.difficulty);

    transaction.set(submissionRef, {
      groupId,
      challengeId,
      problemId,
      userId,
      submissionUrl: proof,
      status: "accepted",
      reviewType: "self-reported",
      pointsAwarded: points,
      sourceType: "daily",
      createdAt: serverTimestamp(),
    });
  });
}

export async function submitBattleProof(
  groupId: string,
  battleId: string,
  problemId: string,
  submissionUrl: string
): Promise<void> {
  const userId = uid();
  const proof = validProof(submissionUrl);

  const submissionId =
    `battle_${battleId}_${problemId}_${userId}`;

  const submissionRef = doc(
    db,
    "groups",
    groupId,
    "submissions",
    submissionId
  );

  const battleRef = doc(
    db,
    "groups",
    groupId,
    "battles",
    battleId
  );

  const problemRef = doc(
    db,
    "groups",
    groupId,
    "problems",
    problemId
  );

  await runTransaction(db, async (transaction) => {
    const [oldSnapshot, battleSnapshot, problemSnapshot] =
      await Promise.all([
        transaction.get(submissionRef),
        transaction.get(battleRef),
        transaction.get(problemRef),
      ]);

    if (oldSnapshot.exists()) {
      throw new Error(
        "You have already submitted this battle problem."
      );
    }

    if (!battleSnapshot.exists()) {
      throw new Error("Battle not found.");
    }

    const battle = battleSnapshot.data();

    if (
      battle.status !== "open" ||
      !Array.isArray(battle.problemIds) ||
      !battle.problemIds.includes(problemId)
    ) {
      throw new Error(
        "This problem is not part of an open battle."
      );
    }

    if (!problemSnapshot.exists()) {
      throw new Error("Problem not found.");
    }

    const problem = problemSnapshot.data();
    const points = getPoints(problem.difficulty);

    transaction.set(submissionRef, {
      groupId,
      battleId,
      problemId,
      userId,
      submissionUrl: proof,
      status: "accepted",
      reviewType: "self-reported",
      pointsAwarded: points,
      sourceType: "battle",
      createdAt: serverTimestamp(),
    });
  });
}
