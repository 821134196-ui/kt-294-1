import type { CarState, CarParams, InputState, Vec2, Track, Particle } from '../types';
import { PHYSICS_CONSTANTS, TERRAIN_PROPERTIES } from '../constants';
import {
  vec2, vec2Add, vec2Sub, vec2Scale, vec2Dot, vec2Length, vec2Normalize,
  vec2Rotate, normalizeAngle, getTerrainAtPosition, generateId
} from '../utils/math';

export class CarPhysics {
  private state: CarState;
  private params: CarParams;
  private particles: Particle[];
  private terrainInfluence: {
    gripMultiplier: number;
    speedMultiplier: number;
  };
  private lastDriftTime: number;
  private driftCombo: number;
  private driftScore: number;
  private driftEvents: Array<{ timestamp: number; angle: number; speed: number; duration: number }>;

  constructor(params: CarParams, position: Vec2, angle: number, isPlayer: boolean = false, name: string = 'Player', color: string = '#ff0000') {
    this.params = { ...params };
    this.state = {
      id: generateId(),
      position: { ...position },
      velocity: vec2(),
      angle: angle,
      angularVelocity: 0,
      speed: 0,
      driftAngle: 0,
      isDrifting: false,
      currentLap: 0,
      currentCheckpoint: 0,
      lapTimes: [],
      bestLapTime: null,
      totalTime: 0,
      isPlayer: isPlayer,
      isAI: !isPlayer,
      carParams: { ...params },
      color: color,
      name: name,
      isDisabled: false,
      penaltyTime: 0,
      lastCheckpointTime: 0,
    };
    this.particles = [];
    this.terrainInfluence = {
      gripMultiplier: 1.0,
      speedMultiplier: 1.0,
    };
    this.lastDriftTime = 0;
    this.driftCombo = 0;
    this.driftScore = 0;
    this.driftEvents = [];
  }

  update(input: InputState, dt: number, track: Track, currentTime: number): void {
    if (this.state.isDisabled) return;

    this.updateTerrainInfluence(track);
    
    const forward = this.getForwardVector();
    const right = this.getRightVector();
    const velocity = this.state.velocity;
    const speed = vec2Length(velocity);
    this.state.speed = speed;

    const longitudinalVel = vec2Scale(forward, vec2Dot(velocity, forward));
    const lateralVel = vec2Scale(right, vec2Dot(velocity, right));

    const accelerationForce = this.calculateAccelerationForce(input, forward, speed);
    const brakeForce = this.calculateBrakeForce(input, forward, speed);
    const frictionForce = this.calculateFrictionForce(longitudinalVel, lateralVel, speed, input.handbrake > 0.5);
    const dragForce = this.calculateDragForce(velocity, speed);

    const totalForce = vec2Add(
      vec2Add(accelerationForce, brakeForce),
      vec2Add(frictionForce, dragForce)
    );

    const acceleration = vec2Scale(totalForce, 1 / this.params.mass);
    this.state.velocity = vec2Add(velocity, vec2Scale(acceleration, dt));

    this.state.velocity = vec2Scale(
      this.state.velocity,
      this.terrainInfluence.speedMultiplier
    );

    this.state.angularVelocity = this.calculateAngularVelocity(input, speed) * PHYSICS_CONSTANTS.ANGULAR_DAMPING;

    const steerAngle = (input.right - input.left) * PHYSICS_CONSTANTS.MAX_STEER_ANGLE * (speed / this.params.maxSpeed);
    this.state.angle += steerAngle * dt * this.params.steering * this.terrainInfluence.gripMultiplier;

    this.state.angle = normalizeAngle(this.state.angle);

    this.state.position = vec2Add(this.state.position, vec2Scale(this.state.velocity, dt));

    this.updateDriftState(lateralVel, speed, input.handbrake > 0.5, currentTime);
    this.updateParticles(dt);

    if (this.state.isDrifting) {
      this.generateDriftParticles();
    }

    this.state.totalTime += dt * 1000;
  }

