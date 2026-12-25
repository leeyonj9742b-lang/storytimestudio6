import type {
  CharacterId,
  CharacterSlot,
  ExpressionId,
  FacialOverlayId,
  OutfitId,
  SkinConditionId,
} from '../types/studio';
import {
  CHARACTER_PROFILES,
  type CharacterProfile,
  POSE_PRESETS,
} from '../data/presets';
import {
  drawFourPointStar,
  fillClipStroke,
  roundedRectPath,
  shadeColor,
  setupRoundStroke,
  singleEllipsePath,
} from './drawUtils';
import { drawProp } from './propsRenderer';

const INK = '#3D281E';
const W_MAIN = 5.4;
const W_DETAIL = 3.5;

type SpriteListener = () => void;
const spriteListeners = new Set<SpriteListener>();

export function subscribeCharacterSprites(listener: SpriteListener): () => void {
  spriteListeners.add(listener);
  return () => {
    spriteListeners.delete(listener);
  };
}

function notifySpriteListeners() {
  spriteListeners.forEach((fn) => fn());
}

const customImageCache = new Map<string, HTMLImageElement>();

function getCustomImage(url: string): HTMLImageElement | null {
  if (!url) return null;
  let img = customImageCache.get(url);
  if (!img) {
    img = new Image();
    img.onload = () => notifySpriteListeners();
    img.src = url;
    customImageCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export interface CharacterRenderOptions {
  slot: CharacterSlot;
  canvasX: number;
  baseY: number;
  time: number;
  isTalking: boolean;
  isBlinking: boolean;
  headOnly?: boolean;
}

interface ResolvedPalette {
  top: string;
  topShade: string;
  topLight: string;
  topAccent: string;
  bottom: string;
  bottomShade: string;
  sleeve: string;
  cuff: string;
  shoe: string;
  mode: 'signature' | 'hoodie' | 'sweater' | 'dress' | 'grad';
  isSkirt: boolean;
}

function getOutfitPalette(profile: CharacterProfile, outfit: OutfitId): ResolvedPalette {
  if (outfit === 'messy_hoodie') {
    return {
      top: '#A4A9B2',
      topShade: '#848A95',
      topLight: '#C0C5CE',
      topAccent: '#F8F4EE',
      bottom: '#5D6372',
      bottomShade: '#454A57',
      sleeve: '#A4A9B2',
      cuff: '#868C97',
      shoe: '#EFEAE4',
      mode: 'hoodie',
      isSkirt: false,
    };
  }
  if (outfit === 'cream_sweater') {
    return {
      top: '#F5ECE2',
      topShade: '#DFCDBC',
      topLight: '#FFFBF5',
      topAccent: '#D97D6E',
      bottom: '#627B99',
      bottomShade: '#4A617D',
      sleeve: '#F5ECE2',
      cuff: '#E2D1C0',
      shoe: '#4A3830',
      mode: 'sweater',
      isSkirt: false,
    };
  }
  if (outfit === 'glowup_dress') {
    return {
      top: '#D97D6E',
      topShade: '#B65B4C',
      topLight: '#EEA093',
      topAccent: '#F9E4BD',
      bottom: '#C96C5D',
      bottomShade: '#A65042',
      sleeve: '#D97D6E',
      cuff: '#EEA093',
      shoe: '#3D281E',
      mode: 'dress',
      isSkirt: true,
    };
  }
  if (outfit === 'grad_gown') {
    return {
      top: '#343642',
      topShade: '#23242D',
      topLight: '#4C4F60',
      topAccent: '#EBC467',
      bottom: '#343642',
      bottomShade: '#23242D',
      sleeve: '#343642',
      cuff: '#EBC467',
      shoe: '#2B2320',
      mode: 'grad',
      isSkirt: true,
    };
  }
  const isSkirt =
    profile.signatureType === 'cardigan_skirt' ||
    profile.signatureType === 'blazer_skirt' ||
    profile.signatureType === 'mockneck_skirt';
  return {
    top: profile.signatureTop,
    topShade: shadeColor(profile.signatureTop, -26),
    topLight: shadeColor(profile.signatureTop, 28),
    topAccent: profile.signatureTopAccent,
    bottom: profile.signatureBottom,
    bottomShade: shadeColor(profile.signatureBottom, -22),
    sleeve:
      profile.signatureType === 'varsity_pants' ? '#FAF5EB' : profile.signatureTop,
    cuff:
      profile.signatureType === 'varsity_pants'
        ? '#7FA38D'
        : shadeColor(profile.signatureTop, -22),
    shoe: profile.shoeColor,
    mode: 'signature',
    isSkirt,
  };
}

/**
 * Resolves live animated Shoulder/Elbow angles and simple walk/idle motion.
 */
function resolveRigAngles(slot: CharacterSlot, time: number, isTalking: boolean) {
  const isSeated = slot.posture === 'seated';
  const isWalking = !isSeated && Boolean(slot.walkBobEnabled);

  const armBase = slot.useManualArmFK
    ? slot.arms
    : POSE_PRESETS[slot.posePreset]?.arms ?? POSE_PRESETS.neutral.arms;

  const walkPhase = time * 6.2;
  const walkCycle = isWalking ? Math.sin(walkPhase) : 0;
  const walkCycleOpp = isWalking ? Math.sin(walkPhase + Math.PI) : 0;
  const walkBounce = isWalking ? Math.abs(Math.sin(walkPhase)) * 12 : 0;
  const breath = Math.sin(time * 2.6 + slot.x * 4) * 3.8;
  const idleDrift = Math.cos(time * 1.9 + slot.x * 3) * 2.8;
  // Lively talking hand gestures so speakers feel fluid & expressive
  const talkL = isTalking ? Math.sin(time * 7.8 + 0.6) * 14 : 0;
  const talkR = isTalking ? Math.sin(time * 9.2) * 18 : 0;

  let leftShoulder =
    armBase.leftShoulder +
    breath +
    talkL * 0.65 +
    (isWalking && !slot.useManualArmFK ? walkCycleOpp * 16 : 0);
  let leftElbow =
    armBase.leftElbow + idleDrift + (isTalking ? Math.sin(time * 7.8) * 12 : 0);
  let rightShoulder =
    armBase.rightShoulder +
    breath +
    talkR * 0.8 +
    (isWalking && !slot.useManualArmFK ? walkCycle * 16 : 0);
  let rightElbow =
    armBase.rightElbow - idleDrift + (isTalking ? Math.cos(time * 9.2) * 14 : 0);

  if (!slot.useManualArmFK) {
    if (slot.posePreset === 'waving') {
      rightElbow += Math.sin(time * 7.5) * 22;
      rightShoulder += Math.sin(time * 7.5) * 5;
    } else if (slot.posePreset === 'hands_up') {
      leftShoulder += Math.sin(time * 7.2) * 8;
      rightShoulder += Math.cos(time * 7.2) * 8;
    } else if (slot.posePreset === 'thinking') {
      rightElbow += Math.sin(time * 3.4) * 6;
      leftShoulder += Math.sin(time * 2.2) * 3;
    } else if (slot.posePreset === 'hand_stop') {
      rightShoulder += Math.sin(time * 5.0) * 5;
      rightElbow += Math.cos(time * 5.0) * 6;
    } else if (slot.posePreset === 'hands_on_hips') {
      leftElbow += Math.sin(time * 2.8) * 4;
      rightElbow += Math.cos(time * 2.8) * 4;
    } else if (slot.posePreset === 'arms_crossed') {
      leftShoulder += Math.sin(time * 2.4) * 2.5;
      rightShoulder -= Math.sin(time * 2.4) * 2.5;
    }
  }

  return {
    leftShoulder,
    leftElbow,
    rightShoulder,
    rightElbow,
    isWalking,
    leftStepLift: isWalking ? Math.max(0, Math.sin(walkPhase)) * 28 : 0,
    rightStepLift: isWalking ? Math.max(0, Math.sin(walkPhase + Math.PI)) * 28 : 0,
    walkSway: (isWalking ? Math.sin(walkPhase) * 6 : 0) + (isTalking ? Math.sin(time * 3.8) * 2.5 : Math.sin(time * 1.4 + slot.x * 2) * 1.5),
    walkBob: walkBounce,
    idleBob: Math.sin(time * 2.6 + slot.x * 5) * 5.2,
  };
}

/**
 * Draws clean front-view legs for Standing, Sitting, or subtle Walking step.
 */
function drawSimpleLeg(
  ctx: CanvasRenderingContext2D,
  opts: {
    side: 'left' | 'right';
    isSeated: boolean;
    stepLift: number;
    palette: ResolvedPalette;
    profile: CharacterProfile;
  }
) {
  const { side, isSeated, stepLift, palette, profile } = opts;
  const dir = side === 'left' ? -1 : 1;
  const hipX = dir * (isSeated ? 33 : 35);
  const hipY = isSeated ? -318 : -368;

  const isBareLeg = palette.isSkirt;
  const legFill = isBareLeg ? profile.skin : palette.bottom;
  const legShade = isBareLeg ? profile.skinShadow : palette.bottomShade;
  const topW = palette.mode === 'hoodie' ? 30 : 27;
  const ankleW = palette.mode === 'hoodie' ? 21 : 19;

  // Seated keeps thighs tucked neatly in front with shorter vertical calves;
  // Walking lifts the stepping foot gently upward.
  const footTopY = isSeated ? -128 : -54 - stepLift;
  const legLen = footTopY - hipY;

  ctx.save();
  // Leg silhouette
  fillClipStroke(
    ctx,
    (c) => {
      c.beginPath();
      c.moveTo(hipX - topW, hipY);
      c.lineTo(hipX + topW, hipY);
      c.lineTo(hipX + ankleW, footTopY);
      c.quadraticCurveTo(hipX, footTopY + 10, hipX - ankleW, footTopY);
      c.closePath();
    },
    legFill,
    (c) => {
      // Soft side shadow
      c.fillStyle = legShade;
      c.fillRect(dir > 0 ? hipX - topW : hipX + 6, hipY - 8, topW, legLen + 28);
      // Soft highlight
      c.fillStyle = 'rgba(255,255,255,0.14)';
      c.fillRect(dir > 0 ? hipX + 4 : hipX - topW + 8, hipY, 9, legLen);
      // Subtle knee crease on walking lift
      if (stepLift > 6 && !isSeated) {
        c.fillStyle = legShade;
        c.globalAlpha = Math.min(0.45, stepLift / 55);
        singleEllipsePath(c, hipX, hipY + legLen * 0.5, ankleW + 2, 7, 0);
        c.fill();
        c.globalAlpha = 1;
      }
    },
    W_MAIN,
    INK
  );

  // Cute front-view rounded knee lap cap when sitting down
  if (isSeated) {
    const kneeY = hipY + 34;
    fillClipStroke(
      ctx,
      (c) => {
        singleEllipsePath(c, hipX, kneeY, topW + 2, 26, 0);
      },
      legFill,
      (c) => {
        c.fillStyle = legShade;
        c.fillRect(hipX - topW - 8, kneeY + 8, (topW + 8) * 2, 24);
        c.fillStyle = 'rgba(255,255,255,0.22)';
        singleEllipsePath(c, hipX, kneeY - 8, topW * 0.55, 8, 0);
        c.fill();
      },
      W_MAIN - 0.6,
      INK
    );
  }

  // Cute crew sock cuff for skirts/dresses
  if (isBareLeg) {
    fillClipStroke(
      ctx,
      (c) => roundedRectPath(c, hipX - ankleW - 1, footTopY - 38, (ankleW + 1) * 2, 38, 7),
      '#FAF6F0',
      (c) => {
        c.fillStyle = '#E6DDD2';
        c.fillRect(hipX - ankleW - 2, footTopY - 12, (ankleW + 2) * 2, 12);
      },
      W_DETAIL + 0.4,
      INK
    );
  }

  // Clean front-view rounded shoe
  const shoeY = footTopY - 3;
  fillClipStroke(
    ctx,
    (c) => {
      const innerX = -dir * (ankleW + 2);
      const outerX = dir * (ankleW + 2);
      c.beginPath();
      c.moveTo(hipX + innerX, shoeY);
      c.quadraticCurveTo(hipX + innerX - dir * 5, shoeY + 26, hipX - dir * 14, shoeY + 36);
      c.lineTo(hipX + dir * 34, shoeY + 36);
      c.quadraticCurveTo(hipX + dir * 42, shoeY + 20, hipX + outerX, shoeY + 2);
      c.quadraticCurveTo(hipX, shoeY - 7, hipX + innerX, shoeY);
      c.closePath();
    },
    palette.shoe,
    (c) => {
      // Crisp cream rubber sole
      c.fillStyle = '#F7F1E8';
      c.fillRect(hipX - 46, shoeY + 25, 92, 15);
      // Subtle glossy highlight
      c.fillStyle = 'rgba(255,255,255,0.22)';
      singleEllipsePath(c, hipX + dir * 10, shoeY + 12, 12, 5, dir * 0.12);
      c.fill();
    },
    W_MAIN,
    INK
  );
  ctx.restore();
}

/**
 * Draws one articulated 2-segment arm (Upper Arm -> Elbow Pivot -> Forearm -> Stylized Hand + Prop).
 */
function drawArticulatedArm(
  ctx: CanvasRenderingContext2D,
  opts: {
    side: 'left' | 'right';
    shoulderX: number;
    shoulderY: number;
    shoulderDeg: number;
    elbowDeg: number;
    profile: CharacterProfile;
    palette: ResolvedPalette;
    propId: CharacterSlot['leftHandProp'];
    flipX: boolean;
  }
) {
  const {
    side,
    shoulderX,
    shoulderY,
    shoulderDeg,
    elbowDeg,
    profile,
    palette,
    propId,
    flipX,
  } = opts;
  const dir = side === 'left' ? -1 : 1;

  const upperLen = 104;
  const foreLen = 98;
  const halfW = palette.mode === 'hoodie' ? 23 : 19;

  ctx.save();
  ctx.translate(shoulderX, shoulderY);

  // Rotate from straight down (+Y) outward by -dir * shoulderDeg
  const sRad = -dir * (shoulderDeg * Math.PI) / 180;
  ctx.rotate(sRad);

  // 1. Upper Arm capsule (rounded shoulder pivot)
  fillClipStroke(
    ctx,
    (c) => roundedRectPath(c, -halfW, -halfW * 0.75, halfW * 2, upperLen + halfW * 1.4, halfW),
    palette.sleeve,
    (c) => {
      c.fillStyle = shadeColor(palette.sleeve, -22);
      c.fillRect(dir > 0 ? -halfW : 4, -22, halfW * 0.9, upperLen + 44);
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fillRect(dir > 0 ? 5 : -halfW + 4, -18, 7, upperLen + 36);
    },
    W_MAIN,
    INK
  );

  // 2. Move to elbow pivot
  ctx.translate(0, upperLen);
  const eRad = dir * (elbowDeg * Math.PI) / 180;
  ctx.rotate(eRad);

  // Forearm capsule (slightly tapered to wrist!)
  fillClipStroke(
    ctx,
    (c) => {
      const fW = halfW - 1.5;
      c.beginPath();
      c.moveTo(-fW, 0);
      c.bezierCurveTo(-fW, -fW, fW, -fW, fW, 0);
      c.lineTo(fW - 3.5, foreLen);
      c.quadraticCurveTo(0, foreLen + 10, -(fW - 3.5), foreLen);
      c.closePath();
    },
    palette.sleeve,
    (c) => {
      c.fillStyle = shadeColor(palette.sleeve, -22);
      c.fillRect(dir > 0 ? -halfW : 3, -24, halfW * 0.9, foreLen + 38);
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fillRect(dir > 0 ? 4 : -halfW + 5, -18, 7, foreLen + 28);
    },
    W_MAIN,
    INK
  );

  // Ribbed sleeve cuff
  fillClipStroke(
    ctx,
    (c) => roundedRectPath(c, -halfW + 1, foreLen - 16, (halfW - 1) * 2, 22, 9),
    palette.cuff,
    undefined,
    W_DETAIL + 0.5,
    INK
  );

  // 3. Stylized Webtoon hand (palm + neat thumb silhouette)
  const handY = foreLen + 20;
  fillClipStroke(
    ctx,
    (c) => {
      c.beginPath();
      c.moveTo(-12, handY - 14);
      c.quadraticCurveTo(0, handY - 18, 12, handY - 14);
      c.quadraticCurveTo(18, handY + 2, 13, handY + 18);
      c.quadraticCurveTo(0, handY + 24, -13, handY + 18);
      c.quadraticCurveTo(-18, handY + 2, -12, handY - 14);
      c.closePath();
    },
    profile.skin,
    (c) => {
      c.fillStyle = profile.skinShadow;
      singleEllipsePath(c, -dir * 6, handY + 12, 12, 10, 0);
      c.fill();
    },
    W_MAIN - 0.6,
    INK
  );

  // Clean thumb tuck
  fillClipStroke(
    ctx,
    (c) => singleEllipsePath(c, -dir * 13, handY - 2, 7.5, 9.5, -dir * 0.35),
    profile.skin,
    undefined,
    W_DETAIL,
    INK
  );

  // 4. Hand-held prop attached directly to the moving wrist/hand!
  if (propId !== 'none') {
    ctx.save();
    ctx.translate(0, handY + 2);
    ctx.rotate(-(sRad + eRad));
    if (flipX) ctx.scale(-1, 1);
    drawProp(ctx, propId, 0, -10, 1.0, 0);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws the sleek tailored Webtoon torso & outfit shading.
 */
function drawTorso(
  ctx: CanvasRenderingContext2D,
  profile: CharacterProfile,
  palette: ResolvedPalette,
  skinConditions: SkinConditionId[]
) {
  const isMale = profile.gender === 'male';
  const shW = isMale ? 80 : palette.mode === 'hoodie' ? 76 : 68;
  const waistW = isMale ? 68 : palette.mode === 'hoodie' ? 78 : 54;
  const hemW =
    palette.mode === 'grad'
      ? 104
      : palette.mode === 'dress'
      ? 96
      : isMale
      ? 72
      : palette.mode === 'hoodie'
      ? 84
      : 72;

  const yTop = -584;
  const yWaist = -440;
  const yBot = palette.mode === 'grad' ? -270 : palette.mode === 'dress' ? -290 : -358;

  // Tailored torso base path
  fillClipStroke(
    ctx,
    (c) => {
      c.beginPath();
      c.moveTo(-shW + 16, yTop + 10);
      c.quadraticCurveTo(0, yTop - 10, shW - 16, yTop + 10);
      c.quadraticCurveTo(shW + 6, yTop + 26, shW, yTop + 56);
      c.bezierCurveTo(waistW + 6, yWaist - 24, waistW + 4, yWaist + 18, hemW, yBot - 16);
      c.quadraticCurveTo(hemW, yBot + 6, hemW - 22, yBot + 8);
      c.quadraticCurveTo(0, yBot + 18, -hemW + 22, yBot + 8);
      c.quadraticCurveTo(-hemW, yBot + 6, -hemW, yBot - 16);
      c.bezierCurveTo(-waistW - 4, yWaist + 18, -waistW - 6, yWaist - 24, -shW, yTop + 56);
      c.quadraticCurveTo(-shW - 6, yTop + 26, -shW + 16, yTop + 10);
      c.closePath();
    },
    palette.top,
    (c) => {
      // Soft side cel shading for clean Webtoon depth
      c.fillStyle = palette.topShade;
      c.beginPath();
      c.moveTo(-shW - 20, yTop - 20);
      c.lineTo(-18, yTop - 20);
      c.quadraticCurveTo(-30, yWaist, -22, yBot + 30);
      c.lineTo(-hemW - 25, yBot + 30);
      c.closePath();
      c.fill();

      // Luminous rim light on right side
      c.fillStyle = palette.topLight;
      c.globalAlpha = 0.28;
      c.beginPath();
      c.moveTo(28, yTop);
      c.lineTo(shW + 20, yTop);
      c.lineTo(hemW + 20, yBot + 20);
      c.lineTo(44, yBot + 20);
      c.closePath();
      c.fill();
      c.globalAlpha = 1;

      if (palette.mode === 'hoodie') {
        c.fillStyle = palette.topShade;
        c.fillRect(-100, yBot - 18, 200, 36);
      } else if (palette.mode === 'sweater') {
        setupRoundStroke(c, 2.5, 'rgba(182, 152, 128, 0.36)');
        for (let rx = -52; rx <= 52; rx += 18) {
          c.beginPath();
          c.moveTo(rx, yTop + 28);
          c.lineTo(rx * 1.05, yBot + 10);
          c.stroke();
        }
      } else if (palette.mode === 'dress') {
        // Sweetheart neckline skin peek + cream waist ribbon
        c.fillStyle = profile.skin;
        singleEllipsePath(c, 0, yTop + 12, 34, 24, 0);
        c.fill();
        c.fillStyle = palette.topAccent;
        c.fillRect(-88, yWaist - 10, 176, 20);
      } else if (palette.mode === 'grad') {
        // Crisp gold honor stole panels
        c.fillStyle = palette.topAccent;
        c.beginPath();
        c.moveTo(-40, yTop);
        c.lineTo(-14, yTop);
        c.lineTo(-24, yBot + 20);
        c.lineTo(-50, yBot + 20);
        c.closePath();
        c.fill();
        c.beginPath();
        c.moveTo(14, yTop);
        c.lineTo(40, yTop);
        c.lineTo(50, yBot + 20);
        c.lineTo(24, yBot + 20);
        c.closePath();
        c.fill();
      } else if (palette.mode === 'signature') {
        if (profile.signatureType === 'cardigan_skirt') {
          c.fillStyle = palette.topAccent;
          c.beginPath();
          c.moveTo(-30, yTop);
          c.lineTo(30, yTop);
          c.lineTo(14, yBot + 20);
          c.lineTo(-14, yBot + 20);
          c.closePath();
          c.fill();
        } else if (profile.signatureType === 'blazer_skirt' || profile.signatureType === 'tweed_pants') {
          c.fillStyle = palette.topAccent;
          c.beginPath();
          c.moveTo(-26, yTop);
          c.lineTo(26, yTop);
          c.lineTo(0, yWaist + 22);
          c.closePath();
          c.fill();
        } else if (profile.signatureType === 'varsity_pants') {
          c.fillStyle = palette.topAccent;
          c.fillRect(-13, yTop + 10, 26, yBot - yTop);
        }
      }

      // Coffee stain splash clipped neatly onto outfit
      if (skinConditions.includes('coffee_stain')) {
        c.fillStyle = 'rgba(138, 86, 48, 0.78)';
        c.beginPath();
        c.moveTo(12, yWaist - 42);
        c.bezierCurveTo(44, yWaist - 52, 60, yWaist - 14, 44, yWaist + 12);
        c.bezierCurveTo(22, yWaist + 26, -4, yWaist + 8, 2, yWaist - 18);
        c.closePath();
        c.fill();
      }
    },
    W_MAIN,
    INK
  );

  // Foreground outfit details (collars, pockets, strings, buttons)
  if (palette.mode === 'hoodie') {
    fillClipStroke(
      ctx,
      (c) => {
        c.beginPath();
        c.moveTo(-50, yTop + 10);
        c.quadraticCurveTo(0, yTop + 44, 50, yTop + 10);
        c.quadraticCurveTo(40, yTop - 16, 0, yTop - 14);
        c.quadraticCurveTo(-40, yTop - 16, -50, yTop + 10);
        c.closePath();
      },
      palette.topShade,
      undefined,
      W_DETAIL + 0.8,
      INK
    );
    fillClipStroke(
      ctx,
      (c) => {
        c.beginPath();
        c.moveTo(-38, yBot - 66);
        c.lineTo(38, yBot - 66);
        c.lineTo(48, yBot - 16);
        c.quadraticCurveTo(0, yBot - 10, -48, yBot - 16);
        c.closePath();
      },
      palette.topShade,
      undefined,
      W_DETAIL + 0.5,
      INK
    );
    setupRoundStroke(ctx, 3.6, INK);
    ctx.beginPath();
    ctx.moveTo(-16, yTop + 26);
    ctx.quadraticCurveTo(-19, yTop + 66, -15, yTop + 92);
    ctx.moveTo(16, yTop + 26);
    ctx.quadraticCurveTo(19, yTop + 62, 16, yTop + 88);
    ctx.stroke();
    fillClipStroke(ctx, (c) => roundedRectPath(c, -20, yTop + 88, 9, 12, 3), '#FFFFFF', undefined, 2.5, INK);
    fillClipStroke(ctx, (c) => roundedRectPath(c, 11, yTop + 84, 9, 12, 3), '#FFFFFF', undefined, 2.5, INK);
  } else if (palette.mode === 'sweater') {
    fillClipStroke(
      ctx,
      (c) => roundedRectPath(c, -34, yTop - 16, 68, 30, 12),
      palette.topLight,
      (c) => {
        c.fillStyle = palette.topShade;
        c.fillRect(-36, yTop + 2, 72, 14);
      },
      W_DETAIL + 0.8,
      INK
    );
  } else if (palette.mode === 'signature' && profile.signatureType === 'cardigan_skirt') {
    [-482, -448, -414].forEach((by) => {
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, 20, by, 5, 5, 0),
        '#F8EDE7',
        undefined,
        2.6,
        INK
      );
    });
  } else if (palette.mode === 'signature' && profile.signatureType === 'varsity_pants') {
    [-510, -474, -438].forEach((by) => {
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, 0, by, 4.5, 4.5, 0),
        '#FFFFFF',
        undefined,
        2.4,
        INK
      );
    });
  }

  // Flowing pleated skirt overlapping hip pivot cleanly when wearing signature skirt
  if (palette.isSkirt && palette.mode === 'signature') {
    fillClipStroke(
      ctx,
      (c) => {
        c.beginPath();
        c.moveTo(-64, -396);
        c.lineTo(64, -396);
        c.lineTo(94, -278);
        c.quadraticCurveTo(0, -264, -94, -278);
        c.closePath();
      },
      palette.bottom,
      (c) => {
        c.fillStyle = palette.bottomShade;
        c.fillRect(-100, -400, 56, 140);
        setupRoundStroke(c, 3, shadeColor(palette.bottom, -35));
        [-38, 0, 38].forEach((px) => {
          c.beginPath();
          c.moveTo(px * 0.68, -392);
          c.lineTo(px * 1.15, -274);
          c.stroke();
        });
      },
      W_MAIN,
      INK
    );
  }
}

