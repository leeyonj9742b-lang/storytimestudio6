import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Plus, Trash2 } from 'lucide-react';
import type { Slide } from '../types/studio';
import { renderSlideScene } from '../engine/sceneRenderer';
import { subscribeCharacterSprites } from '../engine/characterRenderer';

interface SlideThumbProps {
  slide: Slide;
}

function SlideThumb({ slide }: SlideThumbProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [spriteVersion, setSpriteVersion] = useState(0);

  useEffect(() => {
    return subscribeCharacterSprites(() => setSpriteVersion((v) => v + 1));
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderSlideScene(ctx, {
      slide,
      slideTime: 0.4,
      isPlaying: false,
      selectedCharId: null,
      targetWidth: 90,
      targetHeight: 160,
    });
  }, [slide, spriteVersion]);

  return (
    <canvas
      ref={ref}
      width={90}
      height={160}
      className="h-[68px] w-[38px] rounded-md border border-[#E6DFD5] bg-[#FAF7F2] shrink-0 object-cover"
    />
  );
}

interface TimelineStripProps {
  slides: Slide[];
  activeSlideId: string;
  onSelectSlide: (id: string) => void;
  onAddSlide: () => void;
  onDuplicateSlide: (id: string) => void;
  onDeleteSlide: (id: string) => void;
  onMoveSlide: (id: string, dir: -1 | 1) => void;
}

export function TimelineStrip({
  slides,
  activeSlideId,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onMoveSlide,
}: TimelineStripProps) {
  const totalSec = slides.reduce((acc, s) => acc + Math.max(0.5, s.duration), 0);

  return (
    <footer className="h-[110px] max-h-[115px] shrink-0 bg-[#FFFFFF] border-t border-[#E6DFD5] px-4 py-2 flex items-center gap-3 overflow-x-auto cozy-scroll z-20">
      <div className="shrink-0 pr-3 border-r border-[#E6DFD5] flex flex-col justify-center gap-0.5">
        <span className="font-display text-xs font-bold text-[#2D2A26] whitespace-nowrap">
          Episode Timeline
        </span>
        <span className="text-[11px] font-mono tabular-nums text-[#6B645C] whitespace-nowrap">
          {slides.length} slides · {totalSec.toFixed(1)}s
        </span>
      </div>

      <div className="flex items-center gap-2.5 min-w-0">
        {slides.map((s, idx) => {
          const active = s.id === activeSlideId;
          return (
            <div
              key={s.id}
              onClick={() => onSelectSlide(s.id)}
              className={`group shrink-0 w-[192px] h-[82px] rounded-2xl border p-1.5 flex items-center gap-2.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#FDF4F2] border-[#D97D6E] shadow-xs'
                  : 'bg-[#FAF7F2] border-[#E6DFD5] hover:border-[#D5CBBF]'
              }`}
            >
              <SlideThumb slide={s} />

              <div className="flex-1 min-w-0 h-full flex flex-col justify-between py-0.5">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#2D2A26] truncate">
                    {idx + 1}. {s.title}
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-[#6B645C]">
                    {s.duration.toFixed(1)}s
                  </div>
                </div>

                {/* Compact Slide Action Icons */}
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    title="Move left"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveSlide(s.id, -1);
                    }}
                    className="w-5 h-5 rounded-md hover:bg-white disabled:opacity-30 flex items-center justify-center text-[#6B645C] cursor-pointer"
                  >
                    <ChevronLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === slides.length - 1}
                    title="Move right"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveSlide(s.id, 1);
                    }}
                    className="w-5 h-5 rounded-md hover:bg-white disabled:opacity-30 flex items-center justify-center text-[#6B645C] cursor-pointer"
                  >
                    <ChevronRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Duplicate slide"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicateSlide(s.id);
                    }}
                    className="w-5 h-5 rounded-md hover:bg-white flex items-center justify-center text-[#6B645C] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={slides.length <= 1}
                    title="Delete slide"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSlide(s.id);
                    }}
                    className="w-5 h-5 rounded-md hover:bg-white disabled:opacity-30 flex items-center justify-center text-[#6B645C] hover:text-[#C34C3E] cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onAddSlide}
          className="shrink-0 w-[92px] h-[84px] rounded-2xl border border-dashed border-[#D5CBBF] bg-[#FAF7F2] hover:bg-[#F2ECE3] text-[#6B645C] hover:text-[#2D2A26] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          <span className="text-[11px] font-semibold">Add Slide</span>
        </button>
      </div>
    </footer>
  );
}
