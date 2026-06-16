export { Game, default } from './Game';

export * from './types';
export * from './constants';
export * from './input/InputSystem';
export * from './physics/CarPhysics';
export * from './track/TrackSystem';
export * from './timing/GhostSystem';
export * from './ai/AISystem';
export * from './engine/GameEngine';
export * from './data/cars';
export * from './data/tracks';
export * from './utils/math';
export * from './ui/GameUI';



export const GHOST_DATA_MODEL_EXPLANATION = `
## 幽灵回放数据模型说明

本游戏支持两种幽灵车数据记录方式：轨迹记录型 (trajectory) 和输入记录型 (input)。

### 1. 轨迹记录型 (Trajectory-based)
**特点**：
- 记录每一帧车辆的完整状态（位置、角度、速度、漂移状态）
- 回放时直接插值渲染，与物理引擎解耦
- 数据量较大，但回放100%准确
- 适合跨版本/跨设备的回放共享

**数据结构**：
\`\`\`typescript
interface GhostData {
  id: string;                    // 唯一标识
  trackId: string;               // 赛道ID
  carId: string;                 // 车辆ID
  playerName: string;            // 玩家名称
  totalTime: number;             // 总用时(ms)
  bestLap: number;               // 最佳圈速(ms)
  totalLaps: number;             // 总圈数
  frames: GhostFrame[];          // 轨迹帧数据
  createdAt: number;             // 创建时间戳
  version: string;               // 数据格式版本
  carParams: CarParams;          // 车辆参数快照
  recordType: 'trajectory';      // 记录类型
}

interface GhostFrame {
  timestamp: number;             // 时间戳(ms)
  position: Vec2;                // 位置坐标
  angle: number;                 // 朝向角度(弧度)
  speed: number;                 // 速度
  isDrifting: boolean;           // 是否漂移
}
\`\`\`

**录制频率**：默认每16ms记录一帧（约60fps）

---

### 2. 输入记录型 (Input-based)
**特点**：
- 只记录玩家的输入序列
- 数据量极小（约为轨迹记录的1/10）
- 回放时需要物理引擎确定性模拟
- 适合录制和内部测试

**数据结构**：
\`\`\`typescript
interface GhostData {
  // ... 同上基础字段
  recordType: 'input';           // 记录类型
  inputFrames: InputFrame[];     // 输入帧数据
}

interface InputFrame {
  timestamp: number;             // 时间戳(ms)
  input: InputState;             // 输入状态
}

interface InputState {
  accelerate: number;            // 油门 [0,1]
  brake: number;                 // 刹车 [0,1]
  left: number;                  // 左转 [0,1]
  right: number;                 // 右转 [0,1]
  handbrake: number;             // 手刹 [0,1]
}
\`\`\`

---

### 3. 回放机制
- **轨迹回放**：使用时间插值，在相邻帧之间平滑过渡
  - 位置：线性插值 (Lerp)
  - 角度：球面线性插值 (Slerp)
  - 速度：线性插值
  
- **输入回放**：将记录的输入注入物理引擎，重新模拟
  - 需要相同的初始条件和物理参数
  - 物理引擎使用固定时间步长确保确定性

---

### 4. 导入导出格式
幽灵数据使用JSON格式存储，可跨设备共享：
- 导出：自动保存到 localStorage，可下载为 .json 文件
- 导入：支持从文件加载，自动验证格式版本
- 存储键：\`ghost_{trackId}_{carId}\`
`;

export const SYSTEM_ARCHITECTURE = `
## 系统架构说明

游戏采用模块化设计，各系统职责分明：

### 模块划分

1. **输入系统 (InputSystem)**
   - 键盘输入：WASD/方向键，支持键位自定义
   - 手柄输入：Xbox/PS手柄，支持按键映射
   - 输入状态统一为 [0,1] 范围的模拟值
   - 支持死区设置和灵敏度调节

2. **车辆物理 (CarPhysics)**
   - 基于矢量的2D动力学模型
   - 轮胎摩擦力分解为纵向/侧向分量
   - 漂移系统：根据横向速度和手刹控制
   - 碰撞检测：圆形边界 + 弹性碰撞响应
   - 地形影响：不同地面材质影响抓地力和速度

3. **赛道系统 (TrackSystem)**
   - 瓷砖式赛道数据结构
   - 地形材质：沥青、草地、砂石、油污、加速带、减速区
   - 检查点判定：线段相交检测
   - 违规检测：逆行、切道、驶出赛道

4. **计时与幽灵 (TimingSystem + GhostRecorder/Player)**
   - 高精度计时（毫秒级）
   - 圈速记录和最佳成绩
   - 幽灵录制：支持轨迹/输入两种模式
   - 幽灵回放：时间插值平滑渲染
   - 数据持久化：localStorage + JSON导入导出

5. **AI系统 (AISystem)**
   - 路径跟随：基于检查点的预测转向
   - 速度控制：根据弯道曲率计算过弯速度
   - 碰撞避免：检测周围车辆并调整路线
   - 难度级别：简单/中等/困难，影响速度和精度

6. **UI系统**
   - 主菜单、选车、选赛道界面
   - 局内HUD：速度、圈速、排名、迷你地图
   - 结算界面：成绩、排行榜、违规记录
   - 暂停菜单

### 数据流

\`\`\`
输入系统 → 车辆物理 → 赛道判定
                      ↓
                 计时系统 → 幽灵录制
                      ↓
              游戏引擎 → 渲染器
                      ↓
               UI系统（HUD）
\`\`\`

### 确定性保证

为确保输入回放的准确性：
- 物理更新使用固定时间步长 (16ms)
- 所有随机数在初始化时预先生成
- 浮点数计算保持一致的运算顺序
- 车辆参数在录制时快照保存
`;
