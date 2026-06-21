export type ConnStatus =
  | "idle"
  | "creating"
  | "joining"
  | "waiting"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

export type NetRole = "local" | "host" | "guest";

export interface NetMessage {
  type: "state" | "deploy" | "start" | "rematch";
  state?: unknown;
  handIndex?: number;
  x?: number;
  y?: number;
}

interface SignalMsg {
  type: "offer" | "answer" | "ice" | "peer:ready" | "peer:leave";
  data?: unknown;
}

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ],
};

/**
 * P2PClient manages a WebRTC peer connection, using HTTP long-polling
 * (Next.js API routes) as the signaling channel. The host is authoritative:
 * it runs the simulation and broadcasts state. The guest sends deploy
 * commands and renders received state.
 */
export class P2PClient {
  pc: RTCPeerConnection | null = null;
  channel: RTCDataChannel | null = null;
  roomId: string | null = null;
  role: "host" | "guest" | null = null;
  status: ConnStatus = "idle";

  onStatus: (s: ConnStatus) => void = () => {};
  onMessage: (msg: NetMessage) => void = () => {};
  onRoomCode: (code: string) => void = () => {};
  onPeerLeave: () => void = () => {};

  private polling = false;

  private setStatus(s: ConnStatus): void {
    this.status = s;
    this.onStatus(s);
  }

  // ---- Signaling via HTTP long-poll ----

  async createRoom(): Promise<void> {
    this.role = "host";
    this.setStatus("creating");
    try {
      const res = await fetch("/api/signaling/create", { method: "POST" });
      const data = await res.json();
      if (!data.roomId) throw new Error("No room id");
      this.roomId = data.roomId;
      this.onRoomCode(data.roomId);
      this.setStatus("waiting");
      this.startPolling("host");
    } catch (e) {
      console.error("[p2p] createRoom failed", e);
      this.setStatus("error");
    }
  }

  async joinRoom(roomId: string): Promise<void> {
    this.role = "guest";
    this.setStatus("joining");
    try {
      const res = await fetch("/api/signaling/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId }),
      });
      const data = await res.json();
      if (data.error) {
        console.warn("[p2p] join error:", data.error);
        this.setStatus("error");
        return;
      }
      this.roomId = data.roomId;
      this.setStatus("connecting");
      this.startPolling("guest");
    } catch (e) {
      console.error("[p2p] joinRoom failed", e);
      this.setStatus("error");
    }
  }

  private startPolling(peer: "host" | "guest"): void {
    this.polling = true;
    this.pollLoop(peer);
  }

  private async pollLoop(peer: "host" | "guest"): Promise<void> {
    while (this.polling && this.roomId) {
      try {
        const res = await fetch(
          `/api/signaling/poll?roomId=${encodeURIComponent(this.roomId)}&peer=${peer}`,
        );
        if (!res.ok) {
          // Room gone — peer left or room expired
          if (this.status === "connected" || this.status === "connecting") {
            this.onPeerLeave();
            this.setStatus("disconnected");
          }
          break;
        }
        const data = await res.json();
        if (data.signals && Array.isArray(data.signals)) {
          for (const sig of data.signals as SignalMsg[]) {
            this.handleSignal(sig);
          }
        }
      } catch {
        // Network blip — wait briefly and retry
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }

  private async sendSignal(target: "host" | "guest", type: string, data?: unknown): Promise<void> {
    if (!this.roomId) return;
    try {
      await fetch("/api/signaling/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: this.roomId, target, type, data }),
      });
    } catch (e) {
      console.error("[p2p] sendSignal failed", e);
    }
  }

  private async handleSignal(sig: SignalMsg): Promise<void> {
    if (sig.type === "peer:ready") {
      // Guest joined — host initiates the WebRTC offer
      if (this.role === "host") {
        await this.createOffer();
      }
    } else if (sig.type === "offer") {
      if (this.role === "guest") {
        await this.handleOffer(sig.data as RTCSessionDescriptionInit);
      }
    } else if (sig.type === "answer") {
      if (this.role === "host" && this.pc) {
        try {
          await this.pc.setRemoteDescription(sig.data as RTCSessionDescriptionInit);
        } catch (e) {
          console.error("[p2p] setRemoteDescription failed", e);
        }
      }
    } else if (sig.type === "ice") {
      if (this.pc) {
        try {
          await this.pc.addIceCandidate(sig.data as RTCIceCandidateInit);
        } catch {
          /* candidate may arrive before remote description */
        }
      }
    } else if (sig.type === "peer:leave") {
      this.onPeerLeave();
      this.setStatus("disconnected");
    }
  }

  // ---- WebRTC ----

  private async createOffer(): Promise<void> {
    this.pc = new RTCPeerConnection(ICE_CONFIG);
    this.channel = this.pc.createDataChannel("game", { ordered: true });
    this.setupChannel(this.channel);
    this.setupIce("guest"); // ICE candidates go to the guest
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    await this.sendSignal("guest", "offer", offer);
    this.setStatus("connecting");
  }

  private async handleOffer(sdp: RTCSessionDescriptionInit): Promise<void> {
    this.pc = new RTCPeerConnection(ICE_CONFIG);
    this.pc.ondatachannel = (e) => {
      this.channel = e.channel;
      this.setupChannel(this.channel);
    };
    this.setupIce("host"); // ICE candidates go to the host
    await this.pc.setRemoteDescription(sdp);
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    await this.sendSignal("host", "answer", answer);
    this.setStatus("connecting");
  }

  private setupIce(target: "host" | "guest"): void {
    if (!this.pc) return;
    this.pc.onicecandidate = (e) => {
      if (e.candidate) {
        void this.sendSignal(target, "ice", e.candidate);
      }
    };
    this.pc.onconnectionstatechange = () => {
      const st = this.pc?.connectionState;
      if (st === "connected") this.setStatus("connected");
      else if (st === "disconnected" || st === "failed" || st === "closed") {
        if (this.status !== "idle") this.setStatus("disconnected");
      }
    };
  }

  private setupChannel(ch: RTCDataChannel): void {
    ch.onopen = () => this.setStatus("connected");
    ch.onmessage = (e) => {
      try {
        this.onMessage(JSON.parse(e.data) as NetMessage);
      } catch (err) {
        console.error("[p2p] bad message", err);
      }
    };
    ch.onclose = () => {
      if (this.status !== "idle") this.setStatus("disconnected");
    };
    ch.onerror = (e) => console.error("[p2p] channel error", e);
  }

  // ---- Public API ----

  isConnected(): boolean {
    return this.channel?.readyState === "open";
  }

  send(msg: NetMessage): void {
    if (this.isConnected()) {
      this.channel!.send(JSON.stringify(msg));
    }
  }

  close(): void {
    this.polling = false;
    // Notify peer that we're leaving
    if (this.roomId && this.role) {
      const target = this.role === "host" ? "guest" : "host";
      void this.sendSignal(target, "peer:leave");
    }
    try {
      this.channel?.close();
    } catch {}
    try {
      this.pc?.close();
    } catch {}
    this.channel = null;
    this.pc = null;
    this.roomId = null;
    this.role = null;
    this.setStatus("idle");
  }
}
