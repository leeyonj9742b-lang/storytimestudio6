import type { BackgroundId, PropId, TableMode } from '../types/studio';
import { OUTLINE_COLOR, STAGE_HEIGHT, STAGE_WIDTH } from '../data/presets';
import { fillClipStroke, roundedRectPath, setupRoundStroke, singleEllipsePath } from './drawUtils';
import { drawProp } from './propsRenderer';

export function shouldShowTable(background: BackgroundId, mode: TableMode): boolean {
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return background === 'vanity_table' || background === 'campus_cafe' || background === 'lecture_hall';
}

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  background: BackgroundId,
  time: number
) {
  ctx.save();
  const W = STAGE_WIDTH;
  const H = STAGE_HEIGHT;

  switch (background) {
    case 'cozy_bedroom': {
      // Soft cream wall
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#FDF5EC');
      g.addColorStop(0.66, '#F4E5D5');
      g.addColorStop(1, '#E2CBB5');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Floor
      ctx.fillStyle = '#CFA98A';
      ctx.fillRect(0, 1290, W, H - 1290);
      ctx.fillStyle = '#B89070';
      ctx.fillRect(0, 1280, W, 20);

      // Window with clouds (separate beginPath per cloud)
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, 590, 320, 360, 420, 26),
        '#CFE6F2',
        (c) => {
          c.fillStyle = '#FDE9B6';
          singleEllipsePath(c, 845, 420, 54, 54, 0);
          c.fill();
          // Cloud 1
          c.fillStyle = '#FFFFFF';
          singleEllipsePath(c, 675, 510, 54, 24, 0);
          c.fill();
          singleEllipsePath(c, 710, 492, 36, 26, 0);
          c.fill();
          // Cloud 2
          singleEllipsePath(c, 835, 590, 48, 22, 0);
          c.fill();
          singleEllipsePath(c, 810, 574, 30, 20, 0);
          c.fill();
        },
        7,
        '#9A7D65'
      );
      // Window mullions
      ctx.save();
      setupRoundStroke(ctx, 10, '#FFFFFF');
      ctx.beginPath();
      ctx.moveTo(770, 324);
      ctx.lineTo(770, 736);
      ctx.moveTo(594, 530);
      ctx.lineTo(946, 530);
      ctx.stroke();
      ctx.restore();

      // Framed pastel art poster
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, 130, 390, 270, 320, 18),
        '#FFFFFF',
        (c) => {
          c.fillStyle = '#F2DDD6';
          c.fillRect(156, 416, 218, 268);
          c.fillStyle = '#D97D6E';
          singleEllipsePath(c, 265, 520, 54, 54, 0);
          c.fill();
          c.fillStyle = '#7FA38D';
          singleEllipsePath(c, 225, 618, 92, 62, 0);
          c.fill();
        },
        6,
        '#B89C84'
      );

      // Cozy bed headboard in lower background
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, 60, 1040, 960, 260, 42),
        '#E8C6BE',
        (c) => {
          c.fillStyle = '#D97D6E';
          c.fillRect(60, 1180, 960, 140);
          c.fillStyle = '#FFFFFF';
          roundedRectPath(c, 120, 1090, 240, 105, 36);
          c.fill();
          roundedRectPath(c, 400, 1095, 240, 100, 36);
          c.fill();
        },
        6,
        '#B58A7E'
      );
      break;
    }

    case 'vanity_table': {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#FDF1EE');
      g.addColorStop(0.7, '#F5DFD9');
      g.addColorStop(1, '#E8CBC2');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Subtle vertical wallpaper stripes
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      for (let sx = 40; sx < W; sx += 96) {
        ctx.fillRect(sx, 0, 28, H);
      }

      // Large illuminated vanity mirror
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, 190, 290, 700, 820, 180),
        '#EBF3F7',
        (c) => {
          c.fillStyle = 'rgba(255,255,255,0.58)';
          c.beginPath();
          c.moveTo(220, 290);
          c.lineTo(440, 290);
          c.lineTo(220, 820);
          c.closePath();
          c.fill();
          c.beginPath();
          c.moveTo(500, 290);
          c.lineTo(590, 290);
          c.lineTo(290, 1110);
          c.lineTo(200, 1110);
          c.closePath();
          c.fill();
        },
        18,
        '#E8C690'
      );

      // Warm vanity Hollywood bulbs along edges
      const pulse = 0.85 + 0.15 * Math.sin(time * 3);
      const bulbs = [
        [235, 560], [235, 720], [235, 880],
        [845, 560], [845, 720], [845, 880],
        [360, 355], [540, 320], [720, 355],
      ];
      bulbs.forEach(([bx, by]) => {
        ctx.fillStyle = `rgba(255, 240, 190, ${0.35 * pulse})`;
        singleEllipsePath(ctx, bx, by, 38, 38, 0);
        ctx.fill();
        fillClipStroke(
          ctx,
          (c) => singleEllipsePath(c, bx, by, 18, 18, 0),
          '#FFFDF5',
          undefined,
          4,
          '#D9B87A'
        );
      });
      break;
    }

    case 'campus_cafe': {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#F7EFE5');
      g.addColorStop(0.62, '#EADBCB');
      g.addColorStop(1, '#D3B89E');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Brick lower wainscot
      ctx.fillStyle = '#C8A58C';
      ctx.fillRect(0, 960, W, 380);
      ctx.fillStyle = '#9F7A61';
      ctx.fillRect(0, 946, W, 24);

      // Arched cafe menu chalkboard
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, 96, 330, 380, 460, 24),
        '#3E5247',
        (c) => {
          c.fillStyle = '#FAF5EC';
          c.font = '800 34px "Plus Jakarta Sans", sans-serif';
          c.textAlign = 'center';
          c.fillText('CAFE MENU', 286, 412);
          c.fillStyle = '#D97D6E';
          c.fillRect(160, 434, 252, 6);
          c.fillStyle = 'rgba(250,245,236,0.78)';
          c.font = '600 26px "DM Sans", sans-serif';
          c.textAlign = 'left';
          c.fillText('Iced Latte', 142, 502);
          c.fillText('Matcha Oat', 142, 560);
          c.fillText('Croissant', 142, 618);
          c.fillText('Berry Tart', 142, 676);
          c.textAlign = 'right';
          c.fillText('$4.5', 430, 502);
          c.fillText('$5.0', 430, 560);
          c.fillText('$3.8', 430, 618);
          c.fillText('$4.2', 430, 676);
        },
        10,
        '#8E6C54'
      );

      // Big cafe window on right
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, 560, 310, 420, 520, 26),
        '#D9ECEF',
        (c) => {
          c.fillStyle = '#9BC0A4';
          singleEllipsePath(c, 680, 820, 180, 160, 0);
          c.fill();
          singleEllipsePath(c, 890, 830, 160, 140, 0);
          c.fill();
          c.fillStyle = '#FFFFFF';
          singleEllipsePath(c, 710, 440, 62, 26, 0);
          c.fill();
          singleEllipsePath(c, 745, 424, 38, 26, 0);
          c.fill();
        },
        10,
        '#8E6C54'
      );

      // Hanging pendant lamps
      [280, 770].forEach((lx) => {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, 210);
        setupRoundStroke(ctx, 6, '#5A4438');
        ctx.stroke();
        ctx.restore();
        fillClipStroke(
          ctx,
          (c) => {
            c.beginPath();
            c.moveTo(lx - 54, 262);
            c.quadraticCurveTo(lx, 178, lx + 54, 262);
            c.closePath();
          },
          '#D97D6E',
          (c) => {
            c.fillStyle = '#B86254';
            c.fillRect(lx + 10, 180, 60, 90);
          },
          5
        );
      });
      break;
    }

    case 'lecture_hall': {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#F5F2EB');
      g.addColorStop(0.68, '#E7E0D2');
      g.addColorStop(1, '#CFC4B0');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Wide green chalkboard
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, 80, 320, 920, 520, 22),
        '#4C6B5B',
        (c) => {
          c.strokeStyle = 'rgba(255,255,255,0.22)';
          c.lineWidth = 4;
          c.beginPath();
          c.moveTo(140, 440);
          c.lineTo(420, 440);
          c.moveTo(140, 500);
          c.lineTo(360, 500);
          c.moveTo(140, 560);
          c.lineTo(460, 560);
          c.stroke();

          // Chalk graph sketch
          c.beginPath();
          c.moveTo(620, 680);
          c.lineTo(620, 460);
          c.moveTo(620, 680);
          c.lineTo(900, 680);
          c.moveTo(640, 660);
          c.quadraticCurveTo(750, 630, 880, 470);
          c.stroke();

          c.fillStyle = 'rgba(255,255,255,0.75)';
          c.font = '700 32px "Plus Jakarta Sans", sans-serif';
          c.fillText('SENIOR THESIS', 140, 404);
        },
        14,
        '#A47F62'
      );

      // Chalk tray
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, 68, 836, 944, 28, 8),
        '#8D684E',
        undefined,
        5
      );

      // Wooden floor
      ctx.fillStyle = '#B89779';
      ctx.fillRect(0, 1290, W, H - 1290);
      break;
    }

    case 'hallway': {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#F5F0E8');
      g.addColorStop(0.65, '#E4DDD0');
      g.addColorStop(1, '#CDC2B2');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Soft sage locker bank
      for (let i = 0; i < 6; i++) {
        const lx = 54 + i * 164;
        fillClipStroke(
          ctx,
          (c) => roundedRectPath(c, lx, 360, 148, 890, 14),
          i % 2 === 0 ? '#A5C0B0' : '#96B3A2',
          (c) => {
            c.fillStyle = '#7C9988';
            // Vent slits
            c.fillRect(lx + 32, 420, 84, 10);
            c.fillRect(lx + 32, 444, 84, 10);
            c.fillRect(lx + 32, 468, 84, 10);
            // Handle
            roundedRectPath(c, lx + 108, 760, 18, 66, 8);
            c.fill();
            // Number plate
            c.fillStyle = '#FAF7F2';
            roundedRectPath(c, lx + 46, 520, 56, 30, 6);
            c.fill();
          },
          5,
          '#5F7869'
        );
      }

      // Checkered hallway floor tiles
      ctx.fillStyle = '#DFD6C7';
      ctx.fillRect(0, 1260, W, H - 1260);
      ctx.fillStyle = '#C9BBA8';
      for (let tx = 0; tx < W; tx += 135) {
        ctx.fillRect(tx, 1260, 67, 130);
        ctx.fillRect(tx + 67, 1390, 67, 130);
        ctx.fillRect(tx, 1520, 67, 130);
      }
      break;
    }

    case 'grad_stage': {
      // Warm evening celebration backdrop
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#36324A');
      g.addColorStop(0.55, '#594865');
      g.addColorStop(1, '#7D5C6E');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Soft stage spotlights
      ctx.save();
      const spotL = ctx.createLinearGradient(220, 0, 380, 1400);
      spotL.addColorStop(0, 'rgba(255, 236, 179, 0.34)');
      spotL.addColorStop(1, 'rgba(255, 236, 179, 0)');
      ctx.fillStyle = spotL;
      ctx.beginPath();
      ctx.moveTo(120, 0);
      ctx.lineTo(310, 0);
      ctx.lineTo(540, 1400);
      ctx.lineTo(-20, 1400);
      ctx.closePath();
      ctx.fill();

      const spotR = ctx.createLinearGradient(860, 0, 700, 1400);
      spotR.addColorStop(0, 'rgba(255, 236, 179, 0.34)');
      spotR.addColorStop(1, 'rgba(255, 236, 179, 0)');
      ctx.fillStyle = spotR;
      ctx.beginPath();
      ctx.moveTo(770, 0);
      ctx.lineTo(960, 0);
      ctx.lineTo(1100, 1400);
      ctx.lineTo(540, 1400);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Velvet side curtains
      fillClipStroke(
        ctx,
        (c) => {
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(240, 0);
          c.quadraticCurveTo(170, 760, 210, 1340);
          c.lineTo(0, 1340);
          c.closePath();
        },
        '#8E3E4C',
        (c) => {
          c.fillStyle = '#6E2D39';
          c.fillRect(0, 0, 62, 1340);
          c.fillRect(110, 0, 38, 1340);
        },
        0
      );
      fillClipStroke(
        ctx,
        (c) => {
          c.beginPath();
          c.moveTo(W, 0);
          c.lineTo(W - 240, 0);
          c.quadraticCurveTo(W - 170, 760, W - 210, 1340);
          c.lineTo(W, 1340);
          c.closePath();
        },
        '#8E3E4C',
        (c) => {
          c.fillStyle = '#6E2D39';
          c.fillRect(W - 62, 0, 62, 1340);
          c.fillRect(W - 148, 0, 38, 1340);
        },
        0
      );

      // Gold banner arch
      fillClipStroke(
        ctx,
        (c) => roundedRectPath(c, 220, 320, 640, 150, 28),
        '#E8B85F',
        (c) => {
          c.fillStyle = '#F7E0A3';
          c.fillRect(220, 320, 640, 24);
        },
        6,
        '#B6822A'
      );
      ctx.fillStyle = '#3D281E';
      ctx.font = '800 54px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CLASS OF 2026', W / 2, 415);

      // Wooden graduation stage floor
      ctx.fillStyle = '#A87D5C';
      ctx.fillRect(0, 1290, W, H - 1290);
      ctx.fillStyle = '#E8B85F';
      ctx.fillRect(0, 1280, W, 18);
      break;
    }

    case 'pink_sunburst':
    default: {
      ctx.fillStyle = '#FDE4E1';
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(W / 2, H * 0.45);
      ctx.rotate(time * 0.08);
      const rays = 16;
      for (let i = 0; i < rays; i++) {
        if (i % 2 === 0) {
          const a0 = (i / rays) * Math.PI * 2;
          const a1 = ((i + 1) / rays) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, 1400, a0, a1);
          ctx.closePath();
          ctx.fillStyle = '#F8CFCB';
          ctx.fill();
        }
      }
      ctx.restore();
      // Soft cream floor glow
      singleEllipsePath(ctx, W / 2, 1360, 560, 120, 0);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export function drawForegroundTable(
  ctx: CanvasRenderingContext2D,
  background: BackgroundId,
  tableProp: PropId
) {
  const tableTopY = 1265;
  const topColor =
    background === 'vanity_table'
      ? '#FFF6F0'
      : background === 'lecture_hall'
      ? '#D6B28D'
      : '#C99B72';
  const edgeColor =
    background === 'vanity_table'
      ? '#E7D1C4'
      : background === 'lecture_hall'
      ? '#B48D68'
      : '#A4754F';

  // Table top perspective band
  fillClipStroke(
    ctx,
    (c) => {
      c.beginPath();
      c.moveTo(-20, tableTopY);
      c.lineTo(STAGE_WIDTH + 20, tableTopY);
      c.lineTo(STAGE_WIDTH + 20, STAGE_HEIGHT + 20);
      c.lineTo(-20, STAGE_HEIGHT + 20);
      c.closePath();
    },
    topColor,
    (c) => {
      c.fillStyle = edgeColor;
      c.fillRect(-20, tableTopY + 125, STAGE_WIDTH + 40, STAGE_HEIGHT - tableTopY);
      c.fillStyle = 'rgba(255,255,255,0.28)';
      c.fillRect(-20, tableTopY, STAGE_WIDTH + 40, 22);
    },
    8,
    OUTLINE_COLOR
  );

  // Foreground prop sitting nicely on table
  if (tableProp !== 'none') {
    drawProp(ctx, tableProp, STAGE_WIDTH * 0.52, tableTopY + 34, 1.35, 0);
  }
}
