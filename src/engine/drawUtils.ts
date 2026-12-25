import { OUTLINE_COLOR, OUTLINE_WIDTH } from '../data/presets';

export function setupRoundStroke(
  ctx: CanvasRenderingContext2D,
  width = OUTLINE_WIDTH,
  color = OUTLINE_COLOR
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

/**
 * Draws a single closed rounded-rectangle path without stroking/filling.
 */
export function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Begins a clean single rotated ellipse path starting at its exact rotated point
 * so Canvas never adds stray connecting segments.
 */
export function singleEllipsePath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotation = 0
) {
  ctx.beginPath();
  const sx = cx + rx * Math.cos(rotation);
  const sy = cy + rx * Math.sin(rotation);
  ctx.moveTo(sx, sy);
  ctx.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), rotation, 0, Math.PI * 2);
  ctx.closePath();
}

/**
 * Strict clip-before-stroke helper:
 * 1) Builds path & fills base color
 * 2) Clips interior details inside the exact same closed path
 * 3) Strokes outer border ONCE at the very end
 */
export function fillClipStroke(
  ctx: CanvasRenderingContext2D,
  buildPath: (c: CanvasRenderingContext2D) => void,
  fillStyle: string | CanvasGradient,
  clipDraw?: (c: CanvasRenderingContext2D) => void,
  strokeWidth = OUTLINE_WIDTH,
  strokeColor = OUTLINE_COLOR
) {
  ctx.save();
  buildPath(ctx);
  ctx.fillStyle = fillStyle;
  ctx.fill();

  if (clipDraw) {
    ctx.save();
    buildPath(ctx);
    ctx.clip();
    clipDraw(ctx);
    ctx.restore();
  }

  if (strokeWidth > 0) {
    buildPath(ctx);
    setupRoundStroke(ctx, strokeWidth, strokeColor);
    ctx.stroke();
  }
  ctx.restore();
}

export function shadeColor(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, parseInt(clean.slice(0, 2), 16) + amount));
  const g = Math.max(0, Math.min(255, parseInt(clean.slice(2, 4), 16) + amount));
  const b = Math.max(0, Math.min(255, parseInt(clean.slice(4, 6), 16) + amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i + 1).join(' ');
        if (rest) {
          let last = `${current} ${rest}`;
          while (ctx.measureText(last + '…').width > maxWidth && last.length > 3) {
            last = last.slice(0, -1);
          }
          current = last === `${current} ${rest}` ? last : `${last.trim()}…`;
        }
        break;
      }
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Draws a crisp 4-point sparkle star as a single closed bezier path.
 */
export function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
  stroke = '#D97D6E',
  strokeWidth = 2.5
) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  ctx.quadraticCurveTo(cx + innerR * 0.65, cy - innerR * 0.65, cx + outerR, cy);
  ctx.quadraticCurveTo(cx + innerR * 0.65, cy + innerR * 0.65, cx, cy + outerR);
  ctx.quadraticCurveTo(cx - innerR * 0.65, cy + innerR * 0.65, cx - outerR, cy);
  ctx.quadraticCurveTo(cx - innerR * 0.65, cy - innerR * 0.65, cx, cy - outerR);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (strokeWidth > 0) {
    setupRoundStroke(ctx, strokeWidth, stroke);
    ctx.stroke();
  }
  ctx.restore();
}
