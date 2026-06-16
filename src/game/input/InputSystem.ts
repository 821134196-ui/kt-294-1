import type { InputState, InputConfig, KeyBinding } from '../types';
import { DEFAULT_INPUT_CONFIG } from '../constants';
import { clamp } from '../utils/math';

export class InputSystem {
  private config: InputConfig;
  private currentInput: InputState;
  private pressedKeys: Set<string>;
  private gamepad: Gamepad | null;
  private gamepadConnected: boolean;
  private listeners: Array<(input: InputState) => void>;
  private keyListeners: Array<(action: string, pressed: boolean) => void>;

  constructor(config: InputConfig = DEFAULT_INPUT_CONFIG) {
    this.config = { ...config };
    this.currentInput = {
      accelerate: 0,
      brake: 0,
      left: 0,
      right: 0,
      handbrake: 0,
    };
    this.pressedKeys = new Set();
    this.gamepad = null;
    this.gamepadConnected = false;
    this.listeners = [];
    this.keyListeners = [];
  }

  init(): void {
    window.addEventListener('keydown', this.handleKeyDown.bind(this));
    window.addEventListener('keyup', this.handleKeyUp.bind(this));
    window.addEventListener('gamepadconnected', this.handleGamepadConnected.bind(this));
    window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected.bind(this));
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown.bind(this));
    window.removeEventListener('keyup', this.handleKeyUp.bind(this));
    window.removeEventListener('gamepadconnected', this.handleGamepadConnected.bind(this));
    window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected.bind(this));
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.repeat) return;
    this.pressedKeys.add(e.code);
    
    const binding = this.findBindingByKey(e.code);
    if (binding) {
      this.keyListeners.forEach(listener => listener(binding.action, true));
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.pressedKeys.delete(e.code);
    
    const binding = this.findBindingByKey(e.code);
    if (binding) {
      this.keyListeners.forEach(listener => listener(binding.action, false));
    }
  }

  private handleGamepadConnected(e: GamepadEvent): void {
    this.gamepad = e.gamepad;
    this.gamepadConnected = true;
    console.log(`Gamepad connected: ${e.gamepad.id}`);
  }

  private handleGamepadDisconnected(): void {
    this.gamepad = null;
    this.gamepadConnected = false;
  }

  private findBindingByKey(key: string): KeyBinding | undefined {
    return this.config.bindings.find(b => b.key === key);
  }

  private findBindingByAction(action: string): KeyBinding | undefined {
    return this.config.bindings.find(b => b.action === action);
  }

  private getKeyboardValue(action: string): number {
    const binding = this.findBindingByAction(action);
    if (!binding) return 0;
    return this.pressedKeys.has(binding.key) ? 1 : 0;
  }

  private getGamepadValue(action: string): number {
    if (!this.gamepad || !this.config.enableGamepad) return 0;

    const binding = this.findBindingByAction(action);
    if (!binding) return 0;

    if (binding.gamepadButton !== undefined) {
      return this.gamepad.buttons[binding.gamepadButton]?.value ?? 0;
    }

    if (binding.gamepadAxis) {
      const axisValue = this.gamepad.axes[binding.gamepadAxis.axis] ?? 0;
      const deadzone = binding.gamepadAxis.deadzone;
      const direction = binding.gamepadAxis.direction;
      
      const value = axisValue * direction;
      if (value < deadzone) return 0;
      return clamp((value - deadzone) / (1 - deadzone), 0, 1);
    }

    return 0;
  }

  private getActionValue(action: string): number {
    const keyboardValue = this.config.enableKeyboard ? this.getKeyboardValue(action) : 0;
    const gamepadValue = this.config.enableGamepad ? this.getGamepadValue(action) : 0;
    return Math.max(keyboardValue, gamepadValue);
  }

  update(): void {
    if (this.gamepadConnected) {
      const gamepads = navigator.getGamepads();
      for (const gp of gamepads) {
        if (gp && gp.connected) {
          this.gamepad = gp;
          break;
        }
      }
    }

    const accelerate = this.getActionValue('accelerate');
    const brake = this.getActionValue('brake');
    const left = this.getActionValue('left');
    const right = this.getActionValue('right');
    const handbrake = this.getActionValue('handbrake');

    this.currentInput = {
      accelerate,
      brake,
      left: left * this.config.steeringSensitivity,
      right: right * this.config.steeringSensitivity,
      handbrake,
    };

    this.listeners.forEach(listener => listener(this.currentInput));
  }

  getInput(): InputState {
    return { ...this.currentInput };
  }

  setInput(input: Partial<InputState>): void {
    this.currentInput = { ...this.currentInput, ...input };
  }

  resetInput(): void {
    this.currentInput = {
      accelerate: 0,
      brake: 0,
      left: 0,
      right: 0,
      handbrake: 0,
    };
    this.pressedKeys.clear();
  }

  isActionPressed(action: string): boolean {
    const keyboardValue = this.getKeyboardValue(action);
    const gamepadValue = this.getGamepadValue(action);
    return keyboardValue > 0.5 || gamepadValue > 0.5;
  }

  addInputListener(listener: (input: InputState) => void): () => void {
    this.listeners.push(listener);
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index > -1) this.listeners.splice(index, 1);
    };
  }

  addKeyListener(listener: (action: string, pressed: boolean) => void): () => void {
    this.keyListeners.push(listener);
    return () => {
      const index = this.keyListeners.indexOf(listener);
      if (index > -1) this.keyListeners.splice(index, 1);
    };
  }

  setConfig(config: Partial<InputConfig>): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): InputConfig {
    return { ...this.config };
  }

  rebindKey(action: string, newKey: string): void {
    const binding = this.findBindingByAction(action);
    if (binding) {
      binding.key = newKey;
    }
  }

  isGamepadConnected(): boolean {
    return this.gamepadConnected;
  }

  getGamepadInfo(): { id: string; buttons: number; axes: number } | null {
    if (!this.gamepad) return null;
    return {
      id: this.gamepad.id,
      buttons: this.gamepad.buttons.length,
      axes: this.gamepad.axes.length,
    };
  }

  waitForKeyPress(): Promise<string> {
    return new Promise((resolve) => {
      const handler = (e: KeyboardEvent) => {
        window.removeEventListener('keydown', handler);
        e.preventDefault();
        resolve(e.code);
      };
      window.addEventListener('keydown', handler, { once: true });
    });
  }

  waitForGamepadInput(): Promise<{ type: 'button' | 'axis'; index: number; direction?: 1 | -1 }> {
    return new Promise((resolve) => {
      let resolved = false;
      
      const checkGamepad = () => {
        if (resolved || !this.gamepad) {
          requestAnimationFrame(checkGamepad);
          return;
        }

        for (let i = 0; i < this.gamepad.buttons.length; i++) {
          if (this.gamepad.buttons[i].value > 0.5) {
            resolved = true;
            resolve({ type: 'button', index: i });
            return;
          }
        }

        for (let i = 0; i < this.gamepad.axes.length; i++) {
          const value = this.gamepad.axes[i];
          if (Math.abs(value) > 0.5) {
            resolved = true;
            resolve({ type: 'axis', index: i, direction: value > 0 ? 1 : -1 });
            return;
          }
        }

        requestAnimationFrame(checkGamepad);
      };

      checkGamepad();
    });
  }

  saveConfig(): string {
    return JSON.stringify(this.config);
  }

  loadConfig(configJson: string): void {
    try {
      this.config = JSON.parse(configJson);
    } catch (e) {
      console.error('Failed to load input config:', e);
    }
  }
}