  private updateTerrainInfluence(track: Track): void {
    const terrain = getTerrainAtPosition(track, this.state.position);
    const props = TERRAIN_PROPERTIES[terrain];
    this.terrainInfluence.gripMultiplier = props.gripMultiplier;
    this.terrainInfluence.speedMultiplier = props.speedMultiplier;
  }

  private calculateAccelerationForce(input: InputState, forward: Vec2, speed: number): Vec2 {
    if (input.accelerate <= 0) return vec2();
    
    const maxEffectiveSpeed = this.params.maxSpeed * this.terrainInfluence.speedMultiplier;
    const accelerationFactor = Math.max(0, 1 - speed / maxEffectiveSpeed);
    const acceleration = this.params.acceleration * input.accelerate * accelerationFactor;
    return vec2Scale(forward, acceleration * this.params.mass);
  }

  private calculateBrakeForce(input: InputState, forward: Vec2, speed: number): Vec2 {
    if (input.brake <= 0 || speed < 0.1) return vec2();
    
    const brakeStrength = this.params.brakeForce * input.brake;
    return vec2Scale(forward, -brakeStrength * this.params.mass * Math.sign(speed));
  }

  private calculateFrictionForce(
    longitudinalVel: Vec2,
    lateralVel: Vec2,
    speed: number,
    isHandbraking: boolean
  ): Vec2 {
    const grip = isHandbraking ? this.params.driftGrip : this.params.grip;
    const effectiveGrip = grip * this.terrainInfluence.gripMultiplier;
    
    const longitudinalFriction = vec2Scale(
      longitudinalVel,
      -PHYSICS_CONSTANTS.LONGITUDINAL_FRICTION_BASE * effectiveGrip
    );

    const lateralFrictionFactor = isHandbraking
      ? PHYSICS_CONSTANTS.DRIFT_THRESHOLD
      : PHYSICS_CONSTANTS.LATERAL_FRICTION_BASE * effectiveGrip;

    const lateralFriction = vec2Scale(lateralVel, -lateralFrictionFactor);

    const rollingResistance = vec2Scale(
      vec2Normalize(vec2Add(longitudinalVel, lateralVel)),
      -PHYSICS_CONSTANTS.ROLLING_RESISTANCE * this.params.mass * Math.min(speed, 1)
    );

    return vec2Add(vec2Add(longitudinalFriction, lateralFriction), rollingResistance);
  }

  private calculateDragForce(velocity: Vec2, speed: number): Vec2 {
    if (speed < 0.1) return vec2();
    const dragMagnitude = PHYSICS_CONSTANTS.AIR_RESISTANCE * speed * speed;
    return vec2Scale(vec2Normalize(velocity), -dragMagnitude);
  }

  private calculateAngularVelocity(input: InputState, speed: number): number {
    const steerInput = input.right - input.left;
    if (Math.abs(steerInput) < 0.01 || speed < 0.1) return 0;

    const speedFactor = Math.min(speed / (this.params.maxSpeed * 0.3), 1);
    const steerTorque = steerInput * this.params.steering * speedFactor;
    
    const lateralSpeed = Math.abs(vec2Dot(this.state.velocity, this.getRightVector()));
    const driftFactor = lateralSpeed > PHYSICS_CONSTANTS.DRIFT_THRESHOLD
      ? 1.5
      : 1.0;

    return steerTorque * driftFactor * this.terrainInfluence.gripMultiplier;
  }

