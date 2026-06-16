export interface Vec2 {
  x: number;
  y: number;
}

export interface CarParams {
  maxSpeed: number;
  acceleration: number;
  brakeForce: number;
  grip: number;
  steering: number;
  driftGrip: number;
  mass: number;
  width: number;
  length: number;
}

export interface CarState {
  id: string;
  position: Vec2;
  velocity: Vec2;
  angle: number;
  angularVelocity: number;
  speed: number;
  driftAngle: number;
  isDrifting: boolean;
  currentLap: number;
  currentCheckpoint: number;
  lapTimes: number[];
  bestLapTime: number | null;
  totalTime: number;
  isPlayer: boolean;
  isAI: boolean;
  carParams: CarParams;
  color: string;
  name: string;
  isDisabled: boolean;
  penaltyTime: number;
  lastCheckpointTime: number;
}

export interface InputState {
  accelerate: number;
  brake: number;
  left: number;
  right: number;
  handbrake: number;
}

export type TerrainType = 'asphalt' | 'grass' | 'gravel' | 'oil' | 'speedBoost' | 'slowZone' | 'rumble';

export interface TrackTile {
  x: number;
  y: number;
  width: number;
  height: number;
  terrain: TerrainType;
  rotation?: number;
  isCheckpoint?: boolean;
  checkpointIndex?: number;
  isStartLine?: boolean;
  isShortcut?: boolean;
}

export interface Track {
  id: string;
  name: string;
  description?: string;
  tiles: TrackTile[];
  checkpoints: Vec2[];
  startPosition: Vec2;
  startAngle: number;
  width: number;
  height: number;
  tileSize: number;
  totalLaps: number;
  isClockwise: boolean;
  author?: string;
  createdAt?: number;
}

export interface GhostFrame {
  timestamp: number;
  position: Vec2;
  angle: number;
  speed: number;
  isDrifting: boolean;
  input?: InputState;
}

export interface GhostData {
  id: string;
  trackId: string;
  carId: string;
  playerName: string;
  totalTime: number;
  bestLap: number;
  totalLaps: number;
  frames: GhostFrame[];
  inputFrames?: InputFrame[];
  createdAt: number;
  version: string;
  carParams: CarParams;
  recordType: 'trajectory' | 'input';
}

export interface InputFrame {
  timestamp: number;
  input: InputState;
}

export type GameMode = 'timeTrial' | 'multiLap' | 'drift' | 'race';
export type GameState = 'menu' | 'carSelect' | 'trackSelect' | 'countdown' | 'racing' | 'paused' | 'finished';
export type PenaltyType = 'wrongWay' | 'cutTrack' | 'offTrack' | 'speeding';

export interface Penalty {
  type: PenaltyType;
  time: number;
  lap: number;
  message: string;
}

export interface LapRecord {
  lapNumber: number;
  time: number;
  penalties: Penalty[];
  isValid: boolean;
  sectors: number[];
}

export interface RaceResult {
  position: number;
  carId: string;
  playerName: string;
  totalTime: number;
  bestLap: number;
  laps: LapRecord[];
  penalties: Penalty[];
  isNewBest: boolean;
  driftScore?: number;
}

export interface KeyBinding {
  action: 'accelerate' | 'brake' | 'left' | 'right' | 'handbrake' | 'pause' | 'reset' | 'next';
  key: string;
  gamepadButton?: number;
  gamepadAxis?: {
    axis: number;
    direction: 1 | -1;
    deadzone: number;
  };
}

export interface InputConfig {
  bindings: KeyBinding[];
  enableGamepad: boolean;
  enableKeyboard: boolean;
  steeringSensitivity: number;
  deadzone: number;
}

export interface AIOpponent {
  id: string;
  name: string;
  carParams: CarParams;
  color: string;
  difficulty: 'easy' | 'medium' | 'hard';
  aggression: number;
  consistency: number;
}

export interface RaceSession {
  gameMode: GameMode;
  track: Track;
  selectedCar: CarParams & { id: string; name: string; paint: string };
  aiOpponents: AIOpponent[];
  totalLaps: number;
  enableGhost: boolean;
  ghostData: GhostData | null;
  enableDamage: boolean;
  enablePenalties: boolean;
}

export interface DriftEvent {
  timestamp: number;
  angle: number;
  speed: number;
  duration: number;
  score: number;
  combo: number;
}

export interface Particle {
  position: Vec2;
  velocity: Vec2;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}
