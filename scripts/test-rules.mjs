// Security-rule tests for firestore.rules. Run with: npm run test:rules
// (starts the Firestore emulator, runs these checks, then stops it).
import fs from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  getDocs,
  collection,
  collectionGroup,
  query,
  where,
  orderBy,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  Timestamp,
  setLogLevel,
} from "firebase/firestore";

setLogLevel("silent"); // denied writes are expected in these tests; don't print them

const env = await initializeTestEnvironment({
  projectId: "demo-dsa",
  firestore: { rules: fs.readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
});

const alice = env.authenticatedContext("alice", { email: "alice@example.com" }).firestore();
const bob = env.authenticatedContext("bob", { email: "bob@example.com" }).firestore();
const anon = env.unauthenticatedContext().firestore();

const profile = (over = {}) => ({
  uid: "alice",
  displayName: "Alice",
  email: "alice@example.com",
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  consent: { accepted: true, ageConfirmed: true, version: "2026-11-25", acceptedAt: serverTimestamp() },
  ...over,
});
const progress = (over = {}) => ({ problemId: "leetcode:two-sum", solved: true, note: "hash map", updatedAt: serverTimestamp(), ...over });
const P = (db, id = "leetcode%3Atwo-sum", uid = "alice") => doc(db, "users", uid, "progress", id);

let passed = 0;
const failures = [];
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log("  ✓", name);
  } catch (err) {
    failures.push(name);
    console.log("  ✗", name, "\n     ", err.message.split("\n")[0]);
  }
}

console.log("Profiles");
await check("signed-out visitors cannot read a profile", () => assertFails(getDoc(doc(anon, "users/alice"))));
await check("signed-out visitors cannot create a profile", () => assertFails(setDoc(doc(anon, "users/alice"), profile())));
await check("progress cannot be saved before consent is recorded", () => assertFails(setDoc(P(alice), progress())));
await check("profile without age confirmation is rejected", () => assertFails(setDoc(doc(alice, "users/alice"), profile({ consent: { accepted: true, ageConfirmed: false, version: "v", acceptedAt: serverTimestamp() } }))));
await check("profile without consent is rejected", () => assertFails(setDoc(doc(alice, "users/alice"), profile({ consent: { accepted: false, ageConfirmed: true, version: "v", acceptedAt: serverTimestamp() } }))));
await check("profile with an extra field is rejected", () => assertFails(setDoc(doc(alice, "users/alice"), profile({ role: "admin" }))));
await check("profile with someone else's email is rejected", () => assertFails(setDoc(doc(alice, "users/alice"), profile({ email: "bob@example.com" }))));
await check("profile with a client-chosen createdAt is rejected", () => assertFails(setDoc(doc(alice, "users/alice"), profile({ createdAt: Timestamp.fromDate(new Date("2020-01-01")) }))));
await check("users cannot create a profile for another uid", () => assertFails(setDoc(doc(alice, "users/bob"), profile({ uid: "bob" }))));
await check("owner can create a valid profile", () => assertSucceeds(setDoc(doc(alice, "users/alice"), profile())));
await check("owner can read their profile", () => assertSucceeds(getDoc(doc(alice, "users/alice"))));
await check("another user cannot read the profile", () => assertFails(getDoc(doc(bob, "users/alice"))));
await check("nobody can list all users", () => assertFails(getDocs(collection(alice, "users"))));
await check("owner can change their display name", () => assertSucceeds(updateDoc(doc(alice, "users/alice"), { displayName: "Alice S", updatedAt: serverTimestamp() })));
await check("display names longer than 80 characters are rejected", () => assertFails(updateDoc(doc(alice, "users/alice"), { displayName: "x".repeat(81), updatedAt: serverTimestamp() })));
await check("recorded consent cannot be rewritten", () => assertFails(updateDoc(doc(alice, "users/alice"), { "consent.version": "forged", updatedAt: serverTimestamp() })));
const accepted = (over = {}) => ({ accepted: true, ageConfirmed: true, version: "2026-12-03", acceptedAt: serverTimestamp(), ...over });
await check("an updated notice cannot be accepted with a client-chosen time", () =>
  assertFails(updateDoc(doc(alice, "users/alice"), { consent: accepted({ acceptedAt: Timestamp.fromDate(new Date("2020-01-01")) }), updatedAt: serverTimestamp() })));
