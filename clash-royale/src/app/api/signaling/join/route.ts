import { NextRequest, NextResponse } from "next/server";
import { getRooms } from "@/lib/signaling-state";

// POST /api/signaling/join — guest joins a room.
// Body: { roomId: string }
// On success, queues a "peer:ready" signal for the host so the host
// knows to initiate the WebRTC offer.
export async function POST(req: NextRequest) {
  const { roomId } = await req.json();
  if (!roomId || typeof roomId !== "string") {
    return NextResponse.json({ error: "roomId required" }, { status: 400 });
  }
  const rooms = getRooms();
  const room = rooms.get(roomId.toUpperCase());
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }
  if (room.guestId) {
    return NextResponse.json({ error: "Room is full" }, { status: 409 });
  }
  room.guestId = crypto.randomUUID();
  // Notify the host that a guest has joined
  room.signalsForHost.push({ type: "peer:ready" });
  return NextResponse.json({ ok: true, roomId: room.code });
}
