// The game's rules and state, with no drawing and no browser in it: the
// player's ship and its crew, the wind, enemy ships and their AI, islands,
// ports, treasure, floating pickups and cannon fire. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns, except the short-lived lists it reuses.
import {
  CARGO_PRICE, CHART_GOLD, ENEMY_DETECT, ENEMY_KINDS, ENEMY_PREFERRED_RANGE,
  FIELD, ISLANDS, MAX_ENEMIES, PICKUP, PLAYER, PORT_SELL_RADIUS,
  TREASURE_GOLD, WIN_GOLD, WORLD,
} from './config.js';
import { createWind } from './wind.js';
import { createBalls, flightFor } from './combat.js';

export const EVENT_HIT = 1;
export const EVENT_SINK = 2;
export const EVENT_PICKUP = 4;
export const EVENT_SELL = 8;
export const EVENT_CHART = 16;
export const EVENT_OVER = 32;
export const EVENT_WIN = 64;
export const EVENT_TREASURE = 128;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function distTo(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function createWorld(random) {
  const wind = createWind(random);
  const balls = createBalls(random);
  const splashes = [];
  const trail = [];
  let trailTimer = 0;

  const player = {
    x: 0, y: 0, heading: -Math.PI / 2, speed: 0, sailLevel: 2,
    hull: PLAYER.hull, crew: { sails: 6, guns: 4, lookout: 2 },
    cargo: 0, gold: 0, score: 0, reload: 0, sunk: 0,
    hitFlash: 0, islandCooldown: 0, alive: true,
  };
  const enemies = [];
  const islands = ISLANDS.map((isle) => ({ ...isle, charted: false, treasureTaken: false }));
  const pickups = [];
  const state = {
    player, enemies, islands, pickups, splashes, trail,
    wind: wind.state, balls: balls.balls,
    elapsed: 0, message: '', messageTimer: 0,
    crateTimer: PICKUP.crateInterval, chestTimer: PICKUP.chestInterval,
    spawnTimer: 2, over: false, won: false, seed: 0,
  };

  function say(text) {
    state.message = text;
    state.messageTimer = 4;
  }

  function waterAt(x, y) {
    for (const isle of islands) {
      if (distTo(x, y, isle.x, isle.y) < isle.r + 30) return false;
    }
    return x > 40 && x < WORLD.width - 40 && y > 40 && y < WORLD.height - 40;
  }

  function spawnEnemy() {
    const kinds = ['sloop', 'sloop', 'brig', 'brig', 'galleon'];
    const kind = kinds[Math.floor(random() * kinds.length)];
    const def = ENEMY_KINDS[kind];
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 20; tries += 1) {
      const angle = random() * Math.PI * 2;
      const d = 900 + random() * 500;
      x = clamp(player.x + Math.cos(angle) * d, 80, WORLD.width - 80);
      y = clamp(player.y + Math.sin(angle) * d, 80, WORLD.height - 80);
      if (waterAt(x, y) && distTo(x, y, player.x, player.y) > 800) break;
    }
    enemies.push({
      kind, def, x, y,
      heading: random() * Math.PI * 2, speed: 0,
      hull: def.hull, reload: 1 + random() * 2,
      mode: 'patrol', wx: x, wy: y, flash: 0, wake: 0,
    });
  }

  function spawnPickup(kind) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 20; tries += 1) {
      x = 120 + random() * (WORLD.width - 240);
      y = 120 + random() * (WORLD.height - 240);
      if (waterAt(x, y) && distTo(x, y, player.x, player.y) > 300) break;
    }
    pickups.push({ kind, x, y, life: PICKUP.life, bob: random() * Math.PI * 2 });
  }

  function reset(seed) {
    state.seed = seed || 1;
    wind.state.dir = Math.PI * 0.25;
    wind.state.strength = 0.7;
    wind.state.time = 0;
    player.x = WORLD.width / 2;
    player.y = WORLD.height - 420;
    player.heading = -Math.PI / 2;
    player.speed = 0;
    player.sailLevel = 2;
    player.hull = PLAYER.hull;
    player.crew = { sails: 6, guns: 4, lookout: 2 };
    player.cargo = 0;
    player.gold = 0;
    player.score = 0;
    player.reload = 0;
    player.sunk = 0;
    player.hitFlash = 0;
    player.islandCooldown = 0;
    player.alive = true;
    enemies.length = 0;
    pickups.length = 0;
    splashes.length = 0;
    trail.length = 0;
    balls.clear();
    for (const isle of islands) {
      isle.charted = false;
      isle.treasureTaken = false;
    }
    state.elapsed = 0;
    state.message = '';
    state.messageTimer = 0;
    state.crateTimer = PICKUP.crateInterval;
    state.chestTimer = PICKUP.chestInterval;
    state.spawnTimer = 1.5;
    state.over = false;
    state.won = false;
    spawnEnemy();
    spawnEnemy();
  }

  function shiftCrew(post) {
    const crew = player.crew;
    const posts = ['sails', 'guns', 'lookout'];
    if (!posts.includes(post)) return;
    // Take one hand from the fullest other post (never below 1) and move it.
    let from = null;
    for (const p of posts) {
      if (p !== post && crew[p] > 1 && (from === null || crew[p] > crew[from])) from = p;
    }
    if (from === null || crew[post] >= PLAYER.crewTotal - 2) return;
    crew[from] -= 1;
    crew[post] += 1;
  }

  function firePlayer(aimX, aimY) {
    if (player.reload > 0 || !player.alive) return;
    const dist = distTo(player.x, player.y, aimX, aimY);
    if (dist > PLAYER.ballRange || dist < 40) return;
    const guns = player.crew.guns;
    const count = 1 + Math.floor(guns / PLAYER.volleyPerGunner);
    const side = Math.sign(angleDiff(Math.atan2(aimY - player.y, aimX - player.x), player.heading)) || 1;
    const mx = player.x + Math.cos(player.heading + side * Math.PI / 2) * 18;
    const my = player.y + Math.sin(player.heading + side * Math.PI / 2) * 18;
    for (let i = 0; i < count; i += 1) {
      balls.fire(mx, my, aimX, aimY, flightFor(dist), PLAYER.ballDamage, 'player', 46);
    }
    player.reload = Math.max(
      PLAYER.reloadMin,
      PLAYER.reloadBase - PLAYER.reloadPerGunner * guns,
    );
  }

  function fireEnemy(enemy) {
    const aimX = player.x + Math.cos(player.heading) * player.speed * 0.5;
    const aimY = player.y + Math.sin(player.heading) * player.speed * 0.5;
    const dist = distTo(enemy.x, enemy.y, aimX, aimY);
    const count = enemy.kind === 'galleon' ? 4 : enemy.kind === 'brig' ? 3 : 2;
    for (let i = 0; i < count; i += 1) {
      balls.fire(enemy.x, enemy.y, aimX, aimY, flightFor(dist), enemy.def.damage, 'enemy', 90);
    }
    enemy.reload = enemy.def.reload * (0.9 + random() * 0.3);
  }

  function steerShip(ship, wantHeading, turnRate, dt) {
    const diff = angleDiff(wantHeading, ship.heading);
    const turn = clamp(diff, -turnRate * dt, turnRate * dt);
    ship.heading += turn;
  }

  function stepEnemy(enemy, dt) {
    const def = enemy.def;
    const dPlayer = distTo(enemy.x, enemy.y, player.x, player.y);
    const seen = player.alive && dPlayer < ENEMY_DETECT;
    if (enemy.mode === 'patrol' && seen) enemy.mode = 'chase';
    if (enemy.mode !== 'patrol' && !seen) enemy.mode = 'patrol';

    let wantHeading = enemy.heading;
    let wantSpeed = def.speed * 0.4;
    if (enemy.mode === 'patrol') {
      if (distTo(enemy.x, enemy.y, enemy.wx, enemy.wy) < 120) {
        let nx = enemy.x;
        let ny = enemy.y;
        for (let tries = 0; tries < 12; tries += 1) {
          nx = clamp(enemy.x + (random() - 0.5) * 1200, 100, WORLD.width - 100);
          ny = clamp(enemy.y + (random() - 0.5) * 1200, 100, WORLD.height - 100);
          if (waterAt(nx, ny)) break;
        }
        enemy.wx = nx;
        enemy.wy = ny;
      }
      wantHeading = Math.atan2(enemy.wy - enemy.y, enemy.wx - enemy.x);
      wantSpeed = def.speed * 0.45;
    } else {
      // Chase until in range, then hold a broadside off the player's beam.
      const toPlayer = Math.atan2(player.y - enemy.y, player.x - enemy.x);
      if (dPlayer > ENEMY_PREFERRED_RANGE + 60) {
        wantHeading = toPlayer;
        wantSpeed = def.speed;
      } else if (dPlayer < ENEMY_PREFERRED_RANGE - 60) {
        wantHeading = toPlayer + Math.PI;
        wantSpeed = def.speed * 0.7;
      } else {
        wantHeading = toPlayer + Math.PI / 2;
        wantSpeed = def.speed * 0.8;
      }
      enemy.reload -= dt;
      const broadside = Math.abs(angleDiff(toPlayer, enemy.heading));
      if (enemy.reload <= 0 && dPlayer < 560 && broadside > 0.6 && broadside < 2.6) {
        fireEnemy(enemy);
      }
    }
    const factor = wind.factorFor(enemy.heading);
    steerShip(enemy, wantHeading, def.turnRate, dt);
    const target = wantSpeed * (0.35 + 0.65 * factor);
    enemy.speed += clamp(target - enemy.speed, -90 * dt, 60 * dt);
    enemy.x += Math.cos(enemy.heading) * enemy.speed * dt;
    enemy.y += Math.sin(enemy.heading) * enemy.speed * dt;
    enemy.x = clamp(enemy.x, 50, WORLD.width - 50);
    enemy.y = clamp(enemy.y, 50, WORLD.height - 50);
    if (enemy.flash > 0) enemy.flash -= dt;
    // Keep out of the islands.
    for (const isle of islands) {
      const d = distTo(enemy.x, enemy.y, isle.x, isle.y);
      const min = isle.r + def.radius * 0.6;
      if (d < min && d > 0.01) {
        enemy.x = isle.x + ((enemy.x - isle.x) / d) * min;
        enemy.y = isle.y + ((enemy.y - isle.y) / d) * min;
        enemy.speed *= 0.6;
      }
    }
  }

  function step(dt, cmd) {
    let events = 0;
    if (state.over || state.won) return events;
    state.elapsed += dt;
    wind.step(dt);
    if (state.messageTimer > 0) state.messageTimer -= dt;

    // --- crew orders ---
    if (cmd && cmd.shiftCrew) shiftCrew(cmd.shiftCrew);

    // --- the player's ship ---
    const crew = player.crew;
    const sailShare = crew.sails / 6;
    const loadFactor = 1 - player.cargo * 0.04;
    const turnRate = PLAYER.turnRate * clamp(player.speed / 70, 0.3, 1) * (0.8 + 0.2 * sailShare) * (1 - player.cargo * 0.015);
    if (cmd && cmd.turn) player.heading += cmd.turn * turnRate * dt;
    if (cmd && typeof cmd.sail === 'number') player.sailLevel = clamp(cmd.sail, 0, 3);
    const windFactor = wind.factorFor(player.heading);
    const targetSpeed = PLAYER.baseSpeed * (player.sailLevel / 3) * windFactor * loadFactor * (0.75 + 0.25 * sailShare);
    player.speed += clamp(targetSpeed - player.speed, -110 * dt, 70 * dt);
    player.x += Math.cos(player.heading) * player.speed * dt;
    player.y += Math.sin(player.heading) * player.speed * dt;
    player.x = clamp(player.x, 40, WORLD.width - 40);
    player.y = clamp(player.y, 40, WORLD.height - 40);
    if (player.reload > 0) player.reload -= dt;
    if (player.hitFlash > 0) player.hitFlash -= dt;
    if (player.islandCooldown > 0) player.islandCooldown -= dt;
    if (cmd && cmd.fire && cmd.aimX !== undefined) firePlayer(cmd.aimX, cmd.aimY);

    // Wake trail: a breadcrumb every tenth of a second while moving.
    trailTimer += dt;
    if (trailTimer > 0.12 && player.speed > 20) {
      trailTimer = 0;
      trail.push({ x: player.x, y: player.y, t: 0 });
      if (trail.length > 26) trail.shift();
    }
    for (const drop of trail) drop.t += dt;

    // Islands: collision, charting, treasure, ports.
    for (const isle of islands) {
      const d = distTo(player.x, player.y, isle.x, isle.y);
      const min = isle.r + PLAYER.radius * 0.6;
      if (d < min && d > 0.01) {
        player.x = isle.x + ((player.x - isle.x) / d) * min;
        player.y = isle.y + ((player.y - isle.y) / d) * min;
        player.speed *= 0.5;
        if (player.islandCooldown <= 0) {
          player.hull -= 3;
          player.islandCooldown = 1;
          events |= EVENT_HIT;
          say('Rocks! Hull scraped on the reef.');
        }
      }
      if (!isle.charted && d < isle.r + 130) {
        isle.charted = true;
        player.gold += CHART_GOLD;
        player.score += CHART_GOLD;
        events |= EVENT_CHART;
        say(`Charted ${isle.name}! +${CHART_GOLD} gold.`);
      }
      if (isle.kind === 'treasure' && !isle.treasureTaken && d < isle.r + 50) {
        isle.treasureTaken = true;
        player.gold += TREASURE_GOLD;
        player.score += TREASURE_GOLD;
        events |= EVENT_TREASURE;
        say(`Buried treasure on ${isle.name}! +${TREASURE_GOLD} gold.`);
      }
      if (isle.kind === 'port' && d < PORT_SELL_RADIUS) {
        if (player.hull < PLAYER.hull) player.hull = Math.min(PLAYER.hull, player.hull + 2 * dt);
        if (cmd && cmd.sell && player.cargo > 0) {
          const pay = player.cargo * CARGO_PRICE;
          player.gold += pay;
          player.score += pay;
          say(`Sold ${player.cargo} cargo at ${isle.name} for ${pay} gold.`);
          player.cargo = 0;
          events |= EVENT_SELL;
        }
      }
    }

    // --- pickups ---
    state.crateTimer -= dt;
    if (state.crateTimer <= 0) {
      spawnPickup('crate');
      state.crateTimer = PICKUP.crateInterval + random() * 4;
    }
    state.chestTimer -= dt;
    if (state.chestTimer <= 0) {
      spawnPickup('chest');
      state.chestTimer = PICKUP.chestInterval + random() * 6;
    }
    for (let i = pickups.length - 1; i >= 0; i -= 1) {
      const p = pickups[i];
      p.life -= dt;
      p.bob += dt * 2;
      if (p.life <= 0) {
        pickups.splice(i, 1);
        continue;
      }
      if (distTo(player.x, player.y, p.x, p.y) < PLAYER.radius + PICKUP.radius) {
        if (p.kind === 'crate') {
          if (player.cargo < PLAYER.cargoCap) {
            player.cargo += 1;
            say('Hauled a crate aboard. Cargo slows the ship — sell it at a port.');
          } else {
            player.gold += 5;
            player.score += 5;
            say('Hold full — sold the crate on the spot for 5 gold.');
          }
        } else {
          player.gold += 25;
          player.score += 25;
          say('A floating chest! +25 gold.');
        }
        events |= EVENT_PICKUP;
        pickups.splice(i, 1);
      }
    }

    // --- enemies ---
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && enemies.length < MAX_ENEMIES) {
      spawnEnemy();
      state.spawnTimer = 14 + random() * 10;
    }
    for (let i = enemies.length - 1; i >= 0; i -= 1) {
      const enemy = enemies[i];
      stepEnemy(enemy, dt);
      // Keep enemies off each other.
      for (let j = i + 1; j < enemies.length; j += 1) {
        const other = enemies[j];
        const d = distTo(enemy.x, enemy.y, other.x, other.y);
        const min = enemy.def.radius + other.def.radius + 10;
        if (d < min && d > 0.01) {
          const push = (min - d) / 2;
          const nx = (other.x - enemy.x) / d;
          const ny = (other.y - enemy.y) / d;
          enemy.x -= nx * push;
          enemy.y -= ny * push;
          other.x += nx * push;
          other.y += ny * push;
        }
      }
      if (enemy.hull <= 0) {
        player.gold += enemy.def.gold;
        player.score += enemy.def.gold + 40;
        player.sunk += 1;
        events |= EVENT_SINK;
        say(`Sank the ${enemy.def.name}! +${enemy.def.gold} gold.`);
        spawnPickup('crate');
        if (random() < 0.5) spawnPickup('crate');
        enemies.splice(i, 1);
      }
    }

    // --- cannonballs ---
    const landed = balls.step(dt);
    for (const ball of landed) {
      splashes.push({ x: ball.x, y: ball.y, t: 0 });
      if (splashes.length > 40) splashes.shift();
      if (ball.owner === 'player') {
        for (const enemy of enemies) {
          if (distTo(ball.x, ball.y, enemy.x, enemy.y) < enemy.def.radius + 14) {
            enemy.hull -= ball.damage;
            enemy.flash = 0.25;
            break;
          }
        }
      } else if (player.alive && distTo(ball.x, ball.y, player.x, player.y) < PLAYER.radius + 8) {
        player.hull -= ball.damage;
        player.hitFlash = 0.3;
        events |= EVENT_HIT;
      }
    }
    for (let i = splashes.length - 1; i >= 0; i -= 1) {
      splashes[i].t += dt;
      if (splashes[i].t > 0.9) splashes.splice(i, 1);
    }

    // --- endings ---
    if (player.hull <= 0) {
      player.hull = 0;
      player.alive = false;
      state.over = true;
      events |= EVENT_OVER;
    } else if (player.gold >= WIN_GOLD) {
      state.won = true;
      events |= EVENT_WIN;
    }
    return events;
  }

  reset(1);
  return { state, reset, step, wind };
}
