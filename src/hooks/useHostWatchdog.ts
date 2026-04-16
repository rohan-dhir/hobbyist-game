"use client";

import { useEffect, useRef } from "react";
import type { Room } from "@/types/game";
import { apiFetch } from "@/lib/api-client";

const HOST_STALE_MS = 30000;
const CHECK_INTERVAL_MS = 5000;

export function useHostWatchdog(
  roomId: string | null,
  uid: string | null,
  room: Room | null
) {
  const lastAttemptRef = useRef(0);

  useEffect(() => {
    if (!roomId || !uid || !room) return;
    if (room.status === "finished") return;
    if (!room.players?.[uid]) return;

    const check = () => {
      if (!room.hostId) return;
      const host = room.players[room.hostId];
      if (!host) return;
      const now = Date.now();
      if (host.lastSeen && now - host.lastSeen <= HOST_STALE_MS) return;

      // Throttle: don't re-fire within 10s
      if (now - lastAttemptRef.current < 10000) return;
      lastAttemptRef.current = now;

      apiFetch(`/api/rooms/${roomId}/reassign-host`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid }),
      }).catch(() => {});
    };

    check();
    const interval = setInterval(check, CHECK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [roomId, uid, room]);
}
