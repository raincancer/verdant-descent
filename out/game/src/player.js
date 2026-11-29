// Verdant Descent - Player/Root controller
import { BLOCK, ROOT_TYPES, ROOT_TYPE_NAMES, MODE, CAMERA, KEY } from './config.js';

export function createPlayer(world, camera) {
  let selectedRoot = 0; // Index into ROOT_TYPES
  let targetPos = { x: 0, y: 0, z: 0 };
  let showTarget = false;
  let lastDigTime = 0;
  let lastPlaceTime = 0;

  function getSelectedRootType() {
    return ROOT_TYPES[selectedRoot];
  }

  function cycleRootType(delta) {
    selectedRoot = (selectedRoot + delta + ROOT_TYPES.length) % ROOT_TYPES.length;
  }

  function updateTargetPosition(mouse, camera) {
    // Raycast from camera to find target block
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2(
      (mouse.x / window.innerWidth) * 2 - 1,
      -(mouse.y / window.innerHeight) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    
    // Create temporary meshes for raycasting (simplified - use world bounds)
    const intersects = [];
    // We'll do voxel raycasting manually in the game loop
    showTarget = false;
  }

  function voxelRaycast(world, camera, mouse) {
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2(
      (mouse.x / window.innerWidth) * 2 - 1,
      -(mouse.y / window.innerHeight) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    
    const origin = raycaster.ray.origin.clone();
    const dir = raycaster.ray.direction.clone().normalize();
    const maxDist = 50;
    const step = 0.5;
    
    let px = origin.x, py = origin.y, pz = origin.z;
    let lastBlock = null;
    
    for (let d = 0; d < maxDist; d += step) {
      const wx = Math.floor(px / 2), wy = Math.floor(py / 2), wz = Math.floor(pz / 2);
      if (wx >= 0 && wy >= 0 && wz >= 0 && wx < world.w && wy < world.h && wz < world.d) {
        const id = world.get(wx, wy, wz);
        if (id !== BLOCK.AIR && id !== BLOCK.WATER && id !== BLOCK.MYCELIUM) {
          targetPos = { x: wx, y: wy, z: wz };
          showTarget = true;
          return { hit: true, pos: { ...targetPos }, lastBlock };
        }
        lastBlock = { x: wx, y: wy, z: wz };
      }
      px += dir.x * step;
      py += dir.y * step;
      pz += dir.z * step;
    }
    
    if (lastBlock) {
      targetPos = { ...lastBlock };
      showTarget = true;
      return { hit: false, pos: { ...targetPos }, lastBlock };
    }
    
    showTarget = false;
    return { hit: false, pos: null, lastBlock: null };
  }

  function tryPlaceRoot(world, resources) {
    const rootType = getSelectedRootType();
    const props = BLOCK_PROPS[rootType];
    
    // Check resources
    if (resources.water < props.waterCost || resources.nutrients < props.nutrientCost) {
      return { success: false, reason: 'Insufficient resources' };
    }
    
    if (!showTarget || !targetPos) return { success: false, reason: 'No target' };
    
    const { x, y, z } = targetPos;
    if (!world.canPlaceRoot(x, y, z, rootType)) {
      return { success: false, reason: 'Cannot place here' };
    }
    
    if (world.placeRoot(x, y, z, rootType)) {
      resources.water -= props.waterCost;
      resources.nutrients -= props.nutrientCost;
      return { success: true };
    }
    return { success: false, reason: 'Placement failed' };
  }

  function tryDig(world) {
    if (!showTarget || !targetPos) return { success: false };
    const { x, y, z } = targetPos;
    const id = world.get(x, y, z);
    if (id === BLOCK.ROOT_HEART || id === BLOCK.HEART_STONE || id === BLOCK.STONE) {
      return { success: false, reason: 'Cannot dig this' };
    }
    if (world.dig(x, y, z)) {
      // Return some resources
      return { success: true, blockId: id };
    }
    return { success: false };
  }

  function handleInput(keys, mouse, world, resources, camera, dt) {
    const actions = { move: { x: 0, z: 0 }, dig: false, place: false, cycleRoot: 0, pause: false, confirm: false };
    
    // Movement keys rotate/zoom camera
    if (keys.has('KeyW') || keys.has('ArrowUp')) actions.move.z -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) actions.move.z += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) actions.move.x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) actions.move.x += 1;
    if (keys.has('Space')) camera.position.y += 10 * dt;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) camera.position.y -= 10 * dt;
    
    if (keys.has('KeyQ')) actions.cycleRoot = -1;
    if (keys.has('Digit1')) { selectedRoot = 0; actions.cycleRoot = 0; }
    if (keys.has('Digit2')) { selectedRoot = 1; actions.cycleRoot = 0; }
    if (keys.has('Digit3')) { selectedRoot = 2; actions.cycleRoot = 0; }
    if (keys.has('Digit4')) { selectedRoot = 3; actions.cycleRoot = 0; }
    
    if (mouse.left) actions.dig = true;
    if (mouse.right) actions.place = true;
    if (keys.has('Escape') || keys.has('KeyP')) actions.pause = true;
    if (keys.has('Enter') || keys.has('KeyE')) actions.confirm = true;
    
    return actions;
  }

  return {
    getSelectedRootType,
    cycleRootType,
    voxelRaycast,
    tryPlaceRoot,
    tryDig,
    handleInput,
    get targetPos() { return targetPos; },
    get showTarget() { return showTarget; },
    get selectedRoot() { return selectedRoot; }
  };
}