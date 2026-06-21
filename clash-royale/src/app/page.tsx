"use client";

import { Arena } from "@/components/game/Arena";
import { Swords } from "lucide-react";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <main className="flex flex-1 items-start justify-center px-2 py-3 sm:items-center sm:py-4">
        <div className="w-full max-w-[400px]">
          <div className="mb-2 flex items-center justify-center gap-2 sm:hidden">
            <Swords className="h-5 w-5 text-yellow-400" />
            <span className="bg-gradient-to-b from-yellow-200 to-orange-400 bg-clip-text text-lg font-black tracking-tight text-transparent">
              CLASH ROYALE
            </span>
          </div>
          <Arena />
        </div>
      </main>
      <footer className="mt-auto border-t border-slate-800 bg-slate-950/80 py-3 text-center text-xs text-slate-500">
        <p>
          Built with Next.js · A Clash Royale–style real-time strategy game ·
          Deploy troops, manage elixir, crush the enemy King Tower
        </p>
      </footer>
    </div>
  );
}