await check("an updated notice cannot be accepted without the age confirmation", () =>
  assertFails(updateDoc(doc(alice, "users/alice"), { consent: accepted({ ageConfirmed: false }), updatedAt: serverTimestamp() })));
await check("another user cannot accept a notice for the owner", () =>
  assertFails(updateDoc(doc(bob, "users/alice"), { consent: accepted(), updatedAt: serverTimestamp() })));
await check("owner can accept an updated notice (fresh server time)", () =>
  assertSucceeds(updateDoc(doc(alice, "users/alice"), { consent: accepted(), updatedAt: serverTimestamp() })));
await check("createdAt cannot be changed", () => assertFails(updateDoc(doc(alice, "users/alice"), { createdAt: Timestamp.fromDate(new Date("2020-01-01")), updatedAt: serverTimestamp() })));
await check("another user cannot update the profile", () => assertFails(updateDoc(doc(bob, "users/alice"), { displayName: "hacked", updatedAt: serverTimestamp() })));

console.log("Progress");
await check("owner can save progress after consent", () => assertSucceeds(setDoc(P(alice), progress())));
await check("owner can read their progress", () => assertSucceeds(getDocs(collection(alice, "users", "alice", "progress"))));
await check("another user cannot read the progress", () => assertFails(getDocs(collection(bob, "users", "alice", "progress"))));
await check("another user cannot write the progress", () => assertFails(setDoc(P(bob), progress())));
await check("signed-out visitors cannot read progress", () => assertFails(getDoc(P(anon))));
await check("notes over 5000 characters are rejected", () => assertFails(setDoc(P(alice, "big"), progress({ note: "x".repeat(5001) }))));
await check("a non-boolean solved flag is rejected", () => assertFails(setDoc(P(alice, "bad"), progress({ solved: "yes" }))));
await check("progress with an extra field is rejected", () => assertFails(setDoc(P(alice, "extra"), progress({ score: 100 }))));
await check("progress with a client-chosen timestamp is rejected", () => assertFails(setDoc(P(alice, "ts"), progress({ updatedAt: Timestamp.now() }))));
await check("owner can save a full solution write-up", () => assertSucceeds(setDoc(P(alice, "sol"), progress({ language: "Python", approach: "one pass with a dict", timeComplexity: "O(n)", spaceComplexity: "O(n)", code: "def two_sum(a, t):\n    ..." }))));
await check("code over 20000 characters is rejected", () => assertFails(setDoc(P(alice, "bigcode"), progress({ code: "x".repeat(20001) }))));
await check("a non-string code field is rejected", () => assertFails(setDoc(P(alice, "numcode"), progress({ code: 42 }))));
await check("a language over 30 characters is rejected", () => assertFails(setDoc(P(alice, "lang"), progress({ language: "x".repeat(31) }))));
await check("complexity over 100 characters is rejected", () => assertFails(setDoc(P(alice, "cx"), progress({ timeComplexity: "x".repeat(101) }))));
await check("an approach over 5000 characters is rejected", () => assertFails(setDoc(P(alice, "appr"), progress({ approach: "x".repeat(5001) }))));
await check("another user cannot write a solution", () => assertFails(setDoc(P(bob, "sol"), progress({ code: "print(1)" }))));
await check("documents outside users/ are rejected", () => assertFails(setDoc(doc(alice, "admin/config"), { open: true })));

// ---------- Comments (diljotsingh.com) ----------
const verifiedCtx = (uid, extra = {}) =>
  env.authenticatedContext(uid, { email: `${uid}@example.com`, email_verified: true, ...extra }).firestore();
