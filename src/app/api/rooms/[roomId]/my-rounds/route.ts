import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { checkUidLimit, verifyAuth } from "@/lib/api-guards";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const uid = request.nextUrl.searchParams.get("uid");

    if (!uid) {
      return NextResponse.json({ error: "Missing uid" }, { status: 400 });
    }

    const authError = await verifyAuth(request, uid);
    if (authError) return authError;

    const rl = checkUidLimit(uid, "my-rounds", 10, 60000);
    if (rl) return rl;

    const db = getAdminDb();

    // Verify caller is a member of the room before returning private data
    const roomDoc = await db.collection("rooms").doc(roomId).get();
    if (!roomDoc.exists) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }
    if (!roomDoc.data()?.players?.[uid]) {
      return NextResponse.json({ error: "Not a member of this room" }, { status: 403 });
    }

    const privateDoc = await db.collection("rooms_private").doc(roomId).get();

    if (!privateDoc.exists) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const wordPool: { ownerId: string }[] = privateDoc.data()?.wordPool || [];
    const ownerRounds = wordPool
      .map((word, idx) => (word.ownerId === uid ? idx : -1))
      .filter((idx) => idx !== -1);

    return NextResponse.json({ ownerRounds });
  } catch (error) {
    console.error("Failed to get owner rounds:", error);
    return NextResponse.json(
      { error: "Failed to get owner rounds" },
      { status: 500 }
    );
  }
}
