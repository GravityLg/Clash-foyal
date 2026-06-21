import { createServer } from "http";
import { Server } from "socket.io";

const PORT = 3003;
const httpServer = createServer();

// DO NOT change the path — Caddy uses it to forward the request.
const io = new Server(httpServer, {
  path: "/",
  cors: { origin: "*", methods: ["GET", "POST"] },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// Room = { code, hostSocketId, guestSocketId }
interface Room {
  code: string;
  host: string;
  guest?: string;
}
const rooms = new Map<string, Room>();
// reverse lookup: socketId -> roomCode
const socketToRoom = new Map<string, string>();

function genCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous chars
  let code = "";
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

io.on("connection", (socket) => {
  console.log(`[signaling] connected ${socket.id}`);

  socket.on("room:create", () => {
    // cleanup any existing room for this socket
    leaveCurrentRoom(socket);

    let code = genCode();
    while (rooms.has(code)) code = genCode();
    rooms.set(code, { code, host: socket.id });
    socketToRoom.set(socket.id, code);
    socket.join(code);
    socket.emit("room:created", { roomId: code });
    console.log(`[signaling] room created ${code} by ${socket.id}`);
  });

  socket.on("room:join", ({ roomId }: { roomId: string }) => {
    leaveCurrentRoom(socket);
    const room = rooms.get(roomId.toUpperCase());
    if (!room) {
      socket.emit("room:error", { message: "Room not found" });
      return;
    }
    if (room.guest) {
      socket.emit("room:error", { message: "Room is full" });
      return;
    }
    room.guest = socket.id;
    socketToRoom.set(socket.id, room.code);
    socket.join(room.code);
    socket.emit("room:joined", { roomId: room.code });
    // notify both peers that the room is full; host initiates the WebRTC offer
    io.to(room.host).emit("peer:ready", { role: "host" });
    socket.emit("peer:ready", { role: "guest" });
    console.log(`[signaling] ${socket.id} joined room ${room.code}`);
  });

  // WebRTC signal relay (to the other peer in the room)
  socket.on("signal:offer", ({ sdp }: { sdp: any }) => {
    const code = socketToRoom.get(socket.id);
    if (!code) return;
    socket.to(code).emit("signal:offer", { sdp });
  });
  socket.on("signal:answer", ({ sdp }: { sdp: any }) => {
    const code = socketToRoom.get(socket.id);
    if (!code) return;
    socket.to(code).emit("signal:answer", { sdp });
  });
  socket.on("signal:ice", ({ candidate }: { candidate: any }) => {
    const code = socketToRoom.get(socket.id);
    if (!code) return;
    socket.to(code).emit("signal:ice", { candidate });
  });

  socket.on("disconnect", () => {
    leaveCurrentRoom(socket);
    console.log(`[signaling] disconnected ${socket.id}`);
  });
});

function leaveCurrentRoom(socket: import("socket.io").Socket): void {
  const code = socketToRoom.get(socket.id);
  if (!code) return;
  const room = rooms.get(code);
  socketToRoom.delete(socket.id);
  socket.leave(code);
  if (!room) return;
  if (room.host === socket.id) {
    // host left — destroy room, tell guest
    if (room.guest) io.to(room.guest).emit("peer:leave", {});
    rooms.delete(code);
  } else if (room.guest === socket.id) {
    // guest left — tell host, keep room open for a new guest
    room.guest = undefined;
    io.to(room.host).emit("peer:leave", {});
  }
}

httpServer.listen(PORT, () => {
  console.log(`Signaling server running on port ${PORT}`);
});

process.on("SIGTERM", () => httpServer.close(() => process.exit(0)));
process.on("SIGINT", () => httpServer.close(() => process.exit(0)));
