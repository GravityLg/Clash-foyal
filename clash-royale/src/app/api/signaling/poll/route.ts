import { NextRequest, NextResponse } from "next/server";
import { getRooms, type Signal } from "@/lib/signaling-state";

// GET /api/signaling/poll?roomId=xxx&peer=host|guest
// Long-polls for signals addressed to the given peer. Returns immediately
// when signals are available, or after ~20s of waiting with an empty list.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const roomId = searchParams.get("roomId");
  const peer = searchParams.get("peer");

  if (!roomId || !peer || (peer !== "host" && peer !== "guest")) {
    return NextResponse.json({ error: "Invalid params" }, { status: 400 });
  }

  const rooms = getRooms();
  const room = rooms.get(roomId.toUpperCase());
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const queue: Signal[] = peer === "host" ? room.signalsForHost : room.signalsForGuest;

  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (queue.length > 0) {
      const signals = queue.splice(0);
      return NextResponse.json({ signals });
    }
    // Sleep 200ms between checks
    await new Promise((r) => setTimeout(r, 200));
  }
  return NextResponse.json({ signals: [] });
}
