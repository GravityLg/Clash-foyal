"use client";

import { getCard } from "@/lib/game/cards";
import type { CardId } from "@/lib/game/types";
import { cn } from "@/lib/utils";

const rarityRing: Record<string, string> = {
  common: "ring-slate-400/60",
  rare: "ring-orange-400/70",
  epic: "ring-fuchsia-400/80",
};

const rarityGlow: Record<string, string> = {
  common: "shadow-slate-900/40",
  rare: "shadow-orange-900/40",
  epic: "shadow-fuchsia-900/50",
};

function CardButton({
  cardId,
  affordable,
  selected,
  onClick,
}: {
  cardId: CardId;
  affordable: boolean;
  selected: boolean;
  onClick: () => void;
}) {
  const def = getCard(cardId);
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative flex select-none flex-col items-center justify-between overflow-hidden rounded-xl border bg-gradient-to-b from-slate-700 to-slate-800 p-1.5 text-white transition-all",
        "ring-1",
        rarityRing[def.rarity],
        rarityGlow[def.rarity],
        affordable ? "cursor-pointer hover:-translate-y-1 hover:shadow-lg" : "cursor-not-allowed opacity-50 grayscale",
        selected && "-translate-y-2 ring-2 ring-yellow-300 shadow-xl shadow-yellow-500/30",
      )}
      style={{ aspectRatio: "3 / 4" }}
      aria-label={`${def.name}, ${def.cost} elixir`}
    >
      {/* elixir cost */}
      <span className="absolute left-1 top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-fuchsia-600 text-[11px] font-bold text-white shadow-md ring-1 ring-fuchsia-300/50">
        {def.cost}
      </span>
      {/* icon */}
      <span className="flex flex-1 items-center justify-center text-3xl drop-shadow-md">
        {def.icon}
      </span>
      {/* name */}
      <span className="w-full truncate text-center text-[9px] font-semibold uppercase tracking-wide text-slate-200">
        {def.name}
      </span>
      {/* sheen */}
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-white/20" />
    </button>
  );
}

function NextCardPreview({ cardId }: { cardId: CardId | undefined }) {
  if (!cardId) return <div className="w-8" />;
  const def = getCard(cardId);
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[8px] font-semibold uppercase tracking-wider text-slate-400">Next</span>
      <div
        className={cn(
          "relative flex h-14 w-10 items-center justify-center overflow-hidden rounded-lg border bg-gradient-to-b from-slate-700 to-slate-900 text-xl ring-1",
          rarityRing[def.rarity],
        )}
      >
        {def.icon}
        <span className="absolute left-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-fuchsia-600 text-[8px] font-bold text-white">
          {def.cost}
        </span>
      </div>
    </div>
  );
}

export function CardDeck({
  hand,
  queue,
  selected,
  elixir,
  onSelect,
}: {
  hand: CardId[];
  queue: CardId[];
  selected: number | null;
  elixir: number;
  onSelect: (index: number) => void;
}) {
  return (
    <div className="flex items-end gap-2 px-1">
      <NextCardPreview cardId={queue[0]} />
      <div className="grid flex-1 grid-cols-4 gap-2">
        {hand.map((id, i) => {
          const def = getCard(id);
          const affordable = elixir + 1e-6 >= def.cost;
          return (
            <CardButton
              key={`${i}-${id}`}
              cardId={id}
              affordable={affordable}
              selected={selected === i}
              onClick={() => onSelect(i)}
            />
          );
        })}
      </div>
    </div>
  );
}
