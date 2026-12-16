
import {randomBytes} from "node:crypto";
import {setGlobalOptions} from "firebase-functions";
import {
  onCall,
  HttpsError,
} from "firebase-functions/v2/https";
import {initializeApp} from "firebase-admin/app";
import {
  getFirestore,
  FieldValue,
} from "firebase-admin/firestore";

setGlobalOptions({
  maxInstances: 10,
  region: "asia-south1",
});

initializeApp();

const db = getFirestore();

// ==========================================
// REGISTER USER PROFILE
// ==========================================

export const registerProfile = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Please log in.");
  }

  const uid = request.auth.uid;
  const email = request.auth.token.email;
  const username = request.data?.username;
  const displayName = request.data?.displayName;

  if (typeof email !== "string") {
    throw new HttpsError("failed-precondition", "Verified email required.");
  }

  if (
    typeof username !== "string" ||
    !/^[a-zA-Z0-9_]{3,20}$/.test(username.trim())
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Username must be 3–20 characters using letters, numbers or underscores.",
    );
  }

  if (
    typeof displayName !== "string" ||
    displayName.trim().length < 2 ||
    displayName.trim().length > 40
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Display name must be between 2 and 40 characters.",
    );
  }

  const normalizedUsername = username.trim().toLowerCase();
  const userRef = db.collection("users").doc(uid);
  const usernameRef = db.collection("usernames").doc(normalizedUsername);

  await db.runTransaction(async (transaction) => {
    const userSnapshot = await transaction.get(userRef);
    const usernameSnapshot = await transaction.get(usernameRef);

    if (userSnapshot.exists) {
      throw new HttpsError("already-exists", "Profile already exists.");
    }

    if (usernameSnapshot.exists) {
      throw new HttpsError("already-exists", "Username is already taken.");
    }

    transaction.create(userRef, {
      uid,
      email,
      username: username.trim(),
      displayName: displayName.trim(),
      photoURL: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    transaction.create(usernameRef, {
      uid,
      username: username.trim(),
    });
  });

  return {
    success: true,
    message: "Profile created successfully.",
  };
});

// ==========================================
// CREATE PRIVATE GROUP
// ==========================================

export const createGroup = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Please log in.");
  }

  const uid = request.auth.uid;
  const name = request.data?.name;
  const description = request.data?.description ?? "";

  if (
    typeof name !== "string" ||
    name.trim().length < 3 ||
    name.trim().length > 40
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Group name must be between 3 and 40 characters.",
    );
  }

  if (
    typeof description !== "string" ||
    description.trim().length > 300
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Description cannot exceed 300 characters.",
    );
  }

  const groupRef = db.collection("groups").doc();
  const memberRef = groupRef.collection("members").doc(uid);
  const userRef = db.collection("users").doc(uid);

  await db.runTransaction(async (transaction) => {
    const userSnapshot = await transaction.get(userRef);

    if (!userSnapshot.exists) {
      throw new HttpsError(
        "failed-precondition",
        "Complete your profile first.",
      );
    }

    const user = userSnapshot.data()!;

    if (
      typeof user.username !== "string" ||
      typeof user.displayName !== "string"
    ) {
      throw new HttpsError(
        "failed-precondition",
        "Your profile is incomplete.",
      );
    }

    transaction.create(groupRef, {
      name: name.trim(),
      description: description.trim(),
      createdBy: uid,
      createdAt: FieldValue.serverTimestamp(),
      memberCount: 1,
    });

    transaction.create(memberRef, {
      uid,
      groupId: groupRef.id,
      username: user.username,
      displayName: user.displayName,
      role: "admin",
      joinedAt: FieldValue.serverTimestamp(),
    });
  });

  return {
    success: true,
    groupId: groupRef.id,
    message: "Group created successfully.",
  };
});

// ==========================================
// CREATE GROUP INVITATION
// ==========================================

