// Arena and gameplay constants

export const ARENA_W = 360;
export const ARENA_H = 660;

// River
export const RIVER_TOP = 312;
export const RIVER_BOTTOM = 360;
export const RIVER_CENTER = (RIVER_TOP + RIVER_BOTTOM) / 2;

// Bridges (x = center, halfWidth = half width)
export interface Bridge {
  x: number;
  halfWidth: number;
}
export const BRIDGES: Bridge[] = [
  { x: 96, halfWidth: 20 },
  { x: 264, halfWidth: 20 },
];

// Tower positions
export const TOWER_POS = {
  enemyKing: { x: 180, y: 54 },
  enemyLeft: { x: 60, y: 146 },
  enemyRight: { x: 300, y: 146 },
  playerLeft: { x: 60, y: 514 },
  playerRight: { x: 300, y: 514 },
  playerKing: { x: 180, y: 606 },
} as const;

export const KING_TOWER_SIZE = 46;
export const PRINCESS_TOWER_SIZE = 38;

// Tower stats
export const TOWER_STATS = {
  king: {
    hp: 1600,
    damage: 90,
    attackSpeed: 1000,
    attackRange: 60,
    radius: 26,
    targetsAir: true,
  },
  princess: {
    hp: 900,
    damage: 70,
    attackSpeed: 800,
    attackRange: 75,
    radius: 22,
    targetsAir: true,
  },
} as const;

// Elixir
export const MAX_ELIXIR = 10;
export const START_ELIXIR = 5;
export const ELIXIR_REGEN_MS = 2800; // ms per 1 elixir (normal)
export const ELIXIR_REGEN_DOUBLE_MS = 1400; // double elixir

// Match timing
export const MATCH_DURATION_MS = 180_000; // 3 minutes
export const DOUBLE_ELIXIR_START_MS = 120_000; // last 60s double elixir
export const OVERTIME_MS = 60_000;

// Deploy zones
// Player can deploy on own half (below river) - y > RIVER_BOTTOM
// Once an enemy princess tower is destroyed, player can deploy further up on that side.
export const PLAYER_DEPLOY_Y_MIN = RIVER_BOTTOM + 6;

// Colors
export const COLORS = {
  player: "#3b82f6", // blue
  playerDark: "#1d4ed8",
  enemy: "#ef4444", // red
  enemyDark: "#b91c1c",
  grass1: "#4ade80",
  grass2: "#22c55e",
  grassDark: "#16a34a",
  river: "#38bdf8",
  riverDark: "#0ea5e9",
  bridge: "#a16207",
  bridgeDark: "#78350f",
  elixir: "#a855f7",
  elixirGlow: "#c084fc",
  hpPlayer: "#22c55e",
  hpEnemy: "#ef4444",
  white: "#ffffff",
  gold: "#fbbf24",
};
