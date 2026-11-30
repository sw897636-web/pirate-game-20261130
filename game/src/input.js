// Keyboard and pointer input. Held keys steer and set the sails; one-shot
// presses (start, pause, fire, sell, crew orders) are queued as bit flags
// and taken once by the loop, so a press between two frames is never lost
// and never counted twice. The mouse aims the cannons: its screen position
// converts to a chart position through the camera the loop supplies.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FIRE = 4;
export const ACTION_SELL = 8;
export const ACTION_MUTE = 16;
export const ACTION_CREW_SAILS = 32;
export const ACTION_CREW_GUNS = 64;
export const ACTION_CREW_LOOKOUT = 128;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SAIL_UP = new Set(['ArrowUp', 'KeyW']);
const SAIL_DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let left = false;
  let right = false;
  let sailUp = false;
  let sailDown = false;
  let actions = 0;
  let mouseX = 640;
  let mouseY = 360;
  let mouseDown = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SAIL_UP.has(event.code)) sailUp = true;
    else if (SAIL_DOWN.has(event.code)) sailDown = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_FIRE;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyE') {
      if (!event.repeat) actions |= ACTION_SELL;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) actions |= ACTION_CREW_SAILS;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) actions |= ACTION_CREW_GUNS;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) actions |= ACTION_CREW_LOOKOUT;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SAIL_UP.has(event.code)) sailUp = false;
    else if (SAIL_DOWN.has(event.code)) sailDown = false;
  });
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    sailUp = false;
    sailDown = false;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseDown = true;
    actions |= ACTION_CONFIRM | ACTION_FIRE;
  });
  window.addEventListener('pointerup', () => {
    mouseDown = false;
  });

  return {
    turn() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    sailDelta() {
      return (sailUp ? 1 : 0) - (sailDown ? 1 : 0);
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    mouseDownNow() {
      return mouseDown;
    },
    // The mouse aim in chart (world) coordinates, through the camera.
    aimWorld(camera) {
      return {
        x: camera.x + mouseX / camera.scale,
        y: camera.y + mouseY / camera.scale,
      };
    },
    mouseScreen() {
      return { x: mouseX, y: mouseY };
    },
  };
}
