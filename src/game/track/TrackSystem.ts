import type { Track, TrackTile, CarState, Vec2, Penalty } from '../types';
import { GAME_CONFIG } from '../constants';
import {
  vec2Distance, vec2Sub, vec2Dot, vec2Normalize, pointInRect,
  getNextCheckpointPosition, angleDifference, generateId
} from '../utils/math';

export class TrackSystem {
  private track: Track;
  private checkpointRadii: number[];
  private visitedCheckpoints: Map<string, Set<number>>;
  private penalties: Map<string, Penalty[]>;
  private lastPositions: Map<string, Vec2>;
  private shortcutDetectors: Array<{ start: Vec2; end: Vec2; radius: number }>;
  private wrongWayThreshold: number;
  private offTrackTime: Map<string, number>;

  constructor(track: Track) {
    this.track = track;
    this.checkpointRadii = track.checkpoints.map(() => 80);
    this.visitedCheckpoints = new Map();
    this.penalties = new Map();
    this.lastPositions = new Map();
    this.shortcutDetectors = [];
    this.wrongWayThreshold = Math.PI / 2;
    this.offTrackTime = new Map();
    this.buildShortcutDetectors();
  }

  private buildShortcutDetectors(): void {
    for (let i = 0; i < this.track.checkpoints.length; i++) {
      const next = (i + 1) % this.track.checkpoints.length;
      this.shortcutDetectors.push({
        start: this.track.checkpoints[i],
        end: this.track.checkpoints[next],
        radius: 150,
      });
    }
  }

  getTrack(): Track {
    return { ...this.track };
  }

  setTrack(track: Track): void {
    this.track = track;
    this.checkpointRadii = track.checkpoints.map(() => 80);
    this.visitedCheckpoints.clear();
    this.penalties.clear();
    this.shortcutDetectors = [];
    this.buildShortcutDetectors();
  }

  registerCar(carId: string): void {
    this.visitedCheckpoints.set(carId, new Set());
    this.penalties.set(carId, []);
    this.lastPositions.set(carId, { ...this.track.startPosition });
    this.offTrackTime.set(carId, 0);
  }

  unregisterCar(carId: string): void {
    this.visitedCheckpoints.delete(carId);
    this.penalties.delete(carId);
    this.lastPositions.delete(carId);
    this.offTrackTime.delete(carId);
  }

  update(carState: CarState, currentTime: number): {
    checkpointPassed: number | null;
    lapCompleted: boolean;
    penalties: Penalty[];
  } {
    const result = {
      checkpointPassed: null as number | null,
      lapCompleted: false,
      penalties: [] as Penalty[],
    };

    const carId = carState.id;
    const position = carState.position;
    const velocity = { x: position.x - (this.lastPositions.get(carId)?.x ?? position.x),
                      y: position.y - (this.lastPositions.get(carId)?.y ?? position.y) };

    this.lastPositions.set(carId, { ...position });

    const checkpointResult = this.checkCheckpoints(carState, position, currentTime);
    if (checkpointResult !== null) {
      result.checkpointPassed = checkpointResult;
      const visited = this.visitedCheckpoints.get(carId) ?? new Set();
      visited.add(checkpointResult);
      
      const nextCheckpoint = (carState.currentCheckpoint + 1) % this.track.checkpoints.length;
      if (checkpointResult === nextCheckpoint) {
        if (checkpointResult === 0 && visited.size >= this.track.checkpoints.length) {
          result.lapCompleted = true;
          visited.clear();
        }
      }
    }

    const newPenalties: Penalty[] = [];

    if (this.checkWrongWay(carState, velocity)) {
      const penalty: Penalty = {
        type: 'wrongWay',
        time: GAME_CONFIG.PENALTY_WRONG_WAY,
        lap: carState.currentLap,
        message: '逆行违规！',
      };
      newPenalties.push(penalty);
    }

    if (this.checkCutTrack(carState, position)) {
      const penalty: Penalty = {
        type: 'cutTrack',
        time: GAME_CONFIG.PENALTY_CUT_TRACK,
        lap: carState.currentLap,
        message: '切道违规！',
      };
      newPenalties.push(penalty);
    }

    if (this.checkOffTrack(carState, position, currentTime)) {
      const penalty: Penalty = {
        type: 'offTrack',
        time: GAME_CONFIG.PENALTY_OFF_TRACK,
        lap: carState.currentLap,
        message: '驶出赛道！',
      };
      newPenalties.push(penalty);
    }

    if (newPenalties.length > 0) {
      const carPenalties = this.penalties.get(carId) ?? [];
      carPenalties.push(...newPenalties);
      this.penalties.set(carId, carPenalties);
      result.penalties = newPenalties;
    }

    return result;
  }

