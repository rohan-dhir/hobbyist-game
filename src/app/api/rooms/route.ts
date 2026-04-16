import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { generateRoomId } from "@/lib/utils";
import { checkIpLimit } from "@/lib/api-guards";

const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

export async function POST(request: NextRequest) {
  try {
    const rl = checkIpLimit(request, "create-room", 10, 60000);
    if (rl) return rl;

    let roomId = generateRoomId();
    let attempts = 0;

    // Ensure unique room ID
    while (attempts < 5) {
      const existing = await getAdminDb().collection("rooms").doc(roomId).get();
      if (!existing.exists) break;
      roomId = generateRoomId();
      attempts++;
    }

    // expiresAt is a Firestore Timestamp so that a Firestore TTL policy
    // configured on the `expiresAt` field can auto-delete stale rooms.
    const expiresAt = Timestamp.fromMillis(Date.now() + ROOM_TTL_MS);

    const db = getAdminDb();
    const batch = db.batch();
    batch.set(db.collection("rooms").doc(roomId), {
      status: "lobby",
      hostId: null,
      createdAt: Date.now(),
      expiresAt,
      currentRound: 0,
      totalRounds: 0,
      players: {},
      rounds: {},
    });
    batch.set(db.collection("rooms_private").doc(roomId), {
      expiresAt,
      pendingWords: [],
      wordPool: [],
    });
    await batch.commit();

    return NextResponse.json({ roomId });
  } catch (error) {
    console.error("Failed to create room:", error);
    return NextResponse.json(
      { error: "Failed to create room" },
      { status: 500 }
    );
  }
}
