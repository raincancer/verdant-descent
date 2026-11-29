// Verdant Descent - Configuration constants
// A living root network voxel sandbox where blocks grow, spread, and need resources.

export const TILE = 2.0;              // World unit size (meters per voxel)
export const WORLD_W = 64;            // World width in tiles
export const WORLD_H = 96;            // World height in tiles (vertical)
export const WORLD_D = 64;            // World depth in tiles
export const CHUNK_SIZE = 16;         // Chunk dimension for rendering optimization

// Block types - living root blocks and environment
export const BLOCK = {
  AIR: 0,
  // Root types (player-grown)
  ROOT_STRUCTURAL: 1,   // Thick, strong, slow growth - forms main pathways
  ROOT_FEEDER: 2,       // Thin, fast, gathers water/nutrients
  ROOT_EXPLORER: 3,     // Very thin, long range, low resource cost
  ROOT_HEART: 4,        // Core root - if destroyed, game over
  ROOT_FLOWER: 5,       // Blooms when mature - produces seeds/nectar
  // Environment blocks (natural, don't decay)
  SOIL_LOAM: 10,        // Rich soil - high nutrients
  SOIL_CLAY: 11,        // Dense soil - holds water
  SOIL_SAND: 12,        // Sandy soil - drains fast
  STONE: 13,            // Impermeable rock
  WATER: 14,            // Water source block
  NUTRIENT_VEIN: 15,    // Glowing nutrient deposit
  HEART_STONE: 16,      // Ancient stone to connect - win condition
  CRYSTAL: 17,          // Rare crystal - bonus resource
  MYCELIUM: 18,         // Fungal network - spreads slowly
};

// Block properties
export const BLOCK_PROPS = {
  [BLOCK.AIR]: { name: 'Air', solid: false, transparent: true, color: 0x000000, emissive: 0x000000 },
  [BLOCK.ROOT_STRUCTURAL]: { name: 'Structural Root', solid: true, transparent: false, color: 0x4a3728, emissive: 0x000000, hp: 100, growthRate: 0.02, waterCost: 2, nutrientCost: 3, maxAge: 600 },
  [BLOCK.ROOT_FEEDER]: { name: 'Feeder Root', solid: true, transparent: false, color: 0x2d5a27, emissive: 0x000000, hp: 40, growthRate: 0.08, waterCost: 1, nutrientCost: 1, maxAge: 300 },
  [BLOCK.ROOT_EXPLORER]: { name: 'Explorer Root', solid: false, transparent: true, color: 0x8f7a66, emissive: 0x000000, hp: 15, growthRate: 0.15, waterCost: 0, nutrientCost: 0, maxAge: 180 },
  [BLOCK.ROOT_HEART]: { name: 'Heart Root', solid: true, transparent: false, color: 0x8b2e2e, emissive: 0x4a0a0a, hp: 500, growthRate: 0, waterCost: 5, nutrientCost: 5, maxAge: Infinity },
  [BLOCK.ROOT_FLOWER]: { name: 'Root Flower', solid: false, transparent: true, color: 0xff6b9d, emissive: 0x4a1a2a, hp: 20, growthRate: 0, waterCost: 3, nutrientCost: 2, maxAge: 400 },
  [BLOCK.SOIL_LOAM]: { name: 'Loam Soil', solid: true, transparent: false, color: 0x3d2b1f, emissive: 0x000000, nutrients: 80, waterRetention: 0.7 },
  [BLOCK.SOIL_CLAY]: { name: 'Clay Soil', solid: true, transparent: false, color: 0x5c3a2e, emissive: 0x000000, nutrients: 30, waterRetention: 0.9 },
  [BLOCK.SOIL_SAND]: { name: 'Sandy Soil', solid: true, transparent: false, color: 0xd4c4a0, emissive: 0x000000, nutrients: 10, waterRetention: 0.2 },
  [BLOCK.STONE]: { name: 'Stone', solid: true, transparent: false, color: 0x555555, emissive: 0x000000, nutrients: 0, waterRetention: 0.0 },
  [BLOCK.WATER]: { name: 'Water', solid: false, transparent: true, color: 0x1a73e8, emissive: 0x003366, waterAmount: 100 },
  [BLOCK.NUTRIENT_VEIN]: { name: 'Nutrient Vein', solid: true, transparent: false, color: 0xc8a0ff, emissive: 0x4a2a8a, nutrients: 200 },
  [BLOCK.HEART_STONE]: { name: 'Heart Stone', solid: true, transparent: false, color: 0xffd700, emissive: 0x665500, connected: false },
  [BLOCK.CRYSTAL]: { name: 'Crystal', solid: true, transparent: true, color: 0x00ffff, emissive: 0x004444, value: 50 },
  [BLOCK.MYCELIUM]: { name: 'Mycelium', solid: false, transparent: true, color: 0xffffff, emissive: 0x222222, spreadRate: 0.005 },
};

