// Cannonballs and their arcs. A ball flies a fixed time toward a target
// point and falls in a parabola: its height peaks mid-flight, its shadow
// stays on the water, and the arc the player aims with is the same curve
// drawn as dots. Nothing here draws; render.js paints what this returns.
import { PLAYER } from './config.js';

export const BALL_GRAVITY_PEAK = 46;

export function createBalls() {
  const balls = [];
  return {
    balls,
    fire(fromX, fromY, targetX, targetY, flight, damage, owner, spread) {
      const dx = targetX - fromX;
      const dy = targetY - fromY;
      const dist = Math.hypot(dx, dy) || 1;
      const jitter = spread || 0;
      const tx = targetX + (Math.random() - 0.5) * jitter;
      const ty = targetY + (Math.random() - 0.5) * jitter;
      balls.push({
        x: fromX, y: fromY, z: 0,
        sx: fromX, sy: fromY, tx, ty,
        t: 0, flight, damage, owner,
        dist,
      });
    },
    // Advance every ball; returns the ones that landed this step.
    step(dt) {
      const landed = [];
      for (let i = balls.length - 1; i >= 0; i -= 1) {
        const b = balls[i];
        b.t += dt / b.flight;
        if (b.t >= 1) {
          b.x = b.tx;
          b.y = b.ty;
          b.z = 0;
          landed.push(b);
          balls.splice(i, 1);
          continue;
        }
        b.x = b.sx + (b.tx - b.sx) * b.t;
        b.y = b.sy + (b.ty - b.sy) * b.t;
        b.z = 4 * BALL_GRAVITY_PEAK * b.t * (1 - b.t);
      }
      return landed;
    },
    clear() {
      balls.length = 0;
    },
  };
}

// The arc a ball would fly from (fromX, fromY) to (toX, toY): sample points
// along the flight with their heights, for the aim preview on the water.
export function arcPoints(fromX, fromY, toX, toY, samples) {
  const points = [];
  const n = samples || 16;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    points.push({
      x: fromX + (toX - fromX) * t,
      y: fromY + (toY - fromY) * t,
      z: 4 * BALL_GRAVITY_PEAK * t * (1 - t),
    });
  }
  return points;
}

// How long a ball needs to cross a distance, so near shots arc fast and
// long shots hang in the air.
export function flightFor(dist) {
  return Math.max(0.45, Math.min(1.4, (dist / PLAYER.ballRange) * PLAYER.ballFlight + 0.3));
}
