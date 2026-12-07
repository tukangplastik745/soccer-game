// Keyboard and mouse input for Derbi Kampung. One object owns every key and
// pointer state; the game reads it each step and never touches the DOM events
// itself. Keys: WASD/arrows move, SPACE pass (hold to charge a shot), SHIFT
// sprint, X tackle, C switch player, P pause, M mute, ENTER start/rematch.

export const KEY = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  pass: ['Space'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  tackle: ['KeyX'],
  switch: ['KeyC'],
  pause: ['KeyP'],
  mute: ['KeyM'],
  start: ['Enter'],
};

/** Build a fresh input state and wire it to the window. */
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    /** Seconds SPACE has been held, for the shot-charge meter. */
    passHeld: 0,
    /** The last pointer position in canvas (logical) coordinates. */
    pointer: { x: 0, y: 0 },
    /** True for one step after a click. */
    clicked: false,
    /** True for one step after a key is pressed (edge, not held). */
    pressed: new Set(),
    _listeners: [],
  };

  function onKeyDown(event) {
    if (event.repeat) return;
    input.keys.add(event.code);
    input.pressed.add(event.code);
    if (KEY.pass.includes(event.code)) event.preventDefault();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  }
  function onKeyUp(event) {
    input.keys.delete(event.code);
  }
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const offsetX = (rect.width - 1280 * scale) / 2;
    const offsetY = (rect.height - 720 * scale) / 2;
    return {
      x: (event.clientX - rect.left - offsetX) / scale,
      y: (event.clientY - rect.top - offsetY) / scale,
    };
  }
  function onPointerMove(event) {
    input.pointer = toLogical(event);
  }
  function onPointerDown(event) {
    input.pointer = toLogical(event);
    input.clicked = true;
    event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  input._listeners = [
    ['keydown', onKeyDown, window],
    ['keyup', onKeyUp, window],
    ['pointermove', onPointerMove, canvas],
    ['pointerdown', onPointerDown, canvas],
  ];
  return input;
}

/** True while any of the codes in `group` is held. */
export function held(input, group) {
  return group.some((code) => input.keys.has(code));
}

/** True on the step a key in `group` was first pressed. */
export function justPressed(input, group) {
  return group.some((code) => input.pressed.has(code));
}

/** The movement vector from the held movement keys, normalised. */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (held(input, KEY.left)) x -= 1;
  if (held(input, KEY.right)) x += 1;
  if (held(input, KEY.up)) y -= 1;
  if (held(input, KEY.down)) y += 1;
  if (x !== 0 && y !== 0) {
    const len = Math.hypot(x, y);
    x /= len;
    y /= len;
  }
  return { x, y };
}

/** Clear the one-step edges at the end of each simulation step. */
export function endStep(input) {
  input.pressed.clear();
  input.clicked = false;
}
