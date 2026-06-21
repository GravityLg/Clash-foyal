// External mutable store for the game state, consumed via useSyncExternalStore.
// The game engine mutates the state object in place for performance; we expose
// an immutable snapshot to React and call commit() to notify subscribers.

import { createInitialState } from "./engine";
import {
  DEFAULT_DECK,
} from "./cards";
import {
  DOUBLE_ELIXIR_START_MS,
  MATCH_DURATION_MS,
  START_ELIXIR,
} from "./constants";
import type { CardId, GameState, GameStatus } from "./types";

export interface Snapshot {
  status: GameStatus;
  tick: number;
  matchDuration: number;
  doubleElixirStart: number;
  elixirPlayer: number;
  playerCrowns: number;
  enemyCrowns: number;
  playerHand: CardId[];
  playerQueue: CardId[];
  selectedHandIndex: number | null;
}

let state: GameState = createInitialState();
const listeners = new Set<() => void>();
let snapshot: Snapshot = buildSnapshot(state);

// Deterministic snapshot used for SSR so the server HTML is stable (no random
// deck shuffle). useSyncExternalStore re-renders with the real client snapshot
// immediately after hydration without throwing a hydration mismatch.
const SERVER_SNAPSHOT: Snapshot = {
  status: "menu",
  tick: 0,
  matchDuration: MATCH_DURATION_MS,
  doubleElixirStart: DOUBLE_ELIXIR_START_MS,
  elixirPlayer: START_ELIXIR,
  playerCrowns: 0,
  enemyCrowns: 0,
  playerHand: DEFAULT_DECK.slice(0, 4),
  playerQueue: DEFAULT_DECK.slice(4),
  selectedHandIndex: null,
};

function buildSnapshot(s: GameState): Snapshot {
  return {
    status: s.status,
    tick: s.tick,
    matchDuration: s.matchDuration,
    doubleElixirStart: s.doubleElixirStart,
    elixirPlayer: s.elixir.player,
    playerCrowns: s.crowns.player,
    enemyCrowns: s.crowns.enemy,
    playerHand: s.playerHand.slice(),
    playerQueue: s.playerQueue.slice(),
    selectedHandIndex: s.selectedHandIndex,
  };
}

export function getState(): GameState {
  return state;
}

export function getSnapshot(): Snapshot {
  return snapshot;
}

export function getServerSnapshot(): Snapshot {
  return SERVER_SNAPSHOT;
}

export function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function commit(): void {
  snapshot = buildSnapshot(state);
  listeners.forEach((l) => l());
}

