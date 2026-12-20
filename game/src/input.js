// Keyboard + mouse input. Arrows/WASD pitch & bank, Shift/Ctrl throttle,
// Space context action (drop / boost), P pause, R restart, H help, M mute.
export const keys = {};
export const mouse = { x: 0.5, y: 0.5, down: false, seen: false };
let pressedQueue = [];

export function initInput(canvas, onPress) {
  addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys[e.code]) pressedQueue.push(e.code);
    keys[e.code] = true;
    onPress && onPress(e.code);
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width; mouse.y = (e.clientY - r.top) / r.height; mouse.seen = true;
  });
  canvas.addEventListener('pointerdown', e => { mouse.down = true; mouse.seen = true; });
  addEventListener('pointerup', () => { mouse.down = false; });
}
export const wasPressed = code => { const i = pressedQueue.indexOf(code); if (i >= 0) { pressedQueue.splice(i, 1); return true; } return false; };
export const clearPressed = () => { pressedQueue = []; };

// Current control axes; mouse steering blends in when enabled and the pointer has moved.
export function readControls(mouseSteer) {
  let pitch = 0, bank = 0, throttleDelta = 0;
  if (keys.ArrowUp || keys.KeyW) pitch += 1;
  if (keys.ArrowDown || keys.KeyS) pitch -= 1;
  if (keys.ArrowLeft || keys.KeyA) bank -= 1;
  if (keys.ArrowRight || keys.KeyD) bank += 1;
  if (keys.ShiftLeft || keys.ShiftRight) throttleDelta += 0.85;
  if (keys.ControlLeft || keys.ControlRight) throttleDelta -= 0.85;
  if (mouseSteer && mouse.seen && pitch === 0 && bank === 0) {
    bank = Math.max(-1, Math.min(1, (mouse.x - 0.5) * 2.6));
    pitch = Math.max(-1, Math.min(1, (0.46 - mouse.y) * 2.6));
    if (Math.abs(bank) < 0.07) bank = 0;
    if (Math.abs(pitch) < 0.07) pitch = 0;
  }
  return { pitch, bank, throttleDelta, boost: !!keys.Space, drop: !!keys.Space };
}