  private updateDriftState(lateralVel: Vec2, speed: number, isHandbraking: boolean, currentTime: number): void {
    const lateralSpeed = vec2Length(lateralVel);
    const driftThreshold = PHYSICS_CONSTANTS.DRIFT_THRESHOLD * this.params.maxSpeed * 0.3;

    this.state.driftAngle = Math.atan2(
      vec2Dot(lateralVel, this.getRightVector()),
      vec2Dot(this.state.velocity, this.getForwardVector())
    );

    const wasDrifting = this.state.isDrifting;
    this.state.isDrifting = lateralSpeed > driftThreshold || (isHandbraking && speed > 2);

    if (this.state.isDrifting) {
      if (!wasDrifting) {
        this.lastDriftTime = currentTime;
        this.driftCombo++;
      }

      const driftDuration = currentTime - this.lastDriftTime;
      const driftAngleDeg = Math.abs(this.state.driftAngle) * (180 / Math.PI);
      const speedFactor = speed / this.params.maxSpeed;

      if (driftDuration > 500) {
        const points = Math.floor(driftAngleDeg * speedFactor * this.driftCombo);
        this.driftScore += points;
      }

      this.driftEvents.push({
        timestamp: currentTime,
        angle: driftAngleDeg,
        speed: speed,
        duration: driftDuration,
      });
    } else if (wasDrifting) {
      setTimeout(() => {
          if (!this.state.isDrifting && this.driftCombo > 0) {
            this.driftCombo = 0;
          }
        },
        1000
      );
    }
  }

  private generateDriftParticles(): void {
    if (Math.random() > 0.3) return;

    const rearLeft = this.getWheelPosition('rearLeft');
    const rearRight = this.getWheelPosition('rearRight');

    this.particles.push({
      position: { ...rearLeft },
      velocity: vec2Rotate(
        { x: (Math.random() - 0.5) * 2,
        y: (Math.random() - 0.5) * 2
      },
      this.state.angle + Math.PI),
      life: 500,
      maxLife: 500,
      color: this.terrainInfluence.gripMultiplier < 0.5 ? '#8b7355' : '#333333',
      size: 3 + Math.random() * 3,
    });

    this.particles.push({
      position: { ...rearRight },
      velocity: vec2Rotate(
        { x: (Math.random() - 0.5) * 2,
        y: (Math.random() - 0.5) * 2
      },
      this.state.angle + Math.PI),
      life: 500,
      maxLife: 500,
      color: this.terrainInfluence.gripMultiplier < 0.5 ? '#8b7355' : '#333333',
      size: 3 + Math.random() * 3,
    });
  }

  private updateParticles(dt: number): void {
    this.particles = this.particles.filter(p => {
      p.life -= dt * 1000;
      p.position = vec2Add(p.position, vec2Scale(p.velocity, dt));
      return p.life > 0;
    });
  }

  checkCollision(other: CarPhysics): boolean {
    const distance = Math.sqrt(
      Math.pow(this.state.position.x - other.state.position.x, 2) +
      Math.pow(this.state.position.y - other.state.position.y, 2)
    );
    const minDistance = (this.params.length + other.params.length) / 2 * 0.8;
    return distance < minDistance;
  }

  resolveCollision(other: CarPhysics): void {
    const normal = vec2Normalize(vec2Sub(this.state.position, other.state.position));
    const distance = vec2Length(vec2Sub(this.state.position, other.state.position));
    const minDistance = (this.params.length + other.params.length) / 2 * 0.8;
    const overlap = minDistance - distance;

    if (overlap > 0) {
      const separation = vec2Scale(normal, overlap / 2);
      this.state.position = vec2Add(this.state.position, separation);
      other.state.position = vec2Sub(other.state.position, separation);

      const relativeVelocity = vec2Sub(this.state.velocity, other.state.velocity);
      const velocityAlongNormal = vec2Dot(relativeVelocity, normal);

      if (velocityAlongNormal > 0) return;

      const restitution = PHYSICS_CONSTANTS.COLLISION_RESTITUTION;
      const totalMass = this.params.mass + other.params.mass;
      const impulse = -(1 + restitution) * velocityAlongNormal / totalMass;

      const impulseVector = vec2Scale(normal, impulse);

      this.state.velocity = vec2Add(
        this.state.velocity,
        vec2Scale(impulseVector, other.params.mass * PHYSICS_CONSTANTS.COLLISION_FRICTION)
      );
      other.state.velocity = vec2Sub(
        other.state.velocity,
        vec2Scale(impulseVector, this.params.mass * PHYSICS_CONSTANTS.COLLISION_FRICTION)
      );

      this.generateCollisionParticles();
      other.generateCollisionParticles();
    }
  }

