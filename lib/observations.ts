// lib/observations.ts
// CRUD helpers for student observations in Firestore.
import { collection, addDoc, getDocs, query, where, doc, deleteDoc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

export type Observation = {
  id?: string;
  studentId: string;
  studentName?: string;
  studentNameNormalized?: string;
  text: string;
  createdAt: string; // ISO datetime
};

const obsCol = collection(db, "observations");

function normalizeName(name?: string) {
  if (!name) return "";
  return name.trim().toLowerCase();
}

export async function addObservation(studentId: string, text: string, studentName?: string) {
  const payload: any = { studentId, text, createdAt: new Date().toISOString() };
  if (studentName) {
    payload.studentName = studentName;
    payload.studentNameNormalized = normalizeName(studentName);
  }
  const ref = await addDoc(obsCol, payload);
  return { id: ref.id, ...(payload as Observation) } as Observation;
}

export async function getObservationsForStudent(studentIdentifier: string) {
  // Try by studentId first (backwards compat with existing records).
  try {
    const q1 = query(obsCol, where("studentId", "==", studentIdentifier));
    let snap = await getDocs(q1);
    let docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Observation) } as Observation));
    if (docs.length > 0) {
      // sort by createdAt desc (createdAt stored as ISO string)
      docs.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      return docs;
    }

    // If none found by id, try by normalized student name (newer behaviour)
    const normalized = studentIdentifier ? studentIdentifier.trim().toLowerCase() : "";
    if (normalized) {
      const q2 = query(obsCol, where("studentNameNormalized", "==", normalized));
      snap = await getDocs(q2);
      docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Observation) } as Observation));
      docs.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      return docs;
    }

    return [] as Observation[];
  } catch (err) {
    console.error("Erro ao buscar observações:", err);
    return [] as Observation[];
  }
}

export async function getLatestObservation(studentIdentifier: string) {
  const arr = await getObservationsForStudent(studentIdentifier);
  return arr.length ? arr[0] : null;
}

export async function deleteObservation(id: string) {
  await deleteDoc(doc(db, "observations", id));
  return true;
}

export async function getAllObservations() {
  try {
    const snap = await getDocs(obsCol);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Observation) } as Observation));
  } catch (err) {
    console.error("Erro ao buscar todas observações:", err);
    return [] as Observation[];
  }
}

export async function updateObservation(id: string, text: string) {
  const ref = doc(db, "observations", id);
  await updateDoc(ref, { text });
  return { id, text } as Partial<{}>;
}
