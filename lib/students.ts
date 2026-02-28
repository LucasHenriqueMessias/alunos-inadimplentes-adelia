// lib/students.ts
// Funções CRUD mínimas para a coleção `students` no Firestore.
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "./firebase";

export type Student = {
  id?: string;
  contrato: number;
  dataMatricula: string; // ISO date string
  nomeAluno: string;
  telefoneAluno?: string;
  dataUltimaLigacao?: string; // ISO datetime of last call (Ligação)
  nomeLigacao?: string;
  parcelasInadimplente?: number;
  mensagensEnviadas?: number;
  dataUltimaMensagem?: string; // ISO datetime of last WhatsApp click
  data_importacao_planilha?: string; // ISO datetime of last spreadsheet import involving the student
};

const studentsCol = collection(db, "students");

export async function addStudent(data: Omit<Student, "id">) {
  const ref = await addDoc(studentsCol, data);
  return { id: ref.id, ...data } as Student;
}

export async function getStudents() {
  const snapshot = await getDocs(studentsCol);
  return snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Student) }));
}

export async function getStudent(id: string) {
  const d = await getDoc(doc(db, "students", id));
  if (!d.exists()) return null;
  return { id: d.id, ...(d.data() as Student) } as Student;
}

export async function updateStudent(id: string, data: Partial<Student>) {
  await updateDoc(doc(db, "students", id), data as any);
  return getStudent(id);
}

export async function deleteStudent(id: string) {
  await deleteDoc(doc(db, "students", id));
  return true;
}
