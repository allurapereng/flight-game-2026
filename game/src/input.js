// Island Courier input: keyboard for flying, mouse for menus and the
// throttle slider. Edge-triggered actions (pause, restart, mute) are
// consumed once by the main loop via pressed().
import { throttleHit, throttleValueAt } from './hud.js';

export function createInput(canvas, callbacks) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
    flare: false,
    draggingThrottle: false,
    mouseX: 0,
    mouseY: 0,
    _pressed: new Set(),

    pressed(code) {
      if (this._pressed.has(code)) {
        this._pressed.delete(code);
        return true;
      }
      return false;
    },
  };

  const keyMap = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ShiftLeft: 'boost',
    ShiftRight: 'boost',
    Space: 'flare',
  };

  window.addEventListener('keydown', (e) => {
    if (keyMap[e.code] !== undefined) {
      input[keyMap[e.code]] = true;
      e.preventDefault();
    }
    if (e.code === 'KeyP') input._pressed.add('pause');
    if (e.code === 'KeyR') input._pressed.add('restart');
    if (e.code === 'KeyM') input._pressed.add('mute');
    if (e.code === 'Enter' || e.code === 'Space') input._pressed.add('confirm');
  });
  window.addEventListener('keyup', (e) => {
    if (keyMap[e.code] !== undefined) input[keyMap[e.code]] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.boost = input.flare = false;
    input.draggingThrottle = false;
  });

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousedown', (e) => {
    const p = canvasPos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    if (throttleHit(p.x, p.y)) {
      input.draggingThrottle = true;
      callbacks.onThrottle(throttleValueAt(p.x));
    } else {
      callbacks.onClick(p.x, p.y);
    }
  });
  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    if (input.draggingThrottle) callbacks.onThrottle(throttleValueAt(p.x));
  });
  window.addEventListener('mouseup', () => {
    input.draggingThrottle = false;
  });

  return input;
}
