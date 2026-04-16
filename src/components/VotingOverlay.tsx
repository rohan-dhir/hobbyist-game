"use client";

import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import Timer from "@/components/Timer";
import type { Player } from "@/types/game";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-client";
import { isPlayerConnected } from "@/lib/player-status";
import { useNow } from "@/hooks/useNow";

interface VotingOverlayProps {
  players: Player[];
  playerMap: Record<string, Player>;
  votes: Record<string, string>;
  uid: string;
  roomId: string;
  phaseEndsAt: number;
  onTimerExpire: () => void;
}

export default function VotingOverlay({
  players,
  playerMap,
  votes,
  uid,
  roomId,
  phaseEndsAt,
  onTimerExpire,
}: VotingOverlayProps) {
  const [submitting, setSubmitting] = useState(false);
  const now = useNow(5000);
  const myVote = votes[uid];

  // Compute vote totals
  const voteTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const p of players) totals[p.uid] = 0;
    for (const votedFor of Object.values(votes)) {
      totals[votedFor] = (totals[votedFor] || 0) + 1;
    }
    return totals;
  }, [votes, players]);

  const maxVotes = Math.max(1, ...Object.values(voteTotals));

  async function handleVote(votedFor: string) {
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/rooms/${roomId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid, votedFor }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error);
      }
    } catch {
      toast.error("Failed to vote");
    }
    setSubmitting(false);
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Who submitted this word?</h2>
        <Timer endsAt={phaseEndsAt} onExpire={onTimerExpire} />
      </div>

      <div className="space-y-3">
        {players.map((player) => {
          const voteCount = voteTotals[player.uid] || 0;
          const pct = maxVotes > 0 ? (voteCount / maxVotes) * 100 : 0;
          const isMyVote = myVote === player.uid;
          const connected = isPlayerConnected(player, now);

          return (
            <button
              key={player.uid}
              onClick={() => handleVote(player.uid)}
              disabled={submitting}
              className={cn(
                "w-full text-left p-3 rounded-lg border-2 transition-all relative overflow-hidden",
                isMyVote
                  ? "border-primary bg-primary/5"
                  : "border-zinc-700 hover:border-zinc-500"
              )}
            >
              {/* Vote bar background */}
              <div
                className="absolute inset-y-0 left-0 bg-primary/10 transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
              <div
                className={cn(
                  "relative flex items-center justify-between",
                  !connected && "opacity-60"
                )}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "w-1.5 h-1.5 rounded-full shrink-0",
                      connected ? "bg-green-500" : "bg-zinc-500"
                    )}
                    title={connected ? "Online" : "Offline"}
                  />
                  <span className="font-medium">{player.name}</span>
                  {!connected && (
                    <span className="text-xs text-muted-foreground">
                      offline
                    </span>
                  )}
                  {isMyVote && (
                    <span className="text-xs text-primary">Your vote</span>
                  )}
                </div>
                <span className="font-mono text-sm">
                  {voteCount} {voteCount === 1 ? "vote" : "votes"}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground text-center">
        You can change your vote until the timer runs out
      </p>
    </div>
  );
}
