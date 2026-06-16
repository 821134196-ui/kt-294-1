import type { InputState, CarState, AIOpponent, Track, Vec2 } from '../types';
import {
  vec2Sub, vec2Length, vec2Normalize, angleDifference,
  clamp
} from '../utils/math';

export class AISystem {
  private opponents: Map<string, AIOpponent>;
  private aiInputs: Map<string, InputState>;
  private track: Track;
  private difficultyMultipliers: Record<string, { speed: number; precision: number; reaction: number }>;

  constructor(track: Track) {
    this.track = track;
    this.opponents = new Map();
    this.aiInputs = new Map();
    this.difficultyMultipliers = {
      easy: { speed: 0.75, precision: 0.6, reaction: 0.8 },
      medium: { speed: 0.85, precision: 0.8, reaction: 1.0 },
      hard: { speed: 0.95, precision: 0.95, reaction: 1.2 },
    };
  }

  setTrack(track: Track): void {
    this.track = track;
  }

  addOpponent(opponent: AIOpponent): void {
    this.opponents.set(opponent.id, opponent);
    this.aiInputs.set(opponent.id, {
      accelerate: 0,
      brake: 0,
      left: 0,
      right: 0,
      handbrake: 0,
    });
  }

  removeOpponent(opponentId: string): void {
    this.opponents.delete(opponentId);
    this.aiInputs.delete(opponentId);
  }

  clear(): void {
    this.opponents.clear();
    this.aiInputs.clear();
  }

  update(
    carStates: CarState[],
    allCars: CarState[],
    dt: number
  ): Map<string, InputState> {
    for (const carState of carStates) {
      if (!carState.isAI) continue;

      const opponent = this.opponents.get(carState.id);
      if (!opponent || carState.isDisabled) continue;

      const input = this.calculateInput(carState, allCars, opponent, dt);
      this.aiInputs.set(carState.id, input);
    }

    return this.aiInputs;
  }

  private calculateInput(
    carState: CarState,
    allCars: CarState[],
    opponent: AIOpponent,
    dt: number
  ): InputState {
    void dt;
    const targetPoint = this.getTargetPoint(carState);
    const toTarget = vec2Sub(targetPoint, carState.position);
    const dirToTarget = vec2Normalize(toTarget);

    const targetAngle = Math.atan2(dirToTarget.y, dirToTarget.x);
    const angleDiff = angleDifference(targetAngle, carState.angle);

    const difficulty = this.difficultyMultipliers[opponent.difficulty];
    const precision = difficulty.precision * opponent.consistency;

    let left = 0;
    let right = 0;

    const angleThreshold = 0.05 / precision;
    if (angleDiff < -angleThreshold) {
      left = clamp(Math.abs(angleDiff) * 3 * precision, 0, 1);
    } else if (angleDiff > angleThreshold) {
      right = clamp(angleDiff * 3 * precision, 0, 1);
    }

    const targetSpeed = this.calculateTargetSpeed(carState, targetPoint, opponent);
    const currentSpeed = Math.abs(carState.speed);

    let accelerate = 0;
    let brake = 0;

    const speedDiff = targetSpeed - currentSpeed;
    if (speedDiff > 1) {
      accelerate = clamp(speedDiff / 10 * difficulty.speed, 0, 1);
    } else if (speedDiff < -2) {
      brake = clamp(Math.abs(speedDiff) / 15, 0, 1);
    }

    let handbrake = 0;
    if (Math.abs(angleDiff) > 0.8 && currentSpeed > 5 && Math.random() < opponent.aggression * 0.3) {
      handbrake = 1;
    }

    const collisionInput = this.avoidCollisions(carState, allCars);

    return {
      accelerate: clamp(accelerate + collisionInput.accelerate, 0, 1),
      brake: clamp(brake + collisionInput.brake, 0, 1),
      left: clamp(left + collisionInput.left, 0, 1),
      right: clamp(right + collisionInput.right, 0, 1),
      handbrake: clamp(handbrake + collisionInput.handbrake, 0, 1),
    };
  }

  private getTargetPoint(carState: CarState): Vec2 {
    const nextCheckpointIndex = (carState.currentCheckpoint + 1) % this.track.checkpoints.length;
    const nextNextCheckpointIndex = (carState.currentCheckpoint + 2) % this.track.checkpoints.length;

    const nextCp = this.track.checkpoints[nextCheckpointIndex];
    const nextNextCp = this.track.checkpoints[nextNextCheckpointIndex];

    const lookahead = 0.3 + carState.speed * 0.02;
    return {
      x: nextCp.x + (nextNextCp.x - nextCp.x) * lookahead,
      y: nextCp.y + (nextNextCp.y - nextCp.y) * lookahead,
    };
  }