  private generateCollisionParticles(): void {
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        position: { ...this.state.position },
        velocity: {
          x: (Math.random() - 0.5) * 10,
          y: (Math.random() - 0.5) * 10,
        },
        life: 300,
        maxLife: 300,
        color: '#ffff00',
        size: 2 + Math.random() * 3,
      });
    }
  }

  bounceOffWall(normal: Vec2): void {
    const dot = vec2Dot(this.state.velocity, normal);
    if (dot < 0) {
      this.state.velocity = vec2Sub(
        this.state.velocity,
        vec2Scale(normal, 2 * dot * (1 + PHYSICS_CONSTANTS.COLLISION_RESTITUTION))
      );
      this.state.velocity = vec2Scale(this.state.velocity, 0.7);
    }
  }

  getForwardVector(): Vec2 {
    return {
      x: Math.cos(this.state.angle),
      y: Math.sin(this.state.angle),
    };
  }

  getRightVector(): Vec2 {
    return {
      x: -Math.sin(this.state.angle),
      y: Math.cos(this.state.angle),
    };
  }

  getWheelPosition(wheel: 'frontLeft' | 'frontRight' | 'rearLeft' | 'rearRight'): Vec2 {
    const halfLength = this.params.length / 2;
    const halfWidth = this.params.width / 2;
    
    let offset: Vec2;
    switch (wheel) {
      case 'frontLeft':
        offset = { x: halfLength, y: -halfWidth };
        break;
      case 'frontRight':
        offset = { x: halfLength, y: halfWidth };
        break;
      case 'rearLeft':
        offset = { x: -halfLength, y: -halfWidth };
        break;
      case 'rearRight':
        offset = { x: -halfLength, y: halfWidth };
        break;
    }
    
    return vec2Add(this.state.position, vec2Rotate(offset, this.state.angle));
  }

  getCorners(): Vec2[] {
    const halfLength = this.params.length / 2;
    const halfWidth = this.params.width / 2;
    
    const localCorners: Vec2[] = [
      { x: halfLength, y: -halfWidth },
      { x: halfLength, y: halfWidth },
      { x: -halfLength, y: halfWidth },
      { x: -halfLength, y: -halfWidth },
    ];
    
    return localCorners.map(corner =>
      vec2Add(this.state.position, vec2Rotate(corner, this.state.angle))
    );
  }

  getState(): CarState {
    return { ...this.state };
  }

  getParams(): CarParams {
    return { ...this.params };
  }

  getParticles(): Particle[] {
    return [...this.particles];
  }

  getDriftScore(): number {
    return this.driftScore;
  }

  getDriftCombo(): number {
    return this.driftCombo;
  }

  reset(position: Vec2, angle: number): void {
    this.state.position = { ...position };
    this.state.velocity = vec2();
    this.state.angle = angle;
    this.state.angularVelocity = 0;
    this.state.speed = 0;
    this.state.driftAngle = 0;
    this.state.isDrifting = false;
    this.state.currentLap = 0;
    this.state.currentCheckpoint = 0;
    this.state.lapTimes = [];
    this.state.bestLapTime = null;
    this.state.totalTime = 0;
    this.state.penaltyTime = 0;
    this.state.lastCheckpointTime = 0;
    this.state.isDisabled = false;
    this.particles = [];
    this.driftScore = 0;
    this.driftCombo = 0;
    this.driftEvents = [];
  }

  setDisabled(disabled: boolean): void {
    this.state.isDisabled = disabled;
  }

  addPenalty(time: number): void {
    this.state.penaltyTime += time;
  }

  completeLap(time: number): void {
    this.state.currentLap++;
    this.state.lapTimes.push(time);
    
    if (this.state.bestLapTime === null || time < this.state.bestLapTime) {
      this.state.bestLapTime = time;
    }
  }

  setCheckpoint(checkpointIndex: number, time: number): void {
    this.state.currentCheckpoint = checkpointIndex;
    this.state.lastCheckpointTime = time;
  }
}
