import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { checkUidLimit, verifyAuth } from "@/lib/api-guards";

const HOST_STALE_MS = 30000;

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

    const result = await getAdminDb().runTransaction(async (transaction) => {
      const snap = await transaction.get(roomRef);
      if (!snap.exists) throw new Error("Room not found");

      const data = snap.data()!;
      const players: Record<
        string,
        { uid: string; lastSeen?: number; name: string }
      > = data.players || {};
      const hostId: string | null = data.hostId ?? null;

      // Only members of the room can request reassignment
      if (!players[uid]) throw new Error("Not a member of this room");

      const now = Date.now();
      const hostPlayer = hostId ? players[hostId] : null;
      const hostStale =
        !hostPlayer ||
        !hostPlayer.lastSeen ||
        now - hostPlayer.lastSeen > HOST_STALE_MS;

      if (!hostStale) {
        return { reassigned: false, reason: "host-alive" };
      }

      // Pick the first non-stale player (excluding current stale host)
      const candidates = Object.values(players)
        .filter(
          (p) =>
            p.uid !== hostId &&
            p.lastSeen &&
            now - p.lastSeen <= HOST_STALE_MS
        )
        // Stable order by uid so all clients converge on the same choice
        .sort((a, b) => a.uid.localeCompare(b.uid));

      if (candidates.length === 0) {
        return { reassigned: false, reason: "no-candidates" };
      }

      const newHost = candidates[0];
      transaction.update(roomRef, { hostId: newHost.uid });
      return { reassigned: true, newHostId: newHost.uid };
    });

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to reassign host";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
