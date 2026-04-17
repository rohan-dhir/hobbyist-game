import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { isValidAnswer } from "@/lib/dictionary";
import { checkUidLimit, checkIpLimit, verifyAuth } from "@/lib/api-guards";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const { uid, name, words } = await request.json();

    if (!uid || !name || !words) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const authError = await verifyAuth(request, uid);
    if (authError) return authError;

    const rlUid = checkUidLimit(uid, "join", 10, 60000);
    if (rlUid) return rlUid;
    const rlIp = checkIpLimit(request, "join", 30, 60000);
    if (rlIp) return rlIp;

    // Validate name
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length > 16) {
      return NextResponse.json(
        { error: "Name must be 1-16 characters" },
        { status: 400 }
      );
    }
    if (!/^[a-zA-Z0-9 ]+$/.test(trimmedName)) {
      return NextResponse.json(
        { error: "Name must be alphanumeric" },
        { status: 400 }
      );
    }

    // Validate words
    if (!Array.isArray(words) || words.length < 1 || words.length > 3) {
      return NextResponse.json(
        { error: "Must submit between 1 and 3 words" },
        { status: 400 }
      );
    }

    const normalizedWords = words.map((w: string) => w.toLowerCase().trim());

    for (const word of normalizedWords) {
      if (!/^[a-z]+$/.test(word) || word.length < 2 || word.length > 15) {
        return NextResponse.json(
          { error: `"${word}" must be 2–12 letters` },
          { status: 400 }
        );
      }
      if (word.length === 5 && !isValidAnswer(word)) {
        return NextResponse.json(
          { error: `"${word}" is not a valid word` },
          { status: 400 }
        );
      }
    }

    // Check self-duplicates
    const uniqueWords = new Set(normalizedWords);
    if (uniqueWords.size !== normalizedWords.length) {
      return NextResponse.json(
        { error: "Words must be unique" },
        { status: 400 }
      );
    }

    const roomRef = getAdminDb().collection("rooms").doc(roomId);
    const privateRef = getAdminDb().collection("rooms_private").doc(roomId);

    const result = await getAdminDb().runTransaction(async (transaction) => {
      // All reads must come before any writes
      const roomDoc = await transaction.get(roomRef);
      const privateDoc = await transaction.get(privateRef);

      if (!roomDoc.exists) {
        throw new Error("Room not found");
      }

      const roomData = roomDoc.data()!;
      if (roomData.status !== "lobby") {
        throw new Error("Game already started");
      }

      const players = roomData.players || {};

      // Check if player already joined (reconnection)
      if (players[uid]) {
        return { alreadyJoined: true };
      }

      // Check name uniqueness
      const nameTaken = Object.values(players).some(
        (p: unknown) => (p as { name: string }).name.toLowerCase() === trimmedName.toLowerCase()
      );
      if (nameTaken) {
        throw new Error("Name already taken");
      }

      const pendingWords: { value: string; ownerId: string }[] = privateDoc.exists
        ? privateDoc.data()?.pendingWords || []
        : [];

      const playerWords = normalizedWords.map((value: string) => ({
        value,
        ownerId: uid,
      }));

      const newPendingWords = [...pendingWords, ...playerWords];

      // Compute deduplicated round estimate: words submitted by exactly one player
      const wordOwners = new Map<string, string[]>();
      for (const { value, ownerId: owner } of newPendingWords) {
        const owners = wordOwners.get(value) || [];
        owners.push(owner);
        wordOwners.set(value, owners);
      }
      const estimatedRounds = [...wordOwners.values()].filter(
        (owners) => owners.length === 1
      ).length;

      // Writes
      const updates: Record<string, unknown> = {
        [`players.${uid}`]: {
          name: trimmedName,
          uid,
          points: 0,
          connected: true,
          wordsSubmitted: true,
          wordCount: normalizedWords.length,
          lastSeen: Date.now(),
        },
        estimatedRounds,
      };

      if (!roomData.hostId) {
        updates.hostId = uid;
      }

      transaction.update(roomRef, updates);

      if (privateDoc.exists) {
        transaction.update(privateRef, {
          pendingWords: newPendingWords,
        });
      } else {
        transaction.set(privateRef, {
          pendingWords: newPendingWords,
          wordPool: [],
        });
      }

      return { alreadyJoined: false };
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to join room";
    const status = message === "Room not found" ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
