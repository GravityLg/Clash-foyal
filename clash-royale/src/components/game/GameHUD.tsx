"use client";

import { formatTime } from "@/lib/game/engine";
import type { GameStatus } from "@/lib/game/types";
import { Crown, Timer, Zap } from "lucide-react";

export function GameHUD({
  status,
  tick,
  matchDuration,
  doubleElixirStart,
  playerCrowns,
  enemyCrowns,
}: {
  status: GameStatus;
  tick: number;
  matchDuration: number;
  doubleElixirStart: number;
  playerCrowns: number;
  enemyCrowns: number;
}) {
  const remaining = Math.max(0, matchDuration - tick);
  const double = status === "playing" && tick >= doubleElixirStart;
  return (
    <div className="flex items-center justify-between gap-2 rounded-t-xl bg-slate-900/90 px-3 py-1.5 text-white">
      {/* enemy crowns */}
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-red-300">Enemy</span>
        <div className="flex gap-0.5">
          {[0, 1, 2].map((i) => (
            <Crown
              key={i}
              className={
                i < enemyCrowns ? "h-4 w-4 fill-red-400 text-red-400" : "h-4 w-4 text-slate-600"
              }
            />
          ))}
        </div>
      </div>

      {/* timer */}
      <div className="flex flex-col items-center">
        <div
          className={`flex items-center gap-1 text-sm font-bold tabular-nums ${
            remaining < 60000 ? "text-red-400" : "text-white"
          }`}
        >
          <Timer className="h-3.5 w-3.5" />
          {status === "menu" ? "3:00" : formatTime(remaining)}
        </div>
        {double && (
          <div className="flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wider text-fuchsia-300">
            <Zap className="h-2.5 w-2.5 fill-fuchsia-300" />
            2x Elixir
          </div>
        )}
      </div>

      {/* player crowns */}
      <div className="flex items-center gap-1.5">
        <div className="flex gap-0.5">
          {[0, 1, 2].map((i) => (
            <Crown
              key={i}
              className={
                i < playerCrowns ? "h-4 w-4 fill-sky-400 text-sky-400" : "h-4 w-4 text-slate-600"
              }
            />
          ))}
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">You</span>
      </div>
    </div>
  );
}
