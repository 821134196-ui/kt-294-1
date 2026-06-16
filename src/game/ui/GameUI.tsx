import { useGameStore } from '../engine/GameEngine';
import { TRACKS } from '../data/tracks';
import { CARS } from '../data/cars';
import { formatTime, formatSpeed } from '../utils/math';

export function MainMenu() {
  const { setGameState, setGameMode } = useGameStore();

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 mb-4">
          2D RACING
        </h1>
        <p className="text-xl text-gray-300 mb-12">计时竞速 · 漂移刷圈</p>
        
        <div className="space-y-4 mb-8">
          <button
            onClick={() => {
              setGameMode('timeTrial');
              setGameState('carSelect');
            }}
            className="block w-64 mx-auto px-8 py-4 bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-xl font-bold rounded-lg hover:from-cyan-400 hover:to-blue-500 transition-all transform hover:scale-105 shadow-lg shadow-cyan-500/30"
          >
            🏎️ 计时赛
          </button>
          
          <button
            onClick={() => {
              setGameMode('multiLap');
              setGameState('carSelect');
            }}
            className="block w-64 mx-auto px-8 py-4 bg-gradient-to-r from-purple-500 to-pink-600 text-white text-xl font-bold rounded-lg hover:from-purple-400 hover:to-pink-500 transition-all transform hover:scale-105 shadow-lg shadow-purple-500/30"
          >
            🏁 多圈赛
          </button>
          
          <button
            onClick={() => {
              setGameMode('drift');
              setGameState('carSelect');
            }}
            className="block w-64 mx-auto px-8 py-4 bg-gradient-to-r from-orange-500 to-red-600 text-white text-xl font-bold rounded-lg hover:from-orange-400 hover:to-red-500 transition-all transform hover:scale-105 shadow-lg shadow-orange-500/30"
          >
            🔥 漂移得分赛
          </button>
          
          <button
            onClick={() => {
              setGameMode('race');
              setGameState('carSelect');
            }}
            className="block w-64 mx-auto px-8 py-4 bg-gradient-to-r from-green-500 to-emerald-600 text-white text-xl font-bold rounded-lg hover:from-green-400 hover:to-emerald-500 transition-all transform hover:scale-105 shadow-lg shadow-green-500/30"
          >
            🤖 AI对战
          </button>
        </div>

        <div className="mt-8 text-gray-400 text-sm">
          <p>操作: W/↑ 加速 | S/↓ 刹车 | A/← D/→ 转向 | 空格 手刹</p>
          <p>R 重置车辆 | ESC 暂停 | Enter 确认</p>
        </div>
      </div>
    </div>
  );
}

