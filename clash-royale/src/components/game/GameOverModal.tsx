"use client";

import { Button } from "@/components/ui/button";
import type { GameStatus } from "@/lib/game/types";
import type { NetRole } from "@/lib/game/p2p";
import { Trophy, Skull, Equal, RotateCcw, Loader2 } from "lucide-react";

export function GameOverModal({
  status,
  playerCrowns,
  enemyCrowns,
  netRole,
  onRestart,
}: {
  status: GameStatus;
  playerCrowns: number;
  enemyCrowns: number;
  netRole: NetRole;
  onRestart: () => void;
}) {
  const win = status === "won";
  const draw = status === "draw";

  const title = win ? "Victory!" : draw ? "Draw" : "Defeat";
  const Icon = win ? Trophy : draw ? Equal : Skull;
  const color = win
    ? "from-yellow-300 to-orange-400 text-slate-900"
    : draw
      ? "from-slate-300 to-slate-400 text-slate-900"
      : "from-red-400 to-rose-600 text-white";

  // In P2P, only the host can restart the match. The guest waits.
  const guestWaiting = netRole === "guest";

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-6 backdrop-blur-sm">
      <div className="w-full max-w-xs rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
        <div
          className={`mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-b ${color} shadow-lg`}
        >
          <Icon className="h-9 w-9" />
        </div>
        <h2 className={`bg-gradient-to-b ${color} bg-clip-text text-3xl font-black text-transparent`}>
          {title}
        </h2>

        <div className="mt-4 flex items-center justify-center gap-6 text-white">
          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase tracking-wider text-sky-300">You</span>
            <span className="text-2xl font-bold">{playerCrowns}</span>
            <span className="text-[9px] text-slate-400">crowns</span>
          </div>
          <span className="text-xl text-slate-500">vs</span>
          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase tracking-wider text-red-300">Enemy</span>
            <span className="text-2xl font-bold">{enemyCrowns}</span>
            <span className="text-[9px] text-slate-400">crowns</span>
          </div>
        </div>

        {guestWaiting ? (
          <div className="mt-5 flex items-center justify-center gap-2 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            Waiting for host to restart...
          </div>
        ) : (
          <Button
            onClick={onRestart}
            className="mt-5 w-full gap-2 bg-gradient-to-b from-yellow-400 to-orange-500 font-bold text-slate-900 hover:from-yellow-300 hover:to-orange-400"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </Button>
        )}
      </div>
    </div>
  );
}
