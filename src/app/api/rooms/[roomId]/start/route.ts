import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { generateHintBatch } from "@/lib/hint-generator";
import { shuffleArray } from "@/lib/utils";
import { checkUidLimit, verifyAuth } from "@/lib/api-guards";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const { uid } = await request.json();

    if (!uid) {
      return NextResponse.json({ error: "Missing uid" }, { status: 400 });
    }

    const authError = await verifyAuth(request, uid);
    if (authError) return authError;

    // Tighter limit — this route triggers Claude API calls
    const rl = checkUidLimit(uid, "ai", 10, 60000);
    if (rl) return rl;

    const roomRef = getAdminDb().collection("rooms").doc(roomId);
    const privateRef = getAdminDb().collection("rooms_private").doc(roomId);

    // Read room data
    const roomDoc = await roomRef.get();
    if (!roomDoc.exists) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const roomData = roomDoc.data()!;
    if (roomData.hostId !== uid) {
      return NextResponse.json({ error: "Only the host can start" }, { status: 403 });
    }
    if (roomData.status !== "lobby") {
      return NextResponse.json({ error: "Game already started" }, { status: 400 });
    }

    const playerCount = Object.keys(roomData.players || {}).length;
    if (playerCount < 3) {
      return NextResponse.json(
        { error: "Need at least 3 players" },
        { status: 400 }
      );
    }

    // Read pending words
    const privateDoc = await privateRef.get();
    const pendingWords: { value: string; ownerId: string }[] =
      privateDoc.data()?.pendingWords || [];

    // Deduplicate: find words submitted by multiple players
    const wordCounts = new Map<string, string[]>();
    for (const { value, ownerId } of pendingWords) {
      const owners = wordCounts.get(value) || [];
      owners.push(ownerId);
      wordCounts.set(value, owners);
    }

    // Keep only words submitted by exactly one player
    const uniqueWords = pendingWords.filter(
      ({ value }) => wordCounts.get(value)!.length === 1
    );

    if (uniqueWords.length === 0) {
      return NextResponse.json(
        { error: "All words were duplicates between players. Please have players resubmit." },
        { status: 400 }
      );
    }

    // Shuffle and build word pool
    const shuffled = shuffleArray(uniqueWords);
    const wordPool = shuffled.map((w, i) => ({
      wordId: `w${i}`,
      value: w.value,
      ownerId: w.ownerId,
      hint: null as string | null,
      used: false,
    }));

    // Generate hints for the first 2 words
    const firstBatchWords = wordPool.slice(0, 2).map((w) => w.value);
    const hints = await generateHintBatch(firstBatchWords);
    for (let i = 0; i < hints.length; i++) {
      wordPool[i].hint = hints[i];
    }

    // Atomically write the final state, re-checking status inside the
    // transaction to close the TOCTOU gap if two requests raced through
    // the checks above.
    const firstWord = wordPool[0];
    const committed = await getAdminDb().runTransaction(async (transaction) => {
      const freshRoom = await transaction.get(roomRef);
      if (freshRoom.data()?.status !== "lobby") {
        return false; // another request already started the game
      }
      transaction.update(privateRef, { wordPool });
      transaction.update(roomRef, {
        status: "in_progress",
        currentRound: 0,
        totalRounds: wordPool.length,
        ["rounds.0"]: {
          hint: firstWord.hint,
          phase: "hint",
          phaseEndsAt: Date.now() + 5000,
          wordLength: firstWord.value.length,
          guesses: {},
          votes: {},
        },
      });
      return true;
    });

    if (!committed) {
      return NextResponse.json({ error: "Game already started" }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      totalRounds: wordPool.length,
    });
  } catch (error) {
    console.error("Failed to start game:", error);
    return NextResponse.json(
      { error: "Failed to start game" },
      { status: 500 }
    );
  }
}
