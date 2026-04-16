import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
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

    const rl = checkUidLimit(uid, "global", 40, 10000);
    if (rl) return rl;

    const roomRef = getAdminDb().collection("rooms").doc(roomId);
    const roomDoc = await roomRef.get();

    if (!roomDoc.exists) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const roomData = roomDoc.data()!;
    if (roomData.hostId !== uid) {
      return NextResponse.json(
        { error: "Only the host can end the game" },
        { status: 403 }
      );
    }

    await roomRef.update({ status: "finished" });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to end game:", error);
    return NextResponse.json(
      { error: "Failed to end game" },
      { status: 500 }
    );
  }
}
