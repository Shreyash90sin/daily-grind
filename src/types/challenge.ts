
import type { Timestamp } from "firebase/firestore";

export type ChallengeStatus = "upcoming" | "active" | "completed";

export interface DailyChallenge {
  id: string;
  groupId: string;
  problemId: string;
  title: string;
  description: string;
  difficulty: "easy" | "medium" | "hard";
  points: number;
  platform?: import("./problem").CodingPlatform;
  externalUrl?: string | null;

  // YYYY-MM-DD format
  challengeDate: string;

  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CreateChallengeInput {
  problemId: string;
  challengeDate: string;
}

export interface ChallengeWithStatus extends DailyChallenge {
  status: ChallengeStatus;
  isSolved: boolean;
}
