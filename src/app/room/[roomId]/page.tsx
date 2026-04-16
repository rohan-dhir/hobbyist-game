"use client";

import { use } from "react";
import { usePlayer } from "@/hooks/usePlayer";
import { useRoom } from "@/hooks/useRoom";
import { useGameState } from "@/hooks/useGameState";
import { useOwnerRounds } from "@/hooks/useOwnerRounds";
import { useHeartbeat } from "@/hooks/useHeartbeat";
import { useHostWatchdog } from "@/hooks/useHostWatchdog";
import Lobby from "@/components/Lobby";
import GameBoard from "@/components/GameBoard";
import GameOver from "@/components/GameOver";

export default function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = use(params);
  const { uid, loading: authLoading } = usePlayer();
  const { room, loading: roomLoading, error } = useRoom(roomId, uid);
  const { ownerRounds, loading: ownerRoundsLoading } = useOwnerRounds(roomId, uid, room?.status === "in_progress");
  const gameState = useGameState(room, uid, ownerRounds);
  const isPlayerMember = !!(uid && room?.players?.[uid]);
  useHeartbeat(isPlayerMember ? roomId : null, isPlayerMember ? uid : null);
  useHostWatchdog(
    isPlayerMember ? roomId : null,
    isPlayerMember ? uid : null,
    room
  );

  if (authLoading || roomLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4 animate-fade-in">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground">Loading game...</p>
        </div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <h2 className="text-2xl font-bold">Room Not Found</h2>
          <p className="text-muted-foreground">
            This room doesn&apos;t exist or has expired.
          </p>
          <a href="/" className="text-primary underline">
            Back to Home
          </a>
        </div>
      </div>
    );
  }

  const isPlayerInRoom = uid ? !!room.players[uid] : false;

  // Game in progress but player hasn't joined
  if (room.status !== "lobby" && !isPlayerInRoom) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <h2 className="text-2xl font-bold">Game In Progress</h2>
          <p className="text-muted-foreground">
            This game has already started. You can&apos;t join mid-game.
          </p>
          <a href="/" className="text-primary underline">
            Back to Home
          </a>
        </div>
      </div>
    );
  }

  if (room.status === "finished") {
    return <GameOver room={room} uid={uid} />;
  }

  if (room.status === "in_progress" && gameState) {
    return (
      <GameBoard room={room} uid={uid!} gameState={gameState} roomId={roomId} ownerRoundsLoading={ownerRoundsLoading} />
    );
  }

  return <Lobby room={room} uid={uid} roomId={roomId} />;
}
