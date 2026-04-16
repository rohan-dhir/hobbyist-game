"use client";

import { useState, useEffect } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Room } from "@/types/game";

export function useRoom(roomId: string, uid: string | null) {
  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roomId || !uid) return;

    const unsub = onSnapshot(
      doc(db, "rooms", roomId),
      (snap) => {
        if (snap.exists()) {
          setRoom({ id: snap.id, ...snap.data() } as Room);
        } else {
          setError("Room not found");
        }
        setLoading(false);
      },
      (err) => {
        console.error("Room listener error:", err);
        setError(err.message);
        setLoading(false);
      }
    );
    return unsub;
  }, [roomId, uid]);

  return { room, loading, error };
}
