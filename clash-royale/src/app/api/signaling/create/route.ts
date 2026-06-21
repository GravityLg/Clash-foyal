import { NextRequest, NextResponse } from "next/server";
import { cleanupStaleRooms, genCode, getRooms } from "@/lib/signaling-state";

// POST /api/signaling/create — host creates a room, gets a code back.
export async function POST(_req: NextRequest) {
  cleanupStaleRooms();
  const rooms = getRooms();
  let code = genCode();
  while (rooms.has(code)) code = genCode();
  rooms.set(code, {
    code,
    hostId: crypto.randomUUID(),
    signalsForHost: [],
    signalsForGuest: [],
    createdAt: Date.now(),
  });
  return NextResponse.json({ roomId: code });
}
