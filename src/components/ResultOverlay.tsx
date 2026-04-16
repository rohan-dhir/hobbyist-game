"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Round, Player } from "@/types/game";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-client";
import { isPlayerConnected } from "@/lib/player-status";
import { useNow } from "@/hooks/useNow";
import { cn } from "@/lib/utils";

interface ResultOverlayProps {
  round: Round;
  playerMap: Record<string, Player>;
  isHost: boolean;
  isLastRound: boolean;
  uid: string;
  roomId: string;
}

export default function ResultOverlay({
  round,
  playerMap,
  isHost,
  isLastRound,
  uid,
  roomId,
}: ResultOverlayProps) {
  const now = useNow(5000);
  const owner = round.ownerId ? playerMap[round.ownerId] : null;
  const votes = round.voteResults || round.votes || {};
  const pointsAwarded = round.pointsAwarded || {};

  async function handleNextRound() {
    try {
      const res = await apiFetch(`/api/rooms/${roomId}/next-round`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error);
      }
    } catch {
      toast.error("Failed to advance");
    }
  }

  async function handleEndGame() {
    try {
      const res = await apiFetch(`/api/rooms/${roomId}/end`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error);
      }
    } catch {
      toast.error("Failed to end game");
    }
  }

  return (
    <div className="animate-scale-in space-y-6">
      {/* Owner reveal */}
      <div className="text-center space-y-2">
        <p className="text-sm text-muted-foreground uppercase tracking-wider">
          The word was submitted by
        </p>
        <div className="animate-scale-in" style={{ animationDelay: "0.3s" }}>
          <span className="text-3xl font-bold text-primary">
            {owner?.name || "Unknown"}
          </span>
        </div>
        {round.answer && (
          <p className="text-muted-foreground">
            The word was:{" "}
            <span className="font-mono font-bold text-foreground">
              {round.answer}
            </span>
          </p>
        )}
      </div>

      {/* Individual vote breakdown */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Who voted for whom
        </h3>
        <div className="grid gap-1.5">
          {Object.entries(votes).sort(([a], [b]) => a.localeCompare(b)).map(([voterId, votedForId]) => {
            const voter = playerMap[voterId];
            const votedFor = playerMap[votedForId];
            const correct = votedForId === round.ownerId && voterId !== round.ownerId;
            const voterConnected = isPlayerConnected(voter, now);
            return (
              <div
                key={voterId}
                className={cn(
                  "flex items-center gap-2 text-sm py-1 px-2 rounded bg-muted/30",
                  !voterConnected && "opacity-60"
                )}
              >
                <span className="font-medium">{voter?.name}</span>
                {!voterConnected && (
                  <span className="text-xs text-muted-foreground">
                    (offline)
                  </span>
                )}
                <span className="text-muted-foreground">voted for</span>
                <span className="font-medium">{votedFor?.name}</span>
                {correct && (
                  <Badge
                    variant="default"
                    className="ml-auto text-xs bg-green-600"
                  >
                    +1
                  </Badge>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Points awarded this round */}
      {Object.keys(pointsAwarded).length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            Points earned this round
          </h3>
          <div className="flex flex-wrap gap-2">
            {Object.entries(pointsAwarded).sort(([, a], [, b]) => b - a).map(([playerId, pts]) => (
              <Badge key={playerId} variant="secondary">
                {playerMap[playerId]?.name}: +{pts}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Host controls */}
      {isHost && (
        <div className="flex gap-3 justify-center pt-4">
          {!isLastRound && (
            <Button size="lg" onClick={handleNextRound}>
              Next Round
            </Button>
          )}
          <Button
            size="lg"
            variant={isLastRound ? "default" : "outline"}
            onClick={handleEndGame}
          >
            End Game
          </Button>
        </div>
      )}

      {!isHost && (
        <p className="text-center text-sm text-muted-foreground">
          Waiting for the host...
        </p>
      )}
    </div>
  );
}
