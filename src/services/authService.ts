
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  type User,
} from "firebase/auth";

import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";

import { auth, db } from "../lib/firebase";
import type { UserProfile } from "../types/user";

export async function registerUser(
  email: string,
  password: string,
  username: string,
  displayName: string
) {
  const normalizedUsername = username.trim().toLowerCase();
  const cleanDisplayName = displayName.trim();

  const credential = await createUserWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );

  const user = credential.user;

  await updateProfile(user, {
    displayName: cleanDisplayName,
  });

  const batch = writeBatch(db);

  const userRef = doc(db, "users", user.uid);
  const usernameRef = doc(db, "usernames", normalizedUsername);

  batch.set(userRef, {
    uid: user.uid,
    email: user.email,
    username: normalizedUsername,
    displayName: cleanDisplayName,
    photoURL: user.photoURL,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(usernameRef, {
    uid: user.uid,
    username: normalizedUsername,
    createdAt: serverTimestamp(),
  });

  await batch.commit();

  return user;
}

export async function loginUser(email: string, password: string) {
  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );

  return credential.user;
}

export async function logoutUser() {
  await signOut(auth);
}

export function getCurrentUser(): User | null {
  return auth.currentUser;
}

export function observeAuthState(
  callback: (user: User | null) => void
) {
  return onAuthStateChanged(auth, callback);
}

export async function getUserProfile(
  uid: string
): Promise<UserProfile | null> {
  const userRef = doc(db, "users", uid);
  const snapshot = await getDoc(userRef);

  if (!snapshot.exists()) {
    return null;
  }

  return snapshot.data() as UserProfile;
}
