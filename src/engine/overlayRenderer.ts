import type {
  CaptionStyleId,
  CommentCardOverlay,
  ComparisonCardOverlay,
  HudConfig,
  PollOverlay,
  ScreenEffectId,
  SpeechBubbleOverlay,
} from '../types/studio';
import { OUTLINE_COLOR, STAGE_HEIGHT, STAGE_WIDTH } from '../data/presets';
import {
  drawFourPointStar,
  fillClipStroke,
  roundedRectPath,
  setupRoundStroke,
  singleEllipsePath,
  wrapTextLines,
} from './drawUtils';
import { renderCharacterPortrait } from './characterRenderer';

/**
 * Computes screen-level camera transform for shake / zoom punch / heartbeat effects.
 */
export function getEffectTransform(
  effect: ScreenEffectId,
  slideTime: number
): { tx: number; ty: number; scale: number } {
  if (effect === 'shake') {
    const decay = Math.max(0, 1 - slideTime / 0.85);
    const mag = 22 * decay;
    return {
      tx: Math.sin(slideTime * 68) * mag,
      ty: Math.cos(slideTime * 54) * mag * 0.7,
      scale: 1 + 0.02 * decay,
    };
  }
  if (effect === 'zoom_punch') {
    const pop = Math.min(1, slideTime / 0.22);
    const eased = 1 - Math.pow(1 - pop, 3);
    const settle = slideTime > 0.22 ? Math.max(0, 1 - (slideTime - 0.22) / 1.4) : 1;
    return {
      tx: 0,
      ty: -16 * eased * settle,
      scale: 1 + 0.14 * eased * settle,
    };
  }
  if (effect === 'heartbeat') {
    const cycle = slideTime % 0.88;
    const beat1 = Math.exp(-Math.pow((cycle - 0.12) / 0.06, 2));
    const beat2 = 0.75 * Math.exp(-Math.pow((cycle - 0.30) / 0.07, 2));
    const pulse = Math.max(beat1, beat2);
    return {
      tx: 0,
      ty: 0,
      scale: 1 + 0.032 * pulse,
    };
  }
  return { tx: 0, ty: 0, scale: 1 };
}

/**
 * Draws the sharp "SNEAK PEEK / ???" lock badge over Spoiler Blur scenes.
 */
export function drawSpoilerBlurBadge(ctx: CanvasRenderingContext2D, slideTime: number) {
  const cx = STAGE_WIDTH / 2;
  const cy = 890;
  const bob = Math.sin(slideTime * 3.0) * 8;

  ctx.save();
  ctx.translate(cx, cy + bob);

  // Soft outer glow halo
  const halo = ctx.createRadialGradient(0, 0, 40, 0, 0, 220);
  halo.addColorStop(0, 'rgba(255, 250, 240, 0.38)');
  halo.addColorStop(1, 'rgba(255, 250, 240, 0)');
  ctx.fillStyle = halo;
  singleEllipsePath(ctx, 0, 0, 220, 140, 0);
  ctx.fill();

  // Drop shadow card
  roundedRectPath(ctx, -230, -86, 460, 178, 38);
  ctx.fillStyle = 'rgba(45, 42, 38, 0.28)';
  ctx.fill();

  // Main lock badge card
  fillClipStroke(
    ctx,
    (c) => roundedRectPath(c, -230, -94, 460, 178, 38),
    'rgba(255, 252, 247, 0.96)',
    (c) => {
      c.fillStyle = '#FDF4F2';
      c.fillRect(-234, -96, 468, 56);
    },
    6,
    OUTLINE_COLOR
  );

  // Vector padlock icon (center-left)
  const lx = -148;
  const ly = 8;
  ctx.save();
  // Shackle arc
  ctx.beginPath();
  ctx.arc(lx, ly - 18, 17, Math.PI, 0, false);
  setupRoundStroke(ctx, 7, OUTLINE_COLOR);
  ctx.stroke();
  // Lock body
  fillClipStroke(
    ctx,
    (c) => roundedRectPath(c, lx - 24, ly - 16, 48, 40, 10),
    '#D97D6E',
    (c) => {
      c.fillStyle = '#E89B8F';
      c.fillRect(lx - 24, ly - 16, 48, 12);
    },
    5,
    OUTLINE_COLOR
  );
  // Keyhole
  ctx.fillStyle = '#FFF9F4';
  singleEllipsePath(ctx, lx, ly + 1, 5.5, 5.5, 0);
  ctx.fill();
  ctx.fillRect(lx - 2.5, ly + 2, 5, 11);
  ctx.restore();

  // Header & bold text
  ctx.fillStyle = '#C36455';
  ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LOCKED REVEAL', 0, -56);

  ctx.fillStyle = '#2D2A26';
  ctx.font = '900 44px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SNEAK PEEK', -96, 2);

  ctx.fillStyle = '#7FA38D';
  ctx.font = '800 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('??? / DAY 30', -96, 46);

  ctx.restore();
}