/**
 * Draws the character's sleek flowing back hair layer (sways subtly with movement!).
 */
function drawHairBack(
  ctx: CanvasRenderingContext2D,
  profile: CharacterProfile,
  outfit: OutfitId,
  time: number
) {
  const sway = Math.sin(time * 2.1 + 0.5) * 4.5;
  const hair = profile.hair;
  const hairDark = shadeColor(hair, -26);

  if (outfit === 'messy_hoodie' && profile.gender === 'female') {
    // Stylish high messy bun with smooth hair-tie ribbon
    const bunSway = Math.sin(time * 2.4) * 2.5;
    ctx.save();
    ctx.translate(bunSway, -792);
    fillClipStroke(
      ctx,
      (c) => {
        c.beginPath();
        c.moveTo(-48, 12);
        c.bezierCurveTo(-56, -34, -24, -56, 0, -52);
        c.bezierCurveTo(28, -56, 56, -32, 48, 12);
        c.quadraticCurveTo(0, 26, -48, 12);
        c.closePath();
      },
      hair,
      (c) => {
        c.fillStyle = hairDark;
        c.fillRect(-60, -2, 120, 32);
        c.fillStyle = profile.hairHighlight;
        singleEllipsePath(c, -12, -24, 20, 10, -0.3);
        c.fill();
      },
      W_MAIN,
      INK
    );
    fillClipStroke(
      ctx,
      (c) => roundedRectPath(c, -34, 8, 68, 15, 7),
      '#D97D6E',
      undefined,
      W_DETAIL,
      INK
    );
    ctx.restore();
    return;
  }

  if (profile.hairStyle === 'lara_long' || profile.hairStyle === 'maya_wavy') {
    fillClipStroke(
      ctx,
      (c) => {
        c.beginPath();
        c.moveTo(-98, -708);
        c.bezierCurveTo(-124, -600, -126 + sway, -500, -96 + sway, -432);
        c.quadraticCurveTo(0, -408, 96 + sway, -432);
        c.bezierCurveTo(126 + sway, -500, 124, -600, 98, -708);
        c.quadraticCurveTo(0, -804, -98, -708);
        c.closePath();
      },
      hair,
      (c) => {
        c.fillStyle = hairDark;
        c.fillRect(-140, -545, 280, 150);
        c.fillStyle = profile.hairHighlight;
        singleEllipsePath(c, -86, -610, 18, 64, -0.06);
        c.fill();
        singleEllipsePath(c, 86, -610, 18, 64, 0.06);
        c.fill();
      },
      W_MAIN,
      INK
    );
  } else if (profile.hairStyle === 'chloe_ponytail') {
    fillClipStroke(
      ctx,
      (c) => {
        c.beginPath();
        c.moveTo(64, -756);
        c.bezierCurveTo(136, -764, 162 + sway, -650, 126 + sway, -552);
        c.quadraticCurveTo(96 + sway, -584, 86, -648);
        c.quadraticCurveTo(78, -706, 64, -756);
        c.closePath();
      },
      hair,
      (c) => {
        c.fillStyle = profile.hairHighlight;
        singleEllipsePath(c, 118, -668, 16, 48, 0.2);
        c.fill();
      },
      W_MAIN,
      INK
    );
    fillClipStroke(
      ctx,
      (c) => singleEllipsePath(c, 74, -740, 15, 13, 0.25),
      '#8FA7BC',
      undefined,
      W_DETAIL,
      INK
    );
  } else if (profile.hairStyle === 'zoe_bob') {
    fillClipStroke(
      ctx,
      (c) => {
        c.beginPath();
        c.moveTo(-102, -714);
        c.bezierCurveTo(-116, -638, -104 + sway * 0.4, -580, -76, -574);
        c.lineTo(76, -574);
        c.bezierCurveTo(104 + sway * 0.4, -580, 116, -638, 102, -714);
        c.quadraticCurveTo(0, -804, -102, -714);
        c.closePath();
      },
      hair,
      (c) => {
        c.fillStyle = hairDark;
        c.fillRect(-120, -618, 240, 60);
      },
      W_MAIN,
      INK
    );
  }
}

