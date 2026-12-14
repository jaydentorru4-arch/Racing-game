import React, { useEffect, useRef } from 'react';
import { FoodCharacter, TeamId } from '../types/game';
import { drawFoodCharacter } from '../utils/characterRenderer';

interface CharacterPreviewProps {
  character: FoodCharacter;
  size?: number;
  animate?: boolean;
  boosting?: boolean;
  team?: TeamId;
  className?: string;
}

export const CharacterPreview: React.FC<CharacterPreviewProps> = ({
  character,
  size = 64,
  animate = true,
  boosting = false,
  team = 'none',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    let raf = 0;
    const start = performance.now();

    const renderFrame = (now: number) => {
      const t = (now - start) / 1000;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const spin = animate ? t * 2.1 : 0.35;
      drawFoodCharacter(ctx, size / 2, size / 2, size * 0.35, character, spin, {
        isBoosting: boosting,
        timeSec: t,
        drawShadow: true,
        team,
      });

      ctx.restore();
      if (animate) {
        raf = requestAnimationFrame(renderFrame);
      }
    };

    raf = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(raf);
  }, [character, size, animate, boosting, team]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={className}
      aria-label={character.name}
    />
  );
};
