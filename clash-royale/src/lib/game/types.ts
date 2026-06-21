// Core type definitions for the Clash Royale-style game

export type Team = "player" | "enemy";

export type CardId =
  | "knight"
  | "archers"
  | "giant"
  | "goblins"
  | "musketeer"
  | "minipekka"
  | "minions"
  | "fireball";

export type CardType = "troop" | "spell";

export type GameStatus = "menu" | "playing" | "won" | "lost" | "draw";

export type EntityType = "troop" | "tower" | "projectile" | "effect";

export interface BaseEntity {
  id: number;
  type: EntityType;
  team: Team;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  dead: boolean;
}

export interface Troop extends BaseEntity {
  type: "troop";
  cardId: CardId;
  damage: number;
  attackSpeed: number; // ms between attacks
  attackRange: number; // units
  aggroRange: number; // units - detection range
  moveSpeed: number; // units per second
  isAir: boolean;
  targetsAir: boolean;
  targetsBuildingsOnly: boolean;
  splashRadius: number; // 0 = single target
  projectileSpeed: number; // 0 = melee (instant on hit)
  projectileColor: string;
  attackCooldown: number; // ms remaining until next attack
  deployTime: number; // ms remaining until active
  deployTimeMax: number; // original deploy time (for render ring)
  targetId: number | null;
  color: string;
  icon: string;
  // pathing state for ground troops crossing the river
  crossingState: "none" | "approach" | "cross";
  facing: number; // radians, for rendering
  hitFlash: number; // ms remaining of white hit flash
}

export interface Tower extends BaseEntity {
  type: "tower";
  towerType: "king" | "princess";
  damage: number;
  attackSpeed: number; // ms between attacks
  attackRange: number;
  attackCooldown: number;
  targetId: number | null;
  activated: boolean; // king towers start dormant
  targetsAir: boolean;
  hitFlash: number;
  side: "left" | "right" | "center";
}

export interface Projectile extends BaseEntity {
  type: "projectile";
  damage: number;
  targetId: number;
  speed: number; // units per second
  splashRadius: number;
  color: string;
  sourceCardId: CardId;
  isAir: boolean; // whether it can hit air targets
}

export interface Effect extends BaseEntity {
  type: "effect";
  effectType: "explosion" | "spawn" | "death";
  age: number; // ms elapsed
  duration: number; // ms total
  color: string;
  radius: number;
}

export type Entity = Troop | Tower | Projectile | Effect;

export interface CardDef {
  id: CardId;
  name: string;
  cost: number;
  type: CardType;
  count: number; // number of units deployed
  spread: number; // spread radius for multi-unit deploys
  // troop stats (per unit)
  hp: number;
  damage: number;
  attackSpeed: number;
  attackRange: number;
  aggroRange: number;
  moveSpeed: number;
  radius: number;
  isAir: boolean;
  targetsAir: boolean;
  targetsBuildingsOnly: boolean;
  splashRadius: number;
  projectileSpeed: number;
  projectileColor: string;
  deployTime: number;
  color: string;
  icon: string;
  rarity: "common" | "rare" | "epic";
  description: string;
  // spell stats
  spellRadius: number;
  spellDamage: number;
}

export interface GameState {
  status: GameStatus;
  tick: number; // ms elapsed in match
  matchDuration: number; // ms total
  doubleElixirStart: number; // ms when double elixir begins
  elixir: { player: number; enemy: number };
  entities: Entity[];
  nextId: number;
  // player deck state
  playerDeck: CardId[];
  playerHand: CardId[];
  playerQueue: CardId[];
  // enemy deck state
  enemyDeck: CardId[];
  enemyHand: CardId[];
  enemyQueue: CardId[];
  // ui selection
  selectedHandIndex: number | null;
  crowns: { player: number; enemy: number };
  // ai
  aiNextDecisionAt: number;
  lastDeploy: { player: number; enemy: number };
  // result tracking
  damageDealt: { player: number; enemy: number };
  // event log for floating text
  floatTexts: FloatText[];
  shake: number;
}

export interface FloatText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  duration: number;
  vy: number;
}
