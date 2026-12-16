
import type { Timestamp } from "firebase/firestore";

export type Difficulty = "easy" | "medium" | "hard";

export type CodingPlatform =
  | "leetcode"
  | "codeforces"
  | "codechef"
  | "geeksforgeeks"
  | "hackerrank"
  | "other"
  | "manual";

export const DIFFICULTY_POINTS: Record<Difficulty, number> = {
  easy: 10,
  medium: 20,
  hard: 30,
};

export interface Problem {
  id: string;
  groupId: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  platform: CodingPlatform;
  externalUrl?: string;
  points: number;
  tags: string[];
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CreateProblemInput {
  title: string;
  description: string;
  difficulty: Difficulty;
  platform: CodingPlatform;
  externalUrl?: string;
  tags: string[];
}
