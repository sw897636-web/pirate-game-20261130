// The screenshot scenes behind ?shot=start|play|battle|end. Each one plays
// the real rules forward from a fresh world for a fixed stretch, steered by
// a simple autopilot (sail at the nearest enemy, fire when in range), so the
// frame is what a short game really looks like and the same seed always gives
// the same frame. The returned aim is the autopilot's last aim point, so the
// cannon arc draws on the water in the shot.
import { FIELD, PLAYER, STEP, WORLD } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 9;
const PLAY_SECONDS = 30;
const BATTLE_SECONDS = 90;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function nearestEnemy(state) {
  let best = null;
  let bestD = Infinity;
  for (const enemy of state.enemies) {
    const d = Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = enemy;
    }
  }
  return { enemy: best, dist: bestD };
}

function nearestIsle(state) {
  let best = null;
  let bestD = Infinity;
  for (const isle of state.islands) {
    if (isle.charted) continue;
    const d = Math.hypot(isle.x - state.player.x, isle.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = isle;
    }
  }
  return { isle: best, dist: bestD };
}

// Steer at a point, full sail, and fire at the enemy when the guns bear.
function autopilot(state, aggressive) {
  const player = state.player;
  const { enemy, dist } = nearestEnemy(state);
  let tx = player.x;
  let ty = player.y - 400;
  if (enemy !== null) {
    tx = enemy.x;
    ty = enemy.y;
  } else {
    const { isle } = nearestIsle(state);
    if (isle !== null) {
      tx = isle.x;
      ty = isle.y;
    }
  }
  const want = Math.atan2(ty - player.y, tx - player.x);
  const diff = angleDiff(want, player.heading);
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const cmd = { turn, sail: 3, fire: false, aimX: tx, aimY: ty };
  if (enemy !== null && dist < PLAYER.ballRange - 20) {
    // Lead the target a little: aim where it will be when the balls land.
    const flight = 0.8;
    cmd.aimX = enemy.x + Math.cos(enemy.heading) * enemy.speed * flight;
    cmd.aimY = enemy.y + Math.sin(enemy.heading) * enemy.speed * flight;
    cmd.fire = aggressive || dist < 420;
  }
  return cmd;
}

// A careless autopilot for the end scene: it sails on, never fires, and lets
// the enemy ships do their work.
function doomedPilot(state) {
  const player = state.player;
  const { enemy } = nearestEnemy(state);
  let want = player.heading + 0.4;
  if (enemy !== null) want = Math.atan2(enemy.y - player.y, enemy.x - player.x);
  const diff = angleDiff(want, player.heading);
  return { turn: diff > 0.1 ? 1 : diff < -0.1 ? -1 : 0, sail: 1, fire: false };
}

export function stageShot(name, world) {
  const state = world.state;
  world.reset(name === 'battle' ? 11 : name === 'end' ? 13 : 7);
  if (name !== 'play' && name !== 'battle' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(state, false));
    }
    const { enemy } = nearestEnemy(state);
    const aim = enemy !== null
      ? { x: enemy.x, y: enemy.y }
      : { x: state.player.x + 300, y: state.player.y - 200 };
    return { screen: SCREEN_TITLE, best: 0, aim };
  }
  if (name === 'end') {
    // Sail well first, so the game-over panel has a voyage behind it, then
    // turn careless and let the enemy ships do their work.
    for (let i = 0; i < 25 / STEP; i += 1) world.step(STEP, autopilot(state, true));
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, doomedPilot(state)) & EVENT_OVER) break;
      if (state.player.hull <= 0) break;
    }
    if (!state.over) {
      state.player.hull = 1;
      for (let i = 0; i < 120 / STEP && !state.over; i += 1) {
        world.step(STEP, doomedPilot(state));
      }
    }
    return { screen: SCREEN_OVER, best: state.player.score, aim: null };
  }
  const limit = name === 'battle' ? BATTLE_SECONDS : PLAY_SECONDS;
  let aim = null;
  for (let i = 0; i < limit / STEP; i += 1) {
    const cmd = autopilot(state, name === 'battle');
    aim = { x: cmd.aimX, y: cmd.aimY };
    world.step(STEP, cmd);
    if (state.over || state.won) break;
    // The battle shot wants a broadside in progress: an enemy close by and
    // balls already in the air.
    if (name === 'battle') {
      const { dist } = nearestEnemy(state);
      if (i > 20 / STEP && dist < 380 && state.balls.length > 0) break;
    }
  }
  const over = state.player.hull <= 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.player.score, aim };
}