/**
 * Draws animated anime-style white speed lines around frame edges + glowing >> FAST FORWARD badge.
 */
export function drawFastForwardOverlay(ctx: CanvasRenderingContext2D, slideTime: number) {
  ctx.save();

  // Edge radial white speed lines (leaving center character unobstructed)
  const cx = STAGE_WIDTH / 2;
  const cy = STAGE_HEIGHT * 0.48;
  const lineCount = 34;

  for (let i = 0; i < lineCount; i++) {
    const angle = (i / lineCount) * Math.PI * 2 + Math.sin(i * 17.3) * 0.04;
    const speed = 14 + (i % 5) * 4;
    const phase = (slideTime * speed + i * 0.7) % 1;
    const innerR = 450 + (i % 4) * 58 + Math.sin(slideTime * 18 + i) * 32;
    const outerR = 1220;
    const halfSpread = 0.011 + (i % 3) * 0.004;
    const alpha = 0.25 + 0.5 * phase;

    ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
    ctx.lineTo(
      cx + Math.cos(angle - halfSpread) * outerR,
      cy + Math.sin(angle - halfSpread) * outerR
    );
    ctx.lineTo(
      cx + Math.cos(angle + halfSpread) * outerR,
      cy + Math.sin(angle + halfSpread) * outerR
    );
    ctx.closePath();
    ctx.fill();
  }

  // Subtle side horizontal rush streaks for crisp motion energy
  for (let s = 0; s < 14; s++) {
    const y = 320 + ((s * 97) % 1160);
    const leftSide = s % 2 === 0;
    const len = 120 + ((slideTime * 900 + s * 61) % 160);
    const x = leftSide ? 0 : STAGE_WIDTH - len;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    roundedRectPath(ctx, x, y, len, 6 + (s % 3) * 2, 4);
    ctx.fill();
  }

  // Glowing >> FAST FORWARD badge (placed cleanly above captions, away from top HUD)
  const bx = STAGE_WIDTH / 2;
  const by = 1438;
  const pulse = 0.9 + 0.1 * Math.sin(slideTime * 12);

  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(pulse, pulse);

  // Soft warm glow behind pill
  ctx.shadowColor = 'rgba(232, 184, 95, 0.85)';
  ctx.shadowBlur = 24;

  fillClipStroke(
    ctx,
    (c) => roundedRectPath(c, -214, -36, 428, 72, 36),
    '#2D2A26',
    (c) => {
      c.fillStyle = '#3F3A34';
      c.fillRect(-214, -36, 428, 30);
    },
    5,
    '#FFF6DE'
  );
  ctx.shadowBlur = 0;

  // Animated chevron arrows >>
  const chevronShift = (slideTime * 60) % 14;
  ctx.fillStyle = '#F7CA63';
  const drawChevron = (ox: number) => {
    ctx.beginPath();
    ctx.moveTo(ox, -15);
    ctx.lineTo(ox + 18, 0);
    ctx.lineTo(ox, 15);
    ctx.lineTo(ox + 8, 15);
    ctx.lineTo(ox + 26, 0);
    ctx.lineTo(ox + 8, -15);
    ctx.closePath();
    ctx.fill();
  };
  drawChevron(-176 + chevronShift * 0.25);
  drawChevron(-152 + chevronShift * 0.25);

  ctx.fillStyle = '#FFFDF7';
  ctx.font = '900 31px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FAST FORWARD', -106, 11);

  ctx.restore();
  ctx.restore();
}

/**
 * Draws screen-space effect overlays across the expanded Viral FX Library.
 */
