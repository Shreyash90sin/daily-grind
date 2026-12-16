import type { Timestamp } from "firebase/firestore";
import type { GroupRole } from "./user";

export interface CodingGroup {
  id: string;
  name: string;
  description: string;
  createdBy: string;
  createdAt: Timestamp | null;
  memberCount: number;
}

export interface GroupInvitation {
  id: string;
  groupId: string;
  inviteCode: string;
  createdBy: string;
  expiresAt: Timestamp | null;
  maxUses: number | null;
  uses: number;
  createdAt: Timestamp | null;
}

export interface CreateGroupInput {
  name: string;
  description: string;
}

export interface GroupMembership {
  uid: string;
  groupId: string;
  role: GroupRole;
  joinedAt: Timestamp | null;
}