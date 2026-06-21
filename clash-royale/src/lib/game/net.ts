import { ARENA_H } from "./constants";
import type { CardId, Entity, GameState, GameStatus, Team, Tower, Troop } from "./types";

/**
 * A compact, JSON-serializable snapshot of the game state sent host→guest.
 * The guest applies this (transformed) to its local state object.
 */
export interface NetSnapshot {
  status: GameStatus;
  tick: number;
  matchDuration: number;
  doubleElixirStart: number;
  elixir: { player: number; enemy: number };
  crowns: { player: number; enemy: number };
  playerHand: CardId[];
  playerQueue: CardId[];
  enemyHand: CardId[];
  enemyQueue: CardId[];
  entities: Entity[];
  floatTexts: GameState["floatTexts"];
  shake: number;
}

export function serializeState(state: GameState): NetSnapshot {
  return {
    status: state.status,
    tick: state.tick,
    matchDuration: state.matchDuration,
    doubleElixirStart: state.doubleElixirStart,
    elixir: { player: state.elixir.player, enemy: state.elixir.enemy },
    crowns: { player: state.crowns.player, enemy: state.crowns.enemy },
    playerHand: [...state.playerHand],
    playerQueue: [...state.playerQueue],
    enemyHand: [...state.enemyHand],
    enemyQueue: [...state.enemyQueue],
    entities: state.entities.map((e) => ({ ...e })),
    floatTexts: state.floatTexts.map((ft) => ({ ...ft })),
    shake: state.shake,
  };
}

function swapTeam(team: Team): Team {
  return team === "player" ? "enemy" : "player";
}

/**
 * Apply a host-originated snapshot to the guest's local state, transforming
 * it so the guest sees their own team (host's "enemy") as "player" at the
 * bottom of the screen. This is done by flipping all y-coordinates (y' = ARENA_H - y)
 * and swapping player↔enemy on every team-scoped field.
 *
 * The guest's local `selectedHandIndex` is preserved (it's local UI state).
 */
export function applyGuestSnapshot(state: GameState, snap: NetSnapshot): void {
  state.status = snap.status;
  state.tick = snap.tick;
  state.matchDuration = snap.matchDuration;
  state.doubleElixirStart = snap.doubleElixirStart;
  // Swap elixir/crowns/hands so the guest is always "player" in their view
  state.elixir = { player: snap.elixir.enemy, enemy: snap.elixir.player };
  state.crowns = { player: snap.crowns.enemy, enemy: snap.crowns.player };
  state.playerHand = [...snap.enemyHand];
  state.playerQueue = [...snap.enemyQueue];
  state.enemyHand = [...snap.playerHand];
  state.enemyQueue = [...snap.playerQueue];

  state.entities = snap.entities.map((e) => {
    const ne = { ...e, y: ARENA_H - e.y, team: swapTeam(e.team) } as Entity;
    if (ne.type === "troop") {
      const t = ne as Troop;
      // flip facing (cosmetic — mirror across horizontal axis)
      t.facing = -t.facing;
    }
    return ne;
  });

  state.floatTexts = snap.floatTexts.map((ft) => ({ ...ft, y: ARENA_H - ft.y }));
  state.shake = snap.shake;
  // selectedHandIndex is preserved (local UI state, not part of the snapshot)
}

/**
 * Convert a guest's view-space tap coordinate to the host's game coordinate.
 * The guest renders with their team at the bottom, so their y is flipped
 * relative to the host's authoritative state.
 */
export function flipYForGuest(y: number): number {
  return ARENA_H - y;
}
