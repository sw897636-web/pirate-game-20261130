// The wind: a direction (radians, the way the wind blows TOWARD), a strength
// 0..1, a slow veer and gusts that breathe in and out. Sailing with the wind
// is fast, beating into it is slow: the factor comes from the angle between
// the ship's heading and the wind.
import { WIND } from './config.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createWind(random) {
  const state = {
    dir: WIND.startDir + (random() - 0.5) * 0.6,
    strength: WIND.startStrength,
    time: 0,
    // A lookout's forecast: the wind's direction a little while from now.
    forecastDir: WIND.startDir,
  };

  function step(dt) {
    state.time += dt;
    state.dir += WIND.veerRate * dt;
    const gust = Math.sin((state.time / WIND.gustPeriod) * Math.PI * 2) * WIND.gustAmp;
    state.strength = Math.max(0.25, Math.min(1, WIND.startStrength + gust));
    state.forecastDir = state.dir + WIND.veerRate * 20;
  }

  // 1.0 running before the wind, ~0.55 on a beam reach, ~0.12 in irons.
  function factorFor(heading) {
    const diff = Math.abs(angleDiff(heading, state.dir));
    const base = 0.55 + 0.45 * Math.cos(diff);
    return Math.max(0.12, base) * (0.55 + 0.45 * state.strength);
  }

  function compassPoint(dir) {
    const points = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
    const index = Math.round(dir / (Math.PI / 4)) % 8;
    return points[(index + 8) % 8];
  }

  return { state, step, factorFor, compassPoint };
}
