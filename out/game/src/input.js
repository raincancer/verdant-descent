// Verdant Descent - Input handling
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, left: false, right: false, middle: false };
  
  function onKeyDown(e) {
    keys.add(e.code);
    // Prevent default for game keys
    const gameKeys = ['Space', 'ShiftLeft', 'ShiftRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 
                      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyE', 'KeyP',
                      'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Escape', 'Enter'];
    if (gameKeys.includes(e.code)) e.preventDefault();
  }
  
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  }
  
  function onMouseDown(e) {
    if (e.button === 0) mouse.left = true;
    if (e.button === 1) mouse.middle = true;
    if (e.button === 2) mouse.right = true;
    e.preventDefault();
  }
  
  function onMouseUp(e) {
    if (e.button === 0) mouse.left = false;
    if (e.button === 1) mouse.middle = false;
    if (e.button === 2) mouse.right = false;
  }
  
  function onContextMenu(e) {
    e.preventDefault();
  }
  
  function onWheel(e) {
    e.preventDefault();
  }
  
  canvas.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  
  // Request pointer lock on click
  canvas.addEventListener('click', () => {
    if (document.pointerLockElement !== canvas) {
      canvas.requestPointerLock().catch(() => {});
    }
  });
  
  function dispose() {
    canvas.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    canvas.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.removeEventListener('wheel', onWheel);
  }
  
  return { keys, mouse, dispose };
}