// The heads-up display: the gold and hull bar up top, the crew and cargo
// panel down the left, the wind compass, the chart (minimap) up right, the
// toast messages, and the title, pause, game-over and victory panels. All
// canvas text; the world itself is drawn by render.js.
import { CARGO_PRICE, FIELD, FONT, ISLANDS, PALETTE, PLAYER, PORT_SELL_RADIUS, WIN_GOLD, WORLD } from './config.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const PANEL_W = 252;

export function createHud(canvas) {
  const context = canvas.getContext('2d');
  const fonts = new Map();
  function font(size, bold) {
    const key = `${bold ? 'b' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }
  function text(value, x, y, size, color, align, baseline, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }
  function panel(x, y, w, h, fill) {
    context.fillStyle = fill || PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, w, h, 10);
    context.fill();
    context.strokeStyle = 'rgba(242, 227, 192, 0.25)';
    context.lineWidth = 1.5;
    context.stroke();
  }
  function bar(x, y, w, h, frac, good, bad) {
    context.fillStyle = 'rgba(0, 0, 0, 0.55)';
    context.beginPath();
    context.roundRect(x, y, w, h, 4);
    context.fill();
    context.fillStyle = frac > 0.4 ? good : bad;
    context.beginPath();
    context.roundRect(x, y, Math.max(4, w * Math.max(0, frac)), h, 4);
    context.fill();
  }

  function drawTopBar(state, wind) {
    const player = state.player;
    panel(16, 14, 430, 54, PALETTE.panel);
    text(`GOLD  ${player.gold}`, 32, 40, 24, PALETTE.gold, 'left', 'middle', true);
    text(`SCORE ${player.score}`, 190, 40, 20, PALETTE.text, 'left', 'middle', true);
    text('HULL', 300, 32, 13, PALETTE.muted, 'left', 'middle', true);
    bar(300, 40, 116, 12, player.hull / PLAYER.hull, PALETTE.hullGood, PALETTE.hullBad);
    // Wind, right beside the bar: an arrow and a compass point.
    const wx = 400;
    text('WIND', wx + 4, 32, 13, PALETTE.muted, 'left', 'middle', true);
    context.save();
    context.translate(wx + 14, 48);
    context.rotate(wind.dir);
    context.fillStyle = PALETTE.arc;
    context.beginPath();
    context.moveTo(12, 0);
    context.lineTo(-8, -6);
    context.lineTo(-8, 6);
    context.closePath();
    context.fill();
    context.restore();
    text(wind.compass, wx + 30, 52, 14, PALETTE.text, 'left', 'middle', true);
  }

  function drawCrewPanel(state, wind) {
    const player = state.player;
    const crew = player.crew;
    const x = 16;
    const y = 84;
    const h = 218;
    panel(x, y, PANEL_W, h);
    text('CREW & CARGO', x + 16, y + 26, 15, PALETTE.parchment, 'left', 'middle', true);
    const rows = [
      { label: 'Sails', key: 'sails', hint: '[1]', note: 'speed & turning' },
      { label: 'Guns', key: 'guns', hint: '[2]', note: 'reload & volley' },
      { label: 'Lookout', key: 'lookout', hint: '[3]', note: 'spots far sails' },
    ];
    rows.forEach((row, i) => {
      const ry = y + 52 + i * 30;
      text(row.label, x + 16, ry, 16, PALETTE.text, 'left', 'middle', true);
      text(row.hint, x + 82, ry, 13, PALETTE.muted, 'left', 'middle');
      for (let p = 0; p < PLAYER.crewTotal; p += 1) {
        context.fillStyle = p < crew[row.key] ? PALETTE.gold : 'rgba(255,255,255,0.14)';
        context.beginPath();
        context.arc(x + 118 + p * 10.5, ry, 4, 0, Math.PI * 2);
        context.fill();
      }
      text(row.note, x + 16, ry + 15, 11, PALETTE.muted, 'left', 'middle');
    });
    const cy = y + 150;
    text(`CARGO  ${player.cargo}/${PLAYER.cargoCap}`, x + 16, cy, 16, PALETTE.text, 'left', 'middle', true);
    bar(x + 16, cy + 10, PANEL_W - 32, 10, player.cargo / PLAYER.cargoCap, '#c98a3d', '#c98a3d');
    const nearPort = state.islands.some(
      (isle) => isle.kind === 'port' && Math.hypot(player.x - isle.x, player.y - isle.y) < PORT_SELL_RADIUS,
    );
    if (player.cargo > 0 && nearPort) {
      text(`Press E: sell ${player.cargo} for ${player.cargo * CARGO_PRICE} gold`, x + 16, cy + 38, 13, PALETTE.gold, 'left', 'middle', true);
    } else if (player.cargo > 0) {
      text('Heavy hold: slower ship. Sell at a port.', x + 16, cy + 38, 12, PALETTE.muted, 'left', 'middle');
    } else {
      text('Empty hold — grab crates, sell at a port.', x + 16, cy + 38, 12, PALETTE.muted, 'left', 'middle');
    }
    const wy = y + h - 8;
    text(`Wind ${wind.strength.toFixed(1)} · ${wind.forecast}`, x + 16, wy, 12, PALETTE.muted, 'left', 'middle');
  }

  function drawChart(state) {
    const w = 210;
    const h = 150;
    const x = FIELD.width - w - 16;
    const y = 14;
    panel(x, y, w, h);
    text('CHART', x + 12, y + 20, 13, PALETTE.parchment, 'left', 'middle', true);
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    const ox = x;
    const oy = y;
    context.save();
    context.beginPath();
    context.rect(x + 6, y + 30, w - 12, h - 36);
    context.clip();
    for (const isle of state.islands) {
      context.fillStyle = isle.charted ? PALETTE.sand : 'rgba(217, 189, 122, 0.35)';
      context.beginPath();
      context.arc(ox + 6 + isle.x * sx, oy + 30 + isle.y * sy, Math.max(3, isle.r * sx), 0, Math.PI * 2);
      context.fill();
      if (isle.kind === 'port') {
        context.fillStyle = PALETTE.gold;
        context.beginPath();
        context.arc(ox + 6 + isle.x * sx, oy + 30 + isle.y * sy, 2.5, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Enemy sails on the horizon, in red — only the ones the lookout sees.
    const sight = 500 + state.player.crew.lookout * 130;
    for (const enemy of state.enemies) {
      if (Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y) > sight) continue;
      context.fillStyle = PALETTE.enemyDot;
      context.beginPath();
      context.arc(ox + 6 + enemy.x * sx, oy + 30 + enemy.y * sy, 3.5, 0, Math.PI * 2);
      context.fill();
    }
    // The player's ship, white with a wake.
    context.fillStyle = '#ffffff';
    context.save();
    context.translate(ox + 6 + state.player.x * sx, oy + 30 + state.player.y * sy);
    context.rotate(state.player.heading);
    context.beginPath();
    context.moveTo(7, 0);
    context.lineTo(-5, -4);
    context.lineTo(-5, 4);
    context.closePath();
    context.fill();
    context.restore();
    // The wind arrow, bottom right of the chart.
    context.save();
    context.translate(x + w - 26, y + h - 22);
    context.rotate(state.wind.dir);
    context.fillStyle = PALETTE.arc;
    context.beginPath();
    context.moveTo(11, 0);
    context.lineTo(-7, -5);
    context.lineTo(-7, 5);
    context.closePath();
    context.fill();
    context.restore();
    context.restore();
  }

  function drawToast(state) {
    if (state.messageTimer <= 0 || !state.message) return;
    const alpha = Math.min(1, state.messageTimer);
    context.save();
    context.globalAlpha = alpha;
    panel(FIELD.width / 2 - 260, FIELD.height - 64, 520, 38);
    text(state.message, FIELD.width / 2, FIELD.height - 45, 16, PALETTE.parchment, 'center', 'middle');
    context.restore();
  }

  function drawHints(screen, state) {
    if (screen !== 'play') return;
    const player = state.player;
    const reloadFrac = 1 - player.reload / 2.4;
    text('A/D steer · W/S sails · Mouse aims the guns · Click fires', FIELD.width / 2, FIELD.height - 78, 14, 'rgba(238,241,245,0.6)', 'center', 'middle');
    // Reload gauge under the ship, clear of her name.
    const cam = state.cam;
    if (cam) {
      const sx = (player.x - cam.x) * cam.scale;
      const sy = (player.y - cam.y) * cam.scale;
      context.fillStyle = 'rgba(0,0,0,0.5)';
      context.beginPath();
      context.roundRect(sx - 26, sy + 62, 52, 6, 3);
      context.fill();
      context.fillStyle = reloadFrac >= 1 ? PALETTE.arc : 'rgba(255,217,77,0.55)';
      context.beginPath();
      context.roundRect(sx - 26, sy + 62, 52 * Math.max(0, Math.min(1, reloadFrac)), 6, 3);
      context.fill();
    }
  }

  function drawScreenPanel(title, lines, prompt, accent) {
    const w = 640;
    const h = 150 + lines.length * 32;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    panel(x, y, w, h, 'rgba(16, 22, 30, 0.92)');
    context.strokeStyle = accent || PALETTE.gold;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x + 8, y + 8, w - 16, h - 16, 8);
    context.stroke();
    text(title, FIELD.width / 2, y + 66, 46, accent || PALETTE.gold, 'center', 'middle', true);
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 116 + i * 32, 18, PALETTE.text, 'center', 'middle');
    });
    text(prompt, FIELD.width / 2, y + h - 34, 18, PALETTE.gold, 'center', 'middle');
  }

  function draw(state, screen, best, windView) {
    const wind = windView;
    // HUD is drawn in the logical 1280x720 space.
    const scale = canvas.width / FIELD.width;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    if (screen === SCREEN_TITLE) {
      drawScreenPanel('SALT & POWDER', [
        'A pirate game of wind, cargo and cannon fire.',
        'Sail with the wind, not against it. Cargo pays — but it slows you.',
        'Sink rivals, chart the isles, and retire with 600 gold.',
        '',
        'A/D steer · W/S sails · Mouse aims the guns · Click fires',
        '1/2/3 move crew: sails, guns, lookout · E sells cargo at a port',
      ], 'Press Space or click to set sail', PALETTE.gold);
      return;
    }
    drawTopBar(state, wind);
    drawCrewPanel(state, wind);
    drawChart(state);
    drawToast(state);
    drawHints(screen, state);
    if (screen === SCREEN_PAUSED) {
      drawScreenPanel('BECALMED', ['The sea waits for you.'], 'Press P to sail on');
    } else if (screen === SCREEN_OVER) {
      drawScreenPanel('SUNK', [
        `Score ${state.player.score} · Gold ${state.player.gold} · Ships sunk ${state.player.sunk}`,
        `Best score ${best}`,
        'The sea keeps what it takes.',
      ], 'Press Space to sail again', PALETTE.hullBad);
    } else if (screen === SCREEN_WIN) {
      drawScreenPanel('A PIRATE LEGEND', [
        `You retire with ${state.player.gold} gold — ${WIN_GOLD} was the mark.`,
        `Score ${state.player.score} · Ships sunk ${state.player.sunk}`,
        'Songs will be sung in every port from here to Tortuga.',
      ], 'Press Space to sail again', PALETTE.gold);
    }
  }

  return { draw };
}
