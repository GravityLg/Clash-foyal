"use client";

import { MAX_ELIXIR } from "@/lib/game/constants";

export function ElixirBar({ elixir }: { elixir: number }) {
  const full = Math.floor(elixir + 1e-6);
  const partial = elixir - full;
  return (
    <div className="flex items-center gap-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fuchsia-600 text-sm font-extrabold text-white shadow-md ring-2 ring-fuchsia-300/50">
        {full}
      </span>
      <div className="relative flex h-4 flex-1 gap-0.5 overflow-hidden rounded-full bg-slate-900/70 p-0.5 ring-1 ring-fuchsia-500/30">
        {Array.from({ length: MAX_ELIXIR }).map((_, i) => {
          const isFull = i < full;
          const isPartial = i === full;
          const fill = isFull ? 1 : isPartial ? partial : 0;
          return (
            <div
              key={i}
              className="relative h-full flex-1 overflow-hidden rounded-sm bg-fuchsia-950/60"
            >
              <div
                className="h-full rounded-sm bg-gradient-to-b from-fuchsia-400 to-fuchsia-600 transition-[width] duration-75"
                style={{ width: `${fill * 100}%` }}
              />
            </div>
          );
        })}
        <span
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            boxShadow: "inset 0 0 8px rgba(217,70,239,0.5)",
          }}
        />
      </div>
    </div>
  );
}
