// lib/users.ts
// helper to check if a user (by email or uid) is approved to access the system
import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";

function normalizeEmailForId(email?: string) {
  if (!email) return "";
  // replace dots to avoid any potential doc id issues
  return email.toLowerCase().replace(/\./g, ",");
}

export async function isApprovedByEmail(email?: string) {
  if (!email) return false;
  const id = normalizeEmailForId(email);
  const d = await getDoc(doc(db, "approved_users", id));
  return d.exists();
}

export async function isApprovedByUid(uid?: string) {
  if (!uid) return false;
  const d = await getDoc(doc(db, "approved_users_uid", uid));
  return d.exists();
}
