import {
  ARENA_H,
  ARENA_W,
  BRIDGES,
  COLORS,
  DOUBLE_ELIXIR_START_MS,
  ELIXIR_REGEN_DOUBLE_MS,
  ELIXIR_REGEN_MS,
  KING_TOWER_SIZE,
  MATCH_DURATION_MS,
  MAX_ELIXIR,
  PLAYER_DEPLOY_Y_MIN,
  PRINCESS_TOWER_SIZE,
  RIVER_BOTTOM,
  RIVER_TOP,
  START_ELIXIR,
  TOWER_POS,
  TOWER_STATS,
} from "./constants";
import { CARDS, DEFAULT_DECK, getCard } from "./cards";
import { decideAI, nextAIDecisionDelay } from "./ai";
import type {
  CardDef,
  CardId,
  Entity,
  FloatText,
  GameState,
  Projectile,
  Team,
  Tower,
  Troop,
} from "./types";

// ---------- helpers ----------
function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function nearestBridgeX(x: number): number {
  let best = BRIDGES[0].x;
  let bestD = Math.abs(x - BRIDGES[0].x);
  for (const b of BRIDGES) {
    const d = Math.abs(x - b.x);
    if (d < bestD) {
      bestD = d;
      best = b.x;
    }
  }
  return best;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- state creation ----------
export function createInitialState(): GameState {
  const playerDeck = shuffle([...DEFAULT_DECK]);
  const enemyDeck = shuffle([...DEFAULT_DECK]);
  const state: GameState = {
    status: "menu",
    tick: 0,
    matchDuration: MATCH_DURATION_MS,
    doubleElixirStart: DOUBLE_ELIXIR_START_MS,
    elixir: { player: START_ELIXIR, enemy: START_ELIXIR },
    entities: [],
    nextId: 1,
    playerDeck,
    playerHand: playerDeck.slice(0, 4),
    playerQueue: playerDeck.slice(4),
    enemyDeck,
    enemyHand: enemyDeck.slice(0, 4),
    enemyQueue: enemyDeck.slice(4),
    selectedHandIndex: null,
    crowns: { player: 0, enemy: 0 },
    aiNextDecisionAt: 4000,
    lastDeploy: { player: 0, enemy: 0 },
    damageDealt: { player: 0, enemy: 0 },
    floatTexts: [],
    shake: 0,
  };
  spawnTowers(state);
  return state;
}

export function startMatch(state: GameState): void {
  // reset everything for a fresh match
  const playerDeck = shuffle([...DEFAULT_DECK]);
  const enemyDeck = shuffle([...DEFAULT_DECK]);
  state.status = "playing";
  state.tick = 0;
  state.elixir = { player: START_ELIXIR, enemy: START_ELIXIR };
  state.entities = [];
  state.nextId = 1;
  state.playerDeck = playerDeck;
  state.playerHand = playerDeck.slice(0, 4);
  state.playerQueue = playerDeck.slice(4);
  state.enemyDeck = enemyDeck;
  state.enemyHand = enemyDeck.slice(0, 4);
  state.enemyQueue = enemyDeck.slice(4);
  state.selectedHandIndex = null;
  state.crowns = { player: 0, enemy: 0 };
  state.aiNextDecisionAt = 4500;
  state.lastDeploy = { player: 0, enemy: 0 };
  state.damageDealt = { player: 0, enemy: 0 };
  state.floatTexts = [];
  state.shake = 0;

  // spawn towers
  spawnTowers(state);
}

function spawnTowers(state: GameState): void {
  const makeTower = (
    team: Team,
    towerType: "king" | "princess",
    side: "left" | "right" | "center",
    x: number,
    y: number,
  ): Tower => {
    const stats = TOWER_STATS[towerType];
    return {
      id: state.nextId++,
      type: "tower",
      team,
      x,
      y,
      radius: stats.radius,
      hp: stats.hp,
      maxHp: stats.hp,
      dead: false,
      towerType,
      damage: stats.damage,
      attackSpeed: stats.attackSpeed,
      attackRange: stats.attackRange,
      attackCooldown: 0,
      targetId: null,
      activated: towerType === "princess",
      targetsAir: stats.targetsAir,
      hitFlash: 0,
      side,
    };
  };

  state.entities.push(
    makeTower("enemy", "king", "center", TOWER_POS.enemyKing.x, TOWER_POS.enemyKing.y),
    makeTower("enemy", "princess", "left", TOWER_POS.enemyLeft.x, TOWER_POS.enemyLeft.y),
    makeTower("enemy", "princess", "right", TOWER_POS.enemyRight.x, TOWER_POS.enemyRight.y),
    makeTower("player", "princess", "left", TOWER_POS.playerLeft.x, TOWER_POS.playerLeft.y),
    makeTower("player", "princess", "right", TOWER_POS.playerRight.x, TOWER_POS.playerRight.y),
    makeTower("player", "king", "center", TOWER_POS.playerKing.x, TOWER_POS.playerKing.y),
  );
}

// ---------- deploy ----------
export function canDeploy(
  state: GameState,
  team: Team,
  x: number,
  y: number,
  isSpell: boolean,
): boolean {
  if (x < 8 || x > ARENA_W - 8 || y < 8 || y > ARENA_H - 8) return false;
  if (isSpell) return true; // spells anywhere

  const enemyLeftDead = isTowerDead(state, "enemy", "left");
  const enemyRightDead = isTowerDead(state, "enemy", "right");
  const playerLeftDead = isTowerDead(state, "player", "left");
  const playerRightDead = isTowerDead(state, "player", "right");

  if (team === "player") {
    // own half
    if (y >= PLAYER_DEPLOY_Y_MIN && y <= ARENA_H - 8) return true;
    // extended zone if enemy princess dead
    if (enemyLeftDead && x < ARENA_W / 2 && y >= 16) return true;
    if (enemyRightDead && x >= ARENA_W / 2 && y >= 16) return true;
    return false;
  } else {
    if (y >= 8 && y <= RIVER_TOP - 6) return true;
    if (playerLeftDead && x < ARENA_W / 2 && y <= ARENA_H - 16) return true;
    if (playerRightDead && x >= ARENA_W / 2 && y <= ARENA_H - 16) return true;
    return false;
  }
}

function isTowerDead(state: GameState, team: Team, side: "left" | "right" | "center"): boolean {
  return !state.entities.some(
    (e) =>
      e.type === "tower" &&
      e.team === team &&
      (e as Tower).side === side &&
      !e.dead,
  );
}

export function deployCard(
  state: GameState,
  team: Team,
  handIndex: number,
  x: number,
  y: number,
): boolean {
  if (state.status !== "playing") return false;
  const hand = team === "player" ? state.playerHand : state.enemyHand;
  const queue = team === "player" ? state.playerQueue : state.enemyQueue;
  if (handIndex < 0 || handIndex >= hand.length) return false;
  const cardId = hand[handIndex];
  const def = getCard(cardId);
  if (state.elixir[team] + 1e-6 < def.cost) return false;
  if (!canDeploy(state, team, x, y, def.type === "spell")) return false;

  // pay elixir
  state.elixir[team] -= def.cost;

  if (def.type === "spell") {
    castSpell(state, team, def, x, y);
  } else {
    spawnTroops(state, team, def, x, y);
  }

  // cycle hand
  const played = hand[handIndex];
  hand[handIndex] = queue.shift()!;
  queue.push(played);
  state.lastDeploy[team] = state.tick;

  if (team === "player") state.selectedHandIndex = null;
  return true;
}

function spawnTroops(
  state: GameState,
  team: Team,
  def: CardDef,
  x: number,
  y: number,
): void {
  const count = def.count;
  for (let i = 0; i < count; i++) {
    let px = x;
    let py = y;
    if (count > 1) {
      const angle = (i / count) * Math.PI * 2;
      px = x + Math.cos(angle) * def.spread;
      py = y + Math.sin(angle) * def.spread;
    }
    px = Math.max(12, Math.min(ARENA_W - 12, px));
    py = Math.max(12, Math.min(ARENA_H - 12, py));
    const troop: Troop = {
      id: state.nextId++,
      type: "troop",
      team,
      x: px,
      y: py,
      radius: def.radius,
      hp: def.hp,
      maxHp: def.hp,
      dead: false,
      cardId: def.id,
      damage: def.damage,
      attackSpeed: def.attackSpeed,
      attackRange: def.attackRange,
      aggroRange: def.aggroRange,
      moveSpeed: def.moveSpeed,
      isAir: def.isAir,
      targetsAir: def.targetsAir,
      targetsBuildingsOnly: def.targetsBuildingsOnly,
      splashRadius: def.splashRadius,
      projectileSpeed: def.projectileSpeed,
      projectileColor: def.projectileColor,
      attackCooldown: 0,
      deployTime: def.deployTime,
      deployTimeMax: def.deployTime,
      targetId: null,
      color: def.color,
      icon: def.icon,
      crossingState: "none",
      facing: team === "player" ? -Math.PI / 2 : Math.PI / 2,
      hitFlash: 0,
    };
    state.entities.push(troop);
  }
  // spawn effect
  pushEffect(state, x, y, "spawn", def.color, def.radius + 8, 300);
}

function castSpell(state: GameState, team: Team, def: CardDef, x: number, y: number): void {
  // instant area damage
  pushEffect(state, x, y, "explosion", def.color, def.spellRadius, 450);
  state.shake = Math.max(state.shake, 8);
  for (const e of state.entities) {
    if (e.dead) continue;
    if (e.team === team) continue;
    const d = dist(e.x, e.y, x, y);
    if (d <= def.spellRadius + e.radius) {
      dealDamage(state, e, def.spellDamage, team);
    }
  }
  pushFloatText(state, x, y - 16, "Fireball!", def.color);
}

// ---------- effects & float text ----------
function pushEffect(
  state: GameState,
  x: number,
  y: number,
  effectType: "explosion" | "spawn" | "death",
  color: string,
  radius: number,
  duration: number,
): void {
  state.entities.push({
    id: state.nextId++,
    type: "effect",
    team: "player",
    x,
    y,
    radius,
    hp: 0,
    maxHp: 0,
    dead: false,
    effectType,
    age: 0,
    duration,
    color,
  });
}

function pushFloatText(
  state: GameState,
  x: number,
  y: number,
  text: string,
  color: string,
): void {
  const ft: FloatText = {
    id: state.nextId++,
    x,
    y,
    text,
    color,
    age: 0,
    duration: 1200,
    vy: -22,
  };
  state.floatTexts.push(ft);
}

// ---------- damage ----------
function dealDamage(state: GameState, target: Entity, amount: number, fromTeam: Team): void {
  if (target.dead) return;
  target.hp -= amount;
  if (target.type === "troop" || target.type === "tower") {
    (target as Troop | Tower).hitFlash = 90;
  }
  state.damageDealt[fromTeam] += amount;

  if (target.type === "tower") {
    const tower = target as Tower;
    if (tower.towerType === "king" && !tower.activated) {
      tower.activated = true;
      pushFloatText(state, tower.x, tower.y - 30, "King Tower Activated!", COLORS.gold);
    }
  }

  if (target.hp <= 0) {
    target.hp = 0;
    target.dead = true;
    onEntityDeath(state, target);
  }
}

function onEntityDeath(state: GameState, entity: Entity): void {
  if (entity.type === "troop") {
    pushEffect(state, entity.x, entity.y, "death", (entity as Troop).color, entity.radius + 6, 350);
    return;
  }
  if (entity.type === "tower") {
    const tower = entity as Tower;
    const destroyer: Team = tower.team === "player" ? "enemy" : "player";
    state.crowns[destroyer] += 1;
    pushEffect(state, tower.x, tower.y, "explosion", COLORS.gold, tower.radius + 30, 700);
    state.shake = Math.max(state.shake, 14);
    pushFloatText(state, tower.x, tower.y - 24, "👑 Crown!", COLORS.gold);

    // activate king when any allied princess falls
    if (tower.towerType === "princess") {
      const king = state.entities.find(
        (e) => e.type === "tower" && e.team === tower.team && (e as Tower).towerType === "king" && !e.dead,
      ) as Tower | undefined;
      if (king && !king.activated) {
        king.activated = true;
      }
    }

    // king destroyed -> game over
    if (tower.towerType === "king") {
      state.status = destroyer === "player" ? "won" : "lost";
    }
  }
}

// ---------- targeting ----------
function findTroopTarget(state: GameState, troop: Troop): Entity | null {
  let best: Entity | null = null;
  let bestD = Infinity;
  for (const e of state.entities) {
    if (e.dead || e.team === troop.team) continue;
    if (e.type === "projectile" || e.type === "effect") continue;
    // air check
    if (e.type === "troop" && (e as Troop).isAir && !troop.targetsAir) continue;
    if (troop.targetsBuildingsOnly && e.type !== "tower") continue;
    const d = dist(troop.x, troop.y, e.x, e.y);
    if (d > troop.aggroRange + e.radius) continue;
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

function findTowerTarget(state: GameState, tower: Tower): Entity | null {
  let best: Entity | null = null;
  let bestD = Infinity;
  for (const e of state.entities) {
    if (e.dead || e.team === tower.team) continue;
    if (e.type !== "troop") continue;
    const troop = e as Troop;
    if (troop.isAir && !tower.targetsAir) continue;
    const d = dist(tower.x, tower.y, e.x, e.y);
    if (d > tower.attackRange + e.radius) continue;
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

function nearestEnemyTower(state: GameState, team: Team, x: number, y: number): Tower | null {
  let best: Tower | null = null;
  let bestD = Infinity;
  for (const e of state.entities) {
    if (e.dead || e.team === team) continue;
    if (e.type !== "tower") continue;
    // prefer princess over king if both similar distance (king is fallback)
    const t = e as Tower;
    const d = dist(x, y, t.x, t.y);
    // bias: prefer princess unless king is much closer
    const score = d + (t.towerType === "king" ? 40 : 0);
    if (score < bestD) {
      bestD = score;
      best = t;
    }
  }
  return best;
}

// ---------- movement ----------
function getWaypoint(troop: Troop, tx: number, ty: number): { x: number; y: number } {
  if (troop.isAir) return { x: tx, y: ty };
  const onPlayerSide = troop.y > RIVER_BOTTOM;
  const targetOnPlayerSide = ty > RIVER_BOTTOM;
  const needCross = onPlayerSide !== targetOnPlayerSide;
  if (!needCross) return { x: tx, y: ty };

  const bridgeX = nearestBridgeX(troop.x);
  const ownEdge = onPlayerSide ? RIVER_BOTTOM : RIVER_TOP;
  const otherEdge = onPlayerSide ? RIVER_TOP : RIVER_BOTTOM;

  if (Math.abs(troop.x - bridgeX) > 5) {
    return { x: bridgeX, y: ownEdge };
  }
  const crossed = onPlayerSide ? troop.y <= RIVER_TOP : troop.y >= RIVER_BOTTOM;
  if (crossed) return { x: tx, y: ty };
  const atOwnEdge = onPlayerSide ? troop.y <= ownEdge + 2 : troop.y >= ownEdge - 2;
  if (!atOwnEdge) return { x: bridgeX, y: ownEdge };
  return { x: bridgeX, y: otherEdge };
}

function moveToward(troop: Troop, tx: number, ty: number, dt: number): void {
  const dx = tx - troop.x;
  const dy = ty - troop.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.5) return;
  const step = (troop.moveSpeed * dt) / 1000;
  const move = Math.min(step, d);
  troop.x += (dx / d) * move;
  troop.y += (dy / d) * move;
  troop.facing = Math.atan2(dy, dx);
}

// ---------- attacks ----------
function performAttack(state: GameState, troop: Troop, target: Entity): void {
  if (troop.projectileSpeed > 0) {
    // spawn projectile
    const proj: Projectile = {
      id: state.nextId++,
      type: "projectile",
      team: troop.team,
      x: troop.x,
      y: troop.y,
      radius: 3,
      hp: 0,
      maxHp: 0,
      dead: false,
      damage: troop.damage,
      targetId: target.id,
      speed: troop.projectileSpeed,
      splashRadius: troop.splashRadius,
      color: troop.projectileColor,
      sourceCardId: troop.cardId,
      isAir: troop.targetsAir,
    };
    state.entities.push(proj);
  } else {
    // melee instant
    dealDamage(state, target, troop.damage, troop.team);
    if (troop.splashRadius > 0) {
      applySplash(state, target.x, target.y, troop.splashRadius, troop.damage, troop.team, target.id);
    }
  }
}

function applySplash(
  state: GameState,
  x: number,
  y: number,
  radius: number,
  damage: number,
  team: Team,
  exceptId?: number,
): void {
  for (const e of state.entities) {
    if (e.dead || e.team === team) continue;
    if (e.type === "projectile" || e.type === "effect") continue;
    if (e.id === exceptId) continue;
    if (e.type === "troop" && (e as Troop).isAir) continue; // ground splash doesn't hit air
    if (dist(e.x, e.y, x, y) <= radius + e.radius) {
      dealDamage(state, e, damage, team);
    }
  }
}

// ---------- per-entity updates ----------
function updateTroop(state: GameState, troop: Troop, dt: number): void {
  if (troop.hitFlash > 0) troop.hitFlash = Math.max(0, troop.hitFlash - dt);
  if (troop.deployTime > 0) {
    troop.deployTime = Math.max(0, troop.deployTime - dt);
    return;
  }
  if (troop.attackCooldown > 0) troop.attackCooldown = Math.max(0, troop.attackCooldown - dt);

  const target = findTroopTarget(state, troop);
  troop.targetId = target ? target.id : null;

  if (target) {
    const d = dist(troop.x, troop.y, target.x, target.y) - target.radius;
    if (d <= troop.attackRange) {
      // in range - attack
      if (troop.attackCooldown <= 0) {
        performAttack(state, troop, target);
        troop.attackCooldown = troop.attackSpeed;
      }
    } else {
      const wp = getWaypoint(troop, target.x, target.y);
      moveToward(troop, wp.x, wp.y, dt);
    }
  } else {
    // move toward nearest enemy tower
    const tower = nearestEnemyTower(state, troop.team, troop.x, troop.y);
    if (tower) {
      const d = dist(troop.x, troop.y, tower.x, tower.y) - tower.radius;
      if (d <= troop.attackRange) {
        if (troop.attackCooldown <= 0) {
          performAttack(state, troop, tower);
          troop.attackCooldown = troop.attackSpeed;
        }
      } else {
        const wp = getWaypoint(troop, tower.x, tower.y);
        moveToward(troop, wp.x, wp.y, dt);
      }
    }
  }
}

function updateTower(state: GameState, tower: Tower, dt: number): void {
  if (tower.hitFlash > 0) tower.hitFlash = Math.max(0, tower.hitFlash - dt);
  if (!tower.activated) return;
  if (tower.attackCooldown > 0) tower.attackCooldown = Math.max(0, tower.attackCooldown - dt);

  // re-target
  const target = findTowerTarget(state, tower);
  tower.targetId = target ? target.id : null;
  if (target && tower.attackCooldown <= 0) {
    // towers always shoot projectiles
    const proj: Projectile = {
      id: state.nextId++,
      type: "projectile",
      team: tower.team,
      x: tower.x,
      y: tower.y,
      radius: 3,
      hp: 0,
      maxHp: 0,
      dead: false,
      damage: tower.damage,
      targetId: target.id,
      speed: 240,
      splashRadius: 0,
      color: tower.team === "player" ? COLORS.player : COLORS.enemy,
      sourceCardId: "knight",
      isAir: tower.targetsAir,
    };
    state.entities.push(proj);
    tower.attackCooldown = tower.attackSpeed;
  }
}

function updateProjectile(state: GameState, proj: Projectile, dt: number): void {
  const target = state.entities.find((e) => e.id === proj.targetId);
  let tx: number;
  let ty: number;
  if (target && !target.dead) {
    tx = target.x;
    ty = target.y;
  } else {
    // target gone: fizzle unless splash -> explode at current pos
    if (proj.splashRadius > 0) {
      applySplash(state, proj.x, proj.y, proj.splashRadius, proj.damage, proj.team);
      pushEffect(state, proj.x, proj.y, "explosion", proj.color, proj.splashRadius + 6, 300);
    }
    proj.dead = true;
    return;
  }
  // air check: if target is air and projectile can't hit air, fizzle
  if (target.type === "troop" && (target as Troop).isAir && !proj.isAir) {
    proj.dead = true;
    return;
  }
  const dx = tx - proj.x;
  const dy = ty - proj.y;
  const d = Math.hypot(dx, dy);
  const step = (proj.speed * dt) / 1000;
  if (d <= step + (target?.radius ?? 4)) {
    // hit
    if (proj.splashRadius > 0) {
      applySplash(state, tx, ty, proj.splashRadius, proj.damage, proj.team, target.id);
      pushEffect(state, tx, ty, "explosion", proj.color, proj.splashRadius + 6, 300);
    } else {
      dealDamage(state, target, proj.damage, proj.team);
    }
    proj.dead = true;
  } else {
    proj.x += (dx / d) * step;
    proj.y += (dy / d) * step;
  }
}

function updateEffect(state: GameState, e: Entity, dt: number): void {
  if (e.type !== "effect") return;
  e.age += dt;
  if (e.age >= e.duration) e.dead = true;
}

// ---------- main update ----------
export function update(state: GameState, dtMs: number): void {
  if (state.status !== "playing") return;
  // clamp dt to avoid huge jumps on tab switch
  const dt = Math.min(dtMs, 50);

  state.tick += dt;

  // elixir regen
  const regenMs = state.tick >= state.doubleElixirStart ? ELIXIR_REGEN_DOUBLE_MS : ELIXIR_REGEN_MS;
  const gain = dt / regenMs;
  state.elixir.player = Math.min(MAX_ELIXIR, state.elixir.player + gain);
  state.elixir.enemy = Math.min(MAX_ELIXIR, state.elixir.enemy + gain);

  // AI
  if (state.tick >= state.aiNextDecisionAt) {
    const decision = decideAI(state);
    let acted = false;
    if (decision) {
      acted = deployCard(state, "enemy", decision.handIndex, decision.x, decision.y);
    }
    state.aiNextDecisionAt = state.tick + nextAIDecisionDelay(state, acted);
  }

  // update entities (iterate over snapshot to avoid mutation issues)
  const snapshot = state.entities.slice();
  for (const e of snapshot) {
    if (e.dead) continue;
    switch (e.type) {
      case "troop":
        updateTroop(state, e as Troop, dt);
        break;
      case "tower":
        updateTower(state, e as Tower, dt);
        break;
      case "projectile":
        updateProjectile(state, e as Projectile, dt);
        break;
      case "effect":
        updateEffect(state, e, dt);
        break;
    }
  }

  // remove dead entities
  state.entities = state.entities.filter((e) => !e.dead);

  // float texts
  for (const ft of state.floatTexts) {
    ft.age += dt;
    ft.y += (ft.vy * dt) / 1000;
  }
  state.floatTexts = state.floatTexts.filter((ft) => ft.age < ft.duration);

  // shake decay
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 0.04);

  // match end by timer
  if (state.status === "playing" && state.tick >= state.matchDuration) {
    if (state.crowns.player > state.crowns.enemy) state.status = "won";
    else if (state.crowns.enemy > state.crowns.player) state.status = "lost";
    else state.status = "draw";
  }
}

// ---------- selectors ----------
export function getTower(state: GameState, team: Team, side: "left" | "right" | "center"): Tower | null {
  const t = state.entities.find(
    (e) => e.type === "tower" && e.team === team && (e as Tower).side === side && !e.dead,
  );
  return (t as Tower) ?? null;
}

export function isDoubleElixir(state: GameState): boolean {
  return state.tick >= state.doubleElixirStart;
}

export function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export { CARDS, getCard, KING_TOWER_SIZE, PRINCESS_TOWER_SIZE };