  private checkCheckpoints(
    carState: CarState,
    position: Vec2,
    currentTime: number
  ): number | null {
    void currentTime;
    const nextCheckpoint = (carState.currentCheckpoint + 1) % this.track.checkpoints.length;
    const checkpointPosition = this.track.checkpoints[nextCheckpoint];
    const radius = this.checkpointRadii[nextCheckpoint];

    const distance = vec2Distance(position, checkpointPosition);

    if (distance < radius) {
      return nextCheckpoint;
    }

    const prevPosition = this.lastPositions.get(carState.id);
    if (prevPosition) {
      const lineVec = vec2Sub(position, prevPosition);
      const toCheckpoint = vec2Sub(checkpointPosition, prevPosition);
      const t = vec2Dot(toCheckpoint, lineVec) / Math.max(1, vec2Dot(lineVec, lineVec));

      if (t >= 0 && t <= 1) {
        const closestPoint = {
          x: prevPosition.x + lineVec.x * t,
          y: prevPosition.y + lineVec.y * t,
        };
        const crossDistance = vec2Distance(checkpointPosition, closestPoint);
        if (crossDistance < radius) {
          return nextCheckpoint;
        }
      }
    }

    return null;
  }

  private checkWrongWay(carState: CarState, velocity: Vec2): boolean {
    const nextCheckpoint = (carState.currentCheckpoint + 1) % this.track.checkpoints.length;
    const targetPosition = this.track.checkpoints[nextCheckpoint];
    const toTarget = vec2Normalize(vec2Sub(targetPosition, carState.position));
    const velocityDir = vec2Normalize(velocity);

    if (Math.abs(velocityDir.x) < 0.01 && Math.abs(velocityDir.y) < 0.01) {
      return false;
    }

    const angle = Math.acos(Math.max(-1, Math.min(1, vec2Dot(toTarget, velocityDir))));
    return angle > this.wrongWayThreshold;
  }

  private checkCutTrack(carState: CarState, position: Vec2): boolean {
    const visited = this.visitedCheckpoints.get(carState.id) ?? new Set();
    const nextCheckpoint = (carState.currentCheckpoint + 1) % this.track.checkpoints.length;

    for (let i = 0; i < this.track.checkpoints.length; i++) {
      if (i === carState.currentCheckpoint || i === nextCheckpoint) continue;
      if (visited.has(i)) continue;

      const cpPosition = this.track.checkpoints[i];
      const distance = vec2Distance(position, cpPosition);
      const radius = this.checkpointRadii[i];

      if (distance < radius) {
        const segmentIndex = this.track.isClockwise
          ? (i - carState.currentCheckpoint + this.track.checkpoints.length) % this.track.checkpoints.length
          : (carState.currentCheckpoint - i + this.track.checkpoints.length) % this.track.checkpoints.length;

        if (segmentIndex > 1 && segmentIndex < this.track.checkpoints.length - 1) {
          return true;
        }
      }
    }

    return false;
  }

  private checkOffTrack(carState: CarState, position: Vec2, currentTime: number): boolean {
    void currentTime;
    let onValidSurface = false;

    for (const tile of this.track.tiles) {
      if (tile.terrain === 'asphalt' || tile.terrain === 'speedBoost' ||
          tile.terrain === 'slowZone' || tile.terrain === 'rumble') {
        if (pointInRect(position, tile)) {
          onValidSurface = true;
          break;
        }
      }
    }

    if (!onValidSurface) {
      const currentOffTrack = this.offTrackTime.get(carState.id) ?? 0;
      if (currentOffTrack === 0) {
        this.offTrackTime.set(carState.id, currentTime);
      } else if (currentTime - currentOffTrack > 3000) {
        this.offTrackTime.set(carState.id, 0);
        return true;
      }
    } else {
      this.offTrackTime.set(carState.id, 0);
    }

    return false;
  }

  validateLap(carState: CarState): boolean {
    const visited = this.visitedCheckpoints.get(carState.id) ?? new Set();
    return visited.size >= this.track.checkpoints.length;
  }

  getPenalties(carId: string): Penalty[] {
    return this.penalties.get(carId) ?? [];
  }

  clearPenalties(carId: string): void {
    this.penalties.set(carId, []);
  }

  getAllPenalties(): Map<string, Penalty[]> {
    return new Map(this.penalties);
  }

  getStartPosition(): Vec2 {
    return { ...this.track.startPosition };
  }

  getStartAngle(): number {
    return this.track.startAngle;
  }

  getCheckpointPosition(index: number): Vec2 {
    return { ...this.track.checkpoints[index % this.track.checkpoints.length] };
  }

  getCheckpointCount(): number {
    return this.track.checkpoints.length;
  }

  getTotalLaps(): number {
    return this.track.totalLaps;
  }

