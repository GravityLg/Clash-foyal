import { getCard } from "./cards";
import { RIVER_BOTTOM, RIVER_TOP, BRIDGES, ARENA_W } from "./constants";
import type { CardDef, CardId, GameState, Tower, Troop } from "./types";

export interface AIDecision {
  handIndex: number;
  x: number;
  y: number;
}

// Pure decision function. The engine is responsible for executing the deploy
// (validating elixir, zone, spawning, cycling the hand). This avoids duplicating
// game logic in the AI module.

function pickAffordableCard(state: GameState, predicate?: (id: CardId) => boolean): number {
  const hand = state.enemyHand;
  for (let i = 0; i < hand.length; i++) {
    const def = getCard(hand[i]);
    if (state.elixir.enemy < def.cost) continue;
    if (predicate && !predicate(hand[i])) continue;
    return i;
  }
  return -1;
}

function countPlayerThreats(state: GameState): Troop[] {
  return state.entities.filter(
    (e): e is Troop =>
      e.type === "troop" &&
      e.team === "player" &&
      !e.dead &&
      e.y < RIVER_BOTTOM + 50,
  );
}

function strongestThreat(threats: Troop[]): Troop | null {
  let best: Troop | null = null;
  let bestScore = -1;
  for (const t of threats) {
    const score = t.hp + t.maxHp * 0.5;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

function chooseBridgeX(x: number): number {
  return Math.abs(x - BRIDGES[0].x) < Math.abs(x - BRIDGES[1].x)
    ? BRIDGES[0].x
    : BRIDGES[1].x;
}

function weakerPlayerPrincess(state: GameState): "left" | "right" {
  const left = state.entities.find(
    (e) => e.type === "tower" && e.team === "player" && (e as Tower).side === "left" && !e.dead,
  ) as Tower | undefined;
  const right = state.entities.find(
    (e) => e.type === "tower" && e.team === "player" && (e as Tower).side === "right" && !e.dead,
  ) as Tower | undefined;
  if (!left) return "right";
  if (!right) return "left";
  return left.hp <= right.hp ? "left" : "right";
}

function clampEnemyDeploy(x: number, y: number): { x: number; y: number } {
  let px = Math.max(16, Math.min(ARENA_W - 16, x));
  let py = y;
  if (py > RIVER_TOP - 8) py = RIVER_TOP - 10;
  if (py < 16) py = 16;
  return { x: px, y: py };
}

// Returns a deploy decision, or null to wait. Also reschedules the next decision.
export function decideAI(state: GameState): AIDecision | null {
  const threats = countPlayerThreats(state);

  // 1) Fireball a cluster of player troops
  const fbIdx = pickAffordableCard(state, (id) => id === "fireball");
  if (fbIdx >= 0 && threats.length >= 2) {
    let bestCx = 0;
    let bestCy = 0;
    let bestCount = 2;
    for (const t of threats) {
      let count = 0;
      let cx = 0;
      let cy = 0;
      for (const o of threats) {
        if (Math.hypot(o.x - t.x, o.y - t.y) < 48) {
          count++;
          cx += o.x;
          cy += o.y;
        }
      }
      if (count > bestCount) {
        bestCount = count;
        bestCx = cx / count;
        bestCy = cy / count;
      }
    }
    if (bestCount > 2) {
      return { handIndex: fbIdx, x: bestCx, y: bestCy };
    }
  }

  // 2) Defend against the strongest threat
  if (threats.length > 0) {
    const threat = strongestThreat(threats);
    if (threat) {
      const idx = pickAffordableCard(state, (id) => {
        const def = getCard(id) as CardDef;
        if (def.type !== "troop") return false;
        if (threat.isAir) return def.targetsAir;
        return true;
      });
      if (idx >= 0) {
        const py = Math.max(20, Math.min(RIVER_TOP - 10, threat.y - 34));
        const pos = clampEnemyDeploy(threat.x, py);
        return { handIndex: idx, x: pos.x, y: pos.y };
      }
    }
  }

  // 3) Push when elixir is high enough
  if (state.elixir.enemy >= 6) {
    let idx = pickAffordableCard(state, (id) => id === "giant");
    if (idx < 0) idx = pickAffordableCard(state, (id) => id === "minipekka" || id === "knight");
    if (idx < 0) idx = pickAffordableCard(state, (id) => getCard(id).type === "troop");
    if (idx >= 0) {
      const lane = weakerPlayerPrincess(state);
      const bx = chooseBridgeX(lane === "left" ? BRIDGES[0].x : BRIDGES[1].x);
      const pos = clampEnemyDeploy(bx, 70);
      return { handIndex: idx, x: pos.x, y: pos.y };
    }
  }

  return null;
}

export function nextAIDecisionDelay(state: GameState, acted: boolean): number {
  const underPressure = countPlayerThreats(state).length > 0;
  if (acted) {
    return underPressure ? 1600 + Math.random() * 1200 : 2600 + Math.random() * 1800;
  }
  return 900 + Math.random() * 900;
}
