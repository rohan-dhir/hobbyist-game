import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { getAdminAuth } from "@/lib/firebase-admin";

export type RoomDataLike = {
  hostId?: string | null;
  players?: Record<string, unknown>;
};

export function requireMember(roomData: RoomDataLike, uid: string): void {
  if (!roomData.players || !roomData.players[uid]) {
    throw new Error("Not a member of this room");
  }
}

export function requireHost(roomData: RoomDataLike, uid: string): void {
  if (roomData.hostId !== uid) {
    throw new Error("Only the host can perform this action");
  }
}

function clientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real;
  return "unknown";
}

export function checkUidLimit(
  uid: string,
  bucket: string,
  limit: number,
  windowMs: number
): NextResponse | null {
  const res = rateLimit(`uid:${uid}:${bucket}`, limit, windowMs);
  if (!res.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: { "Retry-After": Math.ceil(res.retryAfterMs / 1000).toString() },
      }
    );
  }
  return null;
}

export async function verifyAuth(
  request: NextRequest,
  uid: string
): Promise<NextResponse | null> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const token = authHeader.slice(7);
  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    if (decoded.uid !== uid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export function checkIpLimit(
  req: NextRequest,
  bucket: string,
  limit: number,
  windowMs: number
): NextResponse | null {
  const res = rateLimit(`ip:${clientIp(req)}:${bucket}`, limit, windowMs);
  if (!res.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: { "Retry-After": Math.ceil(res.retryAfterMs / 1000).toString() },
      }
    );
  }
  return null;
}
