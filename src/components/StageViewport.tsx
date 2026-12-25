import { useEffect, useRef, useState } from 'react';
import { MoveHorizontal, Pause, Play, Repeat, X } from 'lucide-react';
import type { Slide } from '../types/studio';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../data/presets';
import { hitTestCharacter, renderSlideWithTransition } from '../engine/sceneRenderer';
import { subscribeCharacterSprites } from '../engine/characterRenderer';

interface StageViewportProps {
  slide: Slide;
  prevSlide?: Slide | null;
  slideIndex: number;
  totalSlides: number;
  slideTime: number;
  isPlaying: boolean;
  playMode: 'slide' | 'episode';
  selectedCharId: string | null;
  fullscreen: boolean;
  onSelectChar: (id: string) => void;
  onMoveCharacter: (charId: string, newX: number) => void;
  onPlaySlide: () => void;
  onPlayEpisode: () => void;
  onStopPlayback: () => void;
  onExitFullscreen: () => void;
}

export function StageViewport({
  slide,
  prevSlide,
  slideIndex,
  totalSlides,
  slideTime,
  isPlaying,
  playMode,
  selectedCharId,
  fullscreen,
  onSelectChar,
  onMoveCharacter,
  onPlaySlide,
  onPlayEpisode,
  onStopPlayback,
  onExitFullscreen,
}: StageViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ charId: string; offsetX: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [spriteVersion, setSpriteVersion] = useState(0);

  useEffect(() => {
    return subscribeCharacterSprites(() => setSpriteVersion((v) => v + 1));
  }, []);

  // Redraw canvas whenever scene state, playhead, or loaded sprite updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderSlideWithTransition(ctx, {
      slide,
      prevSlide: playMode === 'episode' ? prevSlide : null,
      slideTime,
      isPlaying,
      selectedCharId: fullscreen ? null : selectedCharId,
      targetWidth: STAGE_WIDTH,
      targetHeight: STAGE_HEIGHT,
    });
  }, [slide, prevSlide, playMode, slideTime, isPlaying, selectedCharId, fullscreen, spriteVersion]);

  const getNormalizedCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      normX: (e.clientX - rect.left) / Math.max(1, rect.width),
      normY: (e.clientY - rect.top) / Math.max(1, rect.height),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPlaying || fullscreen) return;
    const { normX, normY } = getNormalizedCoords(e);
    const hitId = hitTestCharacter(slide, normX, normY);
    if (!hitId) return;
    const slot = slide.characters.find((c) => c.id === hitId);
    if (!slot) return;
    onSelectChar(hitId);
    dragRef.current = { charId: hitId, offsetX: normX - slot.x };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const { normX } = getNormalizedCoords(e);
    const nextX = Math.max(0.1, Math.min(0.9, normX - dragRef.current.offsetX));
    onMoveCharacter(dragRef.current.charId, nextX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragRef.current = null;
    setDragging(false);
  };

  if (fullscreen) {
    return (
      <div className="fixed inset-0 bg-[#1B1816] z-50 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={STAGE_WIDTH}
          height={STAGE_HEIGHT}
          className="h-screen w-auto max-w-full object-contain shadow-2xl"
        />
        <button
          type="button"
          onClick={onExitFullscreen}
          title="Exit Fullscreen (Esc)"
          className="fixed top-4 right-4 w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-sm transition-colors opacity-40 hover:opacity-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    );
  }

  return (
    <main className="flex-1 min-w-0 min-h-0 flex flex-col items-center justify-center px-3 py-1.5 gap-2 bg-[#FAF7F2]">
      {/* Maximized 9:16 Stage Canvas (70-80% viewport height) */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center">
        <div
          className="relative h-[calc(100vh-210px)] max-h-full aspect-[9/16] max-w-full rounded-2xl overflow-hidden border border-[#E6DFD5] bg-[#FFFFFF] shadow-[0_10px_32px_rgba(45,42,38,0.10)]"
        >
          <canvas
            ref={canvasRef}
            width={STAGE_WIDTH}
            height={STAGE_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`w-full h-full block touch-none ${
              isPlaying ? 'cursor-default' : dragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          />
        </div>
      </div>

      {/* Compact Stage Playback Bar */}
      <div className="h-9 shrink-0 px-3 rounded-2xl bg-[#FFFFFF] border border-[#E6DFD5] flex items-center gap-2.5 shadow-xs">
        <button
          type="button"
          onClick={isPlaying && playMode === 'slide' ? onStopPlayback : onPlaySlide}
          className={`h-7 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            isPlaying && playMode === 'slide'
              ? 'bg-[#D97D6E] text-white'
              : 'bg-[#FAF7F2] hover:bg-[#F2ECE3] text-[#2D2A26] border border-[#E6DFD5]'
          }`}
        >
          {isPlaying && playMode === 'slide' ? (
            <Pause className="w-3.5 h-3.5" />
          ) : (
            <Play className="w-3.5 h-3.5" />
          )}
          <span>{isPlaying && playMode === 'slide' ? 'Pause' : 'Play Slide'}</span>
        </button>

        <button
          type="button"
          onClick={isPlaying && playMode === 'episode' ? onStopPlayback : onPlayEpisode}
          className={`h-7 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            isPlaying && playMode === 'episode'
              ? 'bg-[#7FA38D] text-white'
              : 'bg-[#7FA38D] hover:bg-[#638872] text-white'
          }`}
        >
          {isPlaying && playMode === 'episode' ? (
            <Pause className="w-3.5 h-3.5" />
          ) : (
            <Repeat className="w-3.5 h-3.5" />
          )}
          <span>{isPlaying && playMode === 'episode' ? 'Stop' : 'Play Full Episode'}</span>
        </button>

        <div className="w-px h-4 bg-[#E6DFD5]" />

        <div className="text-xs font-mono tabular-nums text-[#2D2A26] whitespace-nowrap">
          {slideTime.toFixed(1)}s{' '}
          <span className="text-[#6B645C]">/ {slide.duration.toFixed(1)}s</span>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#6B645C] pl-1 whitespace-nowrap">
          <span>·</span>
          <span>
            Slide {slideIndex + 1}/{totalSlides}
          </span>
          <span>·</span>
          <MoveHorizontal className="w-3.5 h-3.5 text-[#D97D6E]" />
          <span>Drag cast on canvas</span>
        </div>
      </div>
    </main>
  );
}