export function drawEffectOverlay(
  ctx: CanvasRenderingContext2D,
  effect: ScreenEffectId,
  slideTime: number
) {
  if (effect === 'flashback') {
    ctx.save();
    // Warm vintage sepia tint
    ctx.fillStyle = 'rgba(176, 128, 70, 0.24)';
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    // Vintage sepia vignette edges
    const vig = ctx.createRadialGradient(
      STAGE_WIDTH / 2,
      STAGE_HEIGHT * 0.48,
      260,
      STAGE_WIDTH / 2,
      STAGE_HEIGHT * 0.5,
      1180
    );
    vig.addColorStop(0, 'rgba(68, 44, 22, 0)');
    vig.addColorStop(1, 'rgba(54, 34, 16, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    // Subtle vintage film dust vertical streaks
    ctx.fillStyle = 'rgba(255, 244, 220, 0.16)';
    for (let i = 0; i < 4; i++) {
      const fx = ((slideTime * 42 + i * 273) % (STAGE_WIDTH - 120)) + 60;
      ctx.fillRect(fx, 0, 2, STAGE_HEIGHT);
    }

    // Soft glowing "MEMORY" film border frame
    ctx.strokeStyle = 'rgba(255, 241, 212, 0.52)';
    ctx.lineWidth = 10;
    roundedRectPath(ctx, 26, 26, STAGE_WIDTH - 52, STAGE_HEIGHT - 52, 24);
    ctx.stroke();

    // Small tasteful FLASHBACK stamp (below top HUD)
    fillClipStroke(
      ctx,
      (c) => roundedRectPath(c, 68, 306, 218, 48, 16),
      'rgba(66, 44, 24, 0.84)',
      undefined,
      3.5,
      '#F5DFB8'
    );
    ctx.fillStyle = '#FCEBD0';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FLASHBACK', 177, 338);
    ctx.restore();
  } else if (effect === 'spotlight') {
    ctx.save();
    const vig = ctx.createRadialGradient(
      STAGE_WIDTH / 2,
      STAGE_HEIGHT * 0.49,
      190,
      STAGE_WIDTH / 2,
      STAGE_HEIGHT * 0.49,
      980
    );
    vig.addColorStop(0, 'rgba(18, 14, 12, 0)');
    vig.addColorStop(0.55, 'rgba(18, 14, 12, 0.28)');
    vig.addColorStop(1, 'rgba(12, 9, 8, 0.78)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    ctx.restore();
  } else if (effect === 'heartbeat') {
    const cycle = slideTime % 0.88;
    const beat1 = Math.exp(-Math.pow((cycle - 0.12) / 0.06, 2));
    const beat2 = 0.75 * Math.exp(-Math.pow((cycle - 0.30) / 0.07, 2));
    const pulse = Math.max(beat1, beat2);

    ctx.save();
    const vig = ctx.createRadialGradient(
      STAGE_WIDTH / 2,
      STAGE_HEIGHT * 0.5,
      230,
      STAGE_WIDTH / 2,
      STAGE_HEIGHT * 0.5,
      1100
    );
    vig.addColorStop(0, 'rgba(220, 48, 72, 0)');
    vig.addColorStop(0.65, `rgba(220, 48, 72, ${(0.08 + 0.24 * pulse).toFixed(3)})`);
    vig.addColorStop(1, `rgba(185, 28, 54, ${(0.22 + 0.48 * pulse).toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    // Crisp pulsing edge border
    ctx.strokeStyle = `rgba(240, 88, 112, ${(0.35 + 0.55 * pulse).toFixed(3)})`;
    ctx.lineWidth = 14 + 10 * pulse;
    ctx.strokeRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    ctx.restore();
  } else if (effect === 'question_marks') {
    const marks = [
      { x: 200, y: 635, size: 112, rot: -0.22, delay: 0.0, color: '#E8B85F' },
      { x: 880, y: 605, size: 126, rot: 0.2, delay: 0.6, color: '#D97D6E' },
      { x: 155, y: 840, size: 84, rot: -0.1, delay: 1.1, color: '#7FA38D' },
      { x: 925, y: 825, size: 88, rot: 0.16, delay: 1.5, color: '#E8B85F' },
      { x: 540, y: 475, size: 96, rot: 0.05, delay: 0.3, color: '#D97D6E' },
    ];
    ctx.save();
    marks.forEach((m) => {
      const bob = Math.sin(slideTime * 4.2 + m.delay * 3) * 18;
      const sc = 0.88 + 0.14 * Math.sin(slideTime * 5.0 + m.delay * 4);
      ctx.save();
      ctx.translate(m.x, m.y + bob);
      ctx.rotate(m.rot + Math.sin(slideTime * 2.5 + m.delay) * 0.08);
      ctx.scale(sc, sc);
      ctx.font = `900 ${m.size}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      setupRoundStroke(ctx, 18, '#FFFFFF');
      ctx.strokeText('?', 0, 0);
      setupRoundStroke(ctx, 8, OUTLINE_COLOR);
      ctx.strokeText('?', 0, 0);
      ctx.fillStyle = m.color;
      ctx.fillText('?', 0, 0);
      ctx.restore();
    });
    ctx.restore();
  } else if (effect === 'exclamation_pop') {
    const pop = Math.min(1, slideTime / 0.18);
    const bounce =
      pop < 1
        ? 1 - Math.pow(1 - pop, 3) + Math.sin(pop * Math.PI) * 0.18
        : 1 + 0.05 * Math.sin(slideTime * 11);

    ctx.save();
    // Upper-right comic burst behind exclamation
    ctx.translate(840, 595);
    ctx.scale(bounce, bounce);

    // Starburst spike polygon
    const spikes = 12;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? 118 : 74;
      const a = (i / (spikes * 2)) * Math.PI * 2 + slideTime * 0.8;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#FFF7DF';
    ctx.fill();
    setupRoundStroke(ctx, 7, OUTLINE_COLOR);
    ctx.stroke();

    // Bold comic exclamation marks "!"
    ctx.rotate(0.12);
    ctx.font = '900 132px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    setupRoundStroke(ctx, 14, OUTLINE_COLOR);
    ctx.strokeText('!', 0, 6);
    ctx.fillStyle = '#E04D48';
    ctx.fillText('!', 0, 6);

    // Left mini echo mark
    ctx.save();
    ctx.translate(-640, 40);
    ctx.rotate(-0.28);
    ctx.scale(0.68, 0.68);
    ctx.font = '900 112px "Plus Jakarta Sans", sans-serif';
    setupRoundStroke(ctx, 16, '#FFFFFF');
    ctx.strokeText('!', 0, 0);
    setupRoundStroke(ctx, 8, OUTLINE_COLOR);
    ctx.strokeText('!', 0, 0);
    ctx.fillStyle = '#E8B85F';
    ctx.fillText('!', 0, 0);
    ctx.restore();

    ctx.restore();
  } else if (effect === 'screen_crack') {
    ctx.save();
    const alpha = Math.min(1, slideTime / 0.08 + 0.6);
    ctx.globalAlpha = alpha;
    setupRoundStroke(ctx, 8, '#FFFFFF');
    const cx = STAGE_WIDTH * 0.56;
    const cy = STAGE_HEIGHT * 0.44;
    const rays = [
      [[-280, -320], [-140, -140], [0, 0]],
      [[290, -240], [120, -110], [0, 0]],
      [[340, 180], [160, 70], [0, 0]],
      [[-240, 310], [-110, 150], [0, 0]],
      [[40, -390], [20, -180], [0, 0]],
      [[-390, 20], [-190, -10], [0, 0]],
    ];
    rays.forEach((pts) => {
      ctx.beginPath();
      ctx.moveTo(cx + pts[0][0], cy + pts[0][1]);
      ctx.lineTo(cx + pts[1][0], cy + pts[1][1]);
      ctx.lineTo(cx + pts[2][0], cy + pts[2][1]);
      ctx.stroke();
    });
    // Subtle dark hairline beside crack
    setupRoundStroke(ctx, 3, 'rgba(45,42,38,0.45)');
    rays.forEach((pts) => {
      ctx.beginPath();
      ctx.moveTo(cx + pts[0][0] + 4, cy + pts[0][1] + 4);
      ctx.lineTo(cx + pts[1][0] + 4, cy + pts[1][1] + 4);
      ctx.lineTo(cx + pts[2][0] + 4, cy + pts[2][1] + 4);
      ctx.stroke();
    });
    ctx.restore();
  } else if (effect === 'sparkle_burst') {
    const t = slideTime % 2.2;
    const stars = [
      [180, 520, 34, 0.0],
      [900, 480, 40, 0.25],
      [140, 880, 28, 0.5],
      [920, 820, 32, 0.15],
      [340, 420, 24, 0.35],
      [750, 400, 26, 0.6],
      [540, 360, 36, 0.1],
    ];
    stars.forEach(([sx, sy, sr, delay], i) => {
      const pulse = 0.55 + 0.45 * Math.sin((t + delay) * 5.2);
      const color = i % 2 === 0 ? '#FFFDF0' : '#FFE8A3';
      drawFourPointStar(ctx, sx, sy, sr * pulse, sr * 0.28 * pulse, color, '#E8B85F', 3);
    });
  } else if (effect === 'confetti') {
    const colors = ['#D97D6E', '#7FA38D', '#E8B85F', '#F2B8B0', '#FFFFFF', '#9CC2AE'];
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const seed = i * 97.3;
      const startX = (seed * 13.7) % STAGE_WIDTH;
      const speed = 150 + (seed % 190);
      const drift = Math.sin(slideTime * 2.2 + i) * 38;
      const y = ((slideTime * speed + seed * 9) % (STAGE_HEIGHT + 120)) - 60;
      const x = startX + drift;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(slideTime * (1.8 + (i % 4) * 0.6) + i);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-11, -7, 22, 14);
      ctx.restore();
    }
    ctx.restore();
  }
}

