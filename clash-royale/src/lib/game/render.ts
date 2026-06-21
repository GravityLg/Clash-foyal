import {
  ARENA_H,
  ARENA_W,
  BRIDGES,
  COLORS,
  PLAYER_DEPLOY_Y_MIN,
  RIVER_BOTTOM,
  RIVER_TOP,
  TOWER_POS,
} from "./constants";
import type { Effect, GameState, Projectile, Tower, Troop } from "./types";

export interface HoverInfo {
  x: number;
  y: number;
  valid: boolean;
  isSpell: boolean;
  radius: number;
}

function teamColor(team: "player" | "enemy"): string {
  return team === "player" ? COLORS.player : COLORS.enemy;
}
function teamDark(team: "player" | "enemy"): string {
  return team === "player" ? COLORS.playerDark : COLORS.enemyDark;
}

export function render(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  hover: HoverInfo | null,
): void {
  ctx.save();
  // screen shake
  if (state.shake > 0) {
    const s = state.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }

  drawArena(ctx, state, hover);

  // sort entities by y for a pseudo-depth feel
  const drawables = state.entities
    .filter((e) => e.type === "troop" || e.type === "tower")
    .sort((a, b) => a.y - b.y);

  for (const e of drawables) {
    if (e.type === "troop") drawTroop(ctx, e as Troop);
    else if (e.type === "tower") drawTower(ctx, e as Tower);
  }

  // projectiles
  for (const e of state.entities) {
    if (e.type === "projectile") drawProjectile(ctx, e as Projectile);
  }

  // effects
  for (const e of state.entities) {
    if (e.type === "effect") drawEffect(ctx, e as Effect);
  }

  // hover preview
  if (hover) drawHoverPreview(ctx, hover);

  // float texts
  for (const ft of state.floatTexts) {
    const alpha = 1 - ft.age / ft.duration;
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,0.6)";
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

function drawArena(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  hover: HoverInfo | null,
): void {
  // grass base
  const g = ctx.createLinearGradient(0, 0, 0, ARENA_H);
  g.addColorStop(0, "#3aab53");
  g.addColorStop(0.5, "#34a04c");
  g.addColorStop(1, "#2f9a48");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);

  // checker tiles for texture
  const tile = 40;
  for (let y = 0; y < ARENA_H; y += tile) {
    for (let x = 0; x < ARENA_W; x += tile) {
      if (((x / tile) + (y / tile)) % 2 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.035)";
        ctx.fillRect(x, y, tile, tile);
      }
    }
  }

  // deploy zone highlight when a card is selected
  if (hover) {
    ctx.fillStyle = hover.valid ? "rgba(255,255,255,0.10)" : "rgba(239,68,68,0.10)";
    ctx.fillRect(0, PLAYER_DEPLOY_Y_MIN, ARENA_W, ARENA_H - PLAYER_DEPLOY_Y_MIN - 6);
  }

  // river
  const rg = ctx.createLinearGradient(0, RIVER_TOP, 0, RIVER_BOTTOM);
  rg.addColorStop(0, "#2dd4bf");
  rg.addColorStop(0.5, "#22d3ee");
  rg.addColorStop(1, "#0ea5e9");
  ctx.fillStyle = rg;
  ctx.fillRect(0, RIVER_TOP, ARENA_W, RIVER_BOTTOM - RIVER_TOP);

  // river banks
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.fillRect(0, RIVER_TOP - 3, ARENA_W, 3);
  ctx.fillRect(0, RIVER_BOTTOM, ARENA_W, 3);

  // wavy highlights
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1.5;
  const t = state.tick / 400;
  for (let lane = 0; lane < 2; lane++) {
    ctx.beginPath();
    const baseY = RIVER_TOP + 10 + lane * 18;
    for (let x = 0; x <= ARENA_W; x += 6) {
      const y = baseY + Math.sin(x / 18 + t + lane) * 2.5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // bridges
  for (const b of BRIDGES) {
    ctx.fillStyle = COLORS.bridgeDark;
    ctx.fillRect(b.x - b.halfWidth, RIVER_TOP - 4, b.halfWidth * 2, RIVER_BOTTOM - RIVER_TOP + 8);
    ctx.fillStyle = COLORS.bridge;
    ctx.fillRect(b.x - b.halfWidth + 2, RIVER_TOP - 2, b.halfWidth * 2 - 4, RIVER_BOTTOM - RIVER_TOP + 4);
    // planks
    ctx.strokeStyle = "rgba(0,0,0,0.18)";
    ctx.lineWidth = 1;
    for (let y = RIVER_TOP; y < RIVER_BOTTOM; y += 8) {
      ctx.beginPath();
      ctx.moveTo(b.x - b.halfWidth + 2, y);
      ctx.lineTo(b.x + b.halfWidth - 2, y);
      ctx.stroke();
    }
  }

  // tower foundations
  drawTowerFoundation(ctx, TOWER_POS.enemyKing.x, TOWER_POS.enemyKing.y, 34);
  drawTowerFoundation(ctx, TOWER_POS.enemyLeft.x, TOWER_POS.enemyLeft.y, 28);
  drawTowerFoundation(ctx, TOWER_POS.enemyRight.x, TOWER_POS.enemyRight.y, 28);
  drawTowerFoundation(ctx, TOWER_POS.playerLeft.x, TOWER_POS.playerLeft.y, 28);
  drawTowerFoundation(ctx, TOWER_POS.playerRight.x, TOWER_POS.playerRight.y, 28);
  drawTowerFoundation(ctx, TOWER_POS.playerKing.x, TOWER_POS.playerKing.y, 34);

  // center divider line (subtle)
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, RIVER_CENTER);
  ctx.lineTo(ARENA_W, RIVER_CENTER);
  ctx.stroke();
}

