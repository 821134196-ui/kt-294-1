import { create } from 'zustand';
import type {
  GameState, GameMode, Track, RaceResult,
  RaceSession, Penalty, GhostData, CarParams, Particle, InputConfig
} from '../types';
import { GAME_CONFIG } from '../constants';
import { InputSystem } from '../input/InputSystem';
import { CarPhysics } from '../physics/CarPhysics';
import { TrackSystem } from '../track/TrackSystem';
import { TimingSystem, GhostRecorder, GhostPlayer } from '../timing/GhostSystem';
import { AISystem, AIOpponentFactory } from '../ai/AISystem';
import { getCarById } from '../data/cars';
import { getTrackById, TRACKS } from '../data/tracks';
import { calculateRacePosition } from '../utils/math';

interface HUDData {
  speed: number;
  lap: number;
  totalLaps: number;
  position: number;
  lapTime: number;
  bestLap: number | null;
  totalTime: number;
  driftScore: number;
  driftCombo: number;
}

export interface GameStore {
  gameState: GameState;
  gameMode: GameMode;
  currentTrack: Track | null;
  currentCar: (CarParams & { id: string; name: string; paint: string }) | null;
  session: RaceSession | null;
  countdown: number;
  results: RaceResult[];
  positions: Map<string, number>;
  playerPosition: number;
  isPaused: boolean;
  showHUD: boolean;
  enableGhost: boolean;
  ghostData: GhostData | null;
  lapCount: number;
  totalLaps: number;
  currentLapTime: number;
  bestLapTime: number | null;
  totalTime: number;
  penaltyMessages: Array<{ message: string; time: number; type: string }>;
  driftScore: number;
  driftCombo: number;
  inputConfig: ReturnType<InputSystem['getConfig']>;
  availableTracks: Track[];
  availableCars: ReturnType<typeof getCarById>[];
}

export interface GameActions {
  setGameState: (state: GameState) => void;
  setGameMode: (mode: GameMode) => void;
  selectTrack: (trackId: string) => void;
  selectCar: (carId: string, paintId?: string) => void;
  startCountdown: () => void;
  startRace: () => void;
  pauseRace: () => void;
  resumeRace: () => void;
  restartRace: () => void;
  finishRace: () => void;
  returnToMenu: () => void;
  setEnableGhost: (enable: boolean) => void;
  setLapCount: (laps: number) => void;
  addPenalty: (penalty: Penalty) => void;
  updateDriftScore: (score: number, combo: number) => void;
  clearPenaltyMessages: () => void;
  saveGhostData: () => void;
  loadGhostData: (data: GhostData) => void;
  exportTrack: () => string;
  importTrack: (json: string) => void;
  updateInputConfig: (config: Partial<GameStore['inputConfig']>) => void;
  resetAll: () => void;
}

export const useGameStore = create<GameStore & GameActions>((set, get) => ({
  gameState: 'menu',
  gameMode: 'timeTrial',
  currentTrack: null,
  currentCar: null,
  session: null,
  countdown: GAME_CONFIG.COUNTDOWN_TIME,
  results: [],
  positions: new Map(),
  playerPosition: 1,
  isPaused: false,
  showHUD: false,
  enableGhost: true,
  ghostData: null,
  lapCount: 0,
  totalLaps: 3,
  currentLapTime: 0,
  bestLapTime: null,
  totalTime: 0,
  penaltyMessages: [],
  driftScore: 0,
  driftCombo: 0,
  inputConfig: null as InputConfig | null,
  availableTracks: TRACKS,
  availableCars: [],

  setGameState: (state) => set({ gameState: state }),
  setGameMode: (mode) => set({ gameMode: mode }),

  selectTrack: (trackId) => {
    const track = getTrackById(trackId);
    if (track) {
      set({ currentTrack: track, totalLaps: track.totalLaps });
    }
  },

  selectCar: (carId, paintId = 'default') => {
    const car = getCarById(carId);
    if (car) {
      const paintJob = car.paintJobs.find(p => p.id === paintId) ?? car.paintJobs[0];
      set({
        currentCar: {
          id: car.id,
          name: car.name,
          paint: paintJob.primary,
          maxSpeed: car.maxSpeed,
          acceleration: car.acceleration,
          brakeForce: car.brakeForce,
          grip: car.grip,
          steering: car.steering,
          driftGrip: car.driftGrip,
          mass: car.mass,
          width: car.width,
          length: car.length,
        },
      });
    }
  },

  startCountdown: () => {
    const state = get();
    if (!state.currentTrack || !state.currentCar) return;

    set({
      gameState: 'countdown',
      countdown: GAME_CONFIG.COUNTDOWN_TIME,
      showHUD: true,
    });
  },

  startRace: () => {
    const state = get();
    if (!state.currentTrack || !state.currentCar) return;

    const aiOpponents = AIOpponentFactory.createDefaultOpponents(3, state.currentCar);
    
    const session: RaceSession = {
      gameMode: state.gameMode,
      track: state.currentTrack,
      selectedCar: state.currentCar,
      aiOpponents,
      totalLaps: state.totalLaps,
      enableGhost: state.enableGhost,
      ghostData: state.ghostData,
      enableDamage: false,
      enablePenalties: true,
    };

    set({
      session,
      gameState: 'racing',
      lapCount: 0,
      currentLapTime: 0,
      bestLapTime: null,
      totalTime: 0,
      penaltyMessages: [],
      driftScore: 0,
      driftCombo: 0,
      isPaused: false,
    });
  },

  pauseRace: () => set({ isPaused: true, gameState: 'paused' }),
  resumeRace: () => set({ isPaused: false, gameState: 'racing' }),

  restartRace: () => {
    set({
      gameState: 'countdown',
      countdown: GAME_CONFIG.COUNTDOWN_TIME,
      lapCount: 0,
      currentLapTime: 0,
      bestLapTime: null,
      totalTime: 0,
      penaltyMessages: [],
      driftScore: 0,
      driftCombo: 0,
      isPaused: false,
      results: [],
    });
  },

  finishRace: () => set({ gameState: 'finished', showHUD: false }),
  returnToMenu: () => set({ gameState: 'menu', showHUD: false, session: null }),
  setEnableGhost: (enable) => set({ enableGhost: enable }),
  setLapCount: (laps) => set({ lapCount: laps }),

  addPenalty: (penalty) => {
    set((state) => ({
      penaltyMessages: [
        ...state.penaltyMessages,
        { message: penalty.message, time: Date.now(), type: penalty.type },
      ],
    }));
  },

  updateDriftScore: (score, combo) => set({ driftScore: score, driftCombo: combo }),
  clearPenaltyMessages: () => set({ penaltyMessages: [] }),

  saveGhostData: () => {},
  loadGhostData: (data) => set({ ghostData: data }),

  exportTrack: () => {
    const state = get();
    return state.currentTrack ? JSON.stringify(state.currentTrack, null, 2) : '';
  },

  importTrack: (json) => {
    try {
      const track = JSON.parse(json);
      set({ currentTrack: track });
    } catch (e) {
      console.error('Failed to import track:', e);
    }
  },

  updateInputConfig: (config) => {
    set((state) => ({
      inputConfig: { ...state.inputConfig, ...config },
    }));
  },

  resetAll: () => {
    set({
      gameState: 'menu',
      gameMode: 'timeTrial',
      currentTrack: null,
      currentCar: null,
      session: null,
      countdown: GAME_CONFIG.COUNTDOWN_TIME,
      results: [],
      positions: new Map(),
      playerPosition: 1,
      isPaused: false,
      showHUD: false,
      lapCount: 0,
      currentLapTime: 0,
      bestLapTime: null,
      totalTime: 0,
      penaltyMessages: [],
      driftScore: 0,
      driftCombo: 0,
    });
  },
}));

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private inputSystem: InputSystem;
  private trackSystem: TrackSystem | null;
  private timingSystem: TimingSystem;
  private ghostRecorder: GhostRecorder | null;
  private ghostPlayer: GhostPlayer;
  private aiSystem: AISystem | null;
  private playerCar: CarPhysics | null;
  private aiCars: Map<string, CarPhysics>;
  private animationFrameId: number | null;
  private lastTime: number;
  private startTime: number;
  private isRunning: boolean;
  private countdownTimer: number;
  private onStateChange: ((state: GameState) => void) | null;
  private onHUDUpdate: ((data: HUDData) => void) | null;
  private camera: { x: number; y: number; zoom: number };
  private particles: Particle[];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.inputSystem = new InputSystem();
    this.trackSystem = null;
    this.timingSystem = new TimingSystem();
    this.ghostRecorder = null;
    this.ghostPlayer = new GhostPlayer();
    this.aiSystem = null;
    this.playerCar = null;
    this.aiCars = new Map();
    this.animationFrameId = null;
    this.lastTime = 0;
    this.startTime = 0;
    this.isRunning = false;
    this.countdownTimer = GAME_CONFIG.COUNTDOWN_TIME;
    this.onStateChange = null;
    this.onHUDUpdate = null;
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.particles = [];
  }

  init(): void {
    this.inputSystem.init();
    
    this.inputSystem.addKeyListener((action, pressed) => {
      if (action === 'pause' && pressed) {
        this.togglePause();
      }
      if (action === 'reset' && pressed) {
        this.resetCar();
      }
    });

    useGameStore.subscribe((state) => {
      if (state.gameState === 'countdown') {
        this.startCountdown();
      } else if (state.gameState === 'racing') {
        this.startRace();
      } else if (state.gameState === 'finished') {
        this.stopRace();
      }
    });
  }

  destroy(): void {
    this.inputSystem.destroy();
    this.stop();
  }

  setOnStateChange(callback: (state: GameState) => void): void {
    this.onStateChange = callback;
  }

  setOnHUDUpdate(callback: (data: HUDData) => void): void {
    this.onHUDUpdate = callback;
  }

  loadSession(session: RaceSession): void {
    this.trackSystem = new TrackSystem(session.track);
    this.aiSystem = new AISystem(session.track);

    const gridPos = this.trackSystem.getGridPosition(0, session.aiOpponents.length + 1);
    this.playerCar = new CarPhysics(
      session.selectedCar,
      gridPos.position,
      gridPos.angle,
      true,
      'Player',
      session.selectedCar.paint
    );
    this.trackSystem.registerCar(this.playerCar.getState().id);
    this.timingSystem.registerCar(this.playerCar.getState().id);

    session.aiOpponents.forEach((opponent, index) => {
      const aiGridPos = this.trackSystem!.getGridPosition(index + 1, session.aiOpponents.length + 1);
      const aiCar = new CarPhysics(
        opponent.carParams,
        aiGridPos.position,
        aiGridPos.angle,
        false,
        opponent.name,
        opponent.color
      );
      this.aiCars.set(aiCar.getState().id, aiCar);
      this.aiSystem!.addOpponent({
        ...opponent,
        id: aiCar.getState().id,
      });
      this.trackSystem!.registerCar(aiCar.getState().id);
      this.timingSystem.registerCar(aiCar.getState().id);
    });

    if (session.enableGhost && session.ghostData) {
      this.ghostPlayer.setGhostData(session.ghostData);
    }

    if (this.playerCar) {
      this.ghostRecorder = new GhostRecorder(
        session.track.id,
        session.selectedCar.id,
        session.selectedCar,
        'Player',
        'trajectory'
      );
      this.ghostRecorder.setTotalLaps(session.totalLaps);
    }

    this.camera.x = gridPos.position.x;
    this.camera.y = gridPos.position.y;
  }

  startCountdown(): void {
    this.countdownTimer = GAME_CONFIG.COUNTDOWN_TIME;
    this.isRunning = true;
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  startRace(): void {
    const state = useGameStore.getState();
    if (!state.session) return;

    this.loadSession(state.session);
    
    this.startTime = performance.now();
    this.timingSystem.start(this.startTime);
    
    if (this.ghostRecorder) {
      this.ghostRecorder.start(this.startTime);
    }
    
    if (this.ghostPlayer.getGhostData()) {
      this.ghostPlayer.start(this.startTime);
    }

    this.isRunning = true;
    this.lastTime = this.startTime;
    this.loop(this.lastTime);
  }

  stopRace(): void {
    const state = useGameStore.getState();
    if (state.gameState === 'finished' && this.ghostRecorder) {
      const ghostData = this.ghostRecorder.stop();
      if (ghostData) {
        GhostPlayer.saveGhostToStorage(ghostData);
        useGameStore.getState().loadGhostData(ghostData);
      }
    }
    
    if (this.playerCar && this.trackSystem) {
      const results = this.timingSystem.getRaceResults(
        [this.playerCar.getState(), ...Array.from(this.aiCars.values()).map(c => c.getState())],
        state.session?.totalLaps ?? 3
      );
      useGameStore.setState({ results });
    }

    this.stop();
  }

  stop(): void {
    this.isRunning = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  togglePause(): void {
    const state = useGameStore.getState();
    if (state.gameState === 'racing') {
      useGameStore.getState().pauseRace();
    } else if (state.gameState === 'paused') {
      useGameStore.getState().resumeRace();
    }
  }

  resetCar(): void {
    if (!this.playerCar || !this.trackSystem) return;
    
    const playerState = this.playerCar.getState();
    const nearestRoad = this.trackSystem.getNearestRoadPoint(playerState.position);
    const trackAngle = this.trackSystem.getTrackDirectionAt(playerState.currentCheckpoint);
    
    this.playerCar.reset(nearestRoad, trackAngle);
  }

  private loop(timestamp: number): void {
    if (!this.isRunning) return;

    const dt = Math.min((timestamp - this.lastTime) / 1000, 1 / 30);
    this.lastTime = timestamp;

    const state = useGameStore.getState();

    if (state.gameState === 'countdown') {
      this.updateCountdown(dt);
    } else if (state.gameState === 'racing' && !state.isPaused) {
      this.update(dt, timestamp);
    }

    this.render();
    this.animationFrameId = requestAnimationFrame((t) => this.loop(t));
  }

  private updateCountdown(dt: number): void {
    this.countdownTimer -= dt;
    
    if (this.countdownTimer <= 0) {
      useGameStore.getState().startRace();
    }
  }

  private update(dt: number, timestamp: number): void {
    if (!this.playerCar || !this.trackSystem) return;

    this.inputSystem.update();
    const input = this.inputSystem.getInput();

    const playerState = this.playerCar.getState();
    this.playerCar.update(input, dt, this.trackSystem.getTrack(), timestamp);

    const allCars = [this.playerCar, ...this.aiCars.values()];
    const allCarStates = allCars.map(c => c.getState());

    if (this.aiSystem) {
      const aiInputs = this.aiSystem.update(allCarStates, allCarStates, dt);
      this.aiCars.forEach((aiCar, id) => {
        const aiInput = aiInputs.get(id) ?? { accelerate: 0, brake: 0, left: 0, right: 0, handbrake: 0 };
        aiCar.update(aiInput, dt, this.trackSystem!.getTrack(), timestamp);
      });
    }

    for (let i = 0; i < allCars.length; i++) {
      for (let j = i + 1; j < allCars.length; j++) {
        if (allCars[i].checkCollision(allCars[j])) {
          allCars[i].resolveCollision(allCars[j]);
        }
      }
    }

    const trackUpdate = this.trackSystem.update(playerState, timestamp);
    
    if (trackUpdate.checkpointPassed !== null) {
      this.playerCar.setCheckpoint(trackUpdate.checkpointPassed, timestamp);
      this.timingSystem.addSectorTime(playerState.id, timestamp);
      
      if (trackUpdate.lapCompleted) {
        const lapRecord = this.timingSystem.completeLap(
          playerState.id,
          playerState.currentLap + 1,
          timestamp,
          this.trackSystem.validateLap(playerState)
        );
        this.playerCar.completeLap(lapRecord.time);
        this.ghostRecorder?.onLapComplete(lapRecord.time);
        
        useGameStore.getState().setLapCount(playerState.currentLap);
        
        if (playerState.currentLap >= this.trackSystem.getTotalLaps()) {
          useGameStore.getState().finishRace();
          return;
        } else {
          this.timingSystem.startLap(playerState.id, playerState.currentLap + 1, timestamp);
        }
      }
    }

    if (trackUpdate.penalties.length > 0) {
      trackUpdate.penalties.forEach(penalty => {
        this.playerCar!.addPenalty(penalty.time);
        this.timingSystem.addPenalty(playerState.id, penalty);
        useGameStore.getState().addPenalty(penalty);
      });
    }

    this.aiCars.forEach((aiCar) => {
      const aiState = aiCar.getState();
      const aiUpdate = this.trackSystem!.update(aiState, timestamp);
      
      if (aiUpdate.checkpointPassed !== null) {
        aiCar.setCheckpoint(aiUpdate.checkpointPassed, timestamp);
        this.timingSystem.addSectorTime(aiState.id, timestamp);
        
        if (aiUpdate.lapCompleted) {
          const lapRecord = this.timingSystem.completeLap(
            aiState.id,
            aiState.currentLap + 1,
            timestamp,
            this.trackSystem!.validateLap(aiState)
          );
          aiCar.completeLap(lapRecord.time);
          
          if (aiState.currentLap >= this.trackSystem!.getTotalLaps()) {
            aiCar.setDisabled(true);
          } else {
            this.timingSystem.startLap(aiState.id, aiState.currentLap + 1, timestamp);
          }
        }
      }
    });

    if (this.ghostRecorder) {
      this.ghostRecorder.recordFrame(timestamp, this.playerCar.getState(), input);
    }

    this.ghostPlayer.update(timestamp);

    this.updateCamera();

    this.timingSystem.update(timestamp);

    const positions = calculateRacePosition(allCarStates);
    const playerPos = positions.get(playerState.id) ?? 1;

    useGameStore.setState({
      positions,
      playerPosition: playerPos,
      currentLapTime: this.timingSystem.getCurrentLapTime(playerState.id),
      bestLapTime: this.timingSystem.getBestLapTime(playerState.id),
      totalTime: this.timingSystem.getElapsedTime(),
      driftScore: this.playerCar.getDriftScore(),
      driftCombo: this.playerCar.getDriftCombo(),
      lapCount: playerState.currentLap,
    });

    if (this.onHUDUpdate) {
      this.onHUDUpdate({
        speed: playerState.speed,
        lap: playerState.currentLap,
        totalLaps: this.trackSystem.getTotalLaps(),
        position: playerPos,
        lapTime: this.timingSystem.getCurrentLapTime(playerState.id),
        bestLap: this.timingSystem.getBestLapTime(playerState.id),
        totalTime: this.timingSystem.getElapsedTime(),
        driftScore: this.playerCar.getDriftScore(),
        driftCombo: this.playerCar.getDriftCombo(),
      });
    }
  }

  private updateCamera(): void {
    if (!this.playerCar) return;

    const state = this.playerCar.getState();
    const forward = this.playerCar.getForwardVector();
    const lookAhead = 100 + state.speed * 3;
    
    const targetX = state.position.x + forward.x * lookAhead;
    const targetY = state.position.y + forward.y * lookAhead;

    this.camera.x += (targetX - this.camera.x) * 5 * 0.016;
    this.camera.y += (targetY - this.camera.y) * 5 * 0.016;
    this.camera.zoom = 1.0;
  }

  private render(): void {
    const ctx = this.ctx;
    const canvas = this.canvas;
    const state = useGameStore.getState();

    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!this.trackSystem) return;

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    this.renderTrack();
    this.renderCheckpoints();
    this.renderStartLine();

    if (state.enableGhost) {
      this.renderGhost();
    }

    this.aiCars.forEach(aiCar => this.renderCar(aiCar));
    
    if (this.playerCar) {
      this.renderCar(this.playerCar);
    }

    this.renderParticles();

    ctx.restore();

    if (state.gameState === 'countdown') {
      this.renderCountdown();
    }
  }

  private renderTrack(): void {
    if (!this.trackSystem) return;

    const track = this.trackSystem.getTrack();
    const ctx = this.ctx;

    ctx.fillStyle = '#2d5a27';
    ctx.fillRect(0, 0, track.width, track.height);

    const terrainColors: Record<string, string> = {
      asphalt: '#3a3a3a',
      grass: '#2d5a27',
      gravel: '#8b7355',
      oil: '#1a1a2e',
      speedBoost: '#ff6b35',
      slowZone: '#c44536',
      rumble: '#d62828',
    };

    track.tiles.forEach(tile => {
      ctx.fillStyle = terrainColors[tile.terrain] || '#3a3a3a';
      ctx.fillRect(tile.x, tile.y, tile.width, tile.height);
      
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tile.x, tile.y, tile.width, tile.height);

      if (tile.terrain === 'asphalt') {
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.moveTo(tile.x, tile.y + tile.height / 2);
        ctx.lineTo(tile.x + tile.width, tile.y + tile.height / 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (tile.terrain === 'speedBoost') {
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        for (let i = 0; i < tile.width; i += 20) {
          ctx.fillRect(tile.x + i, tile.y, 10, tile.height);
        }
      }
    });
  }

  private renderCheckpoints(): void {
    if (!this.trackSystem) return;

    const track = this.trackSystem.getTrack();
    const ctx = this.ctx;

    track.checkpoints.forEach((cp, index) => {
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 30, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(index.toString(), cp.x, cp.y + 5);
    });
  }

  private renderStartLine(): void {
    if (!this.trackSystem) return;

    const track = this.trackSystem.getTrack();
    const ctx = this.ctx;
    const startTile = track.tiles.find(t => t.isStartLine);

    if (startTile) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(startTile.x, startTile.y, startTile.width, 5);
      ctx.fillRect(startTile.x, startTile.y + startTile.height - 5, startTile.width, 5);
      
      for (let i = 0; i < startTile.width; i += 10) {
        ctx.fillStyle = i % 20 < 10 ? '#000' : '#fff';
        ctx.fillRect(startTile.x + i, startTile.y, 10, startTile.height);
      }
    }
  }

  private renderCar(car: CarPhysics): void {
    const ctx = this.ctx;
    const state = car.getState();

    ctx.save();
    ctx.translate(state.position.x, state.position.y);
    ctx.rotate(state.angle);

    const w = state.carParams.width;
    const l = state.carParams.length;

    ctx.fillStyle = state.color;
    ctx.beginPath();
    ctx.moveTo(l / 2, 0);
    ctx.lineTo(l / 4, -w / 2);
    ctx.lineTo(-l / 2, -w / 2);
    ctx.lineTo(-l / 2, w / 2);
    ctx.lineTo(l / 4, w / 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(100,150,255,0.6)';
    ctx.beginPath();
    ctx.moveTo(l / 3, 0);
    ctx.lineTo(l / 6, -w / 3);
    ctx.lineTo(-l / 6, -w / 3);
    ctx.lineTo(-l / 6, w / 3);
    ctx.lineTo(l / 6, w / 3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1a1a1a';
    const wheelOffset = l / 3;
    const wheelWidth = w / 4;
    const wheelLength = l / 6;
    
    ctx.fillRect(wheelOffset - wheelLength / 2, -w / 2 - wheelWidth, wheelLength, wheelWidth);
    ctx.fillRect(wheelOffset - wheelLength / 2, w / 2, wheelLength, wheelWidth);
    ctx.fillRect(-wheelOffset - wheelLength / 2, -w / 2 - wheelWidth, wheelLength, wheelWidth);
    ctx.fillRect(-wheelOffset - wheelLength / 2, w / 2, wheelLength, wheelWidth);

    if (state.isDrifting) {
      ctx.fillStyle = 'rgba(255,100,0,0.5)';
      ctx.beginPath();
      ctx.arc(-l / 2, 0, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    car.getParticles().forEach(p => {
      const alpha = p.life / p.maxLife;
      ctx.fillStyle = p.color + Math.floor(alpha * 255).toString(16).padStart(2, '0');
      ctx.beginPath();
      ctx.arc(p.position.x, p.position.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private renderGhost(): void {
    const ghostState = this.ghostPlayer.getState();
    if (!ghostState) return;

    const ctx = this.ctx;
    const ghostData = this.ghostPlayer.getGhostData();
    const color = '#00ffff';

    ctx.save();
    ctx.globalAlpha = GAME_CONFIG.GHOST_OPACITY;
    ctx.translate(ghostState.position.x, ghostState.position.y);
    ctx.rotate(ghostState.angle);

    const w = ghostData?.carParams.width || 18;
    const l = ghostData?.carParams.length || 36;

    ctx.fillStyle = color;
    ctx.globalAlpha = GAME_CONFIG.GHOST_OPACITY * 0.7;
    ctx.beginPath();
    ctx.moveTo(l / 2, 0);
    ctx.lineTo(l / 4, -w / 2);
    ctx.lineTo(-l / 2, -w / 2);
    ctx.lineTo(-l / 2, w / 2);
    ctx.lineTo(l / 4, w / 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#00ffff';
    ctx.lineWidth = 2;
    ctx.globalAlpha = GAME_CONFIG.GHOST_OPACITY;
    ctx.stroke();

    ctx.restore();
  }

  private renderParticles(): void {
    const ctx = this.ctx;

    this.particles.forEach(p => {
      const alpha = p.life / p.maxLife;
      ctx.fillStyle = p.color + Math.floor(alpha * 255).toString(16).padStart(2, '0');
      ctx.beginPath();
      ctx.arc(p.position.x, p.position.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private renderCountdown(): void {
    const ctx = this.ctx;
    const canvas = this.canvas;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const count = Math.ceil(this.countdownTimer);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 120px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      count > 0 ? count.toString() : 'GO!',
      canvas.width / 2,
      canvas.height / 2
    );

    if (count > 0) {
      ctx.font = 'bold 24px Arial';
      ctx.fillText('准备...', canvas.width / 2, canvas.height / 2 + 80);
    }

    ctx.restore();
  }

  getInputSystem(): InputSystem {
    return this.inputSystem;
  }

  getTrackSystem(): TrackSystem | null {
    return this.trackSystem;
  }

  getTimingSystem(): TimingSystem {
    return this.timingSystem;
  }

  getGhostRecorder(): GhostRecorder | null {
    return this.ghostRecorder;
  }

  getGhostPlayer(): GhostPlayer {
    return this.ghostPlayer;
  }

  getPlayerCar(): CarPhysics | null {
    return this.playerCar;
  }

  getAICars(): Map<string, CarPhysics> {
    return this.aiCars;
  }

  getAISystem(): AISystem | null {
    return this.aiSystem;
  }

  resize(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;
  }

  setCameraZoom(zoom: number): void {
    this.camera.zoom = zoom;
  }
}