/**
 * Draws the Top Story HUD card: Days Till Graduation, Glow-Up %, Confidence %, and tag ribbon.
 */
export function drawHudCard(
  ctx: CanvasRenderingContext2D,
  hud: HudConfig,
  slideProgress: number,
  fastForward = false,
  slideTime = 0
) {
  if (!hud.enabled) return;
  const x = 60;
  const y = 62;
  const w = STAGE_WIDTH - 120;
  const h = 212;

  // During Fast Forward, rapidly count days down and ramp percentages upward
  const ffRamp = fastForward ? Math.min(1, slideProgress * 1.15) : 1;
  const displayDays = fastForward
    ? Math.max(hud.daysLeft, Math.min(30, hud.daysLeft + Math.round((1 - ffRamp) * 10)))
    : hud.daysLeft;
  const displayGlow = fastForward
    ? Math.min(
        100,
        Math.round(
          Math.max(0, hud.glowUpPct - 32) +
            ffRamp * Math.min(32, hud.glowUpPct) +
            ((slideTime * 37) % 3) * (ffRamp < 0.96 ? 1 : 0)
        )
      )
    : hud.glowUpPct;
  const displayConf = fastForward
    ? Math.min(
        100,
        Math.round(
          Math.max(0, hud.confidencePct - 30) +
            ffRamp * Math.min(30, hud.confidencePct) +
            ((slideTime * 29) % 3) * (ffRamp < 0.96 ? 1 : 0)
        )
      )
    : hud.confidencePct;

  ctx.save();
  // Soft drop shadow
  roundedRectPath(ctx, x, y + 10, w, h, 34);
  ctx.fillStyle = 'rgba(61, 40, 30, 0.14)';
  ctx.fill();

  // Main warm card
  fillClipStroke(
    ctx,
    (c) => roundedRectPath(c, x, y, w, h, 34),
    '#FFFFFF',
    (c) => {
      c.fillStyle = fastForward ? '#FFF7E4' : '#FAF5EE';
      c.fillRect(x, y, w, 66);
    },
    6,
    OUTLINE_COLOR
  );

  // Header row inside HUD
  ctx.fillStyle = '#2D2A26';
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(fastForward ? 'TIME LAPSE  >>' : 'DAYS TILL GRADUATION', x + 36, y + 45);

  // Days number block
  fillClipStroke(
    ctx,
    (c) => roundedRectPath(c, x + w - 168, y + 12, 134, 44, 16),
    displayDays === 0 ? '#7FA38D' : fastForward ? '#E8B85F' : '#D97D6E',
    undefined,
    4,
    OUTLINE_COLOR
  );
  ctx.fillStyle = fastForward && displayDays !== 0 ? '#2D2A26' : '#FFFFFF';
  ctx.font = '800 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(displayDays === 0 ? 'TODAY!' : `${displayDays}d`, x + w - 101, y + 44);

  // Animate progress fill slightly over first 0.6s
  const anim = fastForward ? 1 : Math.min(1, 0.55 + slideProgress * 2.5);

  const drawBar = (
    by: number,
    label: string,
    pct: number,
    delta: number,
    fillHex: string
  ) => {
    const clampedPct = Math.max(0, Math.min(100, pct));
    ctx.fillStyle = '#4E4741';
    ctx.font = '700 26px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 36, by + 26);

    const barX = x + 260;
    const barW = 470;
    const barH = 30;
    roundedRectPath(ctx, barX, by + 2, barW, barH, 15);
    ctx.fillStyle = '#ECE5DA';
    ctx.fill();

    const fillW = Math.max(barH, (barW * clampedPct * anim) / 100);
    roundedRectPath(ctx, barX, by + 2, Math.min(barW, fillW), barH, 15);
    ctx.fillStyle = fillHex;
    ctx.fill();

    roundedRectPath(ctx, barX, by + 2, barW, barH, 15);
    setupRoundStroke(ctx, 4, OUTLINE_COLOR);
    ctx.stroke();

    // Percentage readout
    ctx.fillStyle = '#2D2A26';
    ctx.font = '700 27px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(clampedPct)}%`, x + w - 106, by + 26);

    // Optional delta badge
    if (delta !== 0) {
      const positive = delta > 0;
      ctx.fillStyle = positive ? '#527E63' : '#C34C3E';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${positive ? '+' : ''}${delta}%`, x + w - 34, by + 26);
    }
  };

  drawBar(y + 84, 'GLOW-UP', displayGlow, hud.glowUpDelta, '#D97D6E');
  drawBar(y + 140, 'CONFIDENCE', displayConf, hud.confidenceDelta, '#7FA38D');

  // Bottom tag ribbon
  if (hud.tagText.trim()) {
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(hud.tagText).width;
    const rw = Math.min(w - 40, textW + 64);
    const rx = STAGE_WIDTH / 2 - rw / 2;
    const ry = y + h - 18;
    fillClipStroke(
      ctx,
      (c) => roundedRectPath(c, rx, ry, rw, 44, 22),
      '#2D2A26',
      undefined,
      4,
      OUTLINE_COLOR
    );
    ctx.fillStyle = '#FAF7F2';
    ctx.textAlign = 'center';
    ctx.fillText(hud.tagText.toUpperCase(), STAGE_WIDTH / 2, ry + 30);
  }

  ctx.restore();
}

/**
 * Draws the Speech Bubble overlay with left/center/right tail.
 */
export function drawSpeechBubble(ctx: CanvasRenderingContext2D, bubble: SpeechBubbleOverlay) {
  if (!bubble.enabled || !bubble.text.trim()) return;
  ctx.save();
  ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
  const maxW = 620;
  const lines = wrapTextLines(ctx, bubble.text, maxW - 70, 3);
  const lineH = 48;
  const w = Math.max(280, Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 84));
  const h = lines.length * lineH + 56;
  const cx = bubble.tail === 'left' ? 310 : bubble.tail === 'right' ? STAGE_WIDTH - 310 : STAGE_WIDTH / 2;
  const x = cx - w / 2;
  const y = STAGE_HEIGHT * bubble.y;

  const tailX =
    bubble.tail === 'left' ? x + 96 : bubble.tail === 'right' ? x + w - 96 : cx;

  // Shadow
  roundedRectPath(ctx, x, y + 8, w, h, 36);
  ctx.fillStyle = 'rgba(61,40,30,0.14)';
  ctx.fill();

  fillClipStroke(
    ctx,
    (c) => {
      c.beginPath();
      const r = 34;
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r);
      c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(tailX + 24, y + h);
      c.lineTo(tailX + (bubble.tail === 'left' ? -18 : bubble.tail === 'right' ? 18 : 0), y + h + 38);
      c.lineTo(tailX - 24, y + h);
      c.lineTo(x + r, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
    },
    '#FFFFFF',
    undefined,
    6,
    OUTLINE_COLOR
  );

  ctx.fillStyle = '#2D2A26';
  ctx.textAlign = 'center';
  lines.forEach((line, i) => {
    ctx.fillText(line, cx, y + 54 + i * lineH);
  });
  ctx.restore();
}

/**
 * Draws a cozy viral Viewer Comment card.
 */
export function drawCommentCard(ctx: CanvasRenderingContext2D, comment: CommentCardOverlay) {
  if (!comment.enabled || !comment.text.trim()) return;
  ctx.save();
  const w = 680;
  const x = 68;
  const y = 338;
  ctx.font = '600 32px "DM Sans", sans-serif';
  const lines = wrapTextLines(ctx, comment.text, w - 140, 3);
  const h = 88 + lines.length * 40;

  roundedRectPath(ctx, x, y + 8, w, h, 28);
  ctx.fillStyle = 'rgba(45,42,38,0.16)';
  ctx.fill();

  fillClipStroke(
    ctx,
    (c) => roundedRectPath(c, x, y, w, h, 28),
    '#FFFFFF',
    undefined,
    5,
    OUTLINE_COLOR
  );

  // Avatar circle
  fillClipStroke(
    ctx,
    (c) => singleEllipsePath(c, x + 56, y + 56, 30, 30, 0),
    '#D97D6E',
    undefined,
    4,
    OUTLINE_COLOR
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText((comment.username.replace('@', '')[0] || 'V').toUpperCase(), x + 56, y + 66);

  // Username & likes
  ctx.fillStyle = '#7C746B';
  ctx.font = '700 24px "DM Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Reply to ${comment.username}`, x + 104, y + 48);

  if (comment.likes) {
    ctx.fillStyle = '#D97D6E';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`♥ ${comment.likes}`, x + w - 28, y + 48);
  }

  // Comment body
  ctx.fillStyle = '#2D2A26';
  ctx.font = '600 31px "DM Sans", sans-serif';
  ctx.textAlign = 'left';
  lines.forEach((line, i) => {
    ctx.fillText(line, x + 104, y + 92 + i * 40);
  });

  ctx.restore();
}

