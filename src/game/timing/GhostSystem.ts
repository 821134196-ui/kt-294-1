import type {
  GhostData, GhostFrame, InputFrame, CarState, InputState,
  CarParams, LapRecord, RaceResult, Penalty
} from '../types';
import { GAME_CONFIG, GHOST_FORMAT_VERSION } from '../constants';
import { generateId, vec2Lerp, lerp } from '../utils/math';

export class TimingSystem {
  private startTime: number;
  private currentTime: number;
  private lapStartTimes: Map<string, number>;
  private lapRecords: Map<string, LapRecord[]>;
  private sectorTimes: Map<string, number[]>;
  private bestLapTimes: Map<string, number>;
  private bestTotalTime: Map<string, number>;
  private penalties: Map<string, Penalty[]>;
  private isRunning: boolean;

  constructor() {
    this.startTime = 0;
    this.currentTime = 0;
    this.lapStartTimes = new Map();
    this.lapRecords = new Map();
    this.sectorTimes = new Map();
    this.bestLapTimes = new Map();
    this.bestTotalTime = new Map();
    this.penalties = new Map();
    this.isRunning = false;
  }

  start(currentTime: number): void {
    this.startTime = currentTime;
    this.currentTime = currentTime;
    this.isRunning = true;
  }

  stop(): void {
    this.isRunning = false;
  }

  reset(): void {
    this.startTime = 0;
    this.currentTime = 0;
    this.lapStartTimes.clear();
    this.lapRecords.clear();
    this.sectorTimes.clear();
    this.bestLapTimes.clear();
    this.bestTotalTime.clear();
    this.penalties.clear();
    this.isRunning = false;
  }

  update(currentTime: number): void {
    if (this.isRunning) {
      this.currentTime = currentTime;
    }
  }

  registerCar(carId: string): void {
    this.lapStartTimes.set(carId, 0);
    this.lapRecords.set(carId, []);
    this.sectorTimes.set(carId, []);
    this.penalties.set(carId, []);
  }

  unregisterCar(carId: string): void {
    this.lapStartTimes.delete(carId);
    this.lapRecords.delete(carId);
    this.sectorTimes.delete(carId);
    this.bestLapTimes.delete(carId);
    this.bestTotalTime.delete(carId);
    this.penalties.delete(carId);
  }

  startLap(carId: string, lapNumber: number, currentTime: number): void {
    this.lapStartTimes.set(carId, currentTime);
    this.sectorTimes.set(carId, []);
  }

  completeLap(carId: string, lapNumber: number, currentTime: number, valid: boolean = true): LapRecord {
    const lapStartTime = this.lapStartTimes.get(carId) ?? currentTime;
    const rawTime = currentTime - lapStartTime;
    const penalties = this.penalties.get(carId) ?? [];
    const penaltyTime = penalties.reduce((sum, p) => sum + p.time, 0);
    const totalTime = rawTime + penaltyTime;

    const lapRecord: LapRecord = {
      lapNumber,
      time: totalTime,
      penalties: [...penalties],
      isValid: valid && totalTime > GAME_CONFIG.MIN_LAP_TIME && totalTime < GAME_CONFIG.MAX_LAP_TIME,
      sectors: [...(this.sectorTimes.get(carId) ?? [])],
    };

    const records = this.lapRecords.get(carId) ?? [];
    records.push(lapRecord);
    this.lapRecords.set(carId, records);

    if (lapRecord.isValid) {
      const currentBest = this.bestLapTimes.get(carId);
      if (!currentBest || totalTime < currentBest) {
        this.bestLapTimes.set(carId, totalTime);
      }
    }

    this.penalties.set(carId, []);
    return lapRecord;
  }

  addSectorTime(carId: string, currentTime: number): void {
    const lapStartTime = this.lapStartTimes.get(carId) ?? currentTime;
    const sectors = this.sectorTimes.get(carId) ?? [];
    sectors.push(currentTime - lapStartTime);
    this.sectorTimes.set(carId, sectors);
  }

