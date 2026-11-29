// Verdant Descent - Three.js rendering
import { BLOCK, BLOCK_PROPS, TILE, WORLD_W, WORLD_H, WORLD_D, CAMERA, MODE } from './config.js';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a100a);
  scene.fog = new THREE.FogExp2(0x0a100a, 0.008);

  // Camera
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
  camera.position.set(0, CAMERA.HEIGHT_OFFSET, CAMERA.DISTANCE);

  // Lighting
  const ambient = new THREE.AmbientLight(0x405040, 0.6);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xffffee, 1.2);
  sun.position.set(50, 100, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 2048;
  sun.shadow.mapSize.height = 2048;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 200;
  sun.shadow.camera.left = -80;
  sun.shadow.camera.right = 80;
  sun.shadow.camera.top = 80;
  sun.shadow.camera.bottom = -80;
  sun.shadow.bias = -0.001;
  scene.add(sun);

  const fillLight = new THREE.DirectionalLight(0x88aaff, 0.3);
  fillLight.position.set(-30, 50, -20);
  scene.add(fillLight);

  // Root glow light
  const rootGlow = new THREE.PointLight(0xff6b9d, 0, 20);
  rootGlow.visible = false;
  scene.add(rootGlow);

  // Geometry cache
  const boxGeometry = new THREE.BoxGeometry(TILE, TILE, TILE);
  const materials = {};
  const meshes = new Map(); // key: "x,y,z" -> mesh
  const heartStoneMeshes = new Map();
  const particleSystems = [];

  function createBlockMaterial(blockId) {
    const props = BLOCK_PROPS[blockId];
    if (!props) return materials.air || (materials.air = new THREE.MeshBasicMaterial({ visible: false }));
    
    const key = `block_${blockId}`;
    if (materials[key]) return materials[key];
    
    let material;
    if (props.transparent) {
      material = new THREE.MeshPhysicalMaterial({
        color: props.color,
        emissive: props.emissive,
        emissiveIntensity: props.emissive > 0 ? 0.5 : 0,
        transparent: true,
        opacity: blockId === BLOCK.WATER ? 0.6 : blockId === BLOCK.ROOT_EXPLORER ? 0.4 : blockId === BLOCK.ROOT_FLOWER ? 0.9 : 0.7,
        transmission: blockId === BLOCK.WATER ? 0.8 : 0,
        thickness: 0.5,
        roughness: blockId === BLOCK.WATER ? 0.1 : 0.5,
        metalness: 0,
        clearcoat: blockId === BLOCK.CRYSTAL ? 1 : 0,
      });
    } else {
      material = new THREE.MeshStandardMaterial({
        color: props.color,
        emissive: props.emissive,
        emissiveIntensity: props.emissive > 0 ? 0.8 : 0,
        roughness: 0.7,
        metalness: blockId === BLOCK.CRYSTAL ? 0.3 : 0,
      });
    }
    materials[key] = material;
    return material;
  }

  function getMeshKey(x, y, z) {
    return `${x},${y},${z}`;
  }

  function createBlockMesh(blockId, x, y, z, health = 100, age = 0) {
    const props = BLOCK_PROPS[blockId];
    if (!props || props.transparent && blockId !== BLOCK.ROOT_FLOWER && blockId !== BLOCK.CRYSTAL) return null;
    
    const material = createBlockMaterial(blockId).clone();
    const mesh = new THREE.Mesh(boxGeometry, material);
    mesh.position.set(x * TILE + TILE/2, y * TILE + TILE/2, z * TILE + TILE/2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { blockId, x, y, z, health, age, baseScale: 1 };
    
    // Scale based on health for roots
    if (blockId >= BLOCK.ROOT_STRUCTURAL && blockId <= BLOCK.ROOT_FLOWER) {
      const scale = 0.3 + (health / 100) * 0.7;
      mesh.scale.setScalar(scale);
      mesh.userData.baseScale = scale;
    }
    
    // Special handling for heart stone
    if (blockId === BLOCK.HEART_STONE) {
      const glowGeometry = new THREE.SphereGeometry(TILE * 0.6, 16, 16);
      const glowMaterial = new THREE.MeshBasicMaterial({
        color: 0xffd700,
        transparent: true,
        opacity: 0.3,
        depthWrite: false
      });
      const glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
      glowMesh.position.copy(mesh.position);
      scene.add(glowMesh);
      heartStoneMeshes.set(getMeshKey(x, y, z), { mesh, glowMesh });
    }
    
    scene.add(mesh);
    return mesh;
  }

  function updateBlockMesh(mesh, blockId, health, age, connected) {
    if (!mesh) return;
    const props = BLOCK_PROPS[blockId];
    if (!props) return;
    
    mesh.userData.health = health;
    mesh.userData.age = age;
    
    // Update scale for roots
    if (blockId >= BLOCK.ROOT_STRUCTURAL && blockId <= BLOCK.ROOT_FLOWER) {
      const targetScale = 0.3 + (health / 100) * 0.7;
      mesh.scale.setScalar(targetScale);
      mesh.userData.baseScale = targetScale;
    }
    
    // Update material for health
    if (mesh.material) {
      if (health < 30) {
        mesh.material.emissiveIntensity = 0.5;
        mesh.material.color.setHex(0x8b0000);
      } else if (health < 60) {
        mesh.material.emissiveIntensity = 0.3;
        mesh.material.color.lerp(new THREE.Color(props.color), 0.5);
      } else {
        mesh.material.emissiveIntensity = props.emissive > 0 ? 0.8 : 0;
        mesh.material.color.setHex(props.color);
      }
      mesh.material.needsUpdate = true;
    }
    
    // Heart stone connection glow
    if (blockId === BLOCK.HEART_STONE) {
      const entry = heartStoneMeshes.get(getMeshKey(mesh.userData.x, mesh.userData.y, mesh.userData.z));
      if (entry) {
        entry.glowMesh.material.opacity = connected ? 0.6 : 0.15 + Math.sin(Date.now() * 0.002) * 0.15;
        entry.glowMesh.scale.setScalar(connected ? 1.2 : 1.0 + Math.sin(Date.now() * 0.003) * 0.1);
      }
    }
  }

  function removeBlockMesh(x, y, z) {
    const key = getMeshKey(x, y, z);
    const mesh = meshes.get(key);
    if (mesh) {
      scene.remove(mesh);
      if (mesh.material) mesh.material.dispose();
      mesh.geometry.dispose();
      meshes.delete(key);
    }
    const heartEntry = heartStoneMeshes.get(key);
    if (heartEntry) {
      scene.remove(heartEntry.mesh);
      scene.remove(heartEntry.glowMesh);
      heartEntry.mesh.material.dispose();
      heartEntry.glowMesh.material.dispose();
      heartEntry.mesh.geometry.dispose();
      heartEntry.glowMesh.geometry.dispose();
      heartStoneMeshes.delete(key);
    }
  }

  function buildInitialWorld(world) {
    // Clear existing
    meshes.forEach((mesh, key) => {
      scene.remove(mesh);
      if (mesh.material) mesh.material.dispose();
    });
    meshes.clear();
    heartStoneMeshes.forEach(entry => {
      scene.remove(entry.mesh);
      scene.remove(entry.glowMesh);
      entry.mesh.material.dispose();
      entry.glowMesh.material.dispose();
    });
    heartStoneMeshes.clear();
    
    // Build visible blocks (only solid ones near surface for performance)
    const maxY = Math.min(WORLD_H - 1, 40); // Only render top portion initially
    for (let x = 0; x < WORLD_W; x++) {
      for (let z = 0; z < WORLD_D; z++) {
        for (let y = maxY; y >= 0; y--) {
          const id = world.get(x, y, z);
          if (id !== BLOCK.AIR && id !== BLOCK.WATER && id !== BLOCK.MYCELIUM) {
            const health = world.getHealth(x, y, z);
            const age = world.getAge(x, y, z);
            const connected = world.connectedHearts ? 
              (id === BLOCK.HEART_STONE && world.connectedHearts[world.heartStones.findIndex(h => h.x === x && h.y === y && h.z === z)] || 0) : 0;
            const mesh = createBlockMesh(id, x, y, z, health, age);
            if (mesh) {
              meshes.set(getMeshKey(x, y, z), mesh);
              updateBlockMesh(mesh, id, health, age, connected);
            }
            break; // Only top block per column for now
          }
        }
      }
    }
  }

  function updateWorld(world, player, dt) {
    // Update changed blocks - in a real game we'd track dirty blocks
    // For now, update root blocks periodically
    if (!player) return;
    
    const heartRoot = world.getHeartRootPos();
    const cameraTarget = new THREE.Vector3(
      heartRoot.x * TILE + TILE/2,
      heartRoot.y * TILE + TILE/2,
      heartRoot.z * TILE + TILE/2
    );
    
    // Smooth camera follow
    const targetCamPos = new THREE.Vector3(
      cameraTarget.x,
      cameraTarget.y + CAMERA.HEIGHT_OFFSET,
      cameraTarget.z + CAMERA.DISTANCE
    );
    camera.position.lerp(targetCamPos, 0.05);
    camera.lookAt(cameraTarget);
    
    // Update heart stone glow
    world.heartStones.forEach((hs, i) => {
      const connected = world.connectedHearts[i];
      const entry = heartStoneMeshes.get(getMeshKey(hs.x, hs.y, hs.z));
      if (entry) {
        entry.glowMesh.material.opacity = connected ? 0.6 : 0.15 + Math.sin(Date.now() * 0.002) * 0.15;
        entry.glowMesh.scale.setScalar(connected ? 1.2 : 1.0 + Math.sin(Date.now() * 0.003) * 0.1);
      }
    });
    
    // Animate flowers
    meshes.forEach((mesh, key) => {
      if (mesh.userData.blockId === BLOCK.ROOT_FLOWER) {
        const t = Date.now() * 0.001 + mesh.userData.x * 0.5;
        mesh.scale.y = mesh.userData.baseScale * (1 + Math.sin(t) * 0.1);
        mesh.rotation.y += dt * 0.5;
      }
      if (mesh.userData.blockId === BLOCK.CRYSTAL) {
        mesh.rotation.y += dt * 0.3;
        mesh.rotation.x += dt * 0.2;
      }
      if (mesh.userData.blockId === BLOCK.HEART_STONE) {
        mesh.rotation.y += dt * 0.1;
      }
    });
    
    // Update root glow position
    if (player.showTarget && player.targetPos) {
      rootGlow.position.set(
        player.targetPos.x * TILE + TILE/2,
        player.targetPos.y * TILE + TILE/2,
        player.targetPos.z * TILE + TILE/2
      );
      rootGlow.visible = true;
      rootGlow.intensity = 0.5 + Math.sin(Date.now() * 0.005) * 0.3;
    } else {
      rootGlow.visible = false;
    }
  }

  function drawTargetIndicator(player) {
    // Handled via rootGlow point light
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  window.addEventListener('resize', onResize);

  function render() {
    renderer.render(scene, camera);
  }

  function dispose() {
    window.removeEventListener('resize', onResize);
    meshes.forEach(mesh => {
      scene.remove(mesh);
      if (mesh.material) mesh.material.dispose();
    });
    heartStoneMeshes.forEach(entry => {
      scene.remove(entry.mesh);
      scene.remove(entry.glowMesh);
      entry.mesh.material.dispose();
      entry.glowMesh.material.dispose();
    });
    Object.values(materials).forEach(m => m.dispose());
    boxGeometry.dispose();
    renderer.dispose();
  }

  return {
    scene,
    camera,
    renderer,
    meshes,
    createBlockMesh,
    updateBlockMesh,
    removeBlockMesh,
    buildInitialWorld,
    updateWorld,
    render,
    dispose,
    getMeshKey
  };
}