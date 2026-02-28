"use client";
import React, { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "../lib/firebase";
import { isApprovedByEmail } from "../lib/users";
import { useRouter } from "next/navigation";

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setLoading(false);
        setAllowed(false);
        router.replace('/login');
        return;
      }
      setUserEmail(user.email ?? null);
      const approved = await isApprovedByEmail(user.email ?? undefined);
      setAllowed(approved);
      setLoading(false);
      if (!approved) {
        // keep the user signed in? We'll sign them out and redirect to login with message
        await signOut(auth);
        router.replace('/login');
      }
    });
    return () => unsub();
  }, [router]);

  if (loading) return <div className="min-h-screen flex items-center justify-center">Carregando...</div>;
  if (!allowed) return null; // redirect handled
  return <>{children}</>;
}