  addPenalty(carId: string, penalty: Penalty): void {
    const penalties = this.penalties.get(carId) ?? [];
    penalties.push(penalty);
    this.penalties.set(carId, penalties);
  }

  getElapsedTime(): number {
    return this.isRunning ? this.currentTime - this.startTime : 0;
  }

  getCurrentLapTime(carId: string): number {
    const lapStartTime = this.lapStartTimes.get(carId);
    if (!lapStartTime || !this.isRunning) return 0;
    return this.currentTime - lapStartTime;
  }

  getBestLapTime(carId: string): number | null {
    return this.bestLapTimes.get(carId) ?? null;
  }

  getTotalTime(carId: string): number {
    const records = this.lapRecords.get(carId) ?? [];
    return records.reduce((sum, lap) => sum + lap.time, 0);
  }

  getLapRecords(carId: string): LapRecord[] {
    return this.lapRecords.get(carId) ?? [];
  }

  getPenalties(carId: string): Penalty[] {
    return this.penalties.get(carId) ?? [];
  }

  getRaceResults(cars: CarState[], totalLaps: number): RaceResult[] {
    void totalLaps;
    const results: RaceResult[] = cars.map(car => {
      const records = this.getLapRecords(car.id);
      const validLaps = records.filter(r => r.isValid);
      const completedLaps = records.length;
      void completedLaps;
      const bestLap = validLaps.length > 0
        ? Math.min(...validLaps.map(r => r.time))
        : 0;
      const totalTime = this.getTotalTime(car.id);
      const allPenalties = records.flatMap(r => r.penalties);
      const isNewBest = this.checkNewBest(car.id, totalTime);

      return {
        position: 0,
        carId: car.id,
        playerName: car.name,
        totalTime: totalTime,
        bestLap: bestLap,
        laps: records,
        penalties: allPenalties,
        isNewBest: isNewBest,
        driftScore: 0,
      };
    });

    results.sort((a, b) => {
      const aCompleted = a.laps.filter(r => r.isValid).length;
      const bCompleted = b.laps.filter(r => r.isValid).length;
      
      if (aCompleted !== bCompleted) {
        return bCompleted - aCompleted;
      }
      return a.totalTime - b.totalTime;
    });

    results.forEach((result, index) => {
      result.position = index + 1;
    });

    return results;
  }

  private checkNewBest(carId: string, totalTime: number): boolean {
    const previousBest = this.bestTotalTime.get(carId);
    if (!previousBest || totalTime < previousBest) {
      this.bestTotalTime.set(carId, totalTime);
      return true;
    }
    return false;
  }

  saveBestTimesToStorage(): void {
    const data: Record<string, number> = {};
    this.bestTotalTime.forEach((time, carId) => {
      data[carId] = time;
    });
    localStorage.setItem('race_best_times', JSON.stringify(data));
  }

  loadBestTimesFromStorage(): void {
    try {
      const data = localStorage.getItem('race_best_times');
      if (data) {
        const parsed = JSON.parse(data);
        Object.entries(parsed).forEach(([carId, time]) => {
          this.bestTotalTime.set(carId, time as number);
        });
      }
    } catch (e) {
      console.error('Failed to load best times:', e);
    }
  }
}

export class GhostRecorder {
  private trackId: string;
  private carId: string;
  private carParams: CarParams;
  private playerName: string;
  private recordType: 'trajectory' | 'input';
  private frames: GhostFrame[];
  private inputFrames: InputFrame[];
  private startTime: number;
  private lastFrameTime: number;
  private isRecording: boolean;
  private totalLaps: number;
  private currentBestLap: number;
  private completedLaps: number;

  constructor(
    trackId: string,
    carId: string,
    carParams: CarParams,
    playerName: string = 'Player',
    recordType: 'trajectory' | 'input' = 'trajectory'
  ) {
    this.trackId = trackId;
    this.carId = carId;
    this.carParams = { ...carParams };
    this.playerName = playerName;
    this.recordType = recordType;
    this.frames = [];
    this.inputFrames = [];
    this.startTime = 0;
    this.lastFrameTime = 0;
    this.isRecording = false;
    this.totalLaps = 0;
    this.currentBestLap = Infinity;
    this.completedLaps = 0;
  }

