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

    // Heartbeat is auto-triggered; budget isolated from other routes
    const rl = checkUidLimit(uid, "heartbeat", 6, 10000);
    if (rl) return rl;

    const roomRef = getAdminDb().collection("rooms").doc(roomId);
    const snap = await roomRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const players = snap.data()?.players || {};
    if (!players[uid]) {
      return NextResponse.json({ ok: true, member: false });
    }

    await roomRef.update({
      [`players.${uid}.lastSeen`]: Date.now(),
      [`players.${uid}.connected`]: true,
    });

    return NextResponse.json({ ok: true, member: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to heartbeat";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
