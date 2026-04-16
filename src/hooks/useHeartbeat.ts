"use client";

import { useEffect } from "react";
import { apiFetch } from "@/lib/api-client";

const HEARTBEAT_INTERVAL_MS = 8000;

export function useHeartbeat(roomId: string | null, uid: string | null) {
  useEffect(() => {
    if (!roomId || !uid) return;

    let cancelled = false;

    const ping = () => {
      if (cancelled) return;
      apiFetch(`/api/rooms/${roomId}/heartbeat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid }),
        keepalive: true,
      }).catch(() => {});
    };

    ping();
    const interval = setInterval(ping, HEARTBEAT_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "visible") ping();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [roomId, uid]);
}
