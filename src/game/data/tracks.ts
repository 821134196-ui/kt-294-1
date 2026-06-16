import type { Track, TrackTile } from '../types';
import { generateId } from '../utils/math';

function createOvalTrack(
  centerX: number,
  centerY: number,
  width: number,
  height: number,
  roadWidth: number,
  tileSize: number
): TrackTile[] {
  const tiles: TrackTile[] = [];
  const steps = 64;

  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const nextAngle = ((i + 1) / steps) * Math.PI * 2;

    const rx = width / 2 - roadWidth / 2;
    const ry = height / 2 - roadWidth / 2;

    for (let j = 0; j < 3; j++) {
      const r = j * tileSize;
      const x1 = centerX + Math.cos(angle) * (rx + r);
      const y1 = centerY + Math.sin(angle) * (ry + r);
      const x2 = centerX + Math.cos(nextAngle) * (rx + r);
      const y2 = centerY + Math.sin(nextAngle) * (ry + r);

      const cx = (x1 + x2) / 2;
      const cy = (y1 + y2) / 2;

      tiles.push({
        x: cx - tileSize / 2,
        y: cy - tileSize / 2,
        width: tileSize,
        height: tileSize,
        terrain: 'asphalt',
      });
    }
  }

  return tiles;
}

function addSpeedBoost(
  tiles: TrackTile[],
  x: number,
  y: number,
  width: number,
  height: number
): void {
  tiles.push({
    x, y, width, height,
    terrain: 'speedBoost',
  });
}

function addSlowZone(
  tiles: TrackTile[],
  x: number,
  y: number,
  width: number,
  height: number
): void {
  tiles.push({
    x, y, width, height,
    terrain: 'slowZone',
  });
}

function addOilPatch(
  tiles: TrackTile[],
  x: number,
  y: number,
  width: number,
  height: number
): void {
  tiles.push({
    x, y, width, height,
    terrain: 'oil',
  });
}

function addRumbleStrip(
  tiles: TrackTile[],
  x: number,
  y: number,
  width: number,
  height: number
): void {
  tiles.push({
    x, y, width, height,
    terrain: 'rumble',
  });
}

function createStartLine(
  tiles: TrackTile[],
  x: number,
  y: number,
  width: number,
  height: number,
  angle: number = 0
): void {
  tiles.push({
    x, y, width, height,
    terrain: 'asphalt',
    isStartLine: true,
    rotation: angle,
  });
}



function addShortcut(
  tiles: TrackTile[],
  x: number,
  y: number,
  width: number,
  height: number
): void {
  tiles.push({
    x, y, width, height,
    terrain: 'gravel',
    isShortcut: true,
  });
}

function addGrass(
  tiles: TrackTile[],
  x: number,
  y: number,
  width: number,
  height: number
): void {
  tiles.push({
    x, y, width, height,
    terrain: 'grass',
  });
}

const TILE_SIZE = 40;