/**
 * Draws the refined Semi-Stylized Webtoon head shape (soft tapered jawline, ears, cheek blush).
 */
function drawHeadBase(
  ctx: CanvasRenderingContext2D,
  profile: CharacterProfile,
  skinConditions: SkinConditionId[]
) {
  // Subtle rounded ears
  [-82, 82].forEach((ex) => {
    fillClipStroke(
      ctx,
      (c) => singleEllipsePath(c, ex, -680, 14, 21, 0),
      profile.skin,
      (c) => {
        c.fillStyle = profile.skinShadow;
        singleEllipsePath(c, ex + (ex < 0 ? 3 : -3), -680, 6, 10, 0);
        c.fill();
      },
      W_MAIN - 0.5,
      INK
    );
  });

  // Natural semi-stylized Webtoon face contour (soft cheeks tapering to delicate chin!)
  fillClipStroke(
    ctx,
    (c) => {
      c.beginPath();
      c.moveTo(-82, -698);
      c.bezierCurveTo(-84, -778, -48, -792, 0, -792);
      c.bezierCurveTo(48, -792, 84, -778, 82, -698);
      c.bezierCurveTo(80, -640, 42, -598, 0, -596);
      c.bezierCurveTo(-42, -598, -80, -640, -82, -698);
      c.closePath();
    },
    profile.skin,
    (c) => {
      if (skinConditions.includes('dull_skin')) {
        c.fillStyle = 'rgba(86, 78, 96, 0.16)';
        c.fillRect(-100, -800, 200, 220);
      }

      // Soft warm cheek blush ovals
      c.fillStyle = profile.blush;
      c.globalAlpha = 0.44;
      singleEllipsePath(c, -48, -662, 19, 10.5, 0);
      c.fill();
      singleEllipsePath(c, 48, -662, 19, 10.5, 0);
      c.fill();
      c.globalAlpha = 1;

      if (profile.hasFreckles) {
        c.fillStyle = 'rgba(164, 96, 68, 0.65)';
        [
          [-52, -663], [-42, -659], [-46, -668],
          [52, -663], [42, -659], [46, -668],
        ].forEach(([fx, fy]) => {
          singleEllipsePath(c, fx, fy, 2.2, 2.2, 0);
          c.fill();
        });
      }

      if (skinConditions.includes('glass_glow')) {
        c.fillStyle = 'rgba(255,255,255,0.62)';
        singleEllipsePath(c, -46, -669, 10, 4.5, -0.2);
        c.fill();
        singleEllipsePath(c, 46, -669, 10, 4.5, 0.2);
        c.fill();
      }
    },
    W_MAIN,
    INK
  );
}

