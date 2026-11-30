// Every tuning number and colour in one place. The view is a fixed 1280x720
// logical area; the camera pans over a much larger charted sea, so no rule
// below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 4200, height: 3000 };
export const STEP = 1 / 60;

// Wind: direction the wind blows TOWARD (radians), strength 0..1, slow veer.
export const WIND = {
  startDir: Math.PI * 0.25,
  startStrength: 0.7,
  veerRate: 0.02,
  gustPeriod: 9,
  gustAmp: 0.18,
};

// The player's ship: a crimson-sailed sloop, "The Gull".
export const PLAYER = {
  name: 'The Gull',
  radius: 26,
  hull: 100,
  crewTotal: 12,
  cargoCap: 10,
  baseSpeed: 168,
  turnRate: 1.7,
  reloadBase: 2.4,
  reloadPerGunner: 0.16,
  reloadMin: 0.8,
  ballDamage: 14,
  ballRange: 520,
  ballFlight: 0.95,
  volleyPerGunner: 3,
};

// Enemy kinds: distinct silhouettes, speeds and guns.
export const ENEMY_KINDS = {
  sloop: { name: 'Salt Rat', sails: 1, radius: 22, hull: 42, speed: 150, turnRate: 1.9, reload: 3.4, damage: 7, gold: 30, color: '#5b6770', sail: '#c8c2b4' },
  brig: { name: 'Black Gull', sails: 2, radius: 26, hull: 75, speed: 128, turnRate: 1.5, reload: 3.0, damage: 9, gold: 55, color: '#3d4450', sail: '#3a3f4a' },
  galleon: { name: 'Iron Tide', sails: 3, radius: 32, hull: 130, speed: 96, turnRate: 1.1, reload: 2.6, damage: 12, gold: 110, color: '#4a3226', sail: '#20242c' },
};
export const MAX_ENEMIES = 3;
export const ENEMY_DETECT = 760;
export const ENEMY_PREFERRED_RANGE = 330;

// Islands: ports buy cargo, treasure isles hide gold, rocks are just danger.
export const ISLANDS = [
  { x: 620, y: 520, r: 150, kind: 'port', name: 'Port Rum' },
  { x: 3560, y: 620, r: 170, kind: 'port', name: 'Tortuga Cay' },
  { x: 2100, y: 1480, r: 210, kind: 'treasure', name: "Dead Man's Isle" },
  { x: 900, y: 2350, r: 160, kind: 'treasure', name: 'Goldtooth Rock' },
  { x: 3300, y: 2300, r: 180, kind: 'treasure', name: 'Widow Reef' },
  { x: 1500, y: 900, r: 90, kind: 'rock', name: 'Needle Rock' },
  { x: 2900, y: 1600, r: 100, kind: 'rock', name: 'Widowmaker' },
];
export const PORT_SELL_RADIUS = 260;
export const CARGO_PRICE = 18;
export const TREASURE_GOLD = 60;
export const WIN_GOLD = 600;
export const CHART_GOLD = 25;

// Floating pickups: crates become cargo, chests become gold.
export const PICKUP = { crateInterval: 7, chestInterval: 16, life: 45, radius: 18 };
export const LIVES = 1;

export const PALETTE = {
  seaDeep: '#0a2c46',
  seaMid: '#10486b',
  seaShallow: '#1d6a8a',
  foam: 'rgba(220, 240, 245, 0.55)',
  sand: '#d9bd7a',
  sandDark: '#b99a55',
  palm: '#2e7d4f',
  palmDark: '#1f5c38',
  rock: '#6b6f75',
  rockDark: '#4a4e55',
  playerHull: '#5d2a1e',
  playerDeck: '#8a5a33',
  playerSail: '#c0392b',
  playerSailStripe: '#f2e3c0',
  panel: '#151c26',
  parchment: '#f2e3c0',
  parchmentDark: '#d9c48f',
  ink: '#2b2118',
  gold: '#f2c94c',
  text: '#eef1f5',
  muted: '#9fb2c3',
  hullGood: '#58b368',
  hullBad: '#e5534b',
  arc: '#ffd94d',
  enemyDot: '#ff6b5e',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'salt-and-powder.best';
