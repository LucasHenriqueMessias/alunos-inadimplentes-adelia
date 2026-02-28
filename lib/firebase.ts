// lib/firebase.ts
// Inicializa o Firebase e exporta o Firestore `db`.
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

// Read configuration from environment variables.
// Create a `.env.local` at project root with the following keys (see .env.local.example).
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

if (!firebaseConfig.apiKey) {
  // Informativo apenas — não lança para não quebrar ambientes de teste.
  // Recomenda-se criar um arquivo `.env.local` com as variáveis necessárias.
  // Ex.: NEXT_PUBLIC_FIREBASE_API_KEY=...
  // Veja `.env.local.example` no repositório.
  // eslint-disable-next-line no-console
  console.warn("Firebase parece não estar configurado: verifique suas variáveis de ambiente (NEXT_PUBLIC_FIREBASE_...)");
}

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