/**
 * Draws optional skin conditions & facial overlays fitted precisely to the Webtoon face.
 */
function drawFacialOverlays(
  ctx: CanvasRenderingContext2D,
  skinConditions: SkinConditionId[],
  facialOverlay: FacialOverlayId
) {
  if (skinConditions.includes('dark_circles')) {
    ctx.save();
    ctx.fillStyle = 'rgba(124, 94, 128, 0.36)';
    singleEllipsePath(ctx, -34, -672, 17, 5.5, 0.06);
    ctx.fill();
    singleEllipsePath(ctx, 34, -672, 17, 5.5, -0.06);
    ctx.fill();
    ctx.restore();
  }

  if (facialOverlay === 'sheet_mask') {
    fillClipStroke(
      ctx,
      (c) => {
        c.beginPath();
        c.moveTo(-74, -692);
        c.bezierCurveTo(-74, -748, -40, -760, 0, -760);
        c.bezierCurveTo(40, -760, 74, -748, 74, -692);
        c.bezierCurveTo(72, -644, 38, -606, 0, -604);
        c.bezierCurveTo(-38, -606, -72, -644, -74, -692);
        c.closePath();
      },
      'rgba(255, 253, 248, 0.85)',
      undefined,
      2.6,
      '#DDD3C6'
    );
  }

  if (facialOverlay === 'eye_patches') {
    [-1, 1].forEach((s) => {
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, s * 35, -670, 20, 8, -s * 0.14),
        'rgba(165, 224, 206, 0.92)',
        undefined,
        2.4,
        '#6CA394'
      );
    });
  }

  if (facialOverlay === 'cream_dots') {
    [
      [-48, -662, 7.5],
      [48, -662, 7.5],
      [0, -736, 7.5],
      [0, -622, 6.5],
    ].forEach(([dx, dy, dr]) => {
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, dx, dy, dr, dr * 0.85, 0),
        '#FFFFFF',
        undefined,
        2,
        '#D8CEC2'
      );
    });
  }

  if (skinConditions.includes('acne')) {
    [
      [-50, -662, 3.6],
      [-38, -650, 2.8],
      [49, -664, 3.4],
      [36, -652, 2.8],
      [-6, -732, 3],
    ].forEach(([ax, ay, ar]) => {
      ctx.save();
      ctx.fillStyle = '#DF6658';
      singleEllipsePath(ctx, ax, ay, ar, ar, 0);
      ctx.fill();
      ctx.restore();
    });
  }
}

