import React, { useRef, useEffect, useState } from 'react';
import { GameEngine } from './engine/GameEngine';
import { useGameStore } from './engine/GameEngine';
import { MainMenu, CarSelect, TrackSelect, HUD, PauseMenu, ResultsScreen } from './ui/GameUI';

export const Game: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  
  const { gameState, showHUD, isPaused } = useGameStore();

  useEffect(() => {
    if (!canvasRef.current || isInitialized) return;

    const canvas = canvasRef.current;
    const engine = new GameEngine(canvas);
    engine.init();
    engineRef.current = engine;

    const handleResize = () => {
      if (containerRef.current) {
        engine.resize(containerRef.current.clientWidth, containerRef.current.clientHeight);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    setIsInitialized(true);

    return () => {
      window.removeEventListener('resize', handleResize);
      engine.destroy();
    };
  }, [isInitialized]);

  const renderGameState = () => {
    switch (gameState) {
      case 'menu':
        return <MainMenu />;
      case 'carSelect':
        return <CarSelect />;
      case 'trackSelect':
        return <TrackSelect />;
      case 'finished':
        return <ResultsScreen />;
      default:
        return null;
    }
  };

  return (
    <div ref={containerRef} className="fixed inset-0 overflow-hidden bg-slate-900">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ display: (gameState === 'racing' || gameState === 'paused' || gameState === 'countdown') ? 'block' : 'none' }}
      />
      
      {(gameState === 'racing' || gameState === 'paused') && showHUD && (
        <>
          <HUD />
          {isPaused && <PauseMenu />}
        </>
      )}
      
      {renderGameState()}
    </div>
  );
};

export default Game;
