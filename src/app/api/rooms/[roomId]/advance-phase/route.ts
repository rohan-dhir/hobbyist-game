import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { computeVotePoints, isRoundComplete, MAX_GUESSES } from "@/lib/game-logic";
import { checkUidLimit, requireMember, verifyAuth } from "@/lib/api-guards";
import type { PlayerGuesses, TileResult } from "@/types/game";

const GUESSING_MAX_MS = MAX_GUESSES * 15 * 1000 + 5000;

function buildBlankAttempt(wordLength: number): { value: string; result: TileResult[] } {
  return {
    value: "_".repeat(wordLength),
    result: Array.from({ length: wordLength }, () => ({
      letter: "_",
      status: "absent" as const,
    })),
  };
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const { uid, expectedPhase } = await request.json();

    if (!uid || !expectedPhase) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const authError = await verifyAuth(request, uid);
    if (authError) return authError;

    const rl = checkUidLimit(uid, "global", 40, 10000);
    if (rl) return rl;

    const roomRef = getAdminDb().collection("rooms").doc(roomId);
    const privateRef = getAdminDb().collection("rooms_private").doc(roomId);

    const result = await getAdminDb().runTransaction(async (transaction) => {
      const roomDoc = await transaction.get(roomRef);
      if (!roomDoc.exists) throw new Error("Room not found");

      const roomData = roomDoc.data()!;
      requireMember(roomData, uid);

      const currentRoundIdx = roomData.currentRound;
      const round = roomData.rounds?.[currentRoundIdx];

      if (!round) throw new Error("Round not found");

      // Check phase matches
      if (round.phase !== expectedPhase) {
        return { alreadyAdvanced: true };
      }

      // Check time has elapsed (allow 500ms buffer for network)
      if (Date.now() < round.phaseEndsAt - 500) {
        throw new Error("Phase timer has not expired yet");
      }

      const updates: Record<string, unknown> = {};

      switch (expectedPhase) {
        case "hint": {
          const now = Date.now();
          updates[`rounds.${currentRoundIdx}.phase`] = "guessing";
          updates[`rounds.${currentRoundIdx}.phaseEndsAt`] = now + 15000;
          updates[`rounds.${currentRoundIdx}.guessingStartedAt`] = now;
          updates[`rounds.${currentRoundIdx}.guessingDeadline`] =
            now + GUESSING_MAX_MS;
          break;
        }

        case "guessing": {
          // Force-complete: called when guessingDeadline has passed and some
          // players never finished (e.g., disconnected). Fill blanks for them
          // and advance to reveal.
          const deadline = round.guessingDeadline ?? 0;
          if (Date.now() < deadline - 500) {
            throw new Error("Guessing deadline has not passed yet");
          }

          const privateDoc = await transaction.get(privateRef);
          const wordPool = privateDoc.data()?.wordPool || [];
          const currentWord = wordPool[currentRoundIdx];
          if (!currentWord) throw new Error("Word not found");

          const allPlayerIds = Object.keys(roomData.players || {});
          const nonOwnerIds = allPlayerIds.filter(
            (pid) => pid !== currentWord.ownerId
          );
          const existingGuesses: Record<string, PlayerGuesses> =
            round.guesses || {};

          const wordLength = currentWord.value.length;
          for (const pid of nonOwnerIds) {
            const cur = existingGuesses[pid] || {
              attempts: [],
              solved: false,
              finished: false,
            };
            if (cur.finished) continue;
            const blanksNeeded = Math.max(0, MAX_GUESSES - cur.attempts.length);
            const filled = {
              attempts: [
                ...cur.attempts,
                ...Array.from({ length: blanksNeeded }, () => buildBlankAttempt(wordLength)),
              ],
              solved: cur.solved,
              finished: true,
            };
            updates[`rounds.${currentRoundIdx}.guesses.${pid}`] = filled;
            existingGuesses[pid] = filled;
          }

          // Defensive check — should always be complete after filling blanks
          if (!isRoundComplete(existingGuesses, nonOwnerIds)) {
            throw new Error("Round still incomplete after force-fill");
          }

          updates[`rounds.${currentRoundIdx}.phase`] = "reveal";
          updates[`rounds.${currentRoundIdx}.phaseEndsAt`] =
            Date.now() + 10000;
          updates[`rounds.${currentRoundIdx}.answer`] =
            currentWord.value.toUpperCase();
          break;
        }

        case "reveal": {
          updates[`rounds.${currentRoundIdx}.phase`] = "voting";
          updates[`rounds.${currentRoundIdx}.phaseEndsAt`] =
            Date.now() + 30000;
          break;
        }

        case "voting": {
          // Get owner from private data
          const privateDoc = await transaction.get(privateRef);
          const wordPool = privateDoc.data()?.wordPool || [];
          const currentWord = wordPool[currentRoundIdx];
          if (!currentWord) throw new Error("Word not found");

          // Compute vote points
          const votes = round.votes || {};
          const votePoints = computeVotePoints(votes, currentWord.ownerId);

          // Award vote points to players
          for (const [playerId, points] of Object.entries(votePoints)) {
            const currentPts = roomData.players[playerId]?.points || 0;
            updates[`players.${playerId}.points`] = currentPts + points;
          }

          // Collect guess points for display (already awarded in guess route)
          const pointsAwarded: Record<string, number> = { ...votePoints };
          const allGuesses: Record<string, PlayerGuesses> = round.guesses || {};
          for (const [playerId, pg] of Object.entries(allGuesses)) {
            if (pg.solved) {
              pointsAwarded[playerId] = (pointsAwarded[playerId] || 0) + 1;
            }
          }

          // Reveal the owner and individual votes
          updates[`rounds.${currentRoundIdx}.phase`] = "result";
          updates[`rounds.${currentRoundIdx}.phaseEndsAt`] = 0;
          updates[`rounds.${currentRoundIdx}.ownerId`] = currentWord.ownerId;
          updates[`rounds.${currentRoundIdx}.voteResults`] = votes;
          updates[`rounds.${currentRoundIdx}.answer`] =
            currentWord.value.toUpperCase();
          updates[`rounds.${currentRoundIdx}.pointsAwarded`] = pointsAwarded;
          break;
        }

        default:
          throw new Error(`Cannot advance from phase: ${expectedPhase}`);
      }

      transaction.update(roomRef, updates);
      return { advanced: true };
    });

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to advance phase";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
