"use client";

import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
  type Firestore,
  type Query,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import site from "@/content/site.json";
import { normalizeProgress } from "@/lib/progress/types";

export const PRIVACY_NOTICE_VERSION = site.privacyNoticeVersion;

/**
 * Whether a recorded consent covers the current notice: this site's current
 * version, or a version of diljotsingh.com's accounts notice (listed in
 * content/site.json) that already describes the account shared by both sites.
 * Anything older means the learner is asked to accept the updated notice.
 */
export function consentIsCurrent(version: string): boolean {
  return version === PRIVACY_NOTICE_VERSION || site.sharedNoticeVersions.includes(version);
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  createdAt: string;
  consent: { accepted: boolean; ageConfirmed: boolean; version: string; acceptedAt: string };
}

const iso = (v: unknown) => (v && typeof (v as { toDate?: () => Date }).toDate === "function" ? (v as { toDate: () => Date }).toDate().toISOString() : "");

export async function getUserProfile(db: Firestore, uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    uid: d.uid,
    displayName: d.displayName ?? "",
    email: d.email ?? "",
    createdAt: iso(d.createdAt),
    consent: { accepted: !!d.consent?.accepted, ageConfirmed: !!d.consent?.ageConfirmed, version: d.consent?.version ?? "", acceptedAt: iso(d.consent?.acceptedAt) },
  };
}

/** Record the learner's consent and create their profile. Called only after they ticked both boxes. */
export async function createUserProfile(db: Firestore, user: User, displayName: string): Promise<void> {
  await setDoc(doc(db, "users", user.uid), {
    uid: user.uid,
    displayName: displayName.trim().slice(0, 80),
    email: user.email ?? "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    consent: { accepted: true, ageConfirmed: true, version: PRIVACY_NOTICE_VERSION, acceptedAt: serverTimestamp() },
  });
}

/**
 * Record that the learner accepted the updated notice (and confirmed their age
 * again). Replaces the earlier consent record; the rules only allow this with
 * a fresh server time.
 */
export async function acceptCurrentNotice(db: Firestore, uid: string): Promise<void> {
  await updateDoc(doc(db, "users", uid), {
    consent: { accepted: true, ageConfirmed: true, version: PRIVACY_NOTICE_VERSION, acceptedAt: serverTimestamp() },
    updatedAt: serverTimestamp(),
  });
}

export async function updateDisplayName(db: Firestore, uid: string, displayName: string): Promise<void> {
  await updateDoc(doc(db, "users", uid), { displayName: displayName.trim().slice(0, 80), updatedAt: serverTimestamp() });
}

/** Everything we hold about the learner, as a downloadable JSON object (right to access). */
export async function exportUserData(db: Firestore, user: User) {
  const profile = await getUserProfile(db, user.uid);
  const snap = await getDocs(collection(db, "users", user.uid, "progress"));
  const progress = snap.docs.map((d) => {
    const x = d.data();
    return { problemId: x.problemId, ...normalizeProgress(x), updatedAt: iso(x.updatedAt) };
  });
  // Comments posted on diljotsingh.com with the same (shared) account.
  const comments = (await getDocs(query(collectionGroup(db, "comments"), where("uid", "==", user.uid)))).docs.map((d) => {
    const x = d.data();
    return {
      post: d.ref.parent.parent?.id ?? "",
      id: d.id,
      body: x.body,
      parentId: x.parentId,
      status: x.status,
      createdAt: iso(x.createdAt),
      editedAt: iso(x.editedAt),
    };
  });
  return {
    exportedAt: new Date().toISOString(),
    service: site.siteName,
    account: {
      uid: user.uid,
      email: user.email,
      emailVerified: user.emailVerified,
      signInMethods: user.providerData.map((p) => p.providerId),
      accountCreated: user.metadata.creationTime,
      lastSignIn: user.metadata.lastSignInTime,
    },
    profile,
    progress,
    comments,
  };
}

/** Delete every document stored for the learner (consent withdrawal / erasure). */
export async function deleteUserData(db: Firestore, uid: string): Promise<void> {
  const refs: DocumentReference[] = [];
  const add = async (q: Query) => (await getDocs(q)).docs.forEach((d) => refs.push(d.ref));
  await add(collection(db, "users", uid, "progress"));
  // Comments and reports made on diljotsingh.com with the same (shared) account.
  await add(query(collectionGroup(db, "comments"), where("uid", "==", uid)));
  await add(query(collectionGroup(db, "reports"), where("uid", "==", uid)));
  refs.push(doc(db, "rateLimits", uid));
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((r) => batch.delete(r));
    await batch.commit();
  }
  await deleteDoc(doc(db, "users", uid));
}
