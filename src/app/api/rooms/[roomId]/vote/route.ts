import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { checkUidLimit, verifyAuth } from "@/lib/api-guards";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const { uid, votedFor } = await request.json();

    if (!uid || !votedFor) {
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

    await getAdminDb().runTransaction(async (transaction) => {
      const roomDoc = await transaction.get(roomRef);
      if (!roomDoc.exists) throw new Error("Room not found");

      const roomData = roomDoc.data()!;
      if (roomData.status !== "in_progress") {
        throw new Error("Game not in progress");
      }

      const currentRoundIdx = roomData.currentRound;
      const round = roomData.rounds?.[currentRoundIdx];
      if (!round || round.phase !== "voting") {
        throw new Error("Not in voting phase");
      }

      // Check timer hasn't expired (allow small buffer)
      if (Date.now() > round.phaseEndsAt + 2000) {
        throw new Error("Voting time expired");
      }

      // Validate votedFor is a valid player
      if (!roomData.players[votedFor]) {
        throw new Error("Invalid player to vote for");
      }

      // Validate voter is a player in the room
      if (!roomData.players[uid]) {
        throw new Error("You are not in this game");
      }

      transaction.update(roomRef, {
        [`rounds.${currentRoundIdx}.votes.${uid}`]: votedFor,
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to submit vote";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
