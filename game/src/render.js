// Drawing only: the world's state and the camera in, pixels out. The sea,
// the islands, the ships and the cannon arcs are all drawn from code — no
// image files. The 1280x720 view is a window onto the chart; the camera
// follows the player's ship. Text that holds a number is rebuilt only when
// the number changes, so a frame allocates nothing.
import { FIELD, FONT, PALETTE, PLAYER, WORLD } from './config.js';
import { ENEMY_KINDS } from './config.js';
import { arcPoints } from './combat.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

// A deterministic hash so wave crests and palms sit in the same place.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let cssW = 1280;
  let cssH = 720;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    cssW = window.innerWidth;
    cssH = window.innerHeight;
    canvas.width = Math.round(cssW * ratio);
    canvas.height = Math.round(cssH * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function cameraFor(player) {
    const scale = view.scale;
    const vw = canvas.width / scale;
    const vh = canvas.height / scale;
    return {
      x: Math.max(0, Math.min(WORLD.width - vw, player.x - vw / 2)),
      y: Math.max(0, Math.min(WORLD.height - vh, player.y - vh / 2)),
      scale,
      vw,
      vh,
    };
  }

  function drawSea(cam, time) {
    const grad = context.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, PALETTE.seaDeep);
    grad.addColorStop(0.55, PALETTE.seaMid);
    grad.addColorStop(1, PALETTE.seaDeep);
    context.fillStyle = grad;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Wave crests: short strokes drifting with the swell.
    context.strokeStyle = 'rgba(190, 225, 240, 0.22)';
    context.lineWidth = 2;
    const stepX = 130;
    const stepY = 100;
    const x0 = Math.floor(cam.x / stepX) * stepX;
    const y0 = Math.floor(cam.y / stepY) * stepY;
    for (let gx = x0; gx < cam.x + cam.vw + stepX; gx += stepX) {
      for (let gy = y0; gy < cam.y + cam.vh + stepY; gy += stepY) {
        const h = hash(gx * 0.37 + gy * 0.73);
        const len = 26 + h * 30;
        const wob = Math.sin(time * 0.9 + h * 12) * 8;
        const wx = gx + h * 90;
        const wy = gy + hash(gy * 1.3 + gx) * 70;
        context.beginPath();
        context.moveTo(wx - len / 2, wy + wob);
        context.quadraticCurveTo(wx, wy + wob - 7, wx + len / 2, wy + wob);
        context.stroke();
      }
    }
  }

  function drawIsland(isle, time) {
    // Shallow ring, then sand, then green heart.
    context.fillStyle = 'rgba(29, 106, 138, 0.4)';
    context.beginPath();
    context.arc(isle.x, isle.y, isle.r + 26, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sand;
    context.beginPath();
    context.arc(isle.x, isle.y, isle.r, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sandDark;
    context.beginPath();
    context.arc(isle.x, isle.y, isle.r - 8, 0, Math.PI * 2);
    context.fill();
    if (isle.kind === 'rock') {
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.arc(isle.x - isle.r * 0.25, isle.y - isle.r * 0.1, isle.r * 0.55, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.rockDark;
      context.beginPath();
      context.arc(isle.x + isle.r * 0.3, isle.y + isle.r * 0.25, isle.r * 0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#7d838c';
      context.beginPath();
      context.arc(isle.x + isle.r * 0.1, isle.y - isle.r * 0.4, isle.r * 0.3, 0, Math.PI * 2);
      context.fill();
      return;
    }
    // Green interior with a wobbling edge.
    context.fillStyle = PALETTE.palm;
    context.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.35) {
      const rr = isle.r * 0.62 * (1 + 0.12 * Math.sin(a * 3 + isle.x));
      const px = isle.x + Math.cos(a) * rr;
      const py = isle.y + Math.sin(a) * rr;
      if (a === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    // Palms: trunk plus a star of fronds.
    const palms = isle.kind === 'port' ? 3 : 5;
    for (let i = 0; i < palms; i += 1) {
      const h = hash(isle.x + i * 17.3);
      const px = isle.x + (h - 0.5) * isle.r * 1.1;
      const py = isle.y + (hash(isle.y + i * 29.1) - 0.5) * isle.r * 1.1;
      context.strokeStyle = '#6b4a26';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(px, py);
      context.lineTo(px + 3, py - 12);
      context.stroke();
      context.strokeStyle = PALETTE.palmDark;
      context.lineWidth = 2.5;
      for (let f = 0; f < 5; f += 1) {
        const fa = (f / 5) * Math.PI * 2 + h;
        context.beginPath();
        context.moveTo(px + 3, py - 12);
        context.quadraticCurveTo(
          px + 3 + Math.cos(fa) * 9, py - 12 + Math.sin(fa) * 9 - 3,
          px + 3 + Math.cos(fa) * 14, py - 12 + Math.sin(fa) * 14 + 2,
        );
        context.stroke();
      }
    }
    if (isle.kind === 'port') {
      // A little dock town: houses, a jetty and a flag.
      context.fillStyle = '#8a5a33';
      context.fillRect(isle.x - 34, isle.y - 6, 68, 10);
      context.fillStyle = PALETTE.parchment;
      for (let i = 0; i < 3; i += 1) {
        const hx = isle.x - 52 + i * 36;
        context.fillRect(hx, isle.y - 26, 26, 20);
        context.fillStyle = '#a34d3d';
        context.beginPath();
        context.moveTo(hx - 2, isle.y - 26);
        context.lineTo(hx + 13, isle.y - 38);
        context.lineTo(hx + 28, isle.y - 26);
        context.closePath();
        context.fill();
        context.fillStyle = PALETTE.parchment;
      }
      context.strokeStyle = '#2b2118';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(isle.x, isle.y - 38);
      context.lineTo(isle.x, isle.y - 62);
      context.stroke();
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.moveTo(isle.x, isle.y - 62);
      context.lineTo(isle.x + 16, isle.y - 56);
      context.lineTo(isle.x, isle.y - 50);
      context.closePath();
      context.fill();
    }
    // A gold glint marks an unlooted treasure isle.
    if (isle.kind === 'treasure' && !isle.treasureTaken) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 3);
      context.fillStyle = `rgba(242, 201, 76, ${pulse})`;
      context.beginPath();
      context.arc(isle.x, isle.y, 10, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#7a5b12';
      context.font = `bold 13px ${FONT}`;
      context.textAlign = 'center';
      context.fillText('X', isle.x, isle.y + 5);
    }
    // Name on the chart.
    context.font = `bold 15px ${FONT}`;
    context.textAlign = 'center';
    context.fillStyle = 'rgba(242, 227, 192, 0.9)';
    context.fillText(isle.name, isle.x, isle.y + isle.r + 20);
  }

  function drawPickup(p) {
    const bob = Math.sin(p.bob) * 3;
    if (p.kind === 'crate') {
      context.fillStyle = '#8a5a33';
      context.fillRect(p.x - 11, p.y - 11 + bob, 22, 22);
      context.strokeStyle = '#5d3a1e';
      context.lineWidth = 2;
      context.strokeRect(p.x - 11, p.y - 11 + bob, 22, 22);
      context.beginPath();
      context.moveTo(p.x - 11, p.y - 11 + bob);
      context.lineTo(p.x + 11, p.y + 11 + bob);
      context.moveTo(p.x + 11, p.y - 11 + bob);
      context.lineTo(p.x - 11, p.y + 11 + bob);
      context.stroke();
    } else {
      context.fillStyle = PALETTE.gold;
      context.fillRect(p.x - 12, p.y - 9 + bob, 24, 18);
      context.fillStyle = '#7a5b12';
      context.fillRect(p.x - 2, p.y - 9 + bob, 4, 18);
      context.fillStyle = '#fff2b0';
      context.beginPath();
      context.arc(p.x, p.y + bob, 3, 0, Math.PI * 2);
      context.fill();
    }
    // A faint ring so a pickup reads at a glance.
    context.strokeStyle = 'rgba(242, 201, 76, 0.5)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(p.x, p.y + bob, 20 + Math.sin(p.bob * 0.5) * 2, 0, Math.PI * 2);
    context.stroke();
  }

  function drawShip(x, y, heading, radius, hullColor, deckColor, sailColor, sailStripe, masts, sailFull, flash, time, name) {
    context.save();
    context.translate(x, y);
    context.rotate(heading);
    const len = radius * 2.5;
    const wid = radius * 1.15;
    // Soft shadow on the water.
    context.fillStyle = 'rgba(0, 0, 0, 0.25)';
    context.beginPath();
    context.ellipse(3, 4, len / 2 + 4, wid / 2 + 4, 0, 0, Math.PI * 2);
    context.fill();
    // Hull: pointed bow, rounded stern.
    context.fillStyle = flash > 0 ? '#f2f2f2' : hullColor;
    context.beginPath();
    context.moveTo(len / 2, 0);
    context.quadraticCurveTo(len / 2 - 6, -wid / 2, 0, -wid / 2);
    context.lineTo(-len / 2 + 8, -wid / 2);
    context.quadraticCurveTo(-len / 2, 0, -len / 2 + 8, wid / 2);
    context.lineTo(0, wid / 2);
    context.quadraticCurveTo(len / 2 - 6, wid / 2, len / 2, 0);
    context.closePath();
    context.fill();
    // Deck.
    context.fillStyle = deckColor;
    context.beginPath();
    context.ellipse(0, 0, len / 2 - 7, wid / 2 - 5, 0, 0, Math.PI * 2);
    context.fill();
    // Bowsprit.
    context.strokeStyle = deckColor;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(len / 2 - 2, 0);
    context.lineTo(len / 2 + 14, 0);
    context.stroke();
    // Masts and billowing sails, seen from above.
    const billow = 0.85 + 0.15 * Math.sin(time * 2.2 + x * 0.01);
    for (let m = 0; m < masts; m += 1) {
      const mx = len * 0.28 - m * (len * 0.28);
      const sailW = wid * (0.95 + 0.12 * sailFull) * billow;
      context.fillStyle = sailColor;
      context.beginPath();
      context.moveTo(mx - 7, -sailW / 2);
      context.quadraticCurveTo(mx + 10, -sailW / 2 - 6, mx + 7, -sailW / 2 + 4);
      context.lineTo(mx + 7, sailW / 2 - 4);
      context.quadraticCurveTo(mx + 10, sailW / 2 + 6, mx - 7, sailW / 2);
      context.quadraticCurveTo(mx - 16, 0, mx - 7, -sailW / 2);
      context.closePath();
      context.fill();
      if (sailStripe) {
        context.fillStyle = sailStripe;
        context.fillRect(mx - 2, -sailW / 2 + 3, 4, sailW - 6);
      }
      context.strokeStyle = '#2b2118';
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(mx - 10, 0);
      context.lineTo(mx + 10, 0);
      context.stroke();
    }
    // Stern flag.
    context.strokeStyle = '#2b2118';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-len / 2 + 4, 0);
    context.lineTo(-len / 2 - 8, 0);
    context.stroke();
    context.fillStyle = sailColor;
    context.beginPath();
    context.moveTo(-len / 2 - 8, 0);
    context.lineTo(-len / 2 - 20, -5);
    context.lineTo(-len / 2 - 20, 5);
    context.closePath();
    context.fill();
    context.restore();
    if (name) {
      context.font = `bold 13px ${FONT}`;
      context.textAlign = 'center';
      context.lineWidth = 3;
      context.strokeStyle = 'rgba(6, 18, 30, 0.9)';
      context.strokeText(name, x, y + radius + 22);
      context.fillStyle = 'rgba(238, 241, 245, 0.9)';
      context.fillText(name, x, y + radius + 22);
    }
  }

  function drawBalls(balls) {
    for (const b of balls) {
      // Shadow on the water, then the ball itself, lifted by its height.
      context.fillStyle = 'rgba(0, 0, 0, 0.35)';
      context.beginPath();
      context.ellipse(b.x, b.y, 7, 4, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#1c1c1c';
      context.beginPath();
      context.arc(b.x, b.y - b.z, 5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#5a5a5a';
      context.beginPath();
      context.arc(b.x - 1.5, b.y - b.z - 1.5, 1.8, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawSplashes(splashes) {
    for (const s of splashes) {
      const p = s.t / 0.9;
      context.strokeStyle = `rgba(220, 240, 245, ${0.7 * (1 - p)})`;
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(s.x, s.y, 4 + p * 26, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.arc(s.x, s.y, 2 + p * 14, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawAimArc(state, aim) {
    const player = state.player;
    if (!aim || !player.alive) return;
    const dist = Math.hypot(aim.x - player.x, aim.y - player.y);
    if (dist > PLAYER.ballRange || dist < 40) {
      // Out of range: a red ring at the aim point says so.
      context.strokeStyle = 'rgba(229, 83, 75, 0.8)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(aim.x, aim.y, 16, 0, Math.PI * 2);
      context.stroke();
      return;
    }
    // Range ring around the ship, faint.
    context.strokeStyle = 'rgba(255, 217, 77, 0.18)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(player.x, player.y, PLAYER.ballRange, 0, Math.PI * 2);
    context.stroke();
    // The dotted arc itself, rising then falling onto the water.
    const side = Math.sign(
      Math.atan2(aim.y - player.y, aim.x - player.x) - player.heading,
    ) || 1;
    const mx = player.x + Math.cos(player.heading + side * Math.PI / 2) * 18;
    const my = player.y + Math.sin(player.heading + side * Math.PI / 2) * 18;
    const points = arcPoints(mx, my, aim.x, aim.y, 18);
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      const alpha = 0.35 + 0.55 * (1 - Math.abs(p.z / 46 - 0.5));
      context.fillStyle = `rgba(255, 217, 77, ${alpha})`;
      context.beginPath();
      context.arc(p.x, p.y - p.z * 0.6, i % 3 === 0 ? 4 : 2.5, 0, Math.PI * 2);
      context.fill();
    }
    // Target ring on the water.
    context.strokeStyle = PALETTE.arc;
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(aim.x, aim.y, 14, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(aim.x - 20, aim.y);
    context.lineTo(aim.x - 8, aim.y);
    context.moveTo(aim.x + 8, aim.y);
    context.lineTo(aim.x + 20, aim.y);
    context.moveTo(aim.x, aim.y - 20);
    context.lineTo(aim.x, aim.y - 8);
    context.moveTo(aim.x, aim.y + 8);
    context.lineTo(aim.x, aim.y + 20);
    context.stroke();
  }

  function drawWake(state) {
    for (const drop of state.trail) {
      const age = drop.t / 3;
      if (age >= 1) continue;
      context.fillStyle = `rgba(220, 240, 245, ${0.4 * (1 - age)})`;
      context.beginPath();
      context.arc(drop.x, drop.y, 3 + age * 9, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawWorld(state, cam, time, aim, showArc) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    drawSea(cam, time);
    context.setTransform(cam.scale, 0, 0, cam.scale, -cam.x * cam.scale, -cam.y * cam.scale);
    for (const isle of state.islands) drawIsland(isle, time);
    for (const p of state.pickups) drawPickup(p);
    drawWake(state);
    // Enemy ships first, the player on top.
    for (const enemy of state.enemies) {
      const def = enemy.def;
      drawShip(
        enemy.x, enemy.y, enemy.heading, def.radius, def.color, '#2c313a',
        def.sail, null, def.sails, 0.7, enemy.flash, time, def.name,
      );
      // Hull bar above a hurt enemy.
      if (enemy.hull < def.hull) {
        const w = 54;
        context.fillStyle = 'rgba(0,0,0,0.5)';
        context.fillRect(enemy.x - w / 2, enemy.y - def.radius - 26, w, 6);
        context.fillStyle = enemy.hull / def.hull > 0.4 ? PALETTE.hullGood : PALETTE.hullBad;
        context.fillRect(enemy.x - w / 2, enemy.y - def.radius - 26, w * (enemy.hull / def.hull), 6);
      }
    }
    const player = state.player;
    if (player.alive) {
      drawShip(
        player.x, player.y, player.heading, PLAYER.radius,
        PALETTE.playerHull, PALETTE.playerDeck, PALETTE.playerSail,
        PALETTE.playerSailStripe, 2, player.sailLevel / 3,
        player.hitFlash, time, PLAYER.name,
      );
      // Smoke when the hull is failing.
      if (player.hull < 35) {
        for (let i = 0; i < 3; i += 1) {
          const ph = time * 1.4 + i * 2.1;
          context.fillStyle = `rgba(90, 90, 90, ${0.35 - (ph % 1) * 0.25})`;
          context.beginPath();
          context.arc(
            player.x - Math.cos(player.heading) * 20 + Math.sin(ph) * 8,
            player.y - Math.sin(player.heading) * 20 - (ph % 1) * 26,
            6 + (ph % 1) * 9, 0, Math.PI * 2,
          );
          context.fill();
        }
      }
    }
    drawBalls(state.balls);
    drawSplashes(state.splashes);
    if (showArc) drawAimArc(state, aim);
    context.setTransform(1, 0, 0, 1, 0, 0);
  }

  function draw(state, screen, best, cam, time, aim, showArc) {
    drawWorld(state, cam, time, aim, showArc);
    void screen;
    void best;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, cameraFor, view };
}