const carol = verifiedCtx("carol");
const dave = verifiedCtx("dave");
const mod = verifiedCtx("mod", { admin: true });
const unverified = env.authenticatedContext("erin", { email: "erin@example.com", email_verified: false }).firestore();
const SLUG = "django-background-tasks";
const C = (db, id, slug = SLUG) => doc(db, "posts", slug, "comments", id);
const comment = (uid, over = {}) => ({
  uid,
  displayName: uid,
  body: "Good point about the broker.",
  parentId: "",
  createdAt: serverTimestamp(),
  editedAt: null,
  status: "visible",
  ...over,
});
/** A new comment, written the way the site writes it: in one batch with the rate-limit document. */
function post(db, uid, id, over = {}, slug = SLUG) {
  const b = writeBatch(db);
  b.set(C(db, id, slug), comment(uid, over));
  b.set(doc(db, "rateLimits", uid), { lastCommentAt: serverTimestamp() });
  return b.commit();
}
const withProfile = async (uid) =>
  env.withSecurityRulesDisabled((ctx) =>
    setDoc(doc(ctx.firestore(), "users", uid), profile({ uid, email: `${uid}@example.com`, displayName: uid })),
  );
await withProfile("carol");
await withProfile("dave");
await withProfile("erin");

console.log("Comments");
await check("signed-out visitors cannot comment", () => assertFails(post(anon, "anon", "c0")));
await check("an unverified email cannot comment", () => assertFails(post(unverified, "erin", "c0")));
await check("an account without recorded consent cannot comment", () => assertFails(post(verifiedCtx("frank"), "frank", "c0")));
await check("a comment without the rate-limit write is rejected", () => assertFails(setDoc(C(carol, "c0"), comment("carol"))));
await check("a comment posing as another user is rejected", () => assertFails(post(carol, "dave", "c0")));
await check("an empty comment is rejected", () => assertFails(post(carol, "carol", "c0", { body: "" })));
await check("a comment over 2000 characters is rejected", () => assertFails(post(carol, "carol", "c0", { body: "x".repeat(2001) })));
await check("a comment created hidden or with extra fields is rejected", () =>
  assertFails(post(carol, "carol", "c0", { status: "hidden" })).then(() => assertFails(post(carol, "carol", "c0", { score: 5 }))),
);
await check("a comment with a client-chosen time is rejected", () => assertFails(post(carol, "carol", "c0", { createdAt: Timestamp.now() })));
await check("a comment on an invalid slug is rejected", () => assertFails(post(carol, "carol", "c0", {}, "Bad Slug")));
await check("a verified, consenting user can comment", () => assertSucceeds(post(carol, "carol", "c1")));
await check("a second comment within 30 seconds is rejected", () => assertFails(post(carol, "carol", "c2")));
await check("anyone can read visible comments", () =>
  assertSucceeds(getDocs(query(collection(anon, "posts", SLUG, "comments"), where("status", "==", "visible"), orderBy("createdAt")))),
);
await check("listing without the visible filter is rejected for readers", () => assertFails(getDocs(collection(anon, "posts", SLUG, "comments"))));
await check("another user can reply to a top-level comment", () => assertSucceeds(post(dave, "dave", "r1", { parentId: "c1" })));
await check("replies to replies are rejected", async () => {
  await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), "rateLimits", "carol")));
  await assertFails(post(carol, "carol", "r2", { parentId: "r1" }));
});
await check("replies to a missing comment are rejected", () => assertFails(post(carol, "carol", "r3", { parentId: "nope" })));

