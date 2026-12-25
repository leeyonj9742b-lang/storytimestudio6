import type { PropId } from '../types/studio';
import { OUTLINE_COLOR } from '../data/presets';
import { fillClipStroke, roundedRectPath, setupRoundStroke, singleEllipsePath } from './drawUtils';

/**
 * Draws any of the 20 flat-vector props centered around (0, 0).
 * Strict clip-before-stroke on every shape, round caps/joins, zero stray lines.
 */
export function drawProp(
  ctx: CanvasRenderingContext2D,
  prop: PropId,
  x: number,
  y: number,
  scale = 1,
  rotation = 0
) {
  if (prop === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(scale, scale);

  const sw = 5.5;

  switch (prop) {
    case 'cleanser_bottle': {
      // Pump neck
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -10, -68, 20, 22, 5),
        '#FAF7F2',
        (c) => {
          c.fillStyle = '#E6DFD5';
          c.fillRect(0, -68, 12, 22);
        },
        sw
      );
      // Pump spout
      fillClipStroke(
        ctx,
        (c) => {
          c.beginPath();
          c.moveTo(-16, -78);
          c.lineTo(28, -78);
          c.quadraticCurveTo(32, -78, 32, -72);
          c.lineTo(32, -66);
          c.lineTo(-16, -66);
          c.closePath();
        },
        '#FFFFFF',
        undefined,
        sw
      );
      // Bottle body
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -28, -48, 56, 98, 18),
        '#E8F2EC',
        (c) => {
          c.fillStyle = '#CFE3D7';
          c.fillRect(6, -48, 26, 98);
          c.fillStyle = '#7FA38D';
          c.fillRect(-28, -14, 56, 38);
          c.fillStyle = '#FFFFFF';
          c.fillRect(-18, -36, 8, 16);
          c.fillRect(-18, 30, 12, 8);
        },
        sw
      );
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WASH', 0, 10);
      break;
    }

    case 'cream_jar': {
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -34, -18, 68, 48, 16),
        '#FBF6F0',
        (c) => {
          c.fillStyle = '#E9DED1';
          c.fillRect(8, -18, 28, 48);
          c.fillStyle = '#F2C6BD';
          c.fillRect(-34, 4, 68, 14);
        },
        sw
      );
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -32, -38, 64, 24, 10),
        '#D97D6E',
        (c) => {
          c.fillStyle = '#F0A295';
          c.fillRect(-24, -34, 18, 6);
          c.fillStyle = '#C16556';
          c.fillRect(10, -38, 24, 24);
        },
        sw
      );
      break;
    }

    case 'serum_dropper': {
      // Bulb
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -11, -76, 22, 30, 11),
        '#3D281E',
        (c) => {
          c.fillStyle = '#6A4D3E';
          c.fillRect(-7, -70, 5, 16);
        },
        sw
      );
      // Collar
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -17, -49, 34, 15, 5),
        '#F6F1EA',
        (c) => {
          c.fillStyle = '#DFD5C8';
          c.fillRect(2, -49, 16, 15);
        },
        sw
      );
      // Amber glass bottle
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -24, -36, 48, 76, 14),
        '#E8B85F',
        (c) => {
          c.fillStyle = '#C9953C';
          c.fillRect(5, -36, 20, 76);
          c.fillStyle = '#FFFDF9';
          c.fillRect(-24, -12, 48, 30);
          c.fillStyle = '#FFE4A3';
          c.fillRect(-16, -28, 7, 12);
        },
        sw
      );
      ctx.fillStyle = '#D97D6E';
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GLOW', 0, 7);
      break;
    }

    case 'hairbrush': {
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -9, 10, 18, 56, 9),
        '#D97D6E',
        (c) => {
          c.fillStyle = '#B86254';
          c.fillRect(1, 10, 10, 56);
        },
        sw
      );
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, 0, -24, 28, 42, 0),
        '#D97D6E',
        (c) => {
          c.fillStyle = '#B86254';
          c.fillRect(12, -68, 22, 90);
        },
        sw
      );
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, 0, -24, 20, 32, 0),
        '#4E3B33',
        (c) => {
          c.fillStyle = '#F7EFE6';
          for (let row = -42; row <= -6; row += 12) {
            for (let col = -10; col <= 10; col += 10) {
              singleEllipsePath(c, col, row, 2.5, 2.5, 0);
              c.fill();
            }
          }
        },
        3.5
      );
      break;
    }

    case 'notebook_pen': {
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -46, -32, 92, 68, 9),
        '#7FA38D',
        (c) => {
          c.fillStyle = '#688B76';
          c.fillRect(-4, -32, 8, 68);
        },
        sw
      );
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -39, -26, 36, 56, 4),
        '#FFFDF9',
        (c) => {
          c.strokeStyle = '#DFD6CA';
          c.lineWidth = 2.5;
          for (let ly = -14; ly <= 20; ly += 10) {
            c.beginPath();
            c.moveTo(-33, ly);
            c.lineTo(-9, ly);
            c.stroke();
          }
        },
        3.5
      );
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, 3, -26, 36, 56, 4),
        '#FFFDF9',
        (c) => {
          c.strokeStyle = '#DFD6CA';
          c.lineWidth = 2.5;
          for (let ly = -14; ly <= 20; ly += 10) {
            c.beginPath();
            c.moveTo(9, ly);
            c.lineTo(33, ly);
            c.stroke();
          }
        },
        3.5
      );
      // Pen resting diagonally
      ctx.save();
      ctx.rotate(0.45);
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, 16, -36, 10, 62, 5),
        '#D97D6E',
        (c) => {
          c.fillStyle = '#F7EFE6';
          c.fillRect(16, 16, 10, 12);
        },
        3.5
      );
      ctx.restore();
      break;
    }

    case 'textbooks': {
      // Bottom book
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -52, 8, 104, 26, 6),
        '#7FA38D',
        (c) => {
          c.fillStyle = '#FAF7F2';
          c.fillRect(-44, 14, 92, 14);
        },
        sw
      );
      // Middle book
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -46, -16, 94, 24, 6),
        '#D97D6E',
        (c) => {
          c.fillStyle = '#FAF7F2';
          c.fillRect(-38, -10, 82, 12);
        },
        sw
      );
      // Top book
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -40, -38, 84, 22, 6),
        '#E8B85F',
        (c) => {
          c.fillStyle = '#FAF7F2';
          c.fillRect(-32, -32, 72, 10);
        },
        sw
      );
      break;
    }

    case 'laptop': {
      // Screen lid
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -56, -42, 112, 72, 10),
        '#C7BFB4',
        (c) => {
          c.fillStyle = '#9F968A';
          c.fillRect(18, -42, 42, 72);
        },
        sw
      );
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -47, -33, 94, 54, 5),
        '#FAF7F2',
        (c) => {
          c.fillStyle = '#7FA38D';
          c.fillRect(-47, -33, 94, 12);
          c.fillStyle = '#D97D6E';
          c.fillRect(-38, -12, 42, 8);
          c.fillStyle = '#E6DFD5';
          c.fillRect(-38, 0, 72, 6);
          c.fillRect(-38, 10, 56, 6);
        },
        3
      );
      // Base
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -66, 26, 132, 16, 7),
        '#DDD5CA',
        (c) => {
          c.fillStyle = '#B5ABA0';
          c.fillRect(-16, 26, 32, 6);
        },
        sw
      );
      break;
    }

    case 'usb_drive': {
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -12, -40, 24, 24, 4),
        '#D9D4CE',
        (c) => {
          c.fillStyle = '#8F8982';
          c.fillRect(-7, -34, 5, 8);
          c.fillRect(2, -34, 5, 8);
        },
        sw
      );
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -18, -18, 36, 56, 10),
        '#D97D6E',
        (c) => {
          c.fillStyle = '#BA5F51';
          c.fillRect(4, -18, 16, 56);
          c.fillStyle = '#FAF7F2';
          c.fillRect(-10, -4, 20, 6);
        },
        sw
      );
      break;
    }

    case 'exam_paper': {
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -36, -48, 72, 96, 6),
        '#FFFDF9',
        (c) => {
          c.fillStyle = '#E6DFD5';
          for (let ly = -12; ly <= 32; ly += 12) {
            c.fillRect(-26, ly, 52, 4);
          }
          c.fillStyle = '#F7ECE9';
          c.fillRect(-36, -48, 72, 28);
        },
        sw
      );
      ctx.fillStyle = '#C94B40';
      ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('A+', 0, -24);
      break;
    }

    case 'campus_id': {
      // Lanyard loop
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-14, -22);
      ctx.lineTo(0, -56);
      ctx.lineTo(14, -22);
      setupRoundStroke(ctx, 5, '#7FA38D');
      ctx.stroke();
      ctx.restore();
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -36, -24, 72, 50, 9),
        '#FFFDF9',
        (c) => {
          c.fillStyle = '#7FA38D';
          c.fillRect(-36, -24, 72, 14);
          c.fillStyle = '#EED7C8';
          c.fillRect(-28, -4, 22, 24);
          c.fillStyle = '#D5CBBF';
          c.fillRect(0, 0, 28, 5);
          c.fillRect(0, 10, 22, 5);
        },
        sw
      );
      break;
    }

    case 'smartphone': {
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -23, -44, 46, 88, 11),
        '#3D281E',
        (c) => {
          c.fillStyle = '#F9ECE7';
          c.fillRect(-17, -34, 34, 66);
          c.fillStyle = '#D97D6E';
          c.fillRect(-12, -24, 24, 16);
          c.fillStyle = '#E8E0D6';
          c.fillRect(-12, -2, 24, 10);
          c.fillRect(-12, 12, 18, 10);
        },
        sw
      );
      break;
    }

    case 'iced_coffee': {
      // Straw
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -3, -72, 8, 38, 4),
        '#7FA38D',
        undefined,
        4
      );
      // Cup body
      fillClipStroke(
        ctx,
        (c) => {
          c.beginPath();
          c.moveTo(-26, -34);
          c.lineTo(26, -34);
          c.lineTo(19, 36);
          c.quadraticCurveTo(0, 42, -19, 36);
          c.closePath();
        },
        '#B8835B',
        (c) => {
          // Milk swirl
          c.fillStyle = '#EFE0CE';
          c.fillRect(-28, -34, 56, 28);
          // Ice cubes
          c.fillStyle = 'rgba(255,255,255,0.68)';
          roundedRectPath(c, -16, -24, 14, 14, 3);
          c.fill();
          roundedRectPath(c, 2, -20, 14, 14, 3);
          c.fill();
          roundedRectPath(c, -8, -6, 13, 13, 3);
          c.fill();
          // Sleeve
          c.fillStyle = '#E6D6C3';
          c.fillRect(-26, 2, 52, 20);
        },
        sw
      );
      // Dome lid
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -30, -44, 60, 14, 7),
        '#FFFFFF',
        (c) => {
          c.fillStyle = '#EAE3D9';
          c.fillRect(6, -44, 24, 14);
        },
        sw
      );
      break;
    }

    case 'spilled_coffee': {
      // Puddle
      fillClipStroke(
        ctx,
        (c) => {
          c.beginPath();
          c.moveTo(-10, 8);
          c.bezierCurveTo(22, -4, 62, 4, 68, 22);
          c.bezierCurveTo(72, 38, 34, 44, 8, 36);
          c.bezierCurveTo(-18, 42, -42, 34, -36, 20);
          c.closePath();
        },
        '#9B6540',
        (c) => {
          c.fillStyle = '#C4926C';
          singleEllipsePath(c, 22, 16, 14, 5, -0.1);
          c.fill();
        },
        4
      );
      // Tipped cup
      ctx.save();
      ctx.translate(-22, 4);
      ctx.rotate(-1.25);
      fillClipStroke(
        ctx,
        (c) => {
          c.beginPath();
          c.moveTo(-20, -28);
          c.lineTo(20, -28);
          c.lineTo(15, 28);
          c.lineTo(-15, 28);
          c.closePath();
        },
        '#FAF4EC',
        (c) => {
          c.fillStyle = '#D9C5B2';
          c.fillRect(-20, -4, 40, 16);
        },
        sw
      );
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -23, -34, 46, 10, 5),
        '#D97D6E',
        undefined,
        4
      );
      ctx.restore();
      break;
    }

    case 'tissue_box': {
      // Tissue sheet
      fillClipStroke(
        ctx,
        (c) => {
          c.beginPath();
          c.moveTo(-18, -14);
          c.lineTo(-26, -42);
          c.quadraticCurveTo(0, -52, 24, -40);
          c.lineTo(18, -14);
          c.closePath();
        },
        '#FFFFFF',
        (c) => {
          c.fillStyle = '#EFE9E1';
          c.fillRect(2, -52, 24, 38);
        },
        4
      );
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -38, -18, 76, 46, 10),
        '#9FC0AC',
        (c) => {
          c.fillStyle = '#7FA38D';
          c.fillRect(10, -18, 28, 46);
          c.fillStyle = '#D97D6E';
          c.fillRect(-38, 12, 76, 8);
        },
        sw
      );
      break;
    }

    case 'gift_bag': {
      // Bouquet tops peeking out
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, -16, -42, 16, 16, 0),
        '#F0A8A0',
        undefined,
        4
      );
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, 16, -40, 15, 15, 0),
        '#E8B85F',
        undefined,
        4
      );
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, 0, -50, 17, 17, 0),
        '#D97D6E',
        undefined,
        4
      );
      // Bag body
      fillClipStroke(
        ctx,
        (c) => {
          c.beginPath();
          c.moveTo(-30, -28);
          c.lineTo(30, -28);
          c.lineTo(36, 42);
          c.lineTo(-36, 42);
          c.closePath();
        },
        '#FFF3EE',
        (c) => {
          c.fillStyle = '#EED4CB';
          c.fillRect(8, -28, 30, 72);
          c.fillStyle = '#D97D6E';
          c.fillRect(-36, 14, 72, 10);
        },
        sw
      );
      // Handles
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, -28, 15, Math.PI, 0);
      setupRoundStroke(ctx, 4.5, OUTLINE_COLOR);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'secret_note': {
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -38, -24, 76, 52, 8),
        '#FFF8EC',
        (c) => {
          c.strokeStyle = '#DFD1BC';
          c.lineWidth = 3.5;
          c.beginPath();
          c.moveTo(-38, -22);
          c.lineTo(0, 6);
          c.lineTo(38, -22);
          c.stroke();
        },
        sw
      );
      // Heart seal
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, 0, 5, 11, 11, 0),
        '#D97D6E',
        undefined,
        3.5
      );
      break;
    }

    case 'diploma': {
      ctx.save();
      ctx.rotate(-0.35);
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -48, -14, 96, 28, 12),
        '#FFFDF9',
        (c) => {
          c.fillStyle = '#EAE0D2';
          c.fillRect(-48, 2, 96, 12);
          c.fillStyle = '#D97D6E';
          c.fillRect(-10, -14, 20, 28);
        },
        sw
      );
      // Ribbon bow loops (separate paths)
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, -14, -18, 10, 7, -0.45),
        '#D97D6E',
        undefined,
        3.5
      );
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, 14, -18, 10, 7, 0.45),
        '#D97D6E',
        undefined,
        3.5
      );
      ctx.restore();
      break;
    }

    case 'grad_cap': {
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -26, -6, 52, 26, 8),
        '#2E2D34',
        (c) => {
          c.fillStyle = '#474550';
          c.fillRect(-20, -2, 16, 18);
        },
        sw
      );
      fillClipStroke(
        ctx,
        (c) => {
          c.beginPath();
          c.moveTo(0, -34);
          c.lineTo(52, -12);
          c.lineTo(0, 8);
          c.lineTo(-52, -12);
          c.closePath();
        },
        '#383640',
        (c) => {
          c.fillStyle = '#53515E';
          c.fillRect(-54, -36, 54, 46);
        },
        sw
      );
      // Tassel
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(36, -4);
      ctx.lineTo(38, 22);
      setupRoundStroke(ctx, 4.5, '#E8B85F');
      ctx.stroke();
      ctx.restore();
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, 38, 24, 6, 9, 0),
        '#E8B85F',
        undefined,
        3
      );
      break;
    }

    case 'polaroid_camera': {
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -40, -28, 80, 58, 14),
        '#FAF4EC',
        (c) => {
          c.fillStyle = '#D97D6E';
          c.fillRect(-40, 2, 80, 10);
          c.fillStyle = '#7FA38D';
          c.fillRect(-40, 12, 80, 6);
          c.fillStyle = '#E8B85F';
          c.fillRect(-40, 18, 80, 5);
        },
        sw
      );
      // Flash
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, -28, -20, 18, 12, 4),
        '#FFFDF9',
        undefined,
        3.5
      );
      // Lens
      fillClipStroke(
        ctx,
        (c) => singleEllipsePath(c, 4, 2, 20, 20, 0),
        '#3D281E',
        (c) => {
          c.fillStyle = '#6A8296';
          singleEllipsePath(c, 4, 2, 12, 12, 0);
          c.fill();
          c.fillStyle = '#FFFFFF';
          singleEllipsePath(c, -2, -4, 4, 4, 0);
          c.fill();
        },
        4
      );
      break;
    }
  }

  ctx.restore();
}
