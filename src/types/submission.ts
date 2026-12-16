import type { Timestamp } from "firebase/firestore";
export type SubmissionStatus = "accepted";
export type ReviewType = "self-reported";
export interface Submission {
  id: string; groupId: string; challengeId?: string; battleId?: string; problemId: string;
  userId: string; submissionUrl: string; status: SubmissionStatus; reviewType: ReviewType;
  pointsAwarded: number; createdAt: Timestamp | null; sourceType: "daily" | "battle"; questionCategory?: "dsa" | "sql"; dailyDate?: string;
}
