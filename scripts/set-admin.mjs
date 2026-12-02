// Give (or remove) the `admin` custom claim that lets an account hide and
// delete comments on diljotsingh.com. Run once, by the project owner:
//
//   gcloud auth application-default login
//   node scripts/set-admin.mjs you@example.com          # grant
//   node scripts/set-admin.mjs you@example.com --remove # revoke
//
// Uses your own Google credentials (Application Default Credentials); no key
// file is needed or stored. The user must sign out and back in afterwards.
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const [email, flag] = process.argv.slice(2);
if (!email) {
  console.error("Usage: node scripts/set-admin.mjs <email> [--remove]");
  process.exit(1);
}
initializeApp({ credential: applicationDefault(), projectId: process.env.FIREBASE_PROJECT ?? "dsa-learning-studio" });
const auth = getAuth();
const user = await auth.getUserByEmail(email);
const claims = { ...(user.customClaims ?? {}) };
if (flag === "--remove") delete claims.admin;
else claims.admin = true;
await auth.setCustomUserClaims(user.uid, claims);
console.log(`${flag === "--remove" ? "Removed" : "Granted"} admin for ${email} (${user.uid}).`);