  private calculateTargetSpeed(
    carState: CarState,
    targetPoint: Vec2,
    opponent: AIOpponent
  ): number {
    const maxSpeed = carState.carParams.maxSpeed;

    const nextCheckpointIndex = (carState.currentCheckpoint + 1) % this.track.checkpoints.length;
    const nextNextCheckpointIndex = (carState.currentCheckpoint + 2) % this.track.checkpoints.length;
    const nextNextNextCheckpointIndex = (carState.currentCheckpoint + 3) % this.track.checkpoints.length;

    const cp1 = this.track.checkpoints[nextCheckpointIndex];
    const cp2 = this.track.checkpoints[nextNextCheckpointIndex];
    const cp3 = this.track.checkpoints[nextNextNextCheckpointIndex];

    const v1 = { x: cp2.x - cp1.x, y: cp2.y - cp1.y };
    const v2 = { x: cp3.x - cp2.x, y: cp3.y - cp2.y };

    const len1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y);
    const len2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y);

    let curvature = 0;
    if (len1 > 0 && len2 > 0) {
      const dot = (v1.x * v2.x + v1.y * v2.y) / (len1 * len2);
      curvature = 1 - clamp(dot, -1, 1);
    }

    const cornerSpeedFactor = Math.max(0.3, 1 - curvature * 0.8);
    const baseSpeed = maxSpeed * cornerSpeedFactor * this.difficultyMultipliers[opponent.difficulty].speed;

    const toNextCp = vec2Sub(cp1, carState.position);
    const distanceToNextCp = vec2Length(toNextCp);
    const brakeDistance = carState.speed * carState.speed / (2 * carState.carParams.brakeForce * 5);

    if (distanceToNextCp < brakeDistance * 1.5 && curvature > 0.3) {
      return baseSpeed * Math.min(1, distanceToNextCp / (brakeDistance * 1.5));
    }

    return baseSpeed;
  }

  private avoidCollisions(
    carState: CarState,
    allCars: CarState[]
  ): InputState {
    const input: InputState = {
      accelerate: 0,
      brake: 0,
      left: 0,
      right: 0,
      handbrake: 0,
    };

    const forward = {
      x: Math.cos(carState.angle),
      y: Math.sin(carState.angle),
    };

    const right = {
      x: -Math.sin(carState.angle),
      y: Math.cos(carState.angle),
    };

    let nearestCar: CarState | null = null;
    let nearestDistance = Infinity;
    let nearestRelativePos: Vec2 = { x: 0, y: 0 };

    for (const other of allCars) {
      if (other.id === carState.id || other.isDisabled) continue;

      const relativePos = vec2Sub(other.position, carState.position);
      const distance = vec2Length(relativePos);

      if (distance < 200 && distance < nearestDistance) {
        nearestDistance = distance;
        nearestCar = other;
        nearestRelativePos = relativePos;
      }
    }

    if (nearestCar && nearestDistance < 150) {
      const forwardDist = nearestRelativePos.x * forward.x + nearestRelativePos.y * forward.y;
      const rightDist = nearestRelativePos.x * right.x + nearestRelativePos.y * right.y;

      if (forwardDist > 0 && forwardDist < 100 && Math.abs(rightDist) < 60) {
        input.brake = 0.5;
        
        if (rightDist > 0) {
          input.left = 0.8;
        } else {
          input.right = 0.8;
        }
      } else if (forwardDist > -30 && forwardDist < 50 && Math.abs(rightDist) < 80) {
        if (rightDist > 30) {
          input.left = 0.5;
        } else if (rightDist < -30) {
          input.right = 0.5;
        }
      }
    }

    return input;
  }

  getOpponent(opponentId: string): AIOpponent | null {
    return this.opponents.get(opponentId) ?? null;
  }

  getAllOpponents(): AIOpponent[] {
    return Array.from(this.opponents.values());
  }

  getInput(opponentId: string): InputState | null {
    return this.aiInputs.get(opponentId) ?? null;
  }

  getOvertakeChance(opponent: AIOpponent, distance: number): number {
    if (distance > 100) return 0;
    
    const baseChance = opponent.aggression * (1 - distance / 100);
    const difficultyMultiplier = this.difficultyMultipliers[opponent.difficulty].reaction;
    
    return clamp(baseChance * difficultyMultiplier, 0, 1);
  }

  getDefensiveDriving(opponent: AIOpponent, isUnderAttack: boolean): number {
    if (!isUnderAttack) return 0;
    
    return clamp(opponent.consistency * 0.5, 0, 1);
  }

  reset(): void {
    this.aiInputs.forEach((input) => {
      input.accelerate = 0;
      input.brake = 0;
      input.left = 0;
      input.right = 0;
      input.handbrake = 0;
    });
  }
}

export class AIOpponentFactory {
  static createOpponent(
    name: string,
    difficulty: 'easy' | 'medium' | 'hard',
    color: string,
    carParams: {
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
  ): AIOpponent {
    const difficultyConfig = {
      easy: { aggression: 0.3, consistency: 0.6 },
      medium: { aggression: 0.5, consistency: 0.8 },
      hard: { aggression: 0.7, consistency: 0.95 },
    };

    const config = difficultyConfig[difficulty];

    return {
      id: `ai_${Math.random().toString(36).substring(2, 9)}`,
      name,
      carParams: { ...carParams },
      color,
      difficulty,
      aggression: config.aggression,
      consistency: config.consistency,
    };
  }

  static createDefaultOpponents(
    count: number,
    baseCarParams: {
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
  ): AIOpponent[] {
    const names = [
      'Speed Demon',
      'Track Master',
      'Drift King',
      'Corner King',
      'Fast & Furious',
      'Night Rider',
      'Road Warrior',
      'Asphalt Cowboy',
    ];

    const colors = [
      '#ff6b6b',
      '#4ecdc4',
      '#45b7d1',
      '#96ceb4',
      '#ffeaa7',
      '#dfe6e9',
      '#a29bfe',
      '#fd79a8',
    ];

    const opponents: AIOpponent[] = [];
    const difficulties: Array<'easy' | 'medium' | 'hard'> = ['easy', 'medium', 'hard'];

    for (let i = 0; i < count; i++) {
      const difficulty = difficulties[i % 3];
      const carVariation = 0.95 + Math.random() * 0.1;

      opponents.push(this.createOpponent(
        names[i % names.length],
        difficulty,
        colors[i % colors.length],
        {
          ...baseCarParams,
          maxSpeed: baseCarParams.maxSpeed * carVariation,
          acceleration: baseCarParams.acceleration * carVariation,
        }
      ));
    }

    return opponents;
  }
}