export function CarSelect() {
  const { setGameState, selectCar, currentCar, setEnableGhost, enableGhost } = useGameStore();

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-900 flex flex-col items-center justify-center p-8">
      <h2 className="text-4xl font-bold text-white mb-8">选择车辆</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
        {CARS.map(car => (
          <div
            key={car.id}
            onClick={() => selectCar(car.id)}
            className={`p-4 rounded-xl cursor-pointer transition-all transform hover:scale-105 ${
              currentCar?.id === car.id
                ? 'bg-gradient-to-br from-cyan-500/30 to-purple-500/30 border-2 border-cyan-400'
                : 'bg-slate-800/50 border border-slate-700 hover:border-slate-500'
            }`}
          >
            <div
              className="w-full h-24 mb-3 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: car.color + '40' }}
            >
              <div
                className="w-16 h-8 rounded transform -rotate-12"
                style={{ backgroundColor: car.color }}
              />
            </div>
            <h3 className="text-white font-bold text-lg">{car.name}</h3>
            <p className="text-gray-400 text-sm mb-2">{car.description}</p>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-400">极速</span>
                <div className="w-24 h-2 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-cyan-400"
                    style={{ width: `${(car.maxSpeed / 35) * 100}%` }}
                  />
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">加速</span>
                <div className="w-24 h-2 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-green-400"
                    style={{ width: `${(car.acceleration / 16) * 100}%` }}
                  />
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">抓地</span>
                <div className="w-24 h-2 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-yellow-400"
                    style={{ width: `${(car.grip / 0.95) * 100}%` }}
                  />
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">操控</span>
                <div className="w-24 h-2 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-purple-400"
                    style={{ width: `${(car.steering / 3.5) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {currentCar && (
        <div className="mb-6">
          <h3 className="text-white text-lg mb-2">选择涂装</h3>
          <div className="flex gap-3">
            {getCarById(currentCar.id)?.paintJobs.map(paint => (
              <button
                key={paint.id}
                onClick={() => selectCar(currentCar.id, paint.id)}
                className={`w-12 h-12 rounded-lg border-2 transition-all ${
                  currentCar.paint === paint.primary
                    ? 'border-cyan-400 scale-110'
                    : 'border-transparent hover:border-gray-500'
                }`}
                style={{ background: `linear-gradient(135deg, ${paint.primary}, ${paint.secondary})` }}
                title={paint.name}
              />
            ))}
          </div>
        </div>
      )}

      <div className="mb-6">
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={enableGhost}
            onChange={(e) => setEnableGhost(e.target.checked)}
            className="w-5 h-5 rounded"
          />
          <span className="text-white">启用幽灵车（同场竞速最佳记录）</span>
        </label>
      </div>

      <div className="flex gap-4">
        <button
          onClick={() => setGameState('menu')}
          className="px-6 py-3 bg-slate-700 text-white rounded-lg hover:bg-slate-600 transition-all"
        >
          返回
        </button>
        <button
          onClick={() => setGameState('trackSelect')}
          disabled={!currentCar}
          className="px-8 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold rounded-lg hover:from-cyan-400 hover:to-blue-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          选择赛道 →
        </button>
      </div>
    </div>
  );
}

export function TrackSelect() {
  const { setGameState, selectTrack, currentTrack, currentCar, startCountdown } = useGameStore();

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-slate-900 via-emerald-900 to-slate-900 flex flex-col items-center justify-center p-8">
      <h2 className="text-4xl font-bold text-white mb-8">选择赛道</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {TRACKS.map(track => (
          <div
            key={track.id}
            onClick={() => selectTrack(track.id)}
            className={`p-6 rounded-xl cursor-pointer transition-all transform hover:scale-105 ${
              currentTrack?.id === track.id
                ? 'bg-gradient-to-br from-emerald-500/30 to-cyan-500/30 border-2 border-emerald-400'
                : 'bg-slate-800/50 border border-slate-700 hover:border-slate-500'
            }`}
          >
            <div className="w-full h-40 bg-slate-900 rounded-lg mb-4 overflow-hidden">
              <svg viewBox={`0 0 ${track.width} ${track.height}`} className="w-full h-full">
                {track.tiles.filter(t => t.terrain === 'asphalt' || t.terrain === 'gravel').map((tile, i) => (
                  <rect
                    key={i}
                    x={tile.x}
                    y={tile.y}
                    width={tile.width}
                    height={tile.height}
                    fill={tile.terrain === 'asphalt' ? '#555' : '#8b7355'}
                  />
                ))}
                {track.checkpoints.map((cp, i) => (
                  <circle key={i} cx={cp.x} cy={cp.y} r="15" fill="#fff" opacity="0.5" />
                ))}
              </svg>
            </div>
            <h3 className="text-white font-bold text-xl mb-2">{track.name}</h3>
            <p className="text-gray-400 text-sm mb-3">{track.description}</p>
            <div className="flex justify-between text-sm">
              <span className="text-cyan-400">检查点: {track.checkpoints.length}</span>
              <span className="text-yellow-400">圈数: {track.totalLaps}</span>
            </div>
            {track.tiles.some(t => t.terrain === 'speedBoost') && (
              <span className="inline-block mt-2 px-2 py-1 bg-orange-500/20 text-orange-400 text-xs rounded">
                ⚡ 加速带
              </span>
            )}
            {track.tiles.some(t => t.terrain === 'slowZone') && (
              <span className="inline-block mt-2 ml-2 px-2 py-1 bg-red-500/20 text-red-400 text-xs rounded">
                🛑 减速区
              </span>
            )}
            {track.tiles.some(t => t.terrain === 'oil') && (
              <span className="inline-block mt-2 ml-2 px-2 py-1 bg-purple-500/20 text-purple-400 text-xs rounded">
                💧 油污
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="flex gap-4">
        <button
          onClick={() => setGameState('carSelect')}
          className="px-6 py-3 bg-slate-700 text-white rounded-lg hover:bg-slate-600 transition-all"
        >
          返回
        </button>
        <button
          onClick={() => startCountdown()}
          disabled={!currentTrack || !currentCar}
          className="px-8 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold rounded-lg hover:from-emerald-400 hover:to-teal-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          开始比赛 🏁
        </button>
      </div>
    </div>
  );
}

export function HUD() {
  const {
    lapCount,
    totalLaps,
    currentLapTime,
    bestLapTime,
    totalTime,
    playerPosition,
    driftScore,
    driftCombo,
    penaltyMessages,
    showHUD,
  } = useGameStore();

  const state = useGameStore();

  if (!showHUD) return null;

  return (
    <>
      <div className="absolute top-4 left-4 text-white">
        <div className="bg-slate-900/80 backdrop-blur-sm rounded-xl p-4 space-y-2">
          <div className="text-5xl font-bold text-cyan-400 font-mono">
            {formatSpeed(state.currentCar ? state.currentCar.maxSpeed : 0)}
            <span className="text-lg text-gray-400 ml-2">km/h</span>
          </div>
          <div className="flex items-center gap-4">
            <div>
              <span className="text-gray-400 text-sm">圈速</span>
              <div className="text-2xl font-mono font-bold">
                {formatTime(currentLapTime)}
              </div>
            </div>
            {bestLapTime && (
              <div>
                <span className="text-gray-400 text-sm">最佳</span>
                <div className="text-2xl font-mono font-bold text-yellow-400">
                  {formatTime(bestLapTime)}
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-4">
            <div className="px-3 py-1 bg-slate-800 rounded">
              <span className="text-gray-400 text-sm">圈数 </span>
              <span className="font-bold">{lapCount + 1}/{totalLaps}</span>
            </div>
            <div className="px-3 py-1 bg-purple-500/30 rounded">
              <span className="text-gray-400 text-sm">排名 </span>
              <span className="font-bold text-purple-400">#{playerPosition}</span>
            </div>
          </div>
        </div>
      </div>

      {(driftScore > 0 || driftCombo > 0) && (
        <div className="absolute top-4 right-4 text-white">
          <div className="bg-gradient-to-r from-orange-500/80 to-red-500/80 backdrop-blur-sm rounded-xl p-4">
            <div className="text-sm text-orange-200">漂移得分</div>
            <div className="text-3xl font-bold">{Math.floor(driftScore)}</div>
            {driftCombo > 1 && (
              <div className="text-yellow-300 font-bold">
                {driftCombo}x 连击!
              </div>
            )}
          </div>
        </div>
      )}

      {penaltyMessages.length > 0 && (
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
          {penaltyMessages.slice(-1).map((msg, i) => (
            <div
              key={i}
              className="bg-red-500/90 text-white px-6 py-3 rounded-xl text-xl font-bold animate-pulse"
            >
              ⚠️ {msg.message}
            </div>
          ))}
        </div>
      )}

      <div className="absolute bottom-4 left-4 text-white text-sm bg-slate-900/60 backdrop-blur-sm rounded-lg px-3 py-2">
        <div>总用时: {formatTime(totalTime)}</div>
      </div>

      <MiniMap />

      <div className="absolute bottom-4 right-4 text-gray-400 text-xs bg-slate-900/60 backdrop-blur-sm rounded-lg px-3 py-2">
        <div>W/↑ 加速 | S/↓ 刹车 | A/← D/→ 转向</div>
        <div>空格 手刹 | R 重置 | ESC 暂停</div>
      </div>
    </>
  );
}

export function MiniMap() {
  const { currentTrack } = useGameStore();
  const engineState = useGameStore.getState();
  
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const size = 180;
  const padding = 10;

  React.useEffect(() => {
    if (!currentTrack || !canvasRef.current) return;

    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    const scaleX = (size - padding * 2) / currentTrack.width;
    const scaleY = (size - padding * 2) / currentTrack.height;
    const scale = Math.min(scaleX, scaleY);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(0, 0, size, size);

    currentTrack.tiles.forEach(tile => {
      const colors: Record<string, string> = {
        asphalt: '#4a4a4a',
        grass: '#2d5a27',
        gravel: '#8b7355',
        oil: '#1a1a2e',
        speedBoost: '#ff6b35',
        slowZone: '#c44536',
        rumble: '#d62828',
      };
      ctx.fillStyle = colors[tile.terrain] || '#4a4a4a';
      ctx.fillRect(
        padding + tile.x * scale,
        padding + tile.y * scale,
        tile.width * scale,
        tile.height * scale
      );
    });

    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    for (let i = 0; i < currentTrack.checkpoints.length; i++) {
      const cp = currentTrack.checkpoints[i];
      const nextCp = currentTrack.checkpoints[(i + 1) % currentTrack.checkpoints.length];
      ctx.beginPath();
      ctx.moveTo(padding + cp.x * scale, padding + cp.y * scale);
      ctx.lineTo(padding + nextCp.x * scale, padding + nextCp.y * scale);
      ctx.stroke();
    }

    currentTrack.checkpoints.forEach((cp, i) => {
      ctx.fillStyle = i === 0 ? '#10b981' : 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(padding + cp.x * scale, padding + cp.y * scale, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    const playerCar = engineState.session?.selectedCar;
    if (playerCar) {
      const pos = {
        x: padding + (engineState.session?.track.startPosition.x || 0) * scale,
        y: padding + (engineState.session?.track.startPosition.y || 0) * scale,
      };
      ctx.fillStyle = playerCar.paint;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, size, size);
  }, [currentTrack, engineState]);

  return (
    <div className="absolute bottom-4 right-4">
      <div className="bg-slate-900/90 backdrop-blur-sm rounded-xl p-2">
        <div className="text-white text-xs mb-1 text-center font-bold">迷你地图</div>
        <canvas
          ref={canvasRef}
          width={size}
          height={size}
          className="rounded-lg"
        />
      </div>
    </div>
  );
}

export function PauseMenu() {
  const { resumeRace, restartRace, returnToMenu } = useGameStore();

  return (
    <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-slate-800/95 rounded-2xl p-8 text-center">
        <h2 className="text-4xl font-bold text-white mb-8">游戏暂停</h2>
        <div className="space-y-4">
          <button
            onClick={() => resumeRace()}
            className="block w-48 mx-auto px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold rounded-lg hover:from-cyan-400 hover:to-blue-500 transition-all"
          >
            继续游戏
          </button>
          <button
            onClick={() => restartRace()}
            className="block w-48 mx-auto px-6 py-3 bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold rounded-lg hover:from-orange-400 hover:to-amber-500 transition-all"
          >
            重新开始
          </button>
          <button
            onClick={() => returnToMenu()}
            className="block w-48 mx-auto px-6 py-3 bg-slate-700 text-white font-bold rounded-lg hover:bg-slate-600 transition-all"
          >
            返回主菜单
          </button>
        </div>
      </div>
    </div>
  );
}

export function ResultsScreen() {
  const { results, restartRace, returnToMenu } = useGameStore();
  const playerResult = results.find(r => r.playerName === 'Player');

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-8">
      <div className="bg-slate-800/90 backdrop-blur-sm rounded-2xl p-8 max-w-2xl w-full">
        <h2 className="text-4xl font-bold text-center text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-500 mb-8">
          🏁 比赛结束
        </h2>

        {playerResult && (
          <div className="text-center mb-8">
            <div className="text-6xl font-bold mb-2">
              {playerResult.position === 1 ? '🥇' : playerResult.position === 2 ? '🥈' : playerResult.position === 3 ? '🥉' : `#${playerResult.position}`}
            </div>
            <div className="text-2xl text-white">
              {playerResult.position === 1 ? '冠军!' : playerResult.position === 2 ? '亚军!' : playerResult.position === 3 ? '季军!' : '完赛!'}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {playerResult && (
            <>
              <div className="bg-slate-700/50 rounded-xl p-4 text-center">
                <div className="text-gray-400 text-sm mb-1">总用时</div>
                <div className="text-2xl font-mono font-bold text-cyan-400">
                  {formatTime(playerResult.totalTime)}
                </div>
              </div>
              <div className="bg-slate-700/50 rounded-xl p-4 text-center">
                <div className="text-gray-400 text-sm mb-1">最佳圈速</div>
                <div className="text-2xl font-mono font-bold text-yellow-400">
                  {formatTime(playerResult.bestLap)}
                </div>
              </div>
              <div className="bg-slate-700/50 rounded-xl p-4 text-center">
                <div className="text-gray-400 text-sm mb-1">完成圈数</div>
                <div className="text-2xl font-bold">
                  {playerResult.laps.filter(l => l.isValid).length}
                </div>
              </div>
              <div className="bg-slate-700/50 rounded-xl p-4 text-center">
                <div className="text-gray-400 text-sm mb-1">漂移得分</div>
                <div className="text-2xl font-bold text-orange-400">
                  {Math.floor(playerResult.driftScore || 0)}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="mb-8">
          <h3 className="text-xl font-bold text-white mb-4">排行榜</h3>
          <div className="space-y-2">
            {results.map((result, i) => (
              <div
                key={result.carId}
                className={`flex items-center justify-between p-3 rounded-lg ${
                  result.playerName === 'Player'
                    ? 'bg-gradient-to-r from-cyan-500/20 to-purple-500/20 border border-cyan-400'
                    : 'bg-slate-700/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">
                    {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`}
                  </span>
                  <span className={`font-bold ${result.playerName === 'Player' ? 'text-cyan-400' : 'text-white'}`}>
                    {result.playerName}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-gray-400">
                    {formatTime(result.totalTime)}
                  </span>
                  <span className="text-yellow-400 text-sm">
                    最佳: {formatTime(result.bestLap)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {playerResult?.penalties && playerResult.penalties.length > 0 && (
          <div className="mb-8 p-4 bg-red-500/20 rounded-xl">
            <h3 className="text-lg font-bold text-red-400 mb-2">⚠️ 违规记录</h3>
            <div className="space-y-1 text-sm">
              {playerResult.penalties.map((penalty, i) => (
                <div key={i} className="text-red-300">
                  第 {penalty.lap} 圈: {penalty.message} (+{formatTime(penalty.time)})
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-center gap-4">
          <button
            onClick={() => restartRace()}
            className="px-8 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold rounded-lg hover:from-cyan-400 hover:to-blue-500 transition-all"
          >
            再来一局
          </button>
          <button
            onClick={() => returnToMenu()}
            className="px-8 py-3 bg-slate-700 text-white font-bold rounded-lg hover:bg-slate-600 transition-all"
          >
            返回主菜单
          </button>
        </div>
      </div>
    </div>
  );
}

function getCarById(id: string) {
  return CARS.find(c => c.id === id);
}

import React from 'react';