  start(currentTime: number): void {
    this.startTime = currentTime;
    this.lastFrameTime = currentTime;
    this.isRecording = true;
    this.frames = [];
    this.inputFrames = [];
    this.completedLaps = 0;
  }

  stop(): GhostData | null {
    this.isRecording = false;
    if (this.frames.length === 0) return null;

    const totalTime = this.frames[this.frames.length - 1].timestamp;
    
    return {
      id: generateId(),
      trackId: this.trackId,
      carId: this.carId,
      playerName: this.playerName,
      totalTime: totalTime,
      bestLap: this.currentBestLap,
      totalLaps: this.completedLaps,
      frames: this.frames,
      inputFrames: this.recordType === 'input' ? this.inputFrames : undefined,
      createdAt: Date.now(),
      version: GHOST_FORMAT_VERSION,
      carParams: { ...this.carParams },
      recordType: this.recordType,
    };
  }

  getCompletedLaps(): number {
    return this.completedLaps;
  }

  recordFrame(
    currentTime: number,
    carState: CarState,
    input: InputState
  ): void {
    if (!this.isRecording) return;

    const timestamp = currentTime - this.startTime;
    
    if (timestamp - this.lastFrameTime >= GAME_CONFIG.RECORD_FRAME_INTERVAL) {
      this.frames.push({
        timestamp,
        position: { ...carState.position },
        angle: carState.angle,
        speed: carState.speed,
        isDrifting: carState.isDrifting,
        input: this.recordType === 'trajectory' ? { ...input } : undefined,
      });

      if (this.recordType === 'input') {
        this.inputFrames.push({
          timestamp,
          input: { ...input },
        });
      }

      this.lastFrameTime = timestamp;
    }
  }

  onLapComplete(lapTime: number): void {
    this.completedLaps++;
    if (lapTime < this.currentBestLap) {
      this.currentBestLap = lapTime;
    }
  }

  setTotalLaps(laps: number): void {
    this.totalLaps = laps;
  }

  getTotalLaps(): number {
    return this.totalLaps;
  }

  isActive(): boolean {
    return this.isRecording;
  }

  getFrameCount(): number {
    return this.frames.length;
  }

  reset(): void {
    this.frames = [];
    this.inputFrames = [];
    this.startTime = 0;
    this.lastFrameTime = 0;
    this.isRecording = false;
    this.completedLaps = 0;
  }
}

export class GhostPlayer {
  private ghostData: GhostData | null;
  private currentFrameIndex: number;
  private startTime: number;
  private isPlaying: boolean;
  private interpolatedState: GhostFrame | null;
  private currentTime: number;

  constructor(ghostData: GhostData | null = null) {
    this.ghostData = ghostData;
    this.currentFrameIndex = 0;
    this.startTime = 0;
    this.isPlaying = false;
    this.interpolatedState = null;
    this.currentTime = 0;
  }

  setGhostData(ghostData: GhostData | null): void {
    this.ghostData = ghostData;
    this.reset();
  }

  getGhostData(): GhostData | null {
    return this.ghostData;
  }

  start(currentTime: number): void {
    this.startTime = currentTime;
    this.currentTime = 0;
    this.currentFrameIndex = 0;
    this.isPlaying = true;
  }

  stop(): void {
    this.isPlaying = false;
  }

  reset(): void {
    this.currentFrameIndex = 0;
    this.startTime = 0;
    this.isPlaying = false;
    this.interpolatedState = null;
    this.currentTime = 0;
  }