/**
 * Draws sleek almond-shaped Webtoon eyes (dark shaded irises, crisp twin white catchlights,
 * smooth blinking, dynamic expression lids & eyebrows).
 */
function drawEyesAndBrows(
  ctx: CanvasRenderingContext2D,
  profile: CharacterProfile,
  expression: ExpressionId,
  isBlinking: boolean,
  time: number
) {
  const eyeY = -690;
  const eyeSpread = 34;

  // Delicate Webtoon nose hint
  ctx.save();
  setupRoundStroke(ctx, 2.8, shadeColor(profile.skinShadow, -22));
  ctx.beginPath();
  ctx.moveTo(0, -668);
  ctx.quadraticCurveTo(3, -659, -2, -655);
  ctx.stroke();
  ctx.restore();

  // Animated translucent teardrops for sad expression
  if (expression === 'sad') {
    const drip = (time * 34) % 24;
    [-eyeSpread, eyeSpread].forEach((ex) => {
      fillClipStroke(
        ctx,
        (c) => {
          const ty = eyeY + 18 + drip;
          c.beginPath();
          c.moveTo(ex, ty - 7);
          c.quadraticCurveTo(ex - 6, ty + 4, ex, ty + 9);
          c.quadraticCurveTo(ex + 6, ty + 4, ex, ty - 7);
          c.closePath();
        },
        '#9AD5EE',
        undefined,
        2,
        '#4D89A3'
      );
    });
  }

  [-1, 1].forEach((side) => {
    const ex = side * eyeSpread;

    if (isBlinking) {
      ctx.save();
      setupRoundStroke(ctx, 4.6, INK);
      ctx.beginPath();
      ctx.moveTo(ex - 16, eyeY + 1);
      ctx.quadraticCurveTo(ex, eyeY + 9, ex + 16, eyeY + 1);
      ctx.stroke();
      ctx.restore();
    } else {
      const eyeRx = expression === 'shocked' ? 16 : 15.5;
      const eyeRy = expression === 'shocked' ? 14 : 11.5;
      const pupilShiftX = expression === 'suspicious' ? 5 : Math.sin(time * 0.9) * 1.2;
      const irisR = expression === 'shocked' ? 7.5 : 9.2;

      fillClipStroke(
        ctx,
        (c) => {
          // Graceful almond-shaped eye path
          c.beginPath();
          c.moveTo(ex - eyeRx, eyeY + 1);
          c.bezierCurveTo(ex - eyeRx * 0.5, eyeY - eyeRy * 1.25, ex + eyeRx * 0.5, eyeY - eyeRy * 1.25, ex + eyeRx, eyeY);
          c.bezierCurveTo(ex + eyeRx * 0.45, eyeY + eyeRy * 1.08, ex - eyeRx * 0.45, eyeY + eyeRy * 1.08, ex - eyeRx, eyeY + 1);
          c.closePath();
        },
        '#FFFFFF',
        (c) => {
          const ix = ex + pupilShiftX;
          const iy = eyeY + (expression === 'sad' ? 2.5 : 0.5);

          // Layered vertical gradient Webtoon iris
          const grad = c.createLinearGradient(ix, iy - irisR, ix, iy + irisR);
          grad.addColorStop(0, shadeColor(profile.eyeColor, -34));
          grad.addColorStop(0.55, profile.eyeColor);
          grad.addColorStop(1, shadeColor(profile.eyeColor, 46));
          singleEllipsePath(c, ix, iy, irisR, irisR * 1.05, 0);
          c.fillStyle = grad;
          c.fill();

          // Dark pupil core
          singleEllipsePath(c, ix, iy + 0.5, irisR * 0.5, irisR * 0.54, 0);
          c.fillStyle = '#241815';
          c.fill();

          // Twin crisp white shine catchlights
          singleEllipsePath(c, ix - 3.2, iy - 3.5, 3.2, 3.2, 0);
          c.fillStyle = '#FFFFFF';
          c.fill();
          singleEllipsePath(c, ix + 3, iy + 3.2, 1.5, 1.5, 0);
          c.fill();

          // Expression eyelid droop clipped neatly inside the almond eye
          let lidY = eyeY - eyeRy - 4;
          let tilt = 0;
          if (expression === 'sad') {
            lidY = eyeY - 3;
            tilt = -side * 0.14;
          } else if (expression === 'annoyed') {
            lidY = eyeY - 4;
            tilt = side * 0.16;
          } else if (expression === 'suspicious') {
            lidY = eyeY - 4;
            tilt = 0;
          } else if (expression === 'smirk') {
            lidY = eyeY - 6.5;
            tilt = side * 0.08;
          }

          if (lidY > eyeY - eyeRy - 2) {
            c.save();
            c.translate(ex, lidY);
            c.rotate(tilt);
            c.fillStyle = profile.skin;
            c.fillRect(-24, -24, 48, 24);
            setupRoundStroke(c, 4.2, INK);
            c.beginPath();
            c.moveTo(-20, 0);
            c.lineTo(20, 0);
            c.stroke();
            c.restore();
          }
        },
        W_DETAIL,
        INK
      );

      // Thick sleek upper lash line (with gentle outer flick for female characters)
      ctx.save();
      setupRoundStroke(ctx, 5, INK);
      ctx.beginPath();
      ctx.moveTo(ex - eyeRx, eyeY + 1);
      ctx.bezierCurveTo(ex - eyeRx * 0.5, eyeY - eyeRy * 1.25, ex + eyeRx * 0.5, eyeY - eyeRy * 1.25, ex + eyeRx, eyeY);
      if (profile.gender === 'female') {
        ctx.quadraticCurveTo(ex + side * (eyeRx + 4), eyeY - 4, ex + side * (eyeRx + 5.5), eyeY - 7);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Dynamic curved Webtoon eyebrows
    ctx.save();
    setupRoundStroke(ctx, 4.2, shadeColor(profile.hair, -16));
    const by = eyeY - 26;
    ctx.beginPath();
    if (expression === 'sad') {
      ctx.moveTo(ex - side * 13, by - 4);
      ctx.lineTo(ex + side * 13, by + 5);
    } else if (expression === 'annoyed') {
      ctx.moveTo(ex - side * 14, by + 5);
      ctx.lineTo(ex + side * 14, by - 4);
    } else if (expression === 'shocked') {
      ctx.moveTo(ex - 13, by - 9);
      ctx.quadraticCurveTo(ex, by - 16, ex + 13, by - 9);
    } else if (expression === 'suspicious') {
      if (side < 0) {
        ctx.moveTo(ex - 13, by + 3);
        ctx.lineTo(ex + 13, by);
      } else {
        ctx.moveTo(ex - 12, by - 1);
        ctx.quadraticCurveTo(ex, by - 10, ex + 13, by - 3);
      }
    } else if (expression === 'smirk') {
      if (side < 0) {
        ctx.moveTo(ex - 13, by + 2);
        ctx.lineTo(ex + 13, by + 2);
      } else {
        ctx.moveTo(ex - 13, by);
        ctx.quadraticCurveTo(ex, by - 8, ex + 13, by - 2);
      }
    } else if (expression === 'thinking') {
      ctx.moveTo(ex - 12, by - (side > 0 ? 5 : 0));
      ctx.quadraticCurveTo(ex, by - 7, ex + 12, by - (side > 0 ? 2 : 0));
    } else {
      ctx.moveTo(ex - 12, by);
      ctx.quadraticCurveTo(ex, by - 6, ex + 12, by);
    }
    ctx.stroke();
    ctx.restore();
  });

  // Sleek gold-rimmed glasses for Prof. Miller
  if (profile.hasGlasses) {
    [-eyeSpread, eyeSpread].forEach((gx) => {
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, gx - 21, eyeY - 14, 42, 28, 9),
        'rgba(235, 245, 250, 0.18)',
        undefined,
        3.2,
        '#C29B56'
      );
    });
    setupRoundStroke(ctx, 3.2, '#C29B56');
    ctx.beginPath();
    ctx.moveTo(-13, eyeY - 2);
    ctx.lineTo(13, eyeY - 2);
    ctx.stroke();
  }
}

