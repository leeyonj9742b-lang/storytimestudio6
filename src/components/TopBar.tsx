import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Maximize2,
  Mic,
  Settings,
  Volume2,
  VolumeX,
  Wand2,
  Film,
  Loader2,
} from 'lucide-react';

interface TopBarProps {
  muted: boolean;
  isGeneratingVoices: boolean;
  voiceGenProgress: string;
  onOpenAutoEdit: () => void;
  onGenerateAllVoices: () => void;
  onToggleMute: () => void;
  onPlayFullscreen: () => void;
  onStartExport: (withAudio: boolean) => void;
  onOpenSettings: () => void;
}

export function TopBar({
  muted,
  isGeneratingVoices,
  voiceGenProgress,
  onOpenAutoEdit,
  onGenerateAllVoices,
  onToggleMute,
  onPlayFullscreen,
  onStartExport,
  onOpenSettings,
}: TopBarProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [exportOpen]);

  return (
    <header className="h-[52px] shrink-0 bg-[#FFFFFF] border-b border-[#E6DFD5] px-4 flex items-center justify-between gap-4 z-30">
      {/* Zone 1: Brand Title */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-7 h-7 rounded-xl bg-[#D97D6E] flex items-center justify-center text-white">
          <Film className="w-4 h-4" />
        </div>
        <h1 className="font-display text-[15px] font-bold tracking-tight text-[#2D2A26] whitespace-nowrap shrink-0">
          Storytime Shorts Studio
        </h1>
      </div>

      {/* Zone 2: Studio Actions */}
      <div className="flex items-center gap-2 shrink-0 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={onOpenAutoEdit}
          className="h-8 px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF7F2] hover:bg-[#F2ECE3] text-[#2D2A26] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Wand2 className="w-3.5 h-3.5 text-[#D97D6E]" />
          <span>Auto-Edit Script</span>
        </button>

        <button
          type="button"
          onClick={onGenerateAllVoices}
          disabled={isGeneratingVoices}
          className="h-8 px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF7F2] hover:bg-[#F2ECE3] disabled:opacity-60 text-[#2D2A26] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isGeneratingVoices ? (
            <Loader2 className="w-3.5 h-3.5 text-[#7FA38D] animate-spin" />
          ) : (
            <Mic className="w-3.5 h-3.5 text-[#7FA38D]" />
          )}
          <span>{isGeneratingVoices ? voiceGenProgress || 'Generating…' : 'Generate All Voices'}</span>
        </button>

        <div className="w-px h-5 bg-[#E6DFD5] mx-0.5 shrink-0" />

        <button
          type="button"
          onClick={onToggleMute}
          title={muted ? 'Unmute audio' : 'Mute audio'}
          className="h-8 w-8 rounded-xl border border-[#E6DFD5] bg-[#FFFFFF] hover:bg-[#FAF7F2] text-[#2D2A26] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4 text-[#D97D6E]" /> : <Volume2 className="w-4 h-4 text-[#7FA38D]" />}
        </button>

        <button
          type="button"
          onClick={onPlayFullscreen}
          title="Play fullscreen for clean screen recording"
          className="h-8 px-2.5 rounded-xl border border-[#E6DFD5] bg-[#FFFFFF] hover:bg-[#FAF7F2] text-[#2D2A26] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5 text-[#6B645C]" />
          <span className="hidden lg:inline">Fullscreen</span>
        </button>

        {/* Export MP4 Dropdown */}
        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            className="h-8 px-3.5 rounded-xl bg-[#D97D6E] hover:bg-[#C36455] text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export MP4</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-85" />
          </button>

          {exportOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-[#FFFFFF] border border-[#E6DFD5] shadow-lg p-1.5 z-50">
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onStartExport(true);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#FAF7F2] transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-[#2D2A26]">With Sound</div>
                <div className="text-[11px] text-[#6B645C]">Full HD 1080×1920 · AI voices + SFX</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onStartExport(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#FAF7F2] transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-[#2D2A26]">Video Only</div>
                <div className="text-[11px] text-[#6B645C]">Silent Full HD 1080×1920 · 30fps</div>
              </button>
              <div className="h-px bg-[#E6DFD5] my-1 mx-2" />
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onPlayFullscreen();
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#FAF7F2] transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-[#7FA38D]">Play Fullscreen for Screen Recording</div>
                <div className="text-[11px] text-[#6B645C]">Hides all studio UI at full crispness</div>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Studio Settings"
          className="h-8 w-8 rounded-xl border border-[#E6DFD5] bg-[#FFFFFF] hover:bg-[#FAF7F2] text-[#2D2A26] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
        >
          <Settings className="w-4 h-4 text-[#6B645C]" />
        </button>
      </div>
    </header>
  );
}
