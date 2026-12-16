
import type { Timestamp } from "firebase/firestore";

// User profile stored in Firestore
export interface UserProfile {
  uid: string;
  email: string;
  username: string;
  displayName: string;
  photoURL?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

// Roles inside a private coding group
export type GroupRole = "admin" | "member";

// Group membership record
export interface GroupMember {
  uid: string;
  groupId: string;
  username: string;
  displayName: string;
  photoURL?: string;
  role: GroupRole;
  joinedAt: Timestamp | null;
}

// Data returned by Firebase Authentication
export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}