/**
 * Draws clean animated lip-sync mouth or expression-specific closed mouth.
 */
function drawMouth(
  ctx: CanvasRenderingContext2D,
  expression: ExpressionId,
  isTalking: boolean,
  time: number
) {
  const my = -632;

  if (isTalking) {
    const open = Math.max(0.2, Math.abs(Math.sin(time * 16.5)));
    const mw = 11 + open * 7;
    const mh = 4.5 + open * 10;

    fillClipStroke(
      ctx,
      (c) => {
        c.beginPath();
        c.moveTo(-mw, my - 2);
        c.quadraticCurveTo(0, my - 1, mw, my - 2);
        c.quadraticCurveTo(mw * 0.9, my + mh, 0, my + mh + 2);
        c.quadraticCurveTo(-mw * 0.9, my + mh, -mw, my - 2);
        c.closePath();
      },
      '#B54B4C',
      (c) => {
        c.fillStyle = '#FFFFFF';
        c.fillRect(-mw, my - 4, mw * 2, 5);
        c.fillStyle = '#EE8F8D';
        singleEllipsePath(c, 0, my + mh + 1, mw * 0.6, mh * 0.5, 0);
        c.fill();
      },
      3.4,
      INK
    );
    return;
  }

  ctx.save();
  setupRoundStroke(ctx, 3.8, INK);
  if (expression === 'happy') {
    ctx.beginPath();
    ctx.moveTo(-14, my - 2);
    ctx.quadraticCurveTo(0, my + 10, 14, my - 2);
    ctx.stroke();
  } else if (expression === 'sad') {
    ctx.beginPath();
    ctx.moveTo(-14, my + 6);
    ctx.quadraticCurveTo(0, my - 4, 14, my + 6);
    ctx.stroke();
  } else if (expression === 'shocked') {
    fillClipStroke(
      ctx,
      (c) => singleEllipsePath(c, 0, my + 3, 9, 12, 0),
      '#B54B4C',
      (c) => {
        c.fillStyle = '#EE8F8D';
        singleEllipsePath(c, 0, my + 10, 6.5, 5, 0);
        c.fill();
      },
      3.4,
      INK
    );
  } else if (expression === 'smirk') {
    ctx.beginPath();
    ctx.moveTo(-11, my + 3);
    ctx.quadraticCurveTo(4, my + 5, 15, my - 4);
    ctx.stroke();
  } else if (expression === 'annoyed') {
    ctx.beginPath();
    ctx.moveTo(-13, my + 3);
    ctx.quadraticCurveTo(0, my - 1, 13, my + 4);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-11, my + 1);
    ctx.lineTo(11, my + 1);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws layered Webtoon front bangs & face-framing hair locks with soft highlight sheen.
 */
function drawHairFront(
  ctx: CanvasRenderingContext2D,
  profile: CharacterProfile
) {
  const hair = profile.hair;
  const hairDark = shadeColor(hair, -26);

  if (profile.gender === 'female') {
    fillClipStroke(
      ctx,
      (c) => {
        c.beginPath();
        c.moveTo(-92, -688);
        c.bezierCurveTo(-96, -792, -52, -808, 0, -808);
        c.bezierCurveTo(52, -808, 96, -792, 92, -688);
        c.quadraticCurveTo(88, -640, 76, -636);
        c.quadraticCurveTo(72, -682, 62, -714);
        c.quadraticCurveTo(28, -714, 4, -748);
        c.quadraticCurveTo(-22, -716, -62, -714);
        c.quadraticCurveTo(-72, -682, -76, -636);
        c.quadraticCurveTo(-88, -640, -92, -688);
        c.closePath();
      },
      hair,
      (c) => {
        c.fillStyle = profile.hairHighlight;
        c.globalAlpha = 0.72;
        singleEllipsePath(c, -26, -768, 32, 11, -0.22);
        c.fill();
        singleEllipsePath(c, 36, -766, 22, 9, 0.2);
        c.fill();
        c.globalAlpha = 1;

        c.fillStyle = hairDark;
        c.globalAlpha = 0.42;
        c.fillRect(-100, -728, 200, 18);
        c.globalAlpha = 1;
      },
      W_MAIN,
      INK
    );

    if (profile.hasHairClip) {
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, 38, -742, 32, 10, 5),
        '#E59BB0',
        undefined,
        2.8,
        INK
      );
    }
  } else {
    fillClipStroke(
      ctx,
      (c) => {
        c.beginPath();
        c.moveTo(-88, -696);
        c.bezierCurveTo(-92, -796, -48, -814, 0, -814);
        c.bezierCurveTo(48, -814, 92, -796, 88, -696);
        c.quadraticCurveTo(80, -686, 74, -700);
        c.quadraticCurveTo(70, -728, 58, -734);
        c.quadraticCurveTo(26, -722, 10, -744);
        c.quadraticCurveTo(-18, -720, -58, -734);
        c.quadraticCurveTo(-70, -728, -74, -700);
        c.quadraticCurveTo(-80, -686, -88, -696);
        c.closePath();
      },
      hair,
      (c) => {
        c.fillStyle = profile.hairHighlight;
        singleEllipsePath(c, -20, -772, 32, 11, -0.18);
        c.fill();
        if (profile.hasSilverStreak) {
          c.fillStyle = '#CFCBC6';
          singleEllipsePath(c, -70, -726, 16, 24, -0.2);
          c.fill();
          singleEllipsePath(c, 70, -726, 16, 24, 0.2);
          c.fill();
        }
      },
      W_MAIN,
      INK
    );
  }
}

