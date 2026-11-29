// Verdant Descent - Main game loop and state management
import * as THREE from '../vendor/three.min.js';
window.THREE = THREE;
import { MODE, TILE, WORLD_W, WORLD_H, WORLD_D, GROWTH_TICK, STARTING_WATER, STARTING_NUTRIENTS, CAMERA } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createUI } from './ui.js';

const STEP = 1/60;
const MAX_FRAME = 0.25;

let gameInstance = null;

export function createGame() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
  const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
  
  const random = createRandom(seed);
  const world = createWorld(random);
  
  const canvas = document.getElementById('game');
  const renderer = createRenderer(canvas);
  const input = createInput(canvas);
  const ui = createUI();
  
  const heartRootPos = world.getHeartRootPos();
  const cameraTarget = new THREE.Vector3(
    heartRootPos.x * TILE + TILE/2,
    heartRootPos.y * TILE + TILE/2,
    heartRootPos.z * TILE + TILE/2
  );
  renderer.camera.position.set(
    cameraTarget.x,
    cameraTarget.y + CAMERA.HEIGHT_OFFSET,
    cameraTarget.z + CAMERA.DISTANCE
  );
  renderer.camera.lookAt(cameraTarget);
  
  const player = createPlayer(world, renderer.camera);
  
  let mode = MODE.TITLE;
  let accumulator = 0;
  let lastTime = performance.now();
  let gameTime = 0;
  let bestTime = 0;
  let growthAccumulator = 0;
  let resources = { water: STARTING_WATER, nutrients: STARTING_NUTRIENTS };
  let animationId = null;
  let isRunning = false;
  
  function readBest() {
    try {
      return Number.parseInt(localStorage.getItem('verdant-descent-best') ?? '0', 10) || 0;
    } catch { return 0; }
  }
  
  function saveBest(time) {
    try {
      localStorage.setItem('verdant-descent-best', String(Math.floor(time)));
    } catch {}
  }
  
  function reset() {
    world.generate();
    const hr = world.getHeartRootPos();
    cameraTarget.set(hr.x * TILE + TILE/2, hr.y * TILE + TILE/2, hr.z * TILE + TILE/2);
    renderer.camera.position.set(cameraTarget.x, cameraTarget.y + CAMERA.HEIGHT_OFFSET, cameraTarget.z + CAMERA.DISTANCE);
    renderer.camera.lookAt(cameraTarget);
    
    resources = { water: STARTING_WATER, nutrients: STARTING_NUTRIENTS };
    gameTime = 0;
    growthAccumulator = 0;
    mode = MODE.PLAY;
    ui.updateResources(resources.water, resources.nutrients);
    ui.updateHearts(0, 5);
    ui.updateTime(0);
    ui.setMode(MODE.PLAY);
    renderer.buildInitialWorld(world);
  }
  
  function start() {
    if (mode === MODE.TITLE || mode === MODE.WON || mode === MODE.LOST) {
      reset();
      isRunning = true;
      lastTime = performance.now();
      run();
    }
  }
  
  function pause() {
    if (mode === MODE.PLAY) {
      mode = MODE.PAUSED;
      ui.setMode(MODE.PAUSED);
    }
  }
  
  function resume() {
    if (mode === MODE.PAUSED) {
      mode = MODE.PLAY;
      ui.setMode(MODE.PLAY);
      lastTime = performance.now();
    }
  }
  
  function restart() {
    reset();
    lastTime = performance.now();
  }
  
  function quitToTitle() {
    mode = MODE.TITLE;
    isRunning = false;
    if (animationId) cancelAnimationFrame(animationId);
    ui.setMode(MODE.TITLE);
  }
  
  function win() {
    mode = MODE.WON;
    isRunning = false;
    if (animationId) cancelAnimationFrame(animationId);
    if (gameTime > 0 && (bestTime === 0 || gameTime < bestTime)) {
      bestTime = gameTime;
      saveBest(bestTime);
      ui.updateBestTime(bestTime);
    }
    ui.setMode(MODE.WON);
  }
  
  function lose(reason) {
    mode = MODE.LOST;
    isRunning = false;
    if (animationId) cancelAnimationFrame(animationId);
    ui.setMode(MODE.LOST);
    ui.showMessage(reason, 5000);
  }
  
  function run() {
    if (!isRunning) return;
    
    const now = performance.now();
    const delta = Math.min((now - lastTime) / 1000, MAX_FRAME);
    lastTime = now;
    
    accumulator += delta;
    growthAccumulator += delta;
    gameTime += delta;
    
    ui.updateTime(gameTime);
    
    // Handle input
    const actions = player.handleInput(input.keys, input.mouse, world, resources, renderer.camera, delta);
    
    if (actions.pause) {
      pause();
      input.keys.delete('Escape');
      input.keys.delete('KeyP');
      render();
      return;
    }
    
    if (actions.confirm && (mode === MODE.TITLE || mode === MODE.WON || mode === MODE.LOST)) {
      start();
      input.keys.delete('Enter');
      input.keys.delete('KeyE');
      render();
      return;
    }
    
    if (actions.cycleRoot !== 0) {
      player.cycleRootType(actions.cycleRoot);
      ui.updateSelectedRoot(player.selectedRoot);
    }
    
    // Update target position via raycast
    if (mode === MODE.PLAY) {
      const rayResult = player.voxelRaycast(world, renderer.camera, input.mouse);
      if (rayResult.hit || rayResult.lastBlock) {
        const targetId = world.get(rayResult.pos.x, rayResult.pos.y, rayResult.pos.z);
        const canPlace = rayResult.hit ? false : world.canPlaceRoot(rayResult.pos.x, rayResult.pos.y, rayResult.pos.z, player.getSelectedRootType());
        let reason = '';
        if (!canPlace && !rayResult.hit) {
          const current = world.get(rayResult.pos.x, rayResult.pos.y, rayResult.pos.z);
          if (current !== BLOCK.AIR && current !== BLOCK.MYCELIUM) reason = 'Cell occupied';
          else reason = 'Must be adjacent to existing root';
        }
        ui.showTargetInfoBlock(targetId, canPlace, reason);
      } else {
        ui.hideTargetInfo();
      }
    }
    
    // Fixed timestep simulation
    while (accumulator >= STEP) {
      if (mode === MODE.PLAY) {
        // Player actions
        if (actions.dig) {
          const digResult = player.tryDig(world);
          if (digResult.success) {
            // Return some resources from dug block
            const props = BLOCK_PROPS[digResult.blockId];
            if (props) {
              resources.water = Math.min(STARTING_WATER * 2, resources.water + (props.waterCost || 0) * 0.5);
              resources.nutrients = Math.min(STARTING_NUTRIENTS * 2, resources.nutrients + (props.nutrientCost || 0) * 0.5);
              ui.updateResources(resources.water, resources.nutrients);
            }
            renderer.removeBlockMesh(rayResult?.pos?.x || 0, rayResult?.pos?.y || 0, rayResult?.pos?.z || 0);
          }
        }
        
        if (actions.place) {
          const placeResult = player.tryPlaceRoot(world, resources);
          if (placeResult.success) {
            ui.updateResources(resources.water, resources.nutrients);
            const mesh = renderer.createBlockMesh(
              player.getSelectedRootType(),
              rayResult.pos.x, rayResult.pos.y, rayResult.pos.z,
              100, 0
            );
            if (mesh) {
              renderer.meshes.set(renderer.getMeshKey(rayResult.pos.x, rayResult.pos.y, rayResult.pos.z), mesh);
              renderer.scene.add(mesh);
            }
          } else if (placeResult.reason) {
            ui.showMessage(placeResult.reason, 2000);
          }
        }
        
        // Camera movement
        if (actions.move.x !== 0 || actions.move.z !== 0) {
          const forward = new THREE.Vector3();
          renderer.camera.getWorldDirection(forward);
          forward.y = 0;
          forward.normalize();
          const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0));
          
          const moveSpeed = 20 * STEP;
          cameraTarget.x += right.x * -actions.move.x * moveSpeed + forward.x * -actions.move.z * moveSpeed;
          cameraTarget.z += right.z * -actions.move.x * moveSpeed + forward.z * -actions.move.z * moveSpeed;
          
          // Clamp to world bounds
          cameraTarget.x = Math.max(TILE * 2, Math.min((WORLD_W - 2) * TILE, cameraTarget.x));
          cameraTarget.z = Math.max(TILE * 2, Math.min((WORLD_D - 2) * TILE, cameraTarget.z));
        }
        
        // World growth simulation
        if (growthAccumulator >= GROWTH_TICK) {
          world.simulateGrowth(GROWTH_TICK, resources);
          growthAccumulator -= GROWTH_TICK;
          
          // Update resources from world
          let waterGain = 0, nutrientGain = 0;
          const heartRoot = world.getHeartRootPos();
          for (let dx = -2; dx <= 2; dx++) {
            for (let dy = -2; dy <= 2; dy++) {
              for (let dz = -2; dz <= 2; dz++) {
                const x = heartRoot.x + dx, y = heartRoot.y + dy, z = heartRoot.z + dz;
                if (x < 0 || y < 0 || z < 0 || x >= WORLD_W || y >= WORLD_H || z >= WORLD_D) continue;
                const id = world.get(x, y, z);
                if (id === BLOCK.WATER) waterGain += world.getWater(x, y, z) * 0.01;
                if (id === BLOCK.NUTRIENT_VEIN) nutrientGain += world.getNutrient(x, y, z) * 0.01;
                if (world.isSoilBlock(id)) {
                  waterGain += world.getWater(x, y, z) * 0.005;
                  nutrientGain += world.getNutrient(x, y, z) * 0.005;
                }
              }
            }
          }
          resources.water = Math.min(500, resources.water + waterGain);
          resources.nutrients = Math.min(500, resources.nutrients + nutrientGain);
          ui.updateResources(resources.water, resources.nutrients);
          
          // Check win/lose
          const connected = world.checkHeartStoneConnection();
          ui.updateHearts(connected, 5);
          
          if (connected >= 5) {
            win();
            break;
          }
          
          // Check if heart root is dead
          const heartHealth = world.getHealth(heartRoot.x, heartRoot.y, heartRoot.z);
          if (heartHealth <= 0) {
            lose('Your heart root has withered! The network collapses.');
            break;
          }
          
          // Rebuild visible world (simplified - in production track dirty chunks)
          renderer.buildInitialWorld(world);
        }
      }
      accumulator -= STEP;
    }
    
    // Update renderer
    if (mode === MODE.PLAY) {
      renderer.updateWorld(world, player, delta);
    }
    
    render();
    animationId = requestAnimationFrame(run);
  }
  
  function render() {
    renderer.render();
  }
  
  function renderShot(name) {
    // For screenshot generation
    const best = readBest();
    const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    renderer.render();
    window.__shotReady = true;
  }
  
  // Handle visibility change
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === MODE.PLAY) pause();
  });
  
  // Global access for UI callbacks
  window.game = {
    start, pause, resume, restart, quitToTitle, win, lose,
    get mode() { return mode; },
    get world() { return world; },
    get player() { return player; },
    get renderer() { return renderer; },
    get resources() { return resources; },
    get gameTime() { return gameTime; },
    get bestTime() { return bestTime; }
  };
  
  bestTime = readBest();
  ui.updateBestTime(bestTime);
  ui.setMode(MODE.TITLE);
  
  // Shot mode for screenshots
  if (shot) {
    mode = MODE.PLAY;
    reset();
    renderer.buildInitialWorld(world);
    renderShot(shot);
  }
  
  return {
    start, pause, resume, restart, quitToTitle,
    world, player, renderer, input, ui, resources, gameTime, bestTime
  };
}

gameInstance = createGame();