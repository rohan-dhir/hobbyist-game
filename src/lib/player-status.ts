import type { Player } from "@/types/game";

// Heartbeat runs every 8s; consider stale if we haven't seen them in ~20s.
export const DISCONNECT_THRESHOLD_MS = 20000;

export function isPlayerConnected(
  player: Pick<Player, "lastSeen"> | undefined | null,
  now: number = Date.now()
): boolean {
  if (!player) return false;
  if (!player.lastSeen) return false;
  return now - player.lastSeen <= DISCONNECT_THRESHOLD_MS;
}
