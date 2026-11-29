// Verdant Descent - World generation and block management
import { BLOCK, BLOCK_PROPS, WORLD_W, WORLD_H, WORLD_D, HEART_STONE_COUNT } from './config.js';
import { createNoise3D, createNoise2D } from './random.js';

export function createWorld(random) {
  const w = WORLD_W, h = WORLD_H, d = WORLD_D;
  const size = w * h * d;
  const cells = new Uint8Array(size);
  const waterLevel = new Uint8Array(size);  // Water amount in each cell
  const nutrientLevel = new Uint8Array(size); // Nutrient amount in each cell
  const rootAge = new Uint16Array(size);     // Age of root blocks
  const rootHealth = new Uint8Array(size);   // Health of root blocks (0-100)
  const heartStones = [];                    // Positions of heart stones
  const connectedHearts = new Uint8Array(HEART_STONE_COUNT); // Which heart stones are connected

  const noise3d = createNoise3D(random);
  const noise2d = createNoise2D(random);

  const index = (x, y, z) => (y * d + z) * w + x;
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d;
  const get = (x, y, z) => inside(x, y, z) ? cells[index(x, y, z)] : BLOCK.STONE;
  const set = (x, y, z, id) => { if (inside(x, y, z)) cells[index(x, y, z)] = id; };
  const getWater = (x, y, z) => inside(x, y, z) ? waterLevel[index(x, y, z)] : 0;
  const setWater = (x, y, z, v) => { if (inside(x, y, z)) waterLevel[index(x, y, z)] = Math.min(255, Math.max(0, v)); };
  const getNutrient = (x, y, z) => inside(x, y, z) ? nutrientLevel[index(x, y, z)] : 0;
  const setNutrient = (x, y, z, v) => { if (inside(x, y, z)) nutrientLevel[index(x, y, z)] = Math.min(255, Math.max(0, v)); };
  const getAge = (x, y, z) => inside(x, y, z) ? rootAge[index(x, y, z)] : 0;
  const setAge = (x, y, z, v) => { if (inside(x, y, z)) rootAge[index(x, y, z)] = Math.min(65535, v); };
  const getHealth = (x, y, z) => inside(x, y, z) ? rootHealth[index(x, y, z)] : 0;
  const setHealth = (x, y, z, v) => { if (inside(x, y, z)) rootHealth[index(x, y, z)] = Math.min(255, Math.max(0, v)); };

  function generate() {
    cells.fill(BLOCK.AIR);
    waterLevel.fill(0);
    nutrientLevel.fill(0);
    rootAge.fill(0);
    rootHealth.fill(0);
    heartStones.length = 0;
    connectedHearts.fill(0);

    // Generate terrain layers using noise
    const surfaceHeight = new Int16Array(w * d);
    for (let x = 0; x < w; x++) {
      for (let z = 0; z < d; z++) {
        const n = noise2d(x * 0.05, z * 0.05);
        const baseH = Math.floor(8 + n * 6);
        surfaceHeight[z * w + x] = baseH;
      }
    }

    // Fill underground
    for (let x = 0; x < w; x++) {
      for (let z = 0; z < d; z++) {
        const surf = surfaceHeight[z * w + x];
        for (let y = 0; y < h; y++) {
          const idx = index(x, y, z);
          const depth = surf - y;
          if (y > surf) {
            set(x, y, z, BLOCK.AIR);
          } else if (depth === 0) {
            // Surface - mostly loam
            set(x, y, z, random() < 0.7 ? BLOCK.SOIL_LOAM : BLOCK.SOIL_CLAY);
            setNutrient(x, y, z, 60 + Math.floor(random() * 40));
          } else if (depth <= 3) {
            // Topsoil
            const r = random();
            set(x, y, z, r < 0.5 ? BLOCK.SOIL_LOAM : r < 0.8 ? BLOCK.SOIL_CLAY : BLOCK.SOIL_SAND);
            setNutrient(x, y, z, 30 + Math.floor(random() * 30));
          } else if (depth <= 10) {
            // Subsoil - clay, sand, stone mix
            const r = random();
            set(x, y, z, r < 0.4 ? BLOCK.SOIL_CLAY : r < 0.7 ? BLOCK.SOIL_SAND : BLOCK.STONE);
            setNutrient(x, y, z, 10 + Math.floor(random() * 20));
          } else {
            // Deep - mostly stone with veins
            const n = noise3d(x * 0.08, y * 0.08, z * 0.08);
            if (n > 0.65) {
              set(x, y, z, BLOCK.NUTRIENT_VEIN);
              setNutrient(x, y, z, 150 + Math.floor(random() * 100));
            } else if (n > 0.55) {
              set(x, y, z, BLOCK.CRYSTAL);
            } else if (n < -0.65 && y < h * 0.3) {
              set(x, y, z, BLOCK.WATER);
              setWater(x, y, z, 100);
            } else {
              set(x, y, z, BLOCK.STONE);
            }
          }
        }
        // Bedrock bottom
        set(x, 0, z, BLOCK.STONE);
      }
    }

    // Place heart stones at strategic locations
    for (let i = 0; i < HEART_STONE_COUNT; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 100 && !placed; attempt++) {
        const x = 8 + Math.floor(random() * (w - 16));
        const z = 8 + Math.floor(random() * (d - 16));
        const y = surfaceHeight[z * w + x] - 5 - Math.floor(random() * 15);
        if (y > 5 && get(x, y, z) === BLOCK.STONE) {
          set(x, y, z, BLOCK.HEART_STONE);
          heartStones.push({ x, y, z, id: i });
          placed = true;
        }
      }
    }

    // Place some mycelium patches
    for (let i = 0; i < 8; i++) {
      const x = Math.floor(random() * w);
      const z = Math.floor(random() * d);
      const y = surfaceHeight[z * w + x] - 1 - Math.floor(random() * 5);
      if (y > 2 && get(x, y, z) !== BLOCK.AIR && get(x, y, z) !== BLOCK.STONE) {
        set(x, y, z, BLOCK.MYCELIUM);
        // Spread a bit
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          if (random() < 0.3) set(x + dx, y, z + dz, BLOCK.MYCELIUM);
        }
      }
    }

    // Ensure starting area is clear
    const cx = Math.floor(w / 2), cz = Math.floor(d / 2);
    const cy = surfaceHeight[cz * w + cx] + 1;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      set(cx + dx, cy, cz + dz, BLOCK.AIR);
    }
    // Place heart root at center
    set(cx, cy - 1, cz, BLOCK.ROOT_HEART);
    setAge(cx, cy - 1, cz, 0);
    setHealth(cx, cy - 1, cz, 100);
  }

  function isRootBlock(id) {
    return id >= BLOCK.ROOT_STRUCTURAL && id <= BLOCK.ROOT_FLOWER;
  }

  function isSoilBlock(id) {
    return id >= BLOCK.SOIL_LOAM && id <= BLOCK.SOIL_SAND;
  }

  function canPlaceRoot(x, y, z, rootType) {
    const current = get(x, y, z);
    if (current !== BLOCK.AIR && current !== BLOCK.MYCELIUM) return false;
    // Must be adjacent to existing root
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (dx === 0 && dy === 0 && dz === 0) continue;
          const adj = get(x + dx, y + dy, z + dz);
          if (isRootBlock(adj)) return true;
        }
      }
    }
    return false;
  }

  function placeRoot(x, y, z, rootType) {
    if (!canPlaceRoot(x, y, z, rootType)) return false;
    set(x, y, z, rootType);
    setAge(x, y, z, 0);
    const props = BLOCK_PROPS[rootType];
    setHealth(x, y, z, props.hp ? Math.min(100, Math.floor(props.hp / 2)) : 100);
    return true;
  }

  function dig(x, y, z) {
    const id = get(x, y, z);
    if (id === BLOCK.AIR || id === BLOCK.ROOT_HEART || id === BLOCK.HEART_STONE || id === BLOCK.STONE) return false;
    set(x, y, z, BLOCK.AIR);
    setAge(x, y, z, 0);
    setHealth(x, y, z, 0);
    return true;
  }

  function getHeartRootPos() {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        for (let z = 0; z < d; z++) {
          if (get(x, y, z) === BLOCK.ROOT_HEART) return { x, y, z };
        }
      }
    }
    return { x: Math.floor(w/2), y: Math.floor(h/2), z: Math.floor(d/2) };
  }

  function checkHeartStoneConnection() {
    let connected = 0;
    const heartRoot = getHeartRootPos();
    for (let i = 0; i < heartStones.length; i++) {
      const hs = heartStones[i];
      if (connectedHearts[i]) { connected++; continue; }
      // Check if there's a root path to this heart stone
      if (hasRootPath(heartRoot.x, heartRoot.y, heartRoot.z, hs.x, hs.y, hs.z)) {
        connectedHearts[i] = 1;
        connected++;
      }
    }
    return connected;
  }

  function hasRootPath(sx, sy, sz, tx, ty, tz) {
    // Simple BFS to check connectivity through root blocks
    const visited = new Uint8Array(w * h * d);
    const queue = [{ x: sx, y: sy, z: sz }];
    visited[index(sx, sy, sz)] = 1;
    while (queue.length > 0) {
      const { x, y, z } = queue.shift();
      if (x === tx && y === ty && z === tz) return true;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            if (dx === 0 && dy === 0 && dz === 0) continue;
            const nx = x + dx, ny = y + dy, nz = z + dz;
            if (!inside(nx, ny, nz)) continue;
            const ni = index(nx, ny, nz);
            if (visited[ni]) continue;
            const bid = get(nx, ny, nz);
            if (isRootBlock(bid) || bid === BLOCK.HEART_STONE) {
              visited[ni] = 1;
              queue.push({ x: nx, y: ny, z: nz });
            }
          }
        }
      }
    }
    return false;
  }

  // Growth and decay simulation
  function simulateGrowth(dt, resources) {
    const growthSteps = Math.floor(dt / 1.0); // Simulate in 1-second steps
    for (let step = 0; step < growthSteps; step++) {
      // Age all roots
      for (let i = 0; i < size; i++) {
        const id = cells[i];
        if (!isRootBlock(id)) continue;
        const age = rootAge[i] + 1;
        rootAge[i] = Math.min(65535, age);
        const props = BLOCK_PROPS[id];
        if (props.maxAge !== undefined && age > props.maxAge) {
          // Root dies of old age
          cells[i] = BLOCK.AIR;
          rootAge[i] = 0;
          rootHealth[i] = 0;
          continue;
        }
      }

      // Resource consumption and health update
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          for (let z = 0; z < d; z++) {
            const idx = index(x, y, z);
            const id = cells[idx];
            if (!isRootBlock(id)) continue;
            const props = BLOCK_PROPS[id];
            
            // Consume resources from surroundings
            let waterAvail = 0, nutrientAvail = 0;
            for (let dx = -1; dx <= 1; dx++) {
              for (let dy = -1; dy <= 1; dy++) {
                for (let dz = -1; dz <= 1; dz++) {
                  const ax = x + dx, ay = y + dy, az = z + dz;
                  if (!inside(ax, ay, az)) continue;
                  const aidx = index(ax, ay, az);
                  const adjId = cells[aidx];
                  if (adjId === BLOCK.WATER) waterAvail += waterLevel[aidx] * 0.1;
                  if (isSoilBlock(adjId)) {
                    waterAvail += waterLevel[aidx] * 0.05;
                    nutrientAvail += nutrientLevel[aidx] * 0.05;
                  }
                  if (adjId === BLOCK.NUTRIENT_VEIN) nutrientAvail += nutrientLevel[aidx] * 0.2;
                  if (adjId === BLOCK.MYCELIUM) nutrientAvail += 2;
                }
              }
            }

            // Deduct from environment
            for (let dx = -1; dx <= 1; dx++) {
              for (let dy = -1; dy <= 1; dy++) {
                for (let dz = -1; dz <= 1; dz++) {
                  const ax = x + dx, ay = y + dy, az = z + dz;
                  if (!inside(ax, ay, az)) continue;
                  const aidx = index(ax, ay, az);
                  const adjId = cells[aidx];
                  if (adjId === BLOCK.WATER) {
                    const take = Math.min(waterLevel[aidx], props.waterCost * 0.5);
                    waterLevel[aidx] -= take;
                    waterAvail += take;
                  }
                  if (isSoilBlock(adjId)) {
                    const wtake = Math.min(waterLevel[aidx], props.waterCost * 0.2);
                    waterLevel[aidx] -= wtake;
                    waterAvail += wtake;
                    const ntake = Math.min(nutrientLevel[aidx], props.nutrientCost * 0.2);
                    nutrientLevel[aidx] -= ntake;
                    nutrientAvail += ntake;
                  }
                  if (adjId === BLOCK.NUTRIENT_VEIN) {
                    const ntake = Math.min(nutrientLevel[aidx], props.nutrientCost * 0.5);
                    nutrientLevel[aidx] -= ntake;
                    nutrientAvail += ntake;
                  }
                }
              }
            }

            // Update health based on resource availability
            const waterRatio = props.waterCost > 0 ? waterAvail / props.waterCost : 1;
            const nutrientRatio = props.nutrientCost > 0 ? nutrientAvail / props.nutrientCost : 1;
            const resourceRatio = Math.min(waterRatio, nutrientRatio);
            
            let health = rootHealth[idx];
            if (resourceRatio >= 1.0) {
              health = Math.min(100, health + 2);
            } else if (resourceRatio >= 0.5) {
              health = Math.min(100, health + 0.5);
            } else if (resourceRatio < DECAY_THRESHOLD) {
              health = Math.max(0, health - 5);
            }
            rootHealth[idx] = health;

            // Decay if health too low
            if (health <= 0) {
              cells[idx] = BLOCK.AIR;
              rootAge[idx] = 0;
              rootHealth[idx] = 0;
            }

            // Growth: spread to adjacent air cells
            if (health > 50 && age < (props.maxAge || 1000) * 0.8 && random() < props.growthRate) {
              const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
              const dir = dirs[Math.floor(random() * dirs.length)];
              const gx = x + dir[0], gy = y + dir[1], gz = z + dir[2];
              if (inside(gx, gy, gz)) {
                const gid = get(gx, gy, gz);
                if (gid === BLOCK.AIR || gid === BLOCK.MYCELIUM) {
                  set(gx, gy, gz, id);
                  setAge(gx, gy, gz, 0);
                  setHealth(gx, gy, gz, Math.floor(props.hp * 0.3));
                }
              }
            }

            // Flower blooming
            if (id === BLOCK.ROOT_FEEDER && age > 100 && health > 80 && random() < 0.001) {
              cells[idx] = BLOCK.ROOT_FLOWER;
              rootAge[idx] = 0;
              rootHealth[idx] = 20;
            }
          }
        }
      }

      // Mycelium spread
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          for (let z = 0; z < d; z++) {
            if (get(x, y, z) !== BLOCK.MYCELIUM) continue;
            if (random() < MYCELIUM_SPREAD_CHANCE) {
              const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
              const dir = dirs[Math.floor(random() * dirs.length)];
              const nx = x + dir[0], ny = y + dir[1], nz = z + dir[2];
              if (inside(nx, ny, nz)) {
                const nid = get(nx, ny, nz);
                if (isSoilBlock(nid)) set(nx, ny, nz, BLOCK.MYCELIUM);
              }
            }
          }
        }
      }

      // Water flow
      for (let y = h - 2; y >= 0; y--) {
        for (let x = 0; x < w; x++) {
          for (let z = 0; z < d; z++) {
            if (get(x, y, z) !== BLOCK.WATER) continue;
            const below = get(x, y - 1, z);
            if (below === BLOCK.AIR) {
              set(x, y - 1, z, BLOCK.WATER);
              setWater(x, y - 1, z, getWater(x, y, z));
              set(x, y, z, BLOCK.AIR);
              setWater(x, y, z, 0);
            } else if (isSoilBlock(below) && getWater(x, y - 1, z) < 50) {
              const transfer = Math.min(getWater(x, y, z), 10);
              setWater(x, y, z, getWater(x, y, z) - transfer);
              setWater(x, y - 1, z, getWater(x, y - 1, z) + transfer);
            }
          }
        }
      }
    }

    // Natural resource regeneration
    for (let i = 0; i < size; i++) {
      const id = cells[i];
      if (id === BLOCK.WATER && waterLevel[i] < 100) waterLevel[i] = Math.min(100, waterLevel[i] + 0.5);
      if (id === BLOCK.NUTRIENT_VEIN && nutrientLevel[i] < 200) nutrientLevel[i] = Math.min(200, nutrientLevel[i] + 0.3);
      if (isSoilBlock(id)) {
        if (waterLevel[i] < BLOCK_PROPS[id].waterRetention * 80) waterLevel[i] = Math.min(255, waterLevel[i] + 0.1);
        if (nutrientLevel[i] < BLOCK_PROPS[id].nutrients) nutrientLevel[i] = Math.min(255, nutrientLevel[i] + 0.05);
      }
    }
  }

  generate();
  return {
    cells, waterLevel, nutrientLevel, rootAge, rootHealth,
    w, h, d, size, heartStones, connectedHearts,
    index, inside, get, set, getWater, setWater, getNutrient, setNutrient,
    getAge, setAge, getHealth, setHealth,
    isRootBlock, isSoilBlock, canPlaceRoot, placeRoot, dig,
    getHeartRootPos, checkHeartStoneConnection, hasRootPath,
    simulateGrowth, generate
  };
}