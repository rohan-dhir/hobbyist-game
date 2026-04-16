"use client";

import { useMemo } from "react";
import type { Room, Round, Player, PlayerGuesses } from "@/types/game";

export interface GameState {
  isHost: boolean;
  currentRound: Round | null;
  currentRoundIndex: number;
  phase: string | null;
  isOwner: boolean;
  myGuesses: PlayerGuesses | null;
  playerList: Player[];
  playerMap: Record<string, Player>;
  phaseEndsAt: number;
  totalRounds: number;
}

export function useGameState(
  room: Room | null,
  uid: string | null,
  ownerRounds: number[]
): GameState | null {
  return useMemo(() => {
    if (!room || !uid) return null;

    const currentRoundIndex = room.currentRound ?? 0;
    const currentRound = room.rounds?.[currentRoundIndex] ?? null;
    const phase = currentRound?.phase ?? null;
    const isOwner = ownerRounds.includes(currentRoundIndex);
    const myGuesses = currentRound?.guesses?.[uid] ?? null;
    const playerMap = room.players || {};
    const playerList = Object.values(playerMap).sort((a, b) =>
      a.uid.localeCompare(b.uid)
    );
    const phaseEndsAt = currentRound?.phaseEndsAt ?? 0;

    return {
      isHost: room.hostId === uid,
      currentRound,
      currentRoundIndex,
      phase,
      isOwner,
      myGuesses,
      playerList,
      playerMap,
      phaseEndsAt,
      totalRounds: room.totalRounds,
    };
  }, [room, uid, ownerRounds]);
}