  isOnTrack(position: Vec2): boolean {
    for (const tile of this.track.tiles) {
      if (tile.terrain === 'asphalt' || tile.terrain === 'speedBoost' ||
          tile.terrain === 'slowZone' || tile.terrain === 'rumble') {
        if (pointInRect(position, tile)) {
          return true;
        }
      }
    }
    return false;
  }

  getTrackBounds(): { minX: number; maxX: number; minY: number; maxY: number } {
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;

    for (const tile of this.track.tiles) {
      minX = Math.min(minX, tile.x);
      maxX = Math.max(maxX, tile.x + tile.width);
      minY = Math.min(minY, tile.y);
      maxY = Math.max(maxY, tile.y + tile.height);
    }

    return { minX, maxX, minY, maxY };
  }

  addTile(tile: Omit<TrackTile, 'id'>): void {
    this.track.tiles.push({
      ...tile,
    });
  }

  addCheckpoint(position: Vec2): void {
    this.track.checkpoints.push({ ...position });
    this.checkpointRadii.push(80);
    this.shortcutDetectors = [];
    this.buildShortcutDetectors();
  }

  removeTile(index: number): void {
    if (index >= 0 && index < this.track.tiles.length) {
      this.track.tiles.splice(index, 1);
    }
  }

  removeCheckpoint(index: number): void {
    if (index >= 0 && index < this.track.checkpoints.length) {
      this.track.checkpoints.splice(index, 1);
      this.checkpointRadii.splice(index, 1);
      this.shortcutDetectors = [];
      this.buildShortcutDetectors();
    }
  }

  exportTrack(): string {
    return JSON.stringify(this.track, null, 2);
  }

  static importTrack(json: string): Track {
    const data = JSON.parse(json);
    return {
      ...data,
      id: data.id || generateId(),
      createdAt: data.createdAt || Date.now(),
    };
  }

  getNearestRoadPoint(position: Vec2): Vec2 {
    let nearestPoint: Vec2 = { ...position };
    let minDistance = Infinity;

    for (const tile of this.track.tiles) {
      if (tile.terrain !== 'asphalt' && tile.terrain !== 'speedBoost') continue;

      const cx = tile.x + tile.width / 2;
      const cy = tile.y + tile.height / 2;
      const distance = Math.sqrt((position.x - cx) ** 2 + (position.y - cy) ** 2);

      if (distance < minDistance) {
        minDistance = distance;
        nearestPoint = { x: cx, y: cy };
      }
    }

    return nearestPoint;
  }

  getTrackDirectionAt(checkpointIndex: number): number {
    const nextIndex = (checkpointIndex + 1) % this.track.checkpoints.length;
    const current = this.track.checkpoints[checkpointIndex];
    const next = this.track.checkpoints[nextIndex];
    return Math.atan2(next.y - current.y, next.x - current.x);
  }

  getApproachingAngle(carState: CarState): number {
    const trackDirection = this.getTrackDirectionAt(carState.currentCheckpoint);
    return angleDifference(carState.angle, trackDirection);
  }

  getDistanceToNextCheckpoint(position: Vec2, currentCheckpoint: number): number {
    const nextIndex = (currentCheckpoint + 1) % this.track.checkpoints.length;
    return vec2Distance(position, this.track.checkpoints[nextIndex]);
  }

  getProgress(carState: CarState): number {
    const nextCp = getNextCheckpointPosition(this.track, carState.currentCheckpoint);
    const distToNext = vec2Distance(carState.position, nextCp);
    const prevCp = this.track.checkpoints[carState.currentCheckpoint];
    const totalDist = vec2Distance(prevCp, nextCp);
    const progress = Math.max(0, 1 - distToNext / Math.max(totalDist, 1));
    return (carState.currentCheckpoint + progress) / this.track.checkpoints.length;
  }

  getGridPosition(gridIndex: number, totalCars: number): { position: Vec2; angle: number } {
    const perRow = Math.ceil(Math.sqrt(totalCars));
    const row = Math.floor(gridIndex / perRow);
    const col = gridIndex % perRow;
    
    const spacing = 60;
    const offsetX = (col - perRow / 2 + 0.5) * spacing;
    const offsetY = (row) * spacing - 50;

    const angle = this.track.startAngle;
    const offset = {
      x: offsetX * Math.cos(angle) - offsetY * Math.sin(angle),
      y: offsetX * Math.sin(angle) + offsetY * Math.cos(angle),
    };

    return {
      position: {
        x: this.track.startPosition.x + offset.x,
        y: this.track.startPosition.y + offset.y,
      },
      angle: angle,
    };
  }

  reset(): void {
    this.visitedCheckpoints.forEach(visited => visited.clear());
    this.penalties.forEach(penalties => penalties.length = 0);
    this.offTrackTime.forEach((_, key) => this.offTrackTime.set(key, 0));
  }
}