/**
 * Draws the graduation mortarboard cap with swinging gold tassel.
 */
function drawGradCap(ctx: CanvasRenderingContext2D, time: number) {
  const swing = Math.sin(time * 3.2) * 7;
  fillClipStroke(
    ctx,
    (c) => {
      c.beginPath();
      c.moveTo(0, -848);
      c.lineTo(106, -804);
      c.lineTo(0, -764);
      c.lineTo(-106, -804);
      c.closePath();
    },
    '#323340',
    (c) => {
      c.fillStyle = '#4B4E61';
      c.fillRect(-115, -855, 115, 100);
    },
    W_MAIN,
    INK
  );
  ctx.save();
  setupRoundStroke(ctx, 5, '#EBC467');
  ctx.beginPath();
  ctx.moveTo(0, -806);
  ctx.lineTo(82, -786);
  ctx.quadraticCurveTo(88 + swing * 0.5, -752, 86 + swing, -720);
  ctx.stroke();
  ctx.restore();
  fillClipStroke(
    ctx,
    (c) => singleEllipsePath(c, 86 + swing, -714, 7.5, 10.5, 0),
    '#EBC467',
    undefined,
    2.6,
    INK
  );
}

/**
 * Draws sleek Webtoon emotion accents ("!", "?", anger mark, sparkle).
 */
function drawExpressionAccent(
  ctx: CanvasRenderingContext2D,
  expression: ExpressionId,
  time: number
) {
  const pulse = 0.92 + 0.12 * Math.sin(time * 5.2);

  if (expression === 'shocked') {
    ctx.save();
    ctx.translate(106, -772);
    ctx.rotate(0.18);
    ctx.scale(pulse, pulse);
    fillClipStroke(
      ctx,
      (c) => roundedRectPath(c, -15, -42, 30, 56, 13),
      '#D97D6E',
      undefined,
      3.8,
      INK
    );
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, -14);
    ctx.restore();
  } else if (expression === 'thinking') {
    ctx.save();
    ctx.translate(110, -772 + Math.sin(time * 3) * 5);
    fillClipStroke(
      ctx,
      (c) => singleEllipsePath(c, 0, 0, 23, 23, 0),
      '#FFF9EC',
      undefined,
      3.8,
      INK
    );
    ctx.fillStyle = '#D97D6E';
    ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  } else if (expression === 'annoyed') {
    ctx.save();
    ctx.translate(82, -764);
    ctx.scale(pulse, pulse);
    setupRoundStroke(ctx, 5.2, '#D9534F');
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.quadraticCurveTo(-3, -3, -5, -14);
    ctx.moveTo(14, -5);
    ctx.quadraticCurveTo(3, -3, 5, -14);
    ctx.moveTo(-14, 5);
    ctx.quadraticCurveTo(-3, 3, -5, 14);
    ctx.moveTo(14, 5);
    ctx.quadraticCurveTo(3, 3, 5, 14);
    ctx.stroke();
    ctx.restore();
  } else if (expression === 'smirk') {
    drawFourPointStar(ctx, 102, -722, 16 * pulse, 4.2 * pulse, '#FFFDF5', '#E8B85F', 2.4);
  }
}

/**
 * Renders the Modern Semi-Stylized Webtoon / Anime-Lite character with
 * fully independent, articulated Head, Arms (Shoulder + Elbow), and Legs (Hip + Knee + Shoe)!
 */