console.log("Editing and moderation");
const edit = (db, id, body = "Edited text.") => updateDoc(C(db, id), { body, editedAt: serverTimestamp() });
await check("the author can edit within 15 minutes", () => assertSucceeds(edit(carol, "c1")));
await check("another user cannot edit the comment", () => assertFails(edit(dave, "c1")));
await check("the author cannot change status or uid", () =>
  assertFails(updateDoc(C(carol, "c1"), { status: "hidden" })).then(() => assertFails(updateDoc(C(carol, "c1"), { uid: "dave" }))),
);
await check("the author cannot edit after 15 minutes", async () => {
  await env.withSecurityRulesDisabled((ctx) =>
    setDoc(C(ctx.firestore(), "old"), comment("carol", { createdAt: Timestamp.fromMillis(Date.now() - 20 * 60 * 1000) })),
  );
  await assertFails(edit(carol, "old"));
});
await check("readers cannot hide a comment", () => assertFails(updateDoc(C(dave, "c1"), { status: "hidden" })));
await check("an admin can hide a comment", () => assertSucceeds(updateDoc(C(mod, "c1"), { status: "hidden" })));
await check("an admin cannot rewrite a comment's text", () => assertFails(updateDoc(C(mod, "c1"), { body: "moderated" })));
await check("readers cannot read a hidden comment", () => assertFails(getDoc(C(anon, "c1"))));
await check("the author can still read their hidden comment", () => assertSucceeds(getDoc(C(carol, "c1"))));
await check("an admin can show it again", () => assertSucceeds(updateDoc(C(mod, "c1"), { status: "visible" })));

console.log("Reports");
const report = (uid, id = "c1") => ({ uid, slug: SLUG, commentId: id, reason: "spam", createdAt: serverTimestamp() });
const R = (db, uid, id = "c1") => doc(db, "posts", SLUG, "comments", id, "reports", uid);
await check("a verified reader can report a comment once per account", () => assertSucceeds(setDoc(R(dave, "dave"), report("dave"))));
await check("a report filed under someone else's uid is rejected", () => assertFails(setDoc(R(dave, "carol"), report("carol"))));
await check("a report on a missing comment is rejected", () => assertFails(setDoc(R(dave, "dave", "nope"), report("dave", "nope"))));
await check("readers cannot read reports", () => assertFails(getDoc(R(carol, "dave"))));
await check("an admin can list every report", () =>
  assertSucceeds(getDocs(query(collectionGroup(mod, "reports"), orderBy("createdAt", "desc")))),
);
await check("readers cannot list every report", () => assertFails(getDocs(collectionGroup(carol, "reports"))));

console.log("Own data (export and deletion)");
await check("a user can list their own comments across posts", () =>
  assertSucceeds(getDocs(query(collectionGroup(carol, "comments"), where("uid", "==", "carol")))),
);
await check("a user cannot list someone else's comments across posts", () =>
  assertFails(getDocs(query(collectionGroup(carol, "comments"), where("uid", "==", "dave")))),
);
await check("a user can list and delete their own reports", async () => {
  await assertSucceeds(getDocs(query(collectionGroup(dave, "reports"), where("uid", "==", "dave"))));
  await assertSucceeds(deleteDoc(R(dave, "dave")));
});
await check("another user cannot delete the comment", () => assertFails(deleteDoc(C(dave, "c1"))));
await check("the author can delete their comment", () => assertSucceeds(deleteDoc(C(carol, "c1"))));
await check("an admin can delete any comment", () => assertSucceeds(deleteDoc(C(mod, "r1"))));
await check("a user can delete their rate-limit document", () => assertSucceeds(deleteDoc(doc(dave, "rateLimits", "dave"))));
await check("a user cannot touch someone else's rate-limit document", () =>
  assertFails(setDoc(doc(dave, "rateLimits", "carol"), { lastCommentAt: serverTimestamp() })),
);

console.log("Deletion (consent withdrawal)");
await check("another user cannot delete the progress", () => assertFails(deleteDoc(P(bob))));
await check("owner can delete their progress", () => assertSucceeds(deleteDoc(P(alice))));
await check("another user cannot delete the profile", () => assertFails(deleteDoc(doc(bob, "users/alice"))));
await check("owner can delete their profile", () => assertSucceeds(deleteDoc(doc(alice, "users/alice"))));

await env.cleanup();
console.log(`\n${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
