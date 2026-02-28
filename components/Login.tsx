"use client";
import React, { useState } from "react";
import { signInWithPopup, signOut } from "firebase/auth";
import { auth, googleProvider } from "../lib/firebase";
import { isApprovedByEmail } from "../lib/users";
import { useRouter } from "next/navigation";

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleGoogleSignIn() {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const email = user.email;
      const approved = await isApprovedByEmail(email ?? undefined);
      if (approved) {
        router.push("/");
      } else {
        // not approved: sign out and show message
        await signOut(auth);
        setError("Usuário não autorizado. Peça aprovação ao administrador.");
      }
    } catch (err: any) {
      console.error(err);
      setError(String(err?.message ?? err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="card max-w-md w-full">
        <h2 className="text-xl font-semibold mb-4">Entrar no sistema</h2>
        <p className="text-sm text-muted mb-4">Use sua conta Google (Gmail) para acessar. Apenas usuários aprovados poderão entrar.</p>
        {error && <div className="text-red-600 mb-3">{error}</div>}
        <div className="flex flex-col gap-3">
          <button className="btn-primary" onClick={handleGoogleSignIn} disabled={loading}>
            {loading ? "Acessando..." : "Entrar com Google"}
          </button>
        </div>
      </div>
    </div>
  );
}
