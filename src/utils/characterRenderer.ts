import { FoodCharacter, TeamId } from '../types/game';

export function drawFoodCharacter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  character: FoodCharacter,
  spinAngle: number,
  options?: {
    z?: number;
    isBoosting?: boolean;
    timeSec?: number;
    drawShadow?: boolean;
    team?: TeamId;
    disconnected?: boolean;
  }
): void {
  const z = options?.z ?? 0;
  const scale = 1 + z * 0.012;
  const r = radius * scale;
  const t = options?.timeSec ?? 0;
  const team = options?.team ?? 'none';

  // Ground drop shadow
  if (options?.drawShadow !== false) {
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.max(0.18, 0.45 - z * 0.008)})`;
    ctx.beginPath();
    ctx.ellipse(
      x + 4 + z * 0.45,
      y + 5 + z * 0.65,
      radius * 0.98,
      radius * 0.85,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }

  const drawX = x;
  const drawY = y - z * 0.85;

  ctx.save();
  if (options?.disconnected) {
    ctx.globalAlpha = 0.45;
  }

  // Team ring aura (Red Team vs Blue Team)
  if (team === 'red' || team === 'blue') {
    const teamColor = team === 'red' ? '#EF4444' : '#3B82F6';
    const teamGlow = team === 'red' ? 'rgba(239, 68, 68, 0.55)' : 'rgba(59, 130, 246, 0.55)';
    ctx.save();
    ctx.shadowColor = teamColor;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = teamColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(drawX, drawY, r + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = teamGlow;
    ctx.beginPath();
    ctx.arc(drawX, drawY, r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Boost neon glow
  if (options?.isBoosting) {
    ctx.save();
    ctx.shadowColor = character.trailColor;
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(drawX, drawY, r + 2, 0, Math.PI * 2);
    ctx.fillStyle = character.glowColor;
    ctx.fill();
    ctx.restore();
  }

  // Racer pod base disc
  ctx.save();
  const baseGrad = ctx.createRadialGradient(
    drawX - r * 0.3,
    drawY - r * 0.3,
    r * 0.1,
    drawX,
    drawY,
    r
  );
  baseGrad.addColorStop(0, character.highlightColor);
  baseGrad.addColorStop(0.55, character.primaryColor);
  baseGrad.addColorStop(1, character.secondaryColor);

  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(drawX, drawY, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Character artwork inside the racer pod
  ctx.translate(drawX, drawY);
  const wobble = Math.sin(spinAngle * 0.6) * 0.14;
  ctx.rotate(wobble);

  switch (character.id) {
    case 'taco': {
      // Taco shell + lettuce + salsa
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 0.65, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(-r * 0.2, -r * 0.12, r * 0.16, 0, Math.PI * 2);
      ctx.arc(r * 0.22, -r * 0.16, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.beginPath();
      ctx.arc(0, r * 0.18, r * 0.68, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'burger': {
      // Bun top, lettuce, patty, cheese, bun bottom
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.arc(0, -r * 0.05, r * 0.62, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(-r * 0.65, -r * 0.05, r * 1.3, r * 0.14);
      ctx.fillStyle = '#572711';
      ctx.fillRect(-r * 0.62, r * 0.09, r * 1.24, r * 0.2);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-r * 0.55, r * 0.05, r * 1.1, r * 0.08);
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.roundRect(-r * 0.6, r * 0.29, r * 1.2, r * 0.22, r * 0.1);
      ctx.fill();
      // Sesame seeds
      ctx.fillStyle = '#FEF9C3';
      ctx.fillRect(-r * 0.25, -r * 0.42, r * 0.12, r * 0.07);
      ctx.fillRect(r * 0.12, -r * 0.46, r * 0.12, r * 0.07);
      break;
    }
    case 'pizza': {
      // Triangular slice + crust + pepperoni
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.68);
      ctx.lineTo(-r * 0.58, -r * 0.46);
      ctx.lineTo(r * 0.58, -r * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.roundRect(-r * 0.62, -r * 0.58, r * 1.24, r * 0.22, r * 0.1);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(-r * 0.15, -r * 0.1, r * 0.14, 0, Math.PI * 2);
      ctx.arc(r * 0.18, -r * 0.14, r * 0.12, 0, Math.PI * 2);
      ctx.arc(0, r * 0.22, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'donut': {
      // Pink icing ring + center hole + sprinkles
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = character.secondaryColor;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      // Sprinkles
      const spColors = ['#FFFFFF', '#38BDF8', '#FACC15', '#34D399'];
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + spinAngle * 0.2;
        ctx.fillStyle = spColors[i % spColors.length];
        ctx.fillRect(Math.cos(a) * r * 0.42 - 2, Math.sin(a) * r * 0.42 - 1, r * 0.18, r * 0.08);
      }
      break;
    }
    case 'sushi': {
      // White rice circle + nori band + salmon center
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(r * 0.16, -r * 0.12, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'chili': {
      // Bright curved chili pod + green stem
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.08, r * 0.3, r * 0.62, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FCA5A5';
      ctx.beginPath();
      ctx.ellipse(-r * 0.08, -r * 0.04, r * 0.08, r * 0.28, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = Math.max(2, r * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r * 0.14, -r * 0.42);
      ctx.lineTo(r * 0.28, -r * 0.66);
      ctx.stroke();
      break;
    }
    case 'fries': {
      // Golden fries sticking out of red carton
      ctx.fillStyle = '#FACC15';
      for (let i = -2; i <= 2; i++) {
        ctx.fillRect(i * r * 0.18 - r * 0.06, -r * 0.62 + Math.abs(i) * r * 0.06, r * 0.13, r * 0.65);
      }
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, -r * 0.05);
      ctx.lineTo(r * 0.52, -r * 0.05);
      ctx.lineTo(r * 0.4, r * 0.58);
      ctx.lineTo(-r * 0.4, r * 0.58);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'cupcake': {
      // Wrapper + purple swirl frosting + star
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, r * 0.06);
      ctx.lineTo(r * 0.45, r * 0.06);
      ctx.lineTo(r * 0.34, r * 0.58);
      ctx.lineTo(-r * 0.34, r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E9D5FF';
      ctx.beginPath();
      ctx.arc(0, -r * 0.35, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, -r * 0.54, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sundae': {
      // Waffle bowl + triple scoop + cherry
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, r * 0.08);
      ctx.lineTo(r * 0.52, r * 0.08);
      ctx.lineTo(r * 0.34, r * 0.56);
      ctx.lineTo(-r * 0.34, r * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(-r * 0.24, -r * 0.05, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(r * 0.24, -r * 0.05, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, -r * 0.28, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, -r * 0.54, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'croissant': {
      // Crescent crystal croissant with prism shimmer
      const hue = (t * 90) % 360;
      ctx.fillStyle = '#FDE68A';
      ctx.strokeStyle = `hsl(${hue}, 90%, 72%)`;
      ctx.lineWidth = Math.max(1.8, r * 0.1);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.62, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = Math.max(1.2, r * 0.07);
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.28);
      ctx.lineTo(-r * 0.2, r * 0.28);
      ctx.moveTo(r * 0.2, -r * 0.28);
      ctx.lineTo(r * 0.2, r * 0.28);
      ctx.stroke();
      break;
    }
  }

  // Glossy specular catchlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.26, r * 0.14, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}
