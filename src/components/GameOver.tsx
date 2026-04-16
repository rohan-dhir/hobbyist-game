"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Room } from "@/types/game";

interface GameOverProps {
  room: Room;
  uid: string | null;
}

export default function GameOver({ room, uid }: GameOverProps) {
  const rankings = useMemo(() => {
    const players = Object.values(room.players);
    const sorted = [...players].sort(
      (a, b) => b.points - a.points || a.uid.localeCompare(b.uid)
    );

    let rank = 1;
    return sorted.map((player, i) => {
      if (i > 0 && player.points < sorted[i - 1].points) {
        rank = i + 1;
      }
      return { ...player, rank };
    });
  }, [room.players]);

  const topScore = rankings[0]?.points ?? 0;
  const winners = rankings.filter((p) => p.points === topScore);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-8 px-4">
      <div className="text-center space-y-4 animate-fade-in">
        <h1 className="text-4xl font-bold">Game Over!</h1>

        {winners.length === 1 ? (
          <div className="animate-scale-in" style={{ animationDelay: "0.3s" }}>
            <p className="text-muted-foreground">Winner</p>
            <p className="text-3xl font-bold text-primary">
              {winners[0].name}
            </p>
            <p className="text-muted-foreground">
              {winners[0].points} points
            </p>
          </div>
        ) : (
          <div className="animate-scale-in" style={{ animationDelay: "0.3s" }}>
            <p className="text-muted-foreground">Winners (Tie!)</p>
            <p className="text-3xl font-bold text-primary">
              {winners.map((w) => w.name).join(" & ")}
            </p>
            <p className="text-muted-foreground">{topScore} points each</p>
          </div>
        )}
      </div>

      <div
        className="w-full max-w-md space-y-2 animate-fade-in"
        style={{ animationDelay: "0.5s" }}
      >
        <h2 className="text-lg font-semibold text-center mb-4">
          Final Standings
        </h2>
        {rankings.map((player) => (
          <div
            key={player.uid}
            className={`flex items-center justify-between py-3 px-4 rounded-lg ${
              player.points === topScore
                ? "bg-primary/10 border border-primary/30"
                : "bg-muted/30"
            } ${player.uid === uid ? "ring-1 ring-primary/50" : ""}`}
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl font-bold font-mono w-8">
                #{player.rank}
              </span>
              <span className="font-medium">{player.name}</span>
              {player.points === topScore && (
                <Badge className="bg-yellow-500 text-black">Winner</Badge>
              )}
              {player.uid === uid && (
                <Badge variant="outline" className="text-xs">
                  You
                </Badge>
              )}
            </div>
            <span className="text-xl font-bold font-mono">
              {player.points}
            </span>
          </div>
        ))}
      </div>

      <Button
        size="lg"
        onClick={() => (window.location.href = "/")}
        className="animate-fade-in"
        style={{ animationDelay: "0.7s" }}
      >
        Back to Home
      </Button>
    </div>
  );
}
