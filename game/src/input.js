// Keyboard (arrows + WASD) and on-screen touch buttons, both feeding the same
// control state: steer -1..1, throttle 0..1, brake, and the one-shot actions.

export function makeInput() {
  const input = {
    steer: 0,
    throttle: 0,
    brake: false,
    /** Set for one frame when the player presses Enter / Space / tap-to-start. */
    startPressed: false,
    /** Set for one frame when the player presses R (restart) or M (mute). */
    restartPressed: false,
    mutePressed: false,
    /** True once a touch is seen: the touch buttons only appear then. */
    touchSeen: false,
    keys: new Set(),
  };

  const LEFT = ['ArrowLeft', 'KeyA'];
  const RIGHT = ['ArrowRight', 'KeyD'];
  const UP = ['ArrowUp', 'KeyW'];
  const DOWN = ['ArrowDown', 'KeyS'];

  function recompute() {
    const k = input.keys;
    const left = LEFT.some((c) => k.has(c)) || input.touchLeft;
    const right = RIGHT.some((c) => k.has(c)) || input.touchRight;
    const up = UP.some((c) => k.has(c)) || input.touchGas;
    const down = DOWN.some((c) => k.has(c)) || input.touchBrake;
    input.steer = (right ? 1 : 0) - (left ? 1 : 0);
    input.throttle = up ? 1 : 0;
    input.brake = down;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'Enter' || event.code === 'Space') input.startPressed = true;
    if (event.code === 'KeyR') input.restartPressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
    input.keys.add(event.code);
    recompute();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
    recompute();
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    recompute();
  });
  window.addEventListener('touchstart', () => { input.touchSeen = true; }, { passive: true });

  /** Bind one on-screen button (by element id) to a touch control flag. */
  input.bindTouch = function bindTouch(id, flag) {
    const el = document.getElementById(id);
    if (!el) return;
    const on = (event) => {
      event.preventDefault();
      input.touchSeen = true;
      input[flag] = true;
      recompute();
    };
    const off = (event) => {
      event.preventDefault();
      input[flag] = false;
      recompute();
    };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('pointercancel', off);
  };

  /** One-shot flags are consumed by the game loop each frame. */
  input.consume = function consume() {
    const out = {
      startPressed: input.startPressed,
      restartPressed: input.restartPressed,
      mutePressed: input.mutePressed,
    };
    input.startPressed = false;
    input.restartPressed = false;
    input.mutePressed = false;
    return out;
  };

  return input;
}
