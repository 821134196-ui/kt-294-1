import type { Vec2, CarState, Track, TrackTile, TerrainType } from '../types';

export function vec2(x: number = 0, y: number = 0): Vec2 {
  return { x, y };
}

export function vec2Add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function vec2Sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function vec2Scale(v: Vec2, s: number): Vec2 {
  return { x: v.x * s, y: v.y * s };
}

export function vec2Dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function vec2Cross(a: Vec2, b: Vec2): number {
  return a.x * b.y - a.y * b.x;
}

export function vec2Length(v: Vec2): number {
  return Math.sqrt(v.x * v.x + v.y * v.y);
}

export function vec2LengthSq(v: Vec2): number {
  return v.x * v.x + v.y * v.y;
}

export function vec2Normalize(v: Vec2): Vec2 {
  const len = vec2Length(v);
  if (len < 0.0001) return { x: 0, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

export function vec2Rotate(v: Vec2, angle: number): Vec2 {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: v.x * cos - v.y * sin,
    y: v.x * sin + v.y * cos,
  };
}

export function vec2Distance(a: Vec2, b: Vec2): number {
  return vec2Length(vec2Sub(a, b));
}

export function vec2DistanceSq(a: Vec2, b: Vec2): number {
  return vec2LengthSq(vec2Sub(a, b));
}

export function vec2Lerp(a: Vec2, b: Vec2, t: number): Vec2 {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function normalizeAngle(angle: number): number {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function angleDifference(a: number, b: number): number {
  return normalizeAngle(a - b);
}

export function formatTime(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const milliseconds = Math.floor((ms % 1000) / 10);
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${milliseconds.toString().padStart(2, '0')}`;
}

export function formatSpeed(speed: number): string {
  const kmh = Math.abs(speed * 3.6);
  return `${Math.round(kmh)}`;
}

export function pointInRect(point: Vec2, rect: { x: number; y: number; width: number; height: number }): boolean {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

export function pointInOrientedRect(
  point: Vec2,
  center: Vec2,
  width: number,
  height: number,
  angle: number
): boolean {
  const local = vec2Rotate(vec2Sub(point, center), -angle);
  return (
    Math.abs(local.x) <= width / 2 &&
    Math.abs(local.y) <= height / 2
  );
}

export function getTerrainAtPosition(track: Track, position: Vec2): TerrainType {
  for (const tile of track.tiles) {
    if (pointInRect(position, tile)) {
      return tile.terrain;
    }
  }
  return 'grass';
}

export function getTileAtPosition(track: Track, position: Vec2): TrackTile | null {
  for (const tile of track.tiles) {
    if (pointInRect(position, tile)) {
      return tile;
    }
  }
  return null;
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

export function getNextCheckpointPosition(track: Track, currentCheckpoint: number): Vec2 {
  const nextIndex = (currentCheckpoint + 1) % track.checkpoints.length;
  return track.checkpoints[nextIndex];
}

export function getPreviousCheckpointPosition(track: Track, currentCheckpoint: number): Vec2 {
  const prevIndex = currentCheckpoint === 0 ? track.checkpoints.length - 1 : currentCheckpoint - 1;
  return track.checkpoints[prevIndex];
}

export function findNearestCheckpoint(track: Track, position: Vec2): { index: number; distance: number } {
  let nearestIndex = 0;
  let nearestDistance = Infinity;
  
  for (let i = 0; i < track.checkpoints.length; i++) {
    const distance = vec2Distance(position, track.checkpoints[i]);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = i;
    }
  }
  
  return { index: nearestIndex, distance: nearestDistance };
}

export function isPointOnTrack(track: Track, position: Vec2): boolean {
  for (const tile of track.tiles) {
    if (tile.terrain === 'asphalt' || tile.terrain === 'speedBoost' || tile.terrain === 'slowZone') {
      if (pointInRect(position, tile)) {
        return true;
      }
    }
  }
  return false;
}

export function calculateRacePosition(cars: CarState[]): Map<string, number> {
  const sorted = [...cars].sort((a, b) => {
    if (a.currentLap !== b.currentLap) {
      return b.currentLap - a.currentLap;
    }
    return b.currentCheckpoint - a.currentCheckpoint;
  });
  
  const positions = new Map<string, number>();
  sorted.forEach((car, index) => {
    positions.set(car.id, index + 1);
  });
  
  return positions;
}

export function downloadData(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function loadJSONFile<T = unknown>(file: File): Promise<T> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        resolve(data as T);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsText(file);
  });
}