export function renderCharacter(ctx: CanvasRenderingContext2D, opts: CharacterRenderOptions) {
  const { slot, canvasX, baseY, time, isTalking, isBlinking, headOnly } = opts;

  if (slot.characterId === 'custom' && slot.customImageUrl) {
    const img = getCustomImage(slot.customImageUrl);
    if (img) {
      ctx.save();
      ctx.translate(canvasX, baseY + slot.yOffset);
      const bob = headOnly ? 0 : Math.sin(time * 2.6) * 4;
      ctx.translate(0, bob);
      ctx.scale((slot.flipX ? -1 : 1) * slot.scale, slot.scale);
      const targetH = headOnly ? 220 : 820;
      const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const targetW = targetH * ratio;
      ctx.drawImage(img, -targetW / 2, -targetH, targetW, targetH);
      ctx.restore();
      return;
    }
  }

  const profileKey = slot.characterId === 'custom' ? 'lara' : slot.characterId;
  const profile = CHARACTER_PROFILES[profileKey];
  const palette = getOutfitPalette(profile, slot.outfit);

  ctx.save();
  ctx.translate(canvasX, baseY + slot.yOffset);

  if (headOnly) {
    ctx.scale(slot.scale, slot.scale);
    ctx.translate(0, 700);
    drawHairBack(ctx, profile, slot.outfit, 0);
    drawHeadBase(ctx, profile, slot.skinConditions);
    drawFacialOverlays(ctx, slot.skinConditions, slot.facialOverlay);
    drawEyesAndBrows(ctx, profile, slot.expression, false, 0);
    drawMouth(ctx, slot.expression, false, 0);
    drawHairFront(ctx, profile);
    if (slot.outfit === 'grad_gown') drawGradCap(ctx, 0);
    ctx.restore();
    return;
  }

  const rig = resolveRigAngles(slot, time, isTalking);
  const isSeated = slot.posture === 'seated';

  // Grounded soft contact shadow
  if (!isSeated) {
    ctx.save();
    ctx.fillStyle = 'rgba(61, 40, 30, 0.12)';
    const shadowW = rig.isWalking ? 106 : 114;
    singleEllipsePath(ctx, rig.walkSway * 0.6, -14, shadowW * slot.scale, 17 * slot.scale, 0);
    ctx.fill();
    ctx.restore();
  }

  const talkBounce = isTalking ? Math.abs(Math.sin(time * 13.5)) * 5 : 0;
  ctx.scale((slot.flipX ? -1 : 1) * slot.scale, slot.scale);

  // Soft golden aura for glass-skin glow
  if (slot.skinConditions.includes('glass_glow')) {
    ctx.save();
    const glow = ctx.createRadialGradient(0, -680, 30, 0, -680, 210);
    glow.addColorStop(0, 'rgba(255, 244, 210, 0.62)');
    glow.addColorStop(1, 'rgba(255, 244, 210, 0)');
    ctx.fillStyle = glow;
    singleEllipsePath(ctx, 0, -680, 210, 210, 0);
    ctx.fill();
    ctx.restore();
  }

  // Whole body subtle bob on idle/walk/talk
  ctx.save();
  ctx.translate(rig.walkSway, rig.idleBob - talkBounce - rig.walkBob + (isSeated ? 58 : 0));

  // 1. Clean front-view Left & Right Legs (Stand, Sit Down, or simple Walk step)
  drawSimpleLeg(ctx, {
    side: 'left',
    isSeated,
    stepLift: rig.leftStepLift,
    palette,
    profile,
  });

  drawSimpleLeg(ctx, {
    side: 'right',
    isSeated,
    stepLift: rig.rightStepLift,
    palette,
    profile,
  });

  // Back hair flows behind torso & shoulders when long
  const backHairBehindTorso =
    slot.outfit !== 'messy_hoodie' &&
    (profile.hairStyle === 'lara_long' || profile.hairStyle === 'maya_wavy');
  if (backHairBehindTorso) {
    drawHairBack(ctx, profile, slot.outfit, time);
  }

  // 2. Torso Base Layer
  drawTorso(ctx, profile, palette, slot.skinConditions);

  // 3. Neck Layer
  fillClipStroke(
    ctx,
    (c) => roundedRectPath(c, -18, -616, 36, 48, 10),
    profile.skin,
    (c) => {
      c.fillStyle = profile.skinShadow;
      c.fillRect(-20, -618, 40, 22);
    },
    W_MAIN - 0.8,
    INK
  );

  // 4. Articulated Left & Right Arms (Shoulder -> Elbow -> Hand + Prop!)
  drawArticulatedArm(ctx, {
    side: 'left',
    shoulderX: palette.mode === 'hoodie' ? -72 : -66,
    shoulderY: -560,
    shoulderDeg: rig.leftShoulder,
    elbowDeg: rig.leftElbow,
    profile,
    palette,
    propId: slot.leftHandProp,
    flipX: slot.flipX,
  });

  drawArticulatedArm(ctx, {
    side: 'right',
    shoulderX: palette.mode === 'hoodie' ? 72 : 66,
    shoulderY: -560,
    shoulderDeg: rig.rightShoulder,
    elbowDeg: rig.rightElbow,
    profile,
    palette,
    propId: slot.rightHandProp,
    flipX: slot.flipX,
  });

  // 5. Independent Articulated Head Layer (Head Tilt Slider + expression/idle tilt!)
  const manualTiltRad = ((slot.headTilt ?? 0) * Math.PI) / 180;
  const exprTiltRad =
    slot.expression === 'smirk'
      ? 0.04
      : slot.expression === 'suspicious'
      ? -0.045
      : slot.expression === 'thinking'
      ? 0.045 * Math.sin(time * 1.4)
      : 0;
  const liveTiltRad =
    manualTiltRad +
    exprTiltRad +
    Math.sin(time * 2.0 + slot.x * 3) * 0.018 +
    (isTalking ? Math.sin(time * 6.8) * 0.024 : 0);

  ctx.save();
  ctx.translate(0, -604);
  ctx.rotate(liveTiltRad);
  ctx.translate(0, 604);

  if (!backHairBehindTorso) {
    drawHairBack(ctx, profile, slot.outfit, time);
  }
  drawHeadBase(ctx, profile, slot.skinConditions);
  drawFacialOverlays(ctx, slot.skinConditions, slot.facialOverlay);
  drawEyesAndBrows(ctx, profile, slot.expression, isBlinking, time);
  drawMouth(ctx, slot.expression, isTalking, time);
  drawHairFront(ctx, profile);
  if (slot.outfit === 'grad_gown') {
    drawGradCap(ctx, time);
  }

  if (slot.skinConditions.includes('glass_glow') || slot.facialOverlay === 'sparkling_clean') {
    const pulse = 0.78 + 0.22 * Math.sin(time * 4.8);
    drawFourPointStar(ctx, -104, -746, 18 * pulse, 4.6 * pulse, '#FFFDF5', '#E8B85F', 2.4);
    drawFourPointStar(ctx, 108, -692, 15 * pulse, 3.8 * pulse, '#FFFDF5', '#D97D6E', 2.2);
  }

  ctx.save();
  if (slot.flipX) ctx.scale(-1, 1);
  drawExpressionAccent(ctx, slot.expression, time);
  ctx.restore();

  ctx.restore(); // end head group
  ctx.restore(); // end body bob group
  ctx.restore(); // end root transform
}

/**
 * Renders a circular Webtoon portrait for the VS / = Comparison Card.
 */
export function renderCharacterPortrait(
  ctx: CanvasRenderingContext2D,
  characterId: CharacterId,
  outfit: OutfitId,
  expression: ExpressionId,
  cx: number,
  cy: number,
  radius: number,
  bgColor = '#FAF7F2'
) {
  ctx.save();
  singleEllipsePath(ctx, cx, cy, radius, radius, 0);
  ctx.fillStyle = bgColor;
  ctx.fill();

  ctx.save();
  singleEllipsePath(ctx, cx, cy, radius, radius, 0);
  ctx.clip();

  const tempSlot: CharacterSlot = {
    id: 'portrait',
    characterId,
    x: 0.5,
    yOffset: 0,
    scale: radius / 98,
    flipX: false,
    posture: 'standing',
    outfit,
    expression,
    skinConditions: outfit === 'glowup_dress' ? ['glass_glow'] : [],
    facialOverlay: 'none',
    headTilt: 0,
    posePreset: 'neutral',
    useManualArmFK: false,
    arms: { ...POSE_PRESETS.neutral.arms },
    leftHandProp: 'none',
    rightHandProp: 'none',
    isSpeaker: false,
  };

  renderCharacter(ctx, {
    slot: tempSlot,
    canvasX: cx,
    baseY: cy + radius * 0.04,
    time: 0,
    isTalking: false,
    isBlinking: false,
    headOnly: true,
  });

  ctx.restore();

  singleEllipsePath(ctx, cx, cy, radius, radius, 0);
  setupRoundStroke(ctx, 4.8, INK);
  ctx.stroke();
  ctx.restore();
}
