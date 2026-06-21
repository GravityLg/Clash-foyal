"use client";

import { CARDS, DEFAULT_DECK } from "@/lib/game/cards";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ConnStatus, NetRole } from "@/lib/game/p2p";
import { Swords, Zap, Crown, Play, Users, Plus, LogIn, X, Loader2, WifiOff, Copy, Check } from "lucide-react";
import { useState } from "react";

export function StartScreen({
  netStatus,
  netRole,
  roomCode,
  joinInput,
  notice,
  onJoinInputChange,
  onStartAI,
  onCreateRoom,
  onJoinRoom,
  onStartP2P,
  onCancelP2P,
}: {
  netStatus: ConnStatus;
  netRole: NetRole;
  roomCode: string | null;
  joinInput: string;
  notice: string | null;
  onJoinInputChange: (v: string) => void;
  onStartAI: () => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onStartP2P: () => void;
  onCancelP2P: () => void;
}) {
  // Decide which panel to show based on connection state.
  const p2pActive =
    netStatus === "creating" ||
    netStatus === "waiting" ||
    netStatus === "joining" ||
    netStatus === "connecting" ||
    netStatus === "connected" ||
    netStatus === "error" ||
    netStatus === "disconnected";

  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-slate-950/90 p-5 text-center backdrop-blur-sm">
      <div className="flex items-center gap-2">
        <Swords className="h-7 w-7 text-yellow-400" />
        <h1 className="bg-gradient-to-b from-yellow-200 to-orange-400 bg-clip-text text-2xl font-black tracking-tight text-transparent drop-shadow">
          CLASH ROYALE
        </h1>
        <Swords className="h-7 w-7 text-yellow-400" />
      </div>

      {notice && (
        <div className="flex items-center gap-1.5 rounded-lg bg-red-950/80 px-3 py-1.5 text-xs font-semibold text-red-200 ring-1 ring-red-500/40">
          <WifiOff className="h-3.5 w-3.5" />
          {notice}
        </div>
      )}

      {!p2pActive && <ModeSelect onStartAI={onStartAI} onCreateRoom={onCreateRoom} onJoinRoom={onJoinRoom} joinInput={joinInput} onJoinInputChange={onJoinInputChange} />}

      {p2pActive && netStatus !== "error" && netStatus !== "disconnected" && (
        <P2PPanel
          netStatus={netStatus}
          netRole={netRole}
          roomCode={roomCode}
          onStartP2P={onStartP2P}
          onCancelP2P={onCancelP2P}
        />
      )}

      {(netStatus === "error" || netStatus === "disconnected") && (
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm text-slate-300">
            {netStatus === "error" ? "Could not connect. Check the room code and try again." : "Disconnected from opponent."}
          </p>
          <Button variant="outline" onClick={onCancelP2P} className="gap-2">
            <X className="h-4 w-4" /> Back to Menu
          </Button>
        </div>
      )}

      {/* Deck preview */}
      <div className="grid w-full max-w-xs grid-cols-4 gap-1.5">
        {DEFAULT_DECK.map((id) => {
          const c = CARDS[id];
          return (
            <div
              key={id}
              className="flex flex-col items-center rounded-lg border border-slate-700 bg-slate-800/70 p-1"
            >
              <span className="text-xl">{c.icon}</span>
              <span className="w-full truncate text-center text-[8px] uppercase text-slate-300">
                {c.name}
              </span>
              <span className="text-[9px] font-bold text-fuchsia-400">{c.cost}</span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap justify-center gap-3 text-[11px] text-slate-400">
        <span className="flex items-center gap-1">
          <Zap className="h-3 w-3 text-fuchsia-400" /> Elixir fuels your cards
        </span>
        <span className="flex items-center gap-1">
          <Crown className="h-3 w-3 text-yellow-400" /> 3 crowns = total victory
        </span>
      </div>
    </div>
  );
}

function ModeSelect({
  onStartAI,
  onCreateRoom,
  onJoinRoom,
  joinInput,
  onJoinInputChange,
}: {
  onStartAI: () => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  joinInput: string;
  onJoinInputChange: (v: string) => void;
}) {
  const [mode, setMode] = useState<"ai" | "p2p">("ai");

  if (mode === "ai") {
    return (
      <div className="flex w-full max-w-xs flex-col gap-2">
        <Button
          onClick={onStartAI}
          size="lg"
          className="gap-2 bg-gradient-to-b from-yellow-400 to-orange-500 text-base font-bold text-slate-900 shadow-lg shadow-orange-900/40 hover:from-yellow-300 hover:to-orange-400"
        >
          <Play className="h-5 w-5 fill-current" />
          Battle vs AI
        </Button>
        <Button
          variant="outline"
          onClick={() => setMode("p2p")}
          className="gap-2 border-slate-600 text-slate-200 hover:bg-slate-800"
        >
          <Users className="h-4 w-4" />
          Play vs Friend (P2P)
        </Button>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-xs flex-col gap-2.5">
      <Button
        onClick={onCreateRoom}
        className="gap-2 bg-gradient-to-b from-emerald-400 to-teal-600 font-bold text-white shadow-lg shadow-teal-900/40 hover:from-emerald-300 hover:to-teal-500"
      >
        <Plus className="h-4 w-4" />
        Create Room
      </Button>
      <div className="flex gap-2">
        <Input
          value={joinInput}
          onChange={(e) => onJoinInputChange(e.target.value.toUpperCase().slice(0, 5))}
          placeholder="CODE"
          maxLength={5}
          className="flex-1 text-center font-bold tracking-widest"
          onKeyDown={(e) => {
            if (e.key === "Enter") onJoinRoom();
          }}
        />
        <Button
          onClick={onJoinRoom}
          disabled={joinInput.length < 4}
          className="gap-1.5 px-3"
        >
          <LogIn className="h-4 w-4" />
          Join
        </Button>
      </div>
      <Button
        variant="ghost"
        onClick={() => setMode("ai")}
        className="text-xs text-slate-400 hover:text-slate-200"
      >
        ← Back
      </Button>
    </div>
  );
}

function P2PPanel({
  netStatus,
  netRole,
  roomCode,
  onStartP2P,
  onCancelP2P,
}: {
  netStatus: ConnStatus;
  netRole: NetRole;
  roomCode: string | null;
  onStartP2P: () => void;
  onCancelP2P: () => void;
}) {
  const [copied, setCopied] = useState(false);

  function copyCode() {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  const connecting = netStatus === "connecting" || netStatus === "joining";
  const waiting = netStatus === "creating" || netStatus === "waiting";
  const connected = netStatus === "connected";

  return (
    <div className="flex w-full max-w-xs flex-col items-center gap-3 rounded-xl border border-slate-700 bg-slate-900/80 p-4">
      {waiting && netRole === "host" && roomCode && (
        <>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Share this room code
          </p>
          <button
            onClick={copyCode}
            className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 font-mono text-2xl font-black tracking-[0.3em] text-yellow-300 ring-1 ring-yellow-500/40 transition hover:bg-slate-700"
          >
            {roomCode}
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4 text-slate-400" />}
          </button>
          <div className="flex items-center gap-2 text-sm text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
            Waiting for opponent...
          </div>
        </>
      )}

      {connecting && (
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
          <p className="text-sm text-slate-300">
            {netRole === "host" ? "Establishing connection..." : "Connecting to host..."}
          </p>
        </div>
      )}

      {connected && netRole === "host" && (
        <>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-300">
            <Check className="h-4 w-4" /> Opponent connected!
          </p>
          <Button
            onClick={onStartP2P}
            size="lg"
            className="gap-2 bg-gradient-to-b from-yellow-400 to-orange-500 font-bold text-slate-900 shadow-lg hover:from-yellow-300 hover:to-orange-400"
          >
            <Play className="h-5 w-5 fill-current" />
            Start Battle!
          </Button>
        </>
      )}

      {connected && netRole === "guest" && (
        <div className="flex items-center gap-2 text-sm text-slate-300">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
          Connected! Waiting for host to start...
        </div>
      )}

      <Button variant="ghost" onClick={onCancelP2P} className="gap-1.5 text-xs text-slate-400 hover:text-red-300">
        <X className="h-3.5 w-3.5" /> Cancel
      </Button>
    </div>
  );
}
