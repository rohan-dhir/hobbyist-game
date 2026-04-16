"use client";

import { useState, useEffect, useRef } from "react";
import { apiFetch } from "@/lib/api-client";

const MAX_RETRIES = 4;
const BASE_DELAY_MS = 1000;

export function useOwnerRounds(
  roomId: string | null,
  uid: string | null,
  active: boolean
): { ownerRounds: number[]; loading: boolean } {
  const [ownerRounds, setOwnerRounds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  // Track whether we've successfully loaded rounds so we don't retry after success
  const loaded = useRef(false);

  useEffect(() => {
    if (!roomId || !uid || !active) return;
    if (loaded.current) return;

    let cancelled = false;
    setLoading(true);

    async function fetchWithRetry(attempt: number): Promise<void> {
      if (cancelled) return;
      try {
        const r = await apiFetch(
          `/api/rooms/${roomId}/my-rounds?uid=${encodeURIComponent(uid!)}`
        );
        const d = await r.json();
        if (cancelled) return;
        if (Array.isArray(d.ownerRounds)) {
          setOwnerRounds(d.ownerRounds);
          loaded.current = true;
          setLoading(false);
          return;
        }
      } catch {
        // fall through to retry
      }

      if (attempt < MAX_RETRIES && !cancelled) {
        const delay = BASE_DELAY_MS * 2 ** (attempt - 1);
        setTimeout(() => fetchWithRetry(attempt + 1), delay);
      } else {
        if (!cancelled) setLoading(false);
        console.error("useOwnerRounds: failed to load after retries");
      }
    }

    fetchWithRetry(1);
    return () => {
      cancelled = true;
    };
  }, [roomId, uid, active]);

  return { ownerRounds, loading };
}
