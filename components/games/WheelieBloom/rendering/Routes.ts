import { routes } from '@/lib/games/wheelie-bloom/career';
import type { CameraMetrics } from '../engine/Camera';

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function mountain(ctx: CanvasRenderingContext2D, x: number, h: number, snow: boolean) {
  ctx.fillStyle = '#17244c';
  ctx.beginPath();
  ctx.moveTo(x - 122, 0); ctx.lineTo(x, -h); ctx.lineTo(x + 150, 0);
  ctx.fill();
  if (!snow) return;
  ctx.fillStyle = '#c0e9fa';
  ctx.beginPath();
  ctx.moveTo(x - 37, -h * 0.7); ctx.lineTo(x, -h); ctx.lineTo(x + 45, -h * 0.7);
  ctx.lineTo(x + 10, -h * 0.81); ctx.lineTo(x, -h * 0.74); ctx.lineTo(x - 16, -h * 0.82);
  ctx.fill();
}

// Keep landmarks close to the horizon to preserve the high-contrast play area.
export function drawRoute(ctx: CanvasRenderingContext2D, cam: CameraMetrics, route: number, world: number) {
  const theme = routes[route];
  const s = Math.max(0.55, Math.min(1.5, cam.scale));
  const w = cam.width / s;
  ctx.save();
  ctx.translate(0, cam.roadY);
  ctx.scale(s, s);
  const sun = w * 0.72;
  if (route !== 1) disc(ctx, sun, -100, 42, theme.light);
  if (route === 5) {
    ctx.strokeStyle = '#d3bdfa'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(sun, -100, 76, 9, -0.32, 0, Math.PI * 2); ctx.stroke();
    disc(ctx, sun + 86, -160, 11, '#7153b4');
  } else if (route === 4) {
    ctx.fillStyle = '#144667'; ctx.fillRect(0, -69, w, 69);
    ctx.fillStyle = '#4fc5cc';
    for (let i = 0; i < 12; i++) ctx.fillRect(sun - 28 + Math.sin(i * 4) * 16, -68 + i * 4, 58 - i * 3, 2);
  }
  const scroll = (world * 0.18) % 410;
  for (let x = -410 - scroll; x < w + 240; x += 410) {
    if (route === 1) {
      // Broadcast tower and neon antenna.
      ctx.strokeStyle = theme.light; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - 40, 0); ctx.lineTo(x, -178); ctx.lineTo(x + 40, 0);
      ctx.moveTo(x, -178); ctx.lineTo(x, -204); ctx.stroke();
      for (let i = 1; i < 6; i++) ctx.fillRect(x - 6 * i, -178 + i * 26, i * 12, 5);
      ctx.fillStyle = '#5affeb'; ctx.fillRect(x - 18, -154, 36, 6);
      disc(ctx, x, -205, 4, '#ff8ba3');
    } else if (route !== 4) {
      mountain(ctx, x + 50, 110, route === 3);
      mountain(ctx, x + 220, 155, route === 3);
    }
  }
  for (let x = -((world * 0.44) % 310); x < w + 70; x += 310) {
    ctx.fillStyle = '#081332'; ctx.strokeStyle = '#081332';
    if (route === 2) {
      ctx.fillRect(x, -93, 12, 93);
      ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 18, -75); ctx.lineTo(x - 18, -50);
      ctx.lineTo(x + 27, -50); ctx.lineTo(x + 27, -65); ctx.stroke();
    } else if (route === 4) {
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + 2, -74, x + 24, -107); ctx.stroke();
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(x + 24, -107);
        ctx.quadraticCurveTo(x + 24 + i * 14, -166 + 5 * i * i, x + 24 + i * 21, -147 + i * i * 8);
        ctx.quadraticCurveTo(x + 24 + i * 11, -142 + i * i * 6, x + 24, -107); ctx.fill();
      }
    } else if (route === 3) {
      for (const offset of [0, 54, 136]) {
        for (let i = 0; i < 3; i++) {
          const y = -86 + i * 21 + offset / 8;
          ctx.beginPath(); ctx.moveTo(x + offset, y);
          ctx.lineTo(x + offset - 23, y + 52); ctx.lineTo(x + offset + 23, y + 52); ctx.fill();
          disc(ctx, x + offset - 5, y + 24, 2.4, '#ffcb58');
        }
      }
    }
  }
  ctx.restore();
}
