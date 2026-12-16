import { auth, db } from "../lib/firebase";

import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from "firebase/firestore";

import type {
  CreateGroupInput,
  CodingGroup,
  GroupInvitation,
} from "../types/group";

import type { GroupMember } from "../types/user";

const INVITE_VALIDITY_DAYS = 7;
const INVITE_MAX_USES = 10;

function generateInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));

  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

function requireUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("You must be signed in.");
  }

  return user;
}

export async function createGroup(input: CreateGroupInput) {
  const user = requireUser();

  const name = input.name.trim();
  const description = input.description.trim();

  if (name.length < 3 || name.length > 40) {
    throw new Error("Group name must be 3–40 characters.");
  }

  if (description.length > 300) {
    throw new Error("Description cannot exceed 300 characters.");
  }

  const profileRef = doc(db, "users", user.uid);
  const profileSnapshot = await getDoc(profileRef);

  if (!profileSnapshot.exists()) {
    throw new Error("Your user profile could not be found.");
  }

  const profile = profileSnapshot.data();
  const groupRef = doc(collection(db, "groups"));
  const memberRef = doc(db, "groups", groupRef.id, "members", user.uid);

  const batch = writeBatch(db);

  batch.set(groupRef, {
    name,
    description,
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    memberCount: 1,
  });

  batch.set(memberRef, {
    uid: user.uid,
    groupId: groupRef.id,
    username: profile.username,
    displayName: profile.displayName,
    role: "admin",
    joinedAt: serverTimestamp(),
  });

  await batch.commit();

  return {
    success: true,
    groupId: groupRef.id,
    message: "Group created successfully.",
  };
}

export async function createInvite(groupId: string) {
  const user = requireUser();

  const memberRef = doc(db, "groups", groupId, "members", user.uid);
  const memberSnapshot = await getDoc(memberRef);

  if (!memberSnapshot.exists() || memberSnapshot.data().role !== "admin") {
    throw new Error("Only group admins can create invitations.");
  }

  const inviteCode = generateInviteCode();
  const inviteRef = doc(db, "groupInvitations", inviteCode);

  const expiresAt = Timestamp.fromDate(
    new Date(Date.now() + INVITE_VALIDITY_DAYS * 24 * 60 * 60 * 1000)
  );

  const invitation: Omit<GroupInvitation, "id"> = {
    groupId,
    inviteCode,
    createdBy: user.uid,
    expiresAt,
    maxUses: INVITE_MAX_USES,
    uses: 0,
    createdAt: null,
  };

  await setDoc(inviteRef, {
    ...invitation,
    createdAt: serverTimestamp(),
  });

  return {
    success: true,
    inviteCode,
    expiresAt: expiresAt.toDate().toISOString(),
    maxUses: INVITE_MAX_USES,
    message: "Invitation created successfully.",
  };
}

export async function joinGroup(inviteCode: string) {
  const user = requireUser();

  const normalizedCode = inviteCode.trim().toUpperCase();

  if (!/^[A-F0-9]{32}$/.test(normalizedCode)) {
    throw new Error("Invalid invitation code.");
  }

  const profileRef = doc(db, "users", user.uid);
  const inviteRef = doc(db, "groupInvitations", normalizedCode);

  const profileSnapshot = await getDoc(profileRef);

  if (!profileSnapshot.exists()) {
    throw new Error("Your user profile could not be found.");
  }

  const profile = profileSnapshot.data();

  return runTransaction(db, async (transaction) => {
    // Read the invitation first.
    const inviteSnapshot = await transaction.get(inviteRef);

    if (!inviteSnapshot.exists()) {
      throw new Error("Invitation not found.");
    }

    const invitation = inviteSnapshot.data();

    if (
      !(invitation.expiresAt instanceof Timestamp) ||
      invitation.expiresAt.toMillis() <= Date.now()
    ) {
      throw new Error("This invitation has expired.");
    }

    if (
      typeof invitation.maxUses !== "number" ||
      typeof invitation.uses !== "number" ||
      invitation.uses >= invitation.maxUses
    ) {
      throw new Error("This invitation has reached its usage limit.");
    }

    const groupId = invitation.groupId;

    const groupRef = doc(db, "groups", groupId);
    const memberRef = doc(db, "groups", groupId, "members", user.uid);

    // A user may check their own membership document before joining.
    const memberSnapshot = await transaction.get(memberRef);

    if (memberSnapshot.exists()) {
      throw new Error("You are already a member of this group.");
    }

    // All transaction reads are complete. Now queue the writes.
    transaction.set(memberRef, {
      uid: user.uid,
      groupId,
      username: profile.username,
      displayName: profile.displayName,
      role: "member",
      joinedAt: serverTimestamp(),
      joinedViaInviteCode: normalizedCode,
    });

    transaction.update(inviteRef, {
      uses: invitation.uses + 1,
    });

    // Atomic increment: no group document read is needed.
    transaction.update(groupRef, {
      memberCount: increment(1),
    });

    return {
      success: true,
      groupId,
      message: "You joined the group successfully.",
    };
  });
}

export async function getGroup(groupId: string) {
  const groupRef = doc(db, "groups", groupId);
  const snapshot = await getDoc(groupRef);

  if (!snapshot.exists()) {
    return null;
  }

  return {
    id: snapshot.id,
    ...snapshot.data(),
  } as CodingGroup;
}

export async function getMyGroups() {
  const user = requireUser();

  const membershipsQuery = query(
    collectionGroup(db, "members"),
    where("uid", "==", user.uid)
  );

  const membershipSnapshot = await getDocs(membershipsQuery);

  const memberships = membershipSnapshot.docs.map((memberDoc) => ({
    groupId: memberDoc.data().groupId as string,
    role: memberDoc.data().role as "admin" | "member",
  }));

  const results = await Promise.all(
    memberships.map(async (membership) => {
      const group = await getGroup(membership.groupId);

      if (!group) {
        return null;
      }

      return {
        group,
        role: membership.role,
      };
    })
  );

  return results.filter(
    (result): result is NonNullable<typeof result> => result !== null
  );
}

export async function getGroupMembers(groupId: string) {
  const membersRef = collection(db, "groups", groupId, "members");
  const snapshot = await getDocs(membersRef);

  return snapshot.docs.map((member) => {
    const data = member.data();
    return {
      ...data,
      uid: typeof data.uid === "string" && data.uid ? data.uid : member.id,
    } as GroupMember;
  });
}