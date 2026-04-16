import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { evaluateGuess, isRoundComplete } from "@/lib/game-logic";
import { isValidGuess } from "@/lib/dictionary";
import { checkUidLimit, requireMember, verifyAuth } from "@/lib/api-guards";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const { uid, guess } = await request.json();

    if (!uid || !guess) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const authError = await verifyAuth(request, uid);
    if (authError) return authError;

    const rl = checkUidLimit(uid, "global", 40, 10000);
    if (rl) return rl;

    const normalizedGuess = guess.toUpperCase();
    if (normalizedGuess.length !== 5) {
      return NextResponse.json(
        { error: "Guess must be 5 characters" },
        { status: 400 }
      );
    }

    // Auto-submitted guesses with blanks skip dictionary check
    const hasBlank = normalizedGuess.includes("_");
    if (!hasBlank && !isValidGuess(normalizedGuess)) {
      return NextResponse.json(
        { error: "Not a valid word" },
        { status: 400 }
      );
    }

    const roomRef = getAdminDb().collection("rooms").doc(roomId);
    const privateRef = getAdminDb().collection("rooms_private").doc(roomId);

    const result = await getAdminDb().runTransaction(async (transaction) => {
      const roomDoc = await transaction.get(roomRef);
      if (!roomDoc.exists) throw new Error("Room not found");

      const roomData = roomDoc.data()!;
      requireMember(roomData, uid);

      if (roomData.status !== "in_progress") {
        throw new Error("Game not in progress");
      }

      const currentRoundIdx = roomData.currentRound;
      const round = roomData.rounds?.[currentRoundIdx];
      if (!round || round.phase !== "guessing") {
        throw new Error("Not in guessing phase");
      }

      // Get answer from private collection
      const privateDoc = await transaction.get(privateRef);
      const wordPool = privateDoc.data()?.wordPool || [];
      const currentWord = wordPool[currentRoundIdx];
      if (!currentWord) throw new Error("Word not found");

      // Validate player is not the owner
      if (currentWord.ownerId === uid) {
        throw new Error("Word owner cannot guess");
      }

      // Check player state
      const playerGuesses = round.guesses?.[uid] || {
        attempts: [],
        solved: false,
        finished: false,
      };

      if (playerGuesses.finished) {
        throw new Error("Already finished guessing");
      }
      if (playerGuesses.attempts.length >= 5) {
        throw new Error("No guesses remaining");
      }

      // Evaluate guess
      const tileResult = evaluateGuess(normalizedGuess, currentWord.value);
      const solved = tileResult.every((t) => t.status === "correct");
      const attemptCount = playerGuesses.attempts.length + 1;
      const finished = solved || attemptCount >= 5;

      const newAttempt = { value: normalizedGuess, result: tileResult };
      const newGuesses = {
        attempts: [...playerGuesses.attempts, newAttempt],
        solved,
        finished,
        lastAttemptAt: Date.now(),
      };

      // Build updates
      const updates: Record<string, unknown> = {
        [`rounds.${currentRoundIdx}.guesses.${uid}`]: newGuesses,
      };

      // Award point for correct guess
      if (solved) {
        const currentPoints = roomData.players[uid]?.points || 0;
        updates[`players.${uid}.points`] = currentPoints + 1;
      }

      // Check if round is complete
      const allPlayers = Object.keys(roomData.players);
      const nonOwnerIds = allPlayers.filter(
        (pid) => pid !== currentWord.ownerId
      );

      const allGuesses = { ...round.guesses, [uid]: newGuesses };
      const roundComplete = isRoundComplete(allGuesses, nonOwnerIds);

      if (roundComplete) {
        updates[`rounds.${currentRoundIdx}.phase`] = "reveal";
        updates[`rounds.${currentRoundIdx}.phaseEndsAt`] = Date.now() + 10000;
        updates[`rounds.${currentRoundIdx}.answer`] =
          currentWord.value.toUpperCase();
      }

      transaction.update(roomRef, updates);

      return {
        result: tileResult,
        solved,
        finished,
        roundComplete,
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to submit guess";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
