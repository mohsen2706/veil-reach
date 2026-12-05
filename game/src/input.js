// Veil Reach — input: keyboard and mouse, nothing else.
// Tracks held keys, edge-triggered presses, and mouse clicks in canvas
// coordinates. The game loop reads this; it never acts on its own.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),   // keys pressed since the last consume
    click: null,          // { x, y } canvas coords of the latest click, or null
    mouse: { x: 0, y: 0 },
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'scan',
    KeyE: 'survey',
    KeyF: 'refuel',
    KeyR: 'restart',
    KeyP: 'pause',
    KeyM: 'mute',
    Enter: 'confirm',
  };

  window.addEventListener('keydown', (event) => {
    const name = KEYMAP[event.code];
    if (!name) return;
    event.preventDefault();
    if (!event.repeat) input.pressed.add(name);
    input.keys.add(name);
  });
  window.addEventListener('keyup', (event) => {
    const name = KEYMAP[event.code];
    if (name) input.keys.delete(name);
  });
  // Keep the ship from drifting forever if the window loses focus mid-burn.
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  });
  return input;
}

// True once for each physical press; call once per frame.
export function wasPressed(input, name) {
  return input.pressed.has(name);
}

export function endFrame(input) {
  input.pressed.clear();
  input.click = null;
}