export const createInvite = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Please log in.");
  }

  const uid = request.auth.uid;
  const groupId = request.data?.groupId;

  if (
    typeof groupId !== "string" ||
    groupId.trim().length === 0
  ) {
    throw new HttpsError("invalid-argument", "Valid group ID required.");
  }

  const groupRef = db.collection("groups").doc(groupId);
  const memberRef = groupRef.collection("members").doc(uid);

  const inviteCode = randomBytes(5).toString("hex").toUpperCase();
  const inviteRef = db.collection("invitations").doc(inviteCode);

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await db.runTransaction(async (transaction) => {
    const groupSnapshot = await transaction.get(groupRef);
    const memberSnapshot = await transaction.get(memberRef);
    const inviteSnapshot = await transaction.get(inviteRef);

    if (!groupSnapshot.exists) {
      throw new HttpsError("not-found", "Group not found.");
    }

    if (
      !memberSnapshot.exists ||
      memberSnapshot.data()?.role !== "admin"
    ) {
      throw new HttpsError(
        "permission-denied",
        "Only group admins can create invitations.",
      );
    }

    if (inviteSnapshot.exists) {
      throw new HttpsError(
        "already-exists",
        "Please generate another invitation.",
      );
    }

    transaction.create(inviteRef, {
      inviteCode,
      groupId,
      createdBy: uid,
      createdAt: FieldValue.serverTimestamp(),
      expiresAt,
      maxUses: 10,
      uses: 0,
    });
  });

  return {
    success: true,
    inviteCode,
    expiresAt: expiresAt.toISOString(),
    maxUses: 10,
    message: "Invitation created successfully.",
  };
});

// ==========================================
// JOIN GROUP USING INVITATION CODE
// ==========================================

export const joinGroup = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Please log in.");
  }

  const uid = request.auth.uid;
  const inviteCode = request.data?.inviteCode;

  if (
    typeof inviteCode !== "string" ||
    !/^[A-F0-9]{10}$/.test(inviteCode.trim().toUpperCase())
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Enter a valid invitation code.",
    );
  }

  const normalizedCode = inviteCode.trim().toUpperCase();
  const inviteRef = db.collection("invitations").doc(normalizedCode);
  const userRef = db.collection("users").doc(uid);

  await db.runTransaction(async (transaction) => {
    const inviteSnapshot = await transaction.get(inviteRef);
    const userSnapshot = await transaction.get(userRef);

    if (!inviteSnapshot.exists) {
      throw new HttpsError("not-found", "Invitation not found.");
    }

    if (!userSnapshot.exists) {
      throw new HttpsError(
        "failed-precondition",
        "Complete your profile first.",
      );
    }

    const invite = inviteSnapshot.data()!;
    const expiresAt = invite.expiresAt?.toDate();

    if (!expiresAt || expiresAt.getTime() <= Date.now()) {
      throw new HttpsError(
        "deadline-exceeded",
        "Invitation has expired.",
      );
    }

    if (
      typeof invite.uses !== "number" ||
      typeof invite.maxUses !== "number" ||
      invite.uses >= invite.maxUses
    ) {
      throw new HttpsError(
        "resource-exhausted",
        "Invitation usage limit reached.",
      );
    }

    const groupId = invite.groupId;

    if (typeof groupId !== "string") {
      throw new HttpsError(
        "failed-precondition",
        "Invalid invitation data.",
      );
    }

    const groupRef = db.collection("groups").doc(groupId);
    const memberRef = groupRef.collection("members").doc(uid);

    const groupSnapshot = await transaction.get(groupRef);
    const memberSnapshot = await transaction.get(memberRef);

    if (!groupSnapshot.exists) {
      throw new HttpsError("not-found", "Group no longer exists.");
    }

    if (memberSnapshot.exists) {
      throw new HttpsError(
        "already-exists",
        "You are already a member.",
      );
    }

    const user = userSnapshot.data()!;

    if (
      typeof user.username !== "string" ||
      typeof user.displayName !== "string"
    ) {
      throw new HttpsError(
        "failed-precondition",
        "Your profile is incomplete.",
      );
    }

    transaction.create(memberRef, {
      uid,
      groupId,
      username: user.username,
      displayName: user.displayName,
      role: "member",
      joinedAt: FieldValue.serverTimestamp(),
    });

    transaction.update(inviteRef, {
      uses: FieldValue.increment(1),
    });

    transaction.update(groupRef, {
      memberCount: FieldValue.increment(1),
    });
  });

  return {
    success: true,
    message: "You joined the group successfully.",
  };
});