// Root type selection for player
export const ROOT_TYPES = [
  BLOCK.ROOT_STRUCTURAL,
  BLOCK.ROOT_FEEDER,
  BLOCK.ROOT_EXPLORER,
  BLOCK.ROOT_FLOWER,
];

export const ROOT_TYPE_NAMES = {
  [BLOCK.ROOT_STRUCTURAL]: 'Structural',
  [BLOCK.ROOT_FEEDER]: 'Feeder',
  [BLOCK.ROOT_EXPLORER]: 'Explorer',
  [BLOCK.ROOT_FLOWER]: 'Flower',
};

export const ROOT_TYPE_COLORS = {
  [BLOCK.ROOT_STRUCTURAL]: 0x4a3728,
  [BLOCK.ROOT_FEEDER]: 0x2d5a27,
  [BLOCK.ROOT_EXPLORER]: 0x8f7a66,
  [BLOCK.ROOT_FLOWER]: 0xff6b9d,
};

// Game modes
export const MODE = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  WON: 'won',
  LOST: 'lost',
};

// Camera
export const CAMERA = {
  DISTANCE: 45,
  MIN_DISTANCE: 15,
  MAX_DISTANCE: 80,
  HEIGHT_OFFSET: 20,
  LOOK_AHEAD: 8,
  ROTATION_SPEED: 0.005,
  ZOOM_SPEED: 1.2,
};

// Resources
export const STARTING_WATER = 100;
export const STARTING_NUTRIENTS = 80;
export const MAX_WATER = 500;
export const MAX_NUTRIENTS = 500;
export const WATER_REGEN_RATE = 0.05;      // Per second from water blocks
export const NUTRIENT_REGEN_RATE = 0.03;   // Per second from nutrient veins
export const HEART_STONE_COUNT = 5;        // Number of heart stones to connect

// Growth simulation
export const GROWTH_TICK = 1.0;            // Seconds between growth ticks
export const DECAY_THRESHOLD = 0.15;       // Resource ratio below which roots decay
export const MYCELIUM_SPREAD_CHANCE = 0.02;

// Input
export const KEY = {
  FORWARD: ['KeyW', 'ArrowUp'],
  BACK: ['KeyS', 'ArrowDown'],
  LEFT: ['KeyA', 'ArrowLeft'],
  RIGHT: ['KeyD', 'ArrowRight'],
  UP: ['Space'],
  DOWN: ['ShiftLeft', 'ShiftRight'],
  PAUSE: ['Escape', 'KeyP'],
  CONFIRM: ['Enter', 'KeyE'],
  CYCLE_ROOT: ['KeyQ', 'Digit1', 'Digit2', 'Digit3', 'Digit4'],
};

// UI
export const UI_COLORS = {
  bg: 'rgba(10, 15, 10, 0.9)',
  border: '#4a6b3a',
  text: '#c8e8b8',
  accent: '#8fbc8f',
  warning: '#ffaa44',
  danger: '#ff4444',
  water: '#3aa8ff',
  nutrient: '#c8a0ff',
  health: '#ff6b6b',
};