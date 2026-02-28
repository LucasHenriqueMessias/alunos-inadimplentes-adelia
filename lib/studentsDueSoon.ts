import { collection, addDoc, getDocs, getDoc, doc, updateDoc, deleteDoc } from "firebase/firestore";
import { db } from "./firebase";

export type DueStudent = {
  id?: string;
  aluno: string;
  turma?: string;
  cpfResponsavel?: string;
  nomeResponsavel?: string;
  contrato?: string;
  conta?: string;
  mensalidade?: number;
  nossoNumero?: string;
  dataVencimento?: string;
  forma?: string;
  valor?: number;
  valorDesconto?: number;
  valorLiquido?: number;
  situacao?: string;
  funcionario?: string;
  dataPagamento?: string;
  valorPago?: number;
  dataCredito?: string;
  data_importacao_planilha?: string;
};

const dueStudentsCollection = collection(db, "students_due_soon");

export async function addDueStudent(data: Omit<DueStudent, "id">) {
  const ref = await addDoc(dueStudentsCollection, data);
  return { id: ref.id, ...data } as DueStudent;
}

export async function getDueStudents() {
  const snapshot = await getDocs(dueStudentsCollection);
  return snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as DueStudent) }));
}

export async function getDueStudent(id: string) {
  const d = await getDoc(doc(db, "students_due_soon", id));
  if (!d.exists()) return null;
  return { id: d.id, ...(d.data() as DueStudent) } as DueStudent;
}

export async function updateDueStudent(id: string, data: Partial<DueStudent>) {
  await updateDoc(doc(db, "students_due_soon", id), data as any);
  return getDueStudent(id);
}

export async function deleteDueStudent(id: string) {
  await deleteDoc(doc(db, "students_due_soon", id));
  return true;
}
