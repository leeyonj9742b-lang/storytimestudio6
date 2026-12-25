import type { Slide, TransitionId } from '../types/studio';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../data/presets';
import { drawBackground, drawForegroundTable, shouldShowTable } from './backgroundRenderer';
import { renderCharacter } from './characterRenderer';
import {
  drawCaptions,
  drawCommentCard,
  drawComparisonCard,
  drawEffectOverlay,
  drawFastForwardOverlay,
  drawHudCard,
  drawPollCard,
  drawSpeechBubble,
  drawSpoilerBlurBadge,
  getEffectTransform,
} from './overlayRenderer';

export const TRANSITION_DURATION = 0.42;

export interface SceneRenderOptions {
  slide: Slide;
  slideTime: number; // elapsed seconds within this slide
  isPlaying: boolean;
  isTalkingOverride?: boolean;
  selectedCharId?: string | null;
  targetWidth?: number;
  targetHeight?: number;
}

// Reusable offscreen buffers for Spoiler Blur and Scene-to-Scene Transitions
let blurBufferCanvas: HTMLCanvasElement | null = null;
let transFromCanvas: HTMLCanvasElement | null = null;
let transToCanvas: HTMLCanvasElement | null = null;

function ensureOffscreen(existing: HTMLCanvasElement | null): HTMLCanvasElement {
  if (existing && existing.width === STAGE_WIDTH && existing.height === STAGE_HEIGHT) {
    return existing;
  }
  const c = document.createElement('canvas');
  c.width = STAGE_WIDTH;
  c.height = STAGE_HEIGHT;
  return c;
}

/**
 * Renders background + characters + foreground table (+ optional editor selection ring).
 */
function renderWorldLayers(
  ctx: CanvasRenderingContext2D,
  opts: {
    slide: Slide;
    slideTime: number;
    isPlaying: boolean;
    isTalkingOverride?: boolean;
    selectedCharId?: string | null;
  }
) {
  const { slide, slideTime, isPlaying, isTalkingOverride, selectedCharId } = opts;

  // 1. Background
  drawBackground(ctx, slide.background, slideTime);

  // 2. Characters (up to 3)
  const hasTable = shouldShowTable(slide.background, slide.tableMode);
  const charBaseY = hasTable ? 1425 : 1515;

  // Periodic natural blink every ~3.4s
  const blinkCycle = (slideTime + 0.8) % 3.4;
  const isBlinking = isPlaying && blinkCycle > 3.22;

  slide.characters.slice(0, 3).forEach((slot) => {
    const isSpeaker =
      slot.isSpeaker ||
      (slide.speakerName.trim() !== '' &&
        slide.speakerName.toLowerCase().includes(slot.characterId));
    const talking =
      isTalkingOverride !== undefined
        ? isTalkingOverride && isSpeaker
        : isPlaying && isSpeaker && slide.dialogue.trim().length > 0;

    const cx = slot.x * STAGE_WIDTH;
    renderCharacter(ctx, {
      slot,
      canvasX: cx,
      baseY: slot.posture === 'seated' ? charBaseY + 25 : charBaseY,
      time: slideTime,
      isTalking: talking,
      isBlinking,
    });

    // Subtle selection ring while editing (never rendered during export/playback)
    if (!isPlaying && selectedCharId && slot.id === selectedCharId) {
      ctx.save();
      ctx.strokeStyle = 'rgba(217, 125, 110, 0.72)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.ellipse(
        cx,
        charBaseY - 405 * slot.scale + slot.yOffset,
        175 * slot.scale,
        415 * slot.scale,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }
  });

  // 3. Optional foreground table & table prop
  if (hasTable) {
    drawForegroundTable(ctx, slide.background, slide.tableProp);
  }
}

/**
 * Renders a complete 9:16 slide frame onto the provided canvas context.
 * Internal coordinate space is always 1080×1920 and scaled automatically to targetWidth/targetHeight.
 */
