// In-memory signaling state for the WebRTC peer matching service.
// Uses a global to survive hot reloads in dev mode (single-process dev server).

export interface Signal {
  type: "offer" | "answer" | "ice" | "peer:ready" | "peer:leave";
  data?: unknown;
}

export interface Room {
  code: string;
  hostId: string;
  guestId?: string;
  signalsForHost: Signal[];
  signalsForGuest: Signal[];
  createdAt: number;
}

declare global {
  var __signalingRooms: Map<string, Room> | undefined;
}

export function getRooms(): Map<string, Room> {
  if (!global.__signalingRooms) {
    global.__signalingRooms = new Map();
  }
  return global.__signalingRooms;
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function genCode(): string {
  let code = "";
  for (let i = 0; i < 5; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return code;
}

// Periodically clean up stale rooms (older than 10 minutes)
export function cleanupStaleRooms(): void {
  const rooms = getRooms();
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (now - room.createdAt > 10 * 60 * 1000) {
      rooms.delete(code);
    }
  }
}
