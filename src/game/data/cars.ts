import type { CarParams } from '../types';

export interface CarDefinition extends CarParams {
  id: string;
  name: string;
  description: string;
  color: string;
  paintJobs: Array<{
    id: string;
    name: string;
    primary: string;
    secondary: string;
    accent: string;
  }>;
}

export const CARS: CarDefinition[] = [
  {
    id: 'speedster',
    name: 'Speedster X1',
    description: '极速型 - 最高速度快，但操控稍差',
    maxSpeed: 35,
    acceleration: 12,
    brakeForce: 18,
    grip: 0.75,
    steering: 2.8,
    driftGrip: 0.3,
    mass: 800,
    width: 18,
    length: 36,
    color: '#ff4757',
    paintJobs: [
      { id: 'default', name: '烈焰红', primary: '#ff4757', secondary: '#c0392b', accent: '#ff6b6b' },
      { id: 'blue', name: '深海蓝', primary: '#3742fa', secondary: '#2c3e50', accent: '#5352ed' },
      { id: 'gold', name: '黄金版', primary: '#ffa502', secondary: '#e17055', accent: '#ffbe76' },
    ],
  },
  {
    id: 'driftking',
    name: 'Drift King GT',
    description: '漂移型 - 优秀的漂移性能，适合甩尾过弯',
    maxSpeed: 30,
    acceleration: 14,
    brakeForce: 20,
    grip: 0.65,
    steering: 3.5,
    driftGrip: 0.45,
    mass: 750,
    width: 20,
    length: 38,
    color: '#2ed573',
    paintJobs: [
      { id: 'default', name: '草原绿', primary: '#2ed573', secondary: '#27ae60', accent: '#7bed9f' },
      { id: 'purple', name: '神秘紫', primary: '#a55eea', secondary: '#8e44ad', accent: '#d6a2e8' },
      { id: 'black', name: '暗夜黑', primary: '#2f3542', secondary: '#1e272e', accent: '#57606f' },
    ],
  },
  {
    id: 'trackmaster',
    name: 'Track Master Pro',
    description: '均衡型 - 各项性能均衡，适合各种赛道',
    maxSpeed: 32,
    acceleration: 13,
    brakeForce: 19,
    grip: 0.85,
    steering: 3.2,
    driftGrip: 0.35,
    mass: 850,
    width: 19,
    length: 37,
    color: '#3742fa',
    paintJobs: [
      { id: 'default', name: '赛车蓝', primary: '#3742fa', secondary: '#2c3e50', accent: '#5352ed' },
      { id: 'orange', name: '夕阳橙', primary: '#ff7f50', secondary: '#e74c3c', accent: '#ff9f43' },
      { id: 'white', name: '珍珠白', primary: '#f1f2f6', secondary: '#dfe4ea', accent: '#ffffff' },
    ],
  },
  {
    id: 'gravelord',
    name: 'Gravel Lord RX',
    description: '越野型 - 优秀的抓地力，适合非铺装路面',
    maxSpeed: 28,
    acceleration: 11,
    brakeForce: 17,
    grip: 0.95,
    steering: 2.6,
    driftGrip: 0.5,
    mass: 900,
    width: 22,
    length: 40,
    color: '#ffa502',
    paintJobs: [
      { id: 'default', name: '沙漠黄', primary: '#ffa502', secondary: '#e67e22', accent: '#ffbe76' },
      { id: 'brown', name: '泥土棕', primary: '#8b7355', secondary: '#6d4c41', accent: '#a1887f' },
      { id: 'camouflage', name: '迷彩', primary: '#558b2f', secondary: '#33691e', accent: '#7cb342' },
    ],
  },
  {
    id: 'turbosport',
    name: 'Turbo Sport RS',
    description: '加速型 - 超快的加速度，起步优势明显',
    maxSpeed: 33,
    acceleration: 16,
    brakeForce: 16,
    grip: 0.78,
    steering: 2.9,
    driftGrip: 0.32,
    mass: 820,
    width: 18,
    length: 36,
    color: '#5352ed',
    paintJobs: [
      { id: 'default', name: '闪电蓝', primary: '#5352ed', secondary: '#3742fa', accent: '#70a1ff' },
      { id: 'red', name: '赛道红', primary: '#e74c3c', secondary: '#c0392b', accent: '#ff6b6b' },
      { id: 'silver', name: '银色闪电', primary: '#bdc3c7', secondary: '#95a5a6', accent: '#ecf0f1' },
    ],
  },
];

export function getCarById(id: string): CarDefinition | undefined {
  return CARS.find(car => car.id === id);
}

export function getCarPaintJob(carId: string, paintJobId: string): CarDefinition['paintJobs'][0] | null {
  const car = getCarById(carId);
  if (!car) return null;
  return car.paintJobs.find(p => p.id === paintJobId) ?? car.paintJobs[0];
}
