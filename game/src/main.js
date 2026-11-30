// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer and HUD paint what is there. The game moves between five screens:
// title, play, paused, game over and victory.
//
// ?seed=N fixes the sea. ?shot=start|play|battle|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, PLAYER, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_SELL, EVENT_CHART, EVENT_SINK, EVENT_TREASURE, EVENT_WIN } from './world.js';
import {
  ACTION_CONFIRM, ACTION_CREW_GUNS, ACTION_CREW_LOOKOUT, ACTION_CREW_SAILS,
  ACTION_FIRE, ACTION_MUTE, ACTION_PAUSE, ACTION_SELL, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const hud = createHud(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function windView() {
  const w = world.wind;
  return {
    dir: w.state.dir,
    strength: w.state.strength,
    compass: w.compassPoint(w.state.dir),
    forecast: w.compassPoint(w.state.forecastDir),
  };
}

function runShot(name) {
  const scene = stageShot(name, world);
  const cam = renderer.cameraFor(world.state.player);
  world.state.cam = cam;
  let painted = 0;
  function paint() {
    const time = 12 + painted * 0.05;
    renderer.draw(world.state, scene.screen, scene.best, cam, time, scene.aim, scene.aim !== null && name !== 'start');
    hud.draw(world.state, scene.screen, scene.best, windView());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let prevSailDelta = 0;
  let sailLevel = 2;
  let elapsed = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset(Math.floor(Math.random() * 4294967296));
    sailLevel = 2;
    prevSailDelta = 0;
    screen = SCREEN_PLAY;
    announce('Sailing. Mind the wind, mind the cargo, mind the horizon.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.player.score > best) {
      best = world.state.player.score;
      saveBest(best);
    }
    announce(won
      ? `A pirate legend. ${world.state.player.gold} gold. Score ${world.state.player.score}.`
      : `Sunk. Score ${world.state.player.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.toggleMute();
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? 'Becalmed. Paused.' : 'Sailing on.');
    }
  }

  function playStep(dt) {
    // Sails change on the press, not while the key is held.
    const sailDelta = input.sailDelta();
    if (sailDelta !== 0 && prevSailDelta === 0) {
      sailLevel = Math.max(0, Math.min(3, sailLevel + sailDelta));
    }
    prevSailDelta = sailDelta;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.toggleMute();
    const aim = input.aimWorld(renderer.cameraFor(world.state.player));
    const cmd = {
      turn: input.turn(),
      sail: sailLevel,
      fire: (actions & ACTION_FIRE) !== 0 || input.mouseDownNow(),
      aimX: aim.x,
      aimY: aim.y,
      sell: (actions & ACTION_SELL) !== 0,
      shiftCrew: (actions & ACTION_CREW_SAILS) !== 0 ? 'sails'
        : (actions & ACTION_CREW_GUNS) !== 0 ? 'guns'
        : (actions & ACTION_CREW_LOOKOUT) !== 0 ? 'lookout' : null,
    };
    const wasReloading = world.state.player.reload > 0;
    const events = world.step(dt, cmd);
    const player = world.state.player;
    if (cmd.fire && !wasReloading && player.reload > 0) audio.boom();
    if (events & EVENT_HIT) audio.thud();
    if (events & EVENT_SINK) audio.boom();
    if (events & (EVENT_PICKUP | EVENT_SELL | EVENT_CHART | EVENT_TREASURE)) audio.coin();
    if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_WIN) endGame(true);
    return { aim, firing: cmd.fire };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    elapsed += dt;
    handleActions();
    let aim = null;
    let firing = false;
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { turn: 0, sail: 2, fire: false });
    } else if (screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        const out = playStep(STEP);
        aim = out.aim;
        firing = out.firing;
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    const cam = renderer.cameraFor(world.state.player);
    world.state.cam = cam;
    audio.ambience(dt, world.state.player.speed);
    renderer.draw(world.state, screen, best, cam, elapsed, aim, screen === SCREEN_PLAY && firing);
    hud.draw(world.state, screen, best, windView());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Becalmed. Paused.');
    }
  });

  announce('Salt and Powder. Press Space or click to set sail.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
