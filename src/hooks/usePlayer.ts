"use client";

import { useState, useEffect } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth, ensureAuth } from "@/lib/firebase";

export function usePlayer() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    ensureAuth();
    return unsub;
  }, []);

  return { user, uid: user?.uid ?? null, loading };
}
