import type { InputConfig, KeyBinding } from '../types';

export const PHYSICS_CONSTANTS = {
  GRAVITY: 9.81,
  AIR_RESISTANCE: 0.0008,
  ROLLING_RESISTANCE: 0.012,
  DRIFT_THRESHOLD: 0.35,
  DRIFT_RECOVERY_RATE: 3.0,
  COLLISION_RESTITUTION: 0.4,
  COLLISION_FRICTION: 0.6,
  MAX_STEER_ANGLE: Math.PI / 3,
  STEER_RETURN_RATE: 4.0,
  ANGULAR_DAMPING: 0.9,
  LATERAL_FRICTION_BASE: 0.85,
  LONGITUDINAL_FRICTION_BASE: 0.95,
} as const;

export const TERRAIN_PROPERTIES: Record<string, {
  friction: number;
  gripMultiplier: number;
  speedMultiplier: number;
  color: string;
  isDrivable: boolean;
}> = {
  asphalt: {
    friction: 0.95,
    gripMultiplier: 1.0,
    speedMultiplier: 1.0,
    color: '#3a3a3a',
    isDrivable: true,
  },
  grass: {
    friction: 0.6,
    gripMultiplier: 0.4,
    speedMultiplier: 0.6,
    color: '#2d5a27',
    isDrivable: true,
  },
  gravel: {
    friction: 0.75,
    gripMultiplier: 0.6,
    speedMultiplier: 0.8,
    color: '#8b7355',
    isDrivable: true,
  },
  oil: {
    friction: 0.3,
    gripMultiplier: 0.2,
    speedMultiplier: 0.9,
    color: '#1a1a2e',
    isDrivable: true,
  },
  speedBoost: {
    friction: 1.0,
    gripMultiplier: 1.2,
    speedMultiplier: 1.5,
    color: '#ff6b35',
    isDrivable: true,
  },
  slowZone: {
    friction: 0.5,
    gripMultiplier: 0.8,
    speedMultiplier: 0.4,
    color: '#c44536',
    isDrivable: true,
  },
  rumble: {
    friction: 0.8,
    gripMultiplier: 0.7,
    speedMultiplier: 0.85,
    color: '#d62828',
    isDrivable: true,
  },
};

export const DEFAULT_KEY_BINDINGS: KeyBinding[] = [
  { action: 'accelerate', key: 'KeyW', gamepadButton: 7 },
  { action: 'brake', key: 'KeyS', gamepadButton: 6 },
  { action: 'left', key: 'KeyA', gamepadAxis: { axis: 0, direction: -1, deadzone: 0.2 } },
  { action: 'right', key: 'KeyD', gamepadAxis: { axis: 0, direction: 1, deadzone: 0.2 } },
  { action: 'handbrake', key: 'Space', gamepadButton: 0 },
  { action: 'pause', key: 'Escape', gamepadButton: 9 },
  { action: 'reset', key: 'KeyR', gamepadButton: 4 },
  { action: 'next', key: 'Enter', gamepadButton: 1 },
];

export const DEFAULT_INPUT_CONFIG: InputConfig = {
  bindings: DEFAULT_KEY_BINDINGS,
  enableGamepad: true,
  enableKeyboard: true,
  steeringSensitivity: 1.0,
  deadzone: 0.15,
};

export const GAME_CONFIG = {
  FPS: 60,
  COUNTDOWN_TIME: 3,
  MAX_LAP_TIME: 300000,
  MIN_LAP_TIME: 10000,
  RECORD_FRAME_INTERVAL: 16,
  GHOST_OPACITY: 0.6,
  MINIMAP_SIZE: 150,
  MINIMAP_PADDING: 10,
  DRIFT_SCORE_BASE: 10,
  DRIFT_COMBO_MULTIPLIER: 1.5,
  DRIFT_MIN_DURATION: 500,
  PENALTY_WRONG_WAY: 5000,
  PENALTY_CUT_TRACK: 10000,
  PENALTY_OFF_TRACK: 2000,
} as const;

export const GHOST_FORMAT_VERSION = '1.0.0';

export const COLORS = {
  primary: '#6366f1',
  secondary: '#8b5cf6',
  accent: '#f59e0b',
  success: '#10b981',
  danger: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',
  dark: '#1f2937',
  light: '#f9fafb',
} as const;