export function renderSlideScene(
  ctx: CanvasRenderingContext2D,
  opts: SceneRenderOptions
) {
  const {
    slide,
    slideTime,
    isPlaying,
    isTalkingOverride,
    selectedCharId,
    targetWidth = STAGE_WIDTH,
    targetHeight = STAGE_HEIGHT,
  } = opts;

  ctx.save();
  ctx.clearRect(0, 0, targetWidth, targetHeight);
  ctx.scale(targetWidth / STAGE_WIDTH, targetHeight / STAGE_HEIGHT);

  const fx = isPlaying ? getEffectTransform(slide.effect, slideTime) : { tx: 0, ty: 0, scale: 1 };
  const duration = Math.max(0.5, slide.duration);
  const slideProgress = Math.max(0, Math.min(1, slideTime / duration));
  const blurPx = slide.spoilerBlur ? Math.max(0, Math.min(25, slide.spoilerBlurPx ?? 14)) : 0;
  const isFastForward = Boolean(slide.fastForward);

  ctx.save();
  ctx.translate(STAGE_WIDTH / 2 + fx.tx, STAGE_HEIGHT / 2 + fx.ty);
  ctx.scale(fx.scale, fx.scale);
  ctx.translate(-STAGE_WIDTH / 2, -STAGE_HEIGHT / 2);

  // World layers (background + characters + table) — blurred ONLY when Spoiler Blur is active
  if (blurPx > 0.25 && typeof document !== 'undefined') {
    blurBufferCanvas = ensureOffscreen(blurBufferCanvas);
    const bctx = blurBufferCanvas.getContext('2d');
    if (bctx) {
      bctx.save();
      bctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      renderWorldLayers(bctx, {
        slide,
        slideTime,
        isPlaying,
        isTalkingOverride,
        selectedCharId: null,
      });
      bctx.restore();

      // Overscale slightly while blurring to prevent transparent halo bleed at frame edges
      const padScale = 1 + blurPx * 0.009;
      ctx.save();
      ctx.translate(STAGE_WIDTH / 2, STAGE_HEIGHT / 2);
      ctx.scale(padScale, padScale);
      ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
      ctx.drawImage(blurBufferCanvas, -STAGE_WIDTH / 2, -STAGE_HEIGHT / 2);
      ctx.filter = 'none';
      ctx.restore();
    } else {
      renderWorldLayers(ctx, { slide, slideTime, isPlaying, isTalkingOverride, selectedCharId });
    }
  } else {
    renderWorldLayers(ctx, { slide, slideTime, isPlaying, isTalkingOverride, selectedCharId });
  }

  // 4. Screen Effect Overlay (Flashback, Spotlight, Heartbeat, ???, !, Crack, Sparkles, Confetti)
  if (slide.effect !== 'none' && slide.effect !== 'shake' && slide.effect !== 'zoom_punch') {
    drawEffectOverlay(ctx, slide.effect, isPlaying ? slideTime : 0.6);
  }

  ctx.restore(); // end camera transform

  // 4b. Fast Forward Speed Lines & glowing badge (keeps center character clear)
  if (isFastForward) {
    drawFastForwardOverlay(ctx, isPlaying ? slideTime : 0.45);
  }

  // 4c. Sharp Spoiler Blur "SNEAK PEEK / ???" lock badge (unblurred!)
  if (slide.spoilerBlur && blurPx > 0.25) {
    drawSpoilerBlurBadge(ctx, isPlaying ? slideTime : 0);
  }

  // 5. Top Story HUD (always crisp & unblurred; rapidly cycles during Fast Forward)
  drawHudCard(ctx, slide.hud, isPlaying ? slideProgress : 1, isFastForward && isPlaying, slideTime);

  // 6. Story Overlays (always crisp & unblurred)
  drawComparisonCard(ctx, slide.overlays.comparison);
  drawCommentCard(ctx, slide.overlays.comment);
  drawPollCard(ctx, slide.overlays.poll);
  drawSpeechBubble(ctx, slide.overlays.bubble);

  // 7. Animated Word-by-Word Captions (always crisp & unblurred)
  if (slide.showCaptions && slide.dialogue.trim()) {
    drawCaptions(
      ctx,
      slide.dialogue,
      slide.speakerName,
      slide.captionStyle,
      isPlaying ? slideTime : 0.25 * duration,
      duration
    );
  }

  ctx.restore();
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Renders a smooth scene-to-scene transition frame blending `prevSlide` -> `slide`.
 * Used identically during live Episode/Fullscreen playback and 1080×1920 MP4 export.
 */
export function renderSlideWithTransition(
  ctx: CanvasRenderingContext2D,
  opts: {
    slide: Slide;
    prevSlide?: Slide | null;
    slideTime: number;
    isPlaying: boolean;
    isTalkingOverride?: boolean;
    selectedCharId?: string | null;
    targetWidth?: number;
    targetHeight?: number;
  }
) {
  const {
    slide,
    prevSlide,
    slideTime,
    isPlaying,
    isTalkingOverride,
    selectedCharId,
    targetWidth = STAGE_WIDTH,
    targetHeight = STAGE_HEIGHT,
  } = opts;

  const transition: TransitionId = slide.transition ?? 'cut';
  const showTransition =
    isPlaying &&
    prevSlide &&
    transition !== 'cut' &&
    slideTime >= 0 &&
    slideTime < TRANSITION_DURATION;

  if (!showTransition || !prevSlide) {
    renderSlideScene(ctx, {
      slide,
      slideTime,
      isPlaying,
      isTalkingOverride,
      selectedCharId,
      targetWidth,
      targetHeight,
    });
    return;
  }

  transFromCanvas = ensureOffscreen(transFromCanvas);
  transToCanvas = ensureOffscreen(transToCanvas);
  const fctx = transFromCanvas.getContext('2d');
  const tctx = transToCanvas.getContext('2d');
  if (!fctx || !tctx) {
    renderSlideScene(ctx, {
      slide,
      slideTime,
      isPlaying,
      isTalkingOverride,
      selectedCharId,
      targetWidth,
      targetHeight,
    });
    return;
  }

  const prevDur = Math.max(0.5, prevSlide.duration);
  renderSlideScene(fctx, {
    slide: prevSlide,
    slideTime: Math.max(0, prevDur - 0.04),
    isPlaying: true,
    isTalkingOverride: false,
    targetWidth: STAGE_WIDTH,
    targetHeight: STAGE_HEIGHT,
  });

  renderSlideScene(tctx, {
    slide,
    slideTime,
    isPlaying: true,
    isTalkingOverride,
    targetWidth: STAGE_WIDTH,
    targetHeight: STAGE_HEIGHT,
  });

  const p = Math.max(0, Math.min(1, slideTime / TRANSITION_DURATION));
  const eased = easeInOutCubic(p);

  ctx.save();
  ctx.clearRect(0, 0, targetWidth, targetHeight);
  ctx.scale(targetWidth / STAGE_WIDTH, targetHeight / STAGE_HEIGHT);

  if (transition === 'whip_left' || transition === 'whip_right') {
    const dir = transition === 'whip_left' ? -1 : 1;
    const motionBlur = Math.sin(p * Math.PI) * 14;
    ctx.filter = motionBlur > 0.6 ? `blur(${motionBlur.toFixed(1)}px)` : 'none';
    ctx.drawImage(transFromCanvas, dir * eased * STAGE_WIDTH, 0);
    ctx.drawImage(transToCanvas, -dir * (1 - eased) * STAGE_WIDTH, 0);
    ctx.filter = 'none';

    // Crisp horizontal speed streak flash at peak whip
    ctx.fillStyle = `rgba(255, 255, 255, ${(Math.sin(p * Math.PI) * 0.24).toFixed(3)})`;
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  } else if (transition === 'zoom_punch') {
    const zOut = easeOutCubic(p);
    // Outgoing scene softens underneath
    ctx.save();
    ctx.translate(STAGE_WIDTH / 2, STAGE_HEIGHT / 2);
    ctx.scale(1 + 0.08 * zOut, 1 + 0.08 * zOut);
    ctx.drawImage(transFromCanvas, -STAGE_WIDTH / 2, -STAGE_HEIGHT / 2);
    ctx.restore();

    // Incoming scene punches in energetically
    const inScale = 1.32 - 0.32 * zOut;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p * 1.45);
    ctx.translate(STAGE_WIDTH / 2, STAGE_HEIGHT / 2);
    ctx.scale(inScale, inScale);
    ctx.drawImage(transToCanvas, -STAGE_WIDTH / 2, -STAGE_HEIGHT / 2);
    ctx.restore();
  } else if (transition === 'flash_white') {
    if (p < 0.45) {
      ctx.drawImage(transFromCanvas, 0, 0);
      const whiteAlpha = Math.min(1, p / 0.45);
      ctx.fillStyle = `rgba(255, 253, 248, ${whiteAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    } else {
      ctx.drawImage(transToCanvas, 0, 0);
      const whiteAlpha = Math.max(0, 1 - (p - 0.45) / 0.55);
      ctx.fillStyle = `rgba(255, 253, 248, ${whiteAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    }
  } else if (transition === 'fade') {
    ctx.drawImage(transFromCanvas, 0, 0);
    ctx.globalAlpha = eased;
    ctx.drawImage(transToCanvas, 0, 0);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/**
 * Hit-tests a normalized canvas point (0..1) against character slots, returning the top-most character id.
 */
export function hitTestCharacter(slide: Slide, normX: number, normY: number): string | null {
  const hasTable = shouldShowTable(slide.background, slide.tableMode);
  const baseY = hasTable ? 1425 : 1515;
  const px = normX * STAGE_WIDTH;
  const py = normY * STAGE_HEIGHT;

  for (let i = slide.characters.length - 1; i >= 0; i--) {
    const slot = slide.characters[i];
    const cx = slot.x * STAGE_WIDTH;
    const halfW = 175 * slot.scale;
    const topY = baseY + slot.yOffset - 835 * slot.scale;
    const bottomY = baseY + slot.yOffset + 28;
    if (px >= cx - halfW && px <= cx + halfW && py >= topY && py <= bottomY) {
      return slot.id;
    }
  }
  return null;
}
