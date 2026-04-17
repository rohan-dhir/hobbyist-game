export type RoomStatus = "lobby" | "in_progress" | "finished";
export type RoundPhase = "hint" | "guessing" | "reveal" | "voting" | "result";
export type TileStatus = "correct" | "present" | "absent" | "empty";

export interface Room {
  id: string;
  hostId: string;
  status: RoomStatus;
  createdAt: number;
  currentRound: number;
  totalRounds: number;
  estimatedRounds?: number;
  players: Record<string, Player>;
  rounds: Record<string, Round>;
}

export interface Player {
  name: string;
  uid: string;
  points: number;
  connected: boolean;
  wordsSubmitted: boolean;
  wordCount?: number;
  lastSeen: number;
}

export interface Round {
  hint: string;
  phase: RoundPhase;
  phaseEndsAt: number;
  wordLength: number;
  guessingStartedAt?: number;
  guessingDeadline?: number;
  answer?: string;
  ownerId?: string;
  guesses: Record<string, PlayerGuesses>;
  votes: Record<string, string>;
  voteResults?: Record<string, string>;
  pointsAwarded?: Record<string, number>;
}

export interface PlayerGuesses {
  attempts: Attempt[];
  solved: boolean;
  finished: boolean;
  lastAttemptAt?: number;
}

export interface Attempt {
  value: string;
  result: TileResult[];
}

export interface TileResult {
  letter: string;
  status: TileStatus;
}

export interface WordPoolEntry {
  wordId: string;
  value: string;
  ownerId: string;
  hint: string | null;
  used: boolean;
}

export interface RoomPrivate {
  wordPool: WordPoolEntry[];
}
