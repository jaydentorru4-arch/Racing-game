import React, { useEffect, useRef } from 'react';
import { FOOD_CHARACTERS } from '../data/characters';
import { drawFoodCharacter } from '../utils/characterRenderer';

interface DemoRacer {
  x: number;
  laneFrac: number;
  speed: number;
  charIdx: number;
  spin: number;
  phase: number;
  trail: Array<{ x: number; y: number }>;
}

export const MenuBackgroundCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const racers: DemoRacer[] = [0, 1, 2, 3, 5, 8].map((charIdx, i) => ({
      x: -i * 180 + Math.random() * 400,
      laneFrac: 0.2 + i * 0.12,
      speed: 220 + (i % 3) * 55 + Math.random() * 40,
      charIdx,
      spin: 0,
      phase: i * 1.1,
      trail: [],
    }));

    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;

      const w = window.innerWidth;
      const h = window.innerHeight;

      ctx.fillStyle = '#070B19';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.055)';
      ctx.lineWidth = 1;
      const grid = 64;
      const scrollOffset = (t * 45) % grid;
      ctx.beginPath();
      for (let x = -scrollOffset; x < w; x += grid) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 0; y < h; y += grid) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      const trackTop = h * 0.24;
      const trackHeight = h * 0.58;
      ctx.fillStyle = 'rgba(15, 23, 52, 0.55)';
      ctx.fillRect(0, trackTop, w, trackHeight);

      ctx.strokeStyle = 'rgba(0, 240, 255, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, trackTop);
      ctx.lineTo(w, trackTop);
      ctx.moveTo(0, trackTop + trackHeight);
      ctx.lineTo(w, trackTop + trackHeight);
      ctx.stroke();

      ctx.setLineDash([28, 32]);
      ctx.lineDashOffset = t * 140;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      for (let l = 1; l <= 4; l++) {
        const ly = trackTop + (trackHeight * l) / 5;
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(w, ly);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      for (const m of racers) {
        const char = FOOD_CHARACTERS[m.charIdx];
        m.x += m.speed * dt;
        m.spin += m.speed * 0.025 * dt;
        const y =
          trackTop +
          m.laneFrac * (trackHeight - 40) +
          20 +
          Math.sin(t * 2.2 + m.phase) * 26;

        m.trail.push({ x: m.x, y });
        if (m.trail.length > 22) m.trail.shift();

        if (m.x > w + 120) {
          m.x = -120;
          m.trail = [];
        }

        for (let i = 1; i < m.trail.length; i++) {
          const p0 = m.trail[i - 1];
          const p1 = m.trail[i];
          const ratio = i / m.trail.length;
          ctx.save();
          ctx.strokeStyle = char.trailColor;
          ctx.globalAlpha = ratio * 0.45;
          ctx.lineWidth = 18 * ratio;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          ctx.restore();
        }

        drawFoodCharacter(ctx, m.x, y, 18, char, m.spin, {
          isBoosting: m.speed > 260,
          timeSec: t,
        });
      }

      const scrim = ctx.createRadialGradient(
        w * 0.5,
        h * 0.48,
        w * 0.1,
        w * 0.5,
        h * 0.5,
        w * 0.78
      );
      scrim.addColorStop(0, 'rgba(7, 11, 25, 0.68)');
      scrim.addColorStop(1, 'rgba(7, 11, 25, 0.92)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, w, h);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
      aria-hidden="true"
    />
  );
};
