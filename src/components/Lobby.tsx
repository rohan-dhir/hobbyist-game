"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import WordSubmissionForm from "@/components/WordSubmissionForm";
import type { Room } from "@/types/game";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-client";
import { isPlayerConnected } from "@/lib/player-status";
import { useNow } from "@/hooks/useNow";
import { cn } from "@/lib/utils";

interface LobbyProps {
  room: Room;
  uid: string | null;
  roomId: string;
}

export default function Lobby({ room, uid, roomId }: LobbyProps) {
  const [starting, setStarting] = useState(false);
  const now = useNow(5000);
  const isPlayerInRoom = uid ? !!room.players[uid] : false;
  const isHost = room.hostId === uid;
  const players = Object.values(room.players).sort((a, b) =>
    a.uid.localeCompare(b.uid)
  );
  const hostPlayer = room.hostId ? room.players[room.hostId] : null;
  const allSubmitted = players.every((p) => p.wordsSubmitted);
  const canStart = isHost && players.length >= 3 && allSubmitted;

  async function handleStart() {
    if (!uid) return;
    setStarting(true);
    try {
      const res = await apiFetch(`/api/rooms/${roomId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error);
        setStarting(false);
      }
    } catch {
      toast.error("Failed to start game");
      setStarting(false);
    }
  }

  function copyLink() {
    const url = `${window.location.origin}/room/${roomId}`;
    navigator.clipboard.writeText(url);
    toast.success("Room link copied!");
  }

  // Show join form if player hasn't joined yet
  if (!isPlayerInRoom && uid) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-6 px-4">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold">Join Game</h1>
          <p className="text-muted-foreground">
            Enter your name and submit your secret words
          </p>
        </div>
        <WordSubmissionForm
          roomId={roomId}
          uid={uid}
          existingNames={players.map((p) => p.name)}
          onSubmit={() => {}}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-6 px-4">
      <div className="text-center space-y-2 animate-fade-in">
        <h1 className="text-4xl font-bold">Hobbyist</h1>
        {hostPlayer && (
          <p className="text-muted-foreground">
            Hosted by: <span className="font-medium text-foreground">{hostPlayer.name}</span>
          </p>
        )}
      </div>

      <Card className="w-full max-w-md p-6 space-y-4 animate-fade-in" style={{ animationDelay: "0.1s" }}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Room Code</h2>
          <Badge variant="secondary" className="text-lg font-mono px-3 py-1">
            {roomId}
          </Badge>
        </div>
        <Button variant="outline" onClick={copyLink} className="w-full">
          Copy Room Link
        </Button>
      </Card>

      <Card className="w-full max-w-md p-6 space-y-4 animate-fade-in" style={{ animationDelay: "0.2s" }}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Players</h2>
          <div className="text-right">
            <span className="text-sm text-muted-foreground">
              {players.length} joined
            </span>
            {room.estimatedRounds != null && room.estimatedRounds > 0 && (
              <p className="text-xs text-muted-foreground">
                {room.estimatedRounds} round{room.estimatedRounds !== 1 ? "s" : ""}
              </p>
            )}
          </div>
        </div>
        <div className="space-y-2">
          {players.map((player) => {
            const connected = isPlayerConnected(player, now);
            return (
              <div
                key={player.uid}
                className={cn(
                  "flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50 transition-opacity",
                  !connected && "opacity-50"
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
                  {player.uid === room.hostId && (
                    <Badge variant="default" className="text-xs">
                      Host
                    </Badge>
                  )}
                  {!connected && (
                    <span className="text-xs text-muted-foreground">
                      offline
                    </span>
                  )}
                </div>
                {player.wordsSubmitted && (
                  <Badge variant="secondary" className="text-xs">
                    Ready
                  </Badge>
                )}
              </div>
            );
          })}
          {players.length === 0 && (
            <p className="text-muted-foreground text-sm text-center py-4">
              Waiting for players to join...
            </p>
          )}
        </div>
      </Card>

      {isHost && (
        <div className="animate-fade-in" style={{ animationDelay: "0.3s" }}>
          <Button
            size="lg"
            onClick={handleStart}
            disabled={!canStart || starting}
            className="px-8"
          >
            {starting
              ? "Setting up game..."
              : !allSubmitted
              ? "Waiting for all players..."
              : players.length < 3
              ? `Need ${3 - players.length} more player${3 - players.length > 1 ? "s" : ""}`
              : "Start Game"}
          </Button>
        </div>
      )}

      {!isHost && (
        <p className="text-muted-foreground text-sm animate-fade-in">
          Waiting for the host to start the game...
        </p>
      )}
    </div>
  );
}