  update(currentTime: number): boolean {
    if (!this.isPlaying || !this.ghostData || this.ghostData.frames.length === 0) {
      return false;
    }

    this.currentTime = currentTime - this.startTime;
    const frames = this.ghostData.frames;

    while (this.currentFrameIndex < frames.length - 1 &&
           frames[this.currentFrameIndex + 1].timestamp <= this.currentTime) {
      this.currentFrameIndex++;
    }

    if (this.currentFrameIndex >= frames.length - 1) {
      this.isPlaying = false;
      return false;
    }

    const currentFrame = frames[this.currentFrameIndex];
    const nextFrame = frames[this.currentFrameIndex + 1];
    
    const frameDelta = nextFrame.timestamp - currentFrame.timestamp;
    const t = frameDelta > 0 ? (this.currentTime - currentFrame.timestamp) / frameDelta : 0;

    this.interpolatedState = {
      timestamp: this.currentTime,
      position: vec2Lerp(currentFrame.position, nextFrame.position, t),
      angle: this.slerpAngle(currentFrame.angle, nextFrame.angle, t),
      speed: lerp(currentFrame.speed, nextFrame.speed, t),
      isDrifting: t > 0.5 ? nextFrame.isDrifting : currentFrame.isDrifting,
    };

    return true;
  }

  private slerpAngle(a: number, b: number, t: number): number {
    const diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    return a + diff * t;
  }

  getState(): GhostFrame | null {
    return this.interpolatedState;
  }

  getCurrentInput(): InputState | null {
    if (!this.ghostData || this.ghostData.recordType !== 'input' || !this.ghostData.inputFrames) {
      return null;
    }

    const inputFrames = this.ghostData.inputFrames;
    for (let i = inputFrames.length - 1; i >= 0; i--) {
      if (inputFrames[i].timestamp <= this.currentTime) {
        return inputFrames[i].input;
      }
    }

    return null;
  }

  isActive(): boolean {
    return this.isPlaying && this.ghostData !== null;
  }

  getProgress(): number {
    if (!this.ghostData || this.ghostData.frames.length === 0) return 0;
    return this.currentFrameIndex / (this.ghostData.frames.length - 1);
  }

  getTotalTime(): number {
    return this.ghostData?.totalTime ?? 0;
  }

  getBestLap(): number {
    return this.ghostData?.bestLap ?? 0;
  }

  getPlayerName(): string {
    return this.ghostData?.playerName ?? '';
  }

  static exportGhost(ghostData: GhostData): string {
    return JSON.stringify(ghostData, null, 2);
  }

  static importGhost(json: string): GhostData {
    const data = JSON.parse(json);
    
    if (data.version !== GHOST_FORMAT_VERSION) {
      console.warn(`Ghost data version mismatch: expected ${GHOST_FORMAT_VERSION}, got ${data.version}`);
    }

    return data as GhostData;
  }

  static saveGhostToStorage(ghostData: GhostData): void {
    const key = `ghost_${ghostData.trackId}_${ghostData.carId}`;
    localStorage.setItem(key, JSON.stringify(ghostData));
  }

  static loadGhostFromStorage(trackId: string, carId: string): GhostData | null {
    try {
      const key = `ghost_${trackId}_${carId}`;
      const data = localStorage.getItem(key);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('Failed to load ghost from storage:', e);
    }
    return null;
  }

  static saveGhostToFile(ghostData: GhostData, filename?: string): void {
    const blob = new Blob([JSON.stringify(ghostData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || `ghost_${ghostData.trackId}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  static async loadGhostFromFile(file: File): Promise<GhostData> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target?.result as string);
          resolve(data as GhostData);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = reject;
      reader.readAsText(file);
    });
  }

  static validateGhostData(data: unknown): data is GhostData {
    if (typeof data !== 'object' || data === null) return false;
    
    const d = data as Record<string, unknown>;
    return (
      typeof d.id === 'string' &&
      typeof d.trackId === 'string' &&
      typeof d.carId === 'string' &&
      typeof d.playerName === 'string' &&
      typeof d.totalTime === 'number' &&
      typeof d.bestLap === 'number' &&
      typeof d.totalLaps === 'number' &&
      Array.isArray(d.frames) &&
      typeof d.createdAt === 'number' &&
      typeof d.version === 'string' &&
      typeof d.carParams === 'object' &&
      (d.recordType === 'trajectory' || d.recordType === 'input')
    );
  }
}