/**
 * Draws the VS / = Comparison Card with circular mini-portraits
 * rendered via the exact same clipped character engine.
 */
export function drawComparisonCard(
  ctx: CanvasRenderingContext2D,
  comp: ComparisonCardOverlay
) {
  if (!comp.enabled) return;
  ctx.save();
  const w = 780;
  const h = 290;
  const x = (STAGE_WIDTH - w) / 2;
  const y = 330;

  roundedRectPath(ctx, x, y + 10, w, h, 34);
  ctx.fillStyle = 'rgba(45,42,38,0.18)';
  ctx.fill();

  fillClipStroke(
    ctx,
    (c) => roundedRectPath(c, x, y, w, h, 34),
    '#FAF7F2',
    (c) => {
      c.fillStyle = '#F2EBE2';
      c.fillRect(x, y, w, 62);
    },
    6,
    OUTLINE_COLOR
  );

  ctx.fillStyle = '#2D2A26';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(comp.title.toUpperCase(), STAGE_WIDTH / 2, y + 42);

  // Left circular mini-portrait
  renderCharacterPortrait(
    ctx,
    comp.leftChar,
    comp.leftOutfit,
    comp.leftExpression,
    x + 190,
    y + 158,
    72,
    '#F5E4DE'
  );
  ctx.fillStyle = '#2D2A26';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(comp.leftLabel, x + 190, y + 266);

  // Center VS or = badge
  fillClipStroke(
    ctx,
    (c) => singleEllipsePath(c, STAGE_WIDTH / 2, y + 158, 42, 42, 0),
    comp.mode === 'vs' ? '#D97D6E' : '#7FA38D',
    undefined,
    5,
    OUTLINE_COLOR
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(comp.mode === 'vs' ? 'VS' : '=', STAGE_WIDTH / 2, y + 170);

  // Right circular mini-portrait
  renderCharacterPortrait(
    ctx,
    comp.rightChar,
    comp.rightOutfit,
    comp.rightExpression,
    x + w - 190,
    y + 158,
    72,
    '#E4F0E8'
  );
  ctx.fillStyle = '#2D2A26';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(comp.rightLabel, x + w - 190, y + 266);

  ctx.restore();
}

/**
 * Draws the Interactive Poll card.
 */
export function drawPollCard(ctx: CanvasRenderingContext2D, poll: PollOverlay) {
  if (!poll.enabled || !poll.question.trim()) return;
  ctx.save();
  const w = 640;
  const h = 236;
  const x = STAGE_WIDTH - w - 68;
  const y = 342;

  roundedRectPath(ctx, x, y + 8, w, h, 30);
  ctx.fillStyle = 'rgba(45,42,38,0.16)';
  ctx.fill();

  fillClipStroke(
    ctx,
    (c) => roundedRectPath(c, x, y, w, h, 30),
    '#FFFFFF',
    undefined,
    5,
    OUTLINE_COLOR
  );

  ctx.fillStyle = '#2D2A26';
  ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(poll.question, x + w / 2, y + 54);

  const drawOption = (oy: number, label: string, pct: number, fillHex: string) => {
    const bx = x + 32;
    const bw = w - 64;
    const bh = 60;
    roundedRectPath(ctx, bx, oy, bw, bh, 18);
    ctx.fillStyle = '#F3ECE3';
    ctx.fill();
    const fw = Math.max(bh, (bw * Math.max(0, Math.min(100, pct))) / 100);
    roundedRectPath(ctx, bx, oy, Math.min(bw, fw), bh, 18);
    ctx.fillStyle = fillHex;
    ctx.fill();
    roundedRectPath(ctx, bx, oy, bw, bh, 18);
    setupRoundStroke(ctx, 4, OUTLINE_COLOR);
    ctx.stroke();

    ctx.fillStyle = '#2D2A26';
    ctx.font = '700 26px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, bx + 24, oy + 39);
    ctx.font = '800 25px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(pct)}%`, bx + bw - 22, oy + 39);
  };

  drawOption(y + 82, poll.optionA, poll.optionAPct, '#E8C1B8');
  drawOption(y + 154, poll.optionB, poll.optionBPct, '#C9DFD1');
  ctx.restore();
}

/**
 * Draws word-by-word animated pop-up captions with 3 selectable styles.
 */
export function drawCaptions(
  ctx: CanvasRenderingContext2D,
  dialogue: string,
  speakerName: string,
  style: CaptionStyleId,
  slideTime: number,
  duration: number
) {
  const clean = dialogue.trim();
  if (!clean) return;
  const words = clean.split(/\s+/);
  const progress = Math.max(0, Math.min(0.999, slideTime / Math.max(0.5, duration)));
  const activeIdx = Math.floor(progress * words.length);

  // Chunk into small punchy phrases of 4 words max
  const chunkSize = 4;
  const chunkStart = Math.floor(activeIdx / chunkSize) * chunkSize;
  const chunkWords = words.slice(chunkStart, chunkStart + chunkSize);

  ctx.save();
  const baseY = 1645;
  ctx.font = '800 62px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';

  const gap = 22;
  const wordWidths = chunkWords.map((w) => ctx.measureText(w).width);
  const totalW = wordWidths.reduce((a, b) => a + b, 0) + gap * (chunkWords.length - 1);

  // Speaker kicker above captions
  if (speakerName.trim()) {
    ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
    const sw = ctx.measureText(speakerName.toUpperCase()).width + 44;
    fillClipStroke(
      ctx,
      (c) => roundedRectPath(c, STAGE_WIDTH / 2 - sw / 2, baseY - 122, sw, 46, 23),
      style === 'honey' ? '#E8B85F' : style === 'charcoal' ? '#7FA38D' : '#D97D6E',
      undefined,
      4,
      OUTLINE_COLOR
    );
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(speakerName.toUpperCase(), STAGE_WIDTH / 2, baseY - 98);
  }

  // Charcoal scrim background bar style
  if (style === 'charcoal') {
    const barW = Math.min(STAGE_WIDTH - 90, totalW + 86);
    roundedRectPath(ctx, STAGE_WIDTH / 2 - barW / 2, baseY - 58, barW, 116, 28);
    ctx.fillStyle = 'rgba(45, 42, 38, 0.88)';
    ctx.fill();
    setupRoundStroke(ctx, 4, 'rgba(255,255,255,0.18)');
    ctx.stroke();
  }

  ctx.font = '800 62px "Plus Jakarta Sans", sans-serif';
  let scaleFit = 1;
  if (totalW > STAGE_WIDTH - 130) {
    scaleFit = (STAGE_WIDTH - 130) / totalW;
  }

  ctx.translate(STAGE_WIDTH / 2, baseY);
  ctx.scale(scaleFit, scaleFit);

  let curX = -totalW / 2;
  chunkWords.forEach((word, i) => {
    const isActive = chunkStart + i === activeIdx;
    const ww = wordWidths[i];
    const centerWordX = curX + ww / 2;

    ctx.save();
    ctx.translate(centerWordX, 0);
    if (isActive) {
      const popScale = 1.1;
      ctx.scale(popScale, popScale);
      const pillColor =
        style === 'terracotta'
          ? '#D97D6E'
          : style === 'honey'
          ? '#E8B85F'
          : '#7FA38D';
      roundedRectPath(ctx, -ww / 2 - 16, -44, ww + 32, 88, 22);
      ctx.fillStyle = pillColor;
      ctx.fill();
      setupRoundStroke(ctx, 4, OUTLINE_COLOR);
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    if (style === 'charcoal' || isActive) {
      ctx.fillStyle = isActive && style === 'honey' ? '#2D2A26' : '#FFFFFF';
      ctx.fillText(word, 0, 2);
    } else {
      setupRoundStroke(ctx, 14, OUTLINE_COLOR);
      ctx.strokeText(word, 0, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(word, 0, 2);
    }

    ctx.restore();
    curX += ww + gap;
  });

  ctx.restore();
}
