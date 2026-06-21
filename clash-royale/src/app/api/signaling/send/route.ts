import { NextRequest, NextResponse } from "next/server";
import { getRooms, type Signal } from "@/lib/signaling-state";

// POST /api/signaling/send
// Body: { roomId, target: "host"|"guest", type, data }
// Queues a signal for the target peer. They'll pick it up via long-poll.
export async function POST(req: NextRequest) {
  const { roomId, target, type, data } = await req.json();
  if (!roomId || !target || !type) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }
  const rooms = getRooms();
  const room = rooms.get(String(roomId).toUpperCase());
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const signal: Signal = { type, data };
  if (target === "host") {
    room.signalsForHost.push(signal);
  } else {
    room.signalsForGuest.push(signal);
  }
  return NextResponse.json({ ok: true });
}