export const TRACKS: Track[] = [
  {
    id: 'oval_speedway',
    name: '椭圆高速赛道',
    description: '经典的椭圆形高速赛道，适合测试最高速度',
    tiles: (() => {
      const tiles = createOvalTrack(800, 600, 1000, 600, 120, TILE_SIZE);
      
      addSpeedBoost(tiles, 800 - 30, 300 - 30, 60, 60);
      addSpeedBoost(tiles, 800 - 30, 900 - 30, 60, 60);
      
      addOilPatch(tiles, 300 - 20, 450 - 20, 40, 40);
      addOilPatch(tiles, 1300 - 20, 750 - 20, 40, 40);
      
      createStartLine(tiles, 300 - 30, 600 - 10, 60, 20, 0);
      
      return tiles;
    })(),
    checkpoints: [
      { x: 300, y: 600 },
      { x: 800, y: 300 },
      { x: 1300, y: 600 },
      { x: 800, y: 900 },
    ],
    startPosition: { x: 280, y: 600 },
    startAngle: 0,
    width: 1600,
    height: 1200,
    tileSize: TILE_SIZE,
    totalLaps: 3,
    isClockwise: true,
    author: 'Game Developer',
    createdAt: Date.now(),
  },
  {
    id: 'city_circuit',
    name: '城市街道赛道',
    description: '复杂的城市街道，包含大量弯道和捷径',
    tiles: (() => {
      const tiles: TrackTile[] = [];
      const roadWidth = 80;

      tiles.push({ x: 200, y: 200, width: 400, height: roadWidth, terrain: 'asphalt' });
      tiles.push({ x: 600, y: 200, width: roadWidth, height: 400, terrain: 'asphalt' });
      tiles.push({ x: 200, y: 600, width: 480, height: roadWidth, terrain: 'asphalt' });
      tiles.push({ x: 200, y: 200, width: roadWidth, height: 480, terrain: 'asphalt' });
      
      tiles.push({ x: 800, y: 200, width: 400, height: roadWidth, terrain: 'asphalt' });
      tiles.push({ x: 1200, y: 200, width: roadWidth, height: 600, terrain: 'asphalt' });
      tiles.push({ x: 600, y: 800, width: 600, height: roadWidth, terrain: 'asphalt' });
      
      addSpeedBoost(tiles, 350, 180, 80, 40);
      addSpeedBoost(tiles, 1000, 180, 80, 40);
      addSpeedBoost(tiles, 900, 780, 80, 40);
      
      addSlowZone(tiles, 580, 400, 40, 80);
      addSlowZone(tiles, 1180, 500, 40, 80);
      
      addOilPatch(tiles, 750, 650, 50, 30);
      
      addRumbleStrip(tiles, 180, 180, 40, 40);
      addRumbleStrip(tiles, 180, 780, 40, 40);
      addRumbleStrip(tiles, 1240, 180, 40, 40);
      addRumbleStrip(tiles, 1240, 780, 40, 40);
      
      addShortcut(tiles, 400, 400, 100, 100);
      
      createStartLine(tiles, 300, 190, 60, 20, 0);
      
      return tiles;
    })(),
    checkpoints: [
      { x: 400, y: 240 },
      { x: 640, y: 400 },
      { x: 400, y: 640 },
      { x: 240, y: 400 },
      { x: 1000, y: 240 },
      { x: 1240, y: 500 },
      { x: 900, y: 840 },
    ],
    startPosition: { x: 300, y: 240 },
    startAngle: 0,
    width: 1500,
    height: 1000,
    tileSize: TILE_SIZE,
    totalLaps: 3,
    isClockwise: true,
    author: 'Game Developer',
    createdAt: Date.now(),
  },
  {
    id: 'rally_cross',
    name: '拉力越野赛道',
    description: '混合路面赛道，包含大量非铺装区域',
    tiles: (() => {
      const tiles: TrackTile[] = [];
      const roadWidth = 100;

      tiles.push({ x: 100, y: 300, width: 600, height: roadWidth, terrain: 'asphalt' });
      tiles.push({ x: 700, y: 100, width: roadWidth, height: 300, terrain: 'asphalt' });
      tiles.push({ x: 700, y: 100, width: 500, height: roadWidth, terrain: 'gravel' });
      tiles.push({ x: 1200, y: 100, width: roadWidth, height: 500, terrain: 'gravel' });
      tiles.push({ x: 700, y: 600, width: 500, height: roadWidth, terrain: 'asphalt' });
      tiles.push({ x: 400, y: 400, width: 300, height: roadWidth, terrain: 'gravel' });
      tiles.push({ x: 100, y: 400, width: roadWidth, height: 300, terrain: 'asphalt' });
      tiles.push({ x: 100, y: 700, width: 600, height: roadWidth, terrain: 'gravel' });
      
      addSpeedBoost(tiles, 350, 280, 80, 40);
      addSpeedBoost(tiles, 950, 580, 80, 40);
      
      addOilPatch(tiles, 850, 180, 40, 40);
      addOilPatch(tiles, 300, 680, 40, 40);
      
      addSlowZone(tiles, 1250, 300, 50, 100);
      
      addShortcut(tiles, 550, 500, 80, 80);
      
      createStartLine(tiles, 300, 290, 60, 20, 0);
      
      for (let i = 0; i < 15; i++) {
        const gx = 100 + Math.random() * 1200;
        const gy = 100 + Math.random() * 700;
        addGrass(tiles, gx, gy, 30 + Math.random() * 40, 30 + Math.random() * 40);
      }
      
      return tiles;
    })(),
    checkpoints: [
      { x: 400, y: 350 },
      { x: 750, y: 250 },
      { x: 950, y: 150 },
      { x: 1250, y: 350 },
      { x: 950, y: 650 },
      { x: 550, y: 450 },
      { x: 150, y: 550 },
      { x: 400, y: 750 },
    ],
    startPosition: { x: 300, y: 350 },
    startAngle: 0,
    width: 1400,
    height: 900,
    tileSize: TILE_SIZE,
    totalLaps: 3,
    isClockwise: true,
    author: 'Game Developer',
    createdAt: Date.now(),
  },
];

export function getTrackById(id: string): Track | undefined {
  return TRACKS.find(track => track.id === id);
}

export function exportTrackToJSON(track: Track): string {
  return JSON.stringify(track, null, 2);
}

export function importTrackFromJSON(json: string): Track {
  const data = JSON.parse(json);
  return {
    ...data,
    id: data.id || generateId(),
    createdAt: data.createdAt || Date.now(),
  };
}

export function createEmptyTrack(): Track {
  return {
    id: generateId(),
    name: 'New Track',
    tiles: [],
    checkpoints: [],
    startPosition: { x: 500, y: 500 },
    startAngle: 0,
    width: 1000,
    height: 800,
    tileSize: TILE_SIZE,
    totalLaps: 3,
    isClockwise: true,
    createdAt: Date.now(),
  };
}

export function validateTrack(track: Track): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (track.checkpoints.length < 3) {
    errors.push('赛道至少需要3个检查点');
  }

  if (track.tiles.filter(t => t.isStartLine).length === 0) {
    errors.push('赛道需要一个起跑线');
  }

  if (track.tiles.length < 10) {
    errors.push('赛道瓷砖数量过少');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