const RIVER_CENTER = (RIVER_TOP + RIVER_BOTTOM) / 2;

function drawTowerFoundation(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTower(ctx: CanvasRenderingContext2D, tower: Tower): void {
  const color = teamColor(tower.team);
  const dark = teamDark(tower.team);
  const r = tower.radius;
  ctx.save();
  ctx.translate(tower.x, tower.y);

  // shadow
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(0, r * 0.7, r * 1.1, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // body (rounded square)
  const flash = tower.hitFlash > 0;
  ctx.fillStyle = flash ? "#ffffff" : dark;
  roundRect(ctx, -r, -r, r * 2, r * 2, 6);
  ctx.fill();
  ctx.fillStyle = flash ? "#ffffff" : color;
  roundRect(ctx, -r + 3, -r + 3, r * 2 - 6, r * 2 - 6, 5);
  ctx.fill();

  // battlements
  ctx.fillStyle = flash ? "#ffffff" : dark;
  const merlW = r * 0.4;
  for (let i = -1; i <= 1; i += 2) {
    ctx.fillRect(i * merlW - merlW / 2, -r - 4, merlW, 6);
  }

  // king crown icon
  if (tower.towerType === "king") {
    ctx.font = `${Math.round(r * 0.9)}px serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("👑", 0, 1);
  } else {
    // cannon dot
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  // dormant indicator for king
  if (tower.towerType === "king" && !tower.activated) {
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#000";
    ctx.font = "8px system-ui";
    ctx.fillText("zzz", 0, r + 10);
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  // HP bar
  drawHpBar(ctx, tower.x, tower.y - r - 9, r * 2, tower.hp / tower.maxHp, tower.team);
}

function drawTroop(ctx: CanvasRenderingContext2D, troop: Troop): void {
  const color = troop.color;
  const ring = teamColor(troop.team);
  const r = troop.radius;
  ctx.save();

  // air units: draw a shadow on the ground below
  if (troop.isAir) {
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(troop.x, troop.y + 10, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(troop.x, troop.y);

  // body shadow
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.ellipse(0, r * 0.7, r, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // team ring
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
  ctx.fill();

  // body
  const flash = troop.hitFlash > 0;
  ctx.fillStyle = flash ? "#ffffff" : color;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // icon
  if (!flash) {
    ctx.font = `${Math.round(r * 1.3)}px serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(troop.icon, 0, 1);
  }

  // deploy timer ring
  if (troop.deployTime > 0 && troop.deployTimeMax > 0) {
    const pct = Math.max(0, 1 - troop.deployTime / troop.deployTimeMax);
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  // HP bar (skip while deploying)
  if (troop.deployTime <= 0) {
    drawHpBar(ctx, troop.x, troop.y - r - 7, r * 2 + 4, troop.hp / troop.maxHp, troop.team);
  }
}

function drawProjectile(ctx: CanvasRenderingContext2D, proj: Projectile): void {
  ctx.save();
  // trail
  ctx.strokeStyle = proj.color;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(proj.x, proj.y, proj.radius + 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = proj.color;
  ctx.beginPath();
  ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEffect(ctx: CanvasRenderingContext2D, e: Effect): void {
  const p = e.age / e.duration;
  ctx.save();
  if (e.effectType === "explosion") {
    const r = e.radius * (0.4 + p * 0.9);
    ctx.globalAlpha = Math.max(0, 1 - p);
    const grad = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
    grad.addColorStop(0, "rgba(255,255,200,0.9)");
    grad.addColorStop(0.4, e.color);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.effectType === "spawn") {
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius * (0.5 + p), 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // death puff
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.fillStyle = "rgba(120,120,120,0.6)";
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius * (0.6 + p * 0.8), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHoverPreview(ctx: CanvasRenderingContext2D, hover: HoverInfo): void {
  ctx.save();
  if (hover.isSpell) {
    ctx.globalAlpha = 0.5;
    const grad = ctx.createRadialGradient(hover.x, hover.y, 0, hover.x, hover.y, hover.radius);
    grad.addColorStop(0, hover.valid ? "rgba(249,115,22,0.6)" : "rgba(239,68,68,0.6)");
    grad.addColorStop(1, "rgba(249,115,22,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(hover.x, hover.y, hover.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = hover.valid ? "#f97316" : "#ef4444";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(hover.x, hover.y, hover.radius, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = hover.valid ? "rgba(255,255,255,0.6)" : "rgba(239,68,68,0.7)";
    ctx.beginPath();
    ctx.arc(hover.x, hover.y, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHpBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  pct: number,
  team: "player" | "enemy",
): void {
  const h = 4;
  const px = x - w / 2;
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(px - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(px, y, w, h);
  ctx.fillStyle = team === "player" ? COLORS.hpPlayer : COLORS.hpEnemy;
  ctx.fillRect(px, y, Math.max(0, w * pct), h);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
