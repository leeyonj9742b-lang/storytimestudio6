import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  Maximize2,
  RotateCcw,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  AutoEditEngine,
  CaptionStyleId,
  ExportResult,
  VoiceEngine,
  VoicePresetId,
} from '../types/studio';
import { CAPTION_STYLE_OPTIONS, SAMPLE_SCRIPT } from '../data/presets';
import { formatBytes } from '../services/videoExporter';

interface SettingsModalProps {
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  onResetSample: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onSave,
  onResetSample,
  onClose,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<AppSettings>({ ...settings });

  return (
    <div className="fixed inset-0 z-50 bg-[#2D2A26]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md max-h-[85vh] rounded-2xl bg-[#FFFFFF] border border-[#E6DFD5] shadow-2xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-[#E6DFD5] flex items-center justify-between shrink-0">
          <h2 className="font-display text-base font-bold text-[#2D2A26]">Studio Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl hover:bg-[#FAF7F2] flex items-center justify-center text-[#6B645C] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex-1 min-h-0 overflow-y-auto cozy-scroll flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-[#2D2A26]">Voice Engine</label>
            <select
              value={draft.voiceEngine}
              onChange={(e) =>
                setDraft({ ...draft, voiceEngine: e.target.value as VoiceEngine })
              }
              className="w-full h-9 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
            >
              <option value="gemini">Gemini AI Voice (Ultra-Realistic + MP4 Audio)</option>
              <option value="free_browser">Free Unlimited Girl Voice (No Limit • Live Preview)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5 min-w-0">
              <label className="text-xs font-bold text-[#2D2A26]">AI Female Voice</label>
              <select
                value={draft.voicePreset}
                onChange={(e) =>
                  setDraft({ ...draft, voicePreset: e.target.value as VoicePresetId })
                }
                className="w-full h-9 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
              >
                <option value="Aoede">Aoede (Bright / Expressive)</option>
                <option value="Kore">Kore (Warm / Storyteller)</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <label className="text-xs font-bold text-[#2D2A26]">Auto-Edit Engine</label>
              <select
                value={draft.autoEditEngine}
                onChange={(e) =>
                  setDraft({ ...draft, autoEditEngine: e.target.value as AutoEditEngine })
                }
                className="w-full h-9 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
              >
                <option value="gemini">Gemini AI (with fallback)</option>
                <option value="local">Local Regex Parser</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-[#2D2A26]">Default Caption Style</label>
            <select
              value={draft.defaultCaptionStyle}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  defaultCaptionStyle: e.target.value as CaptionStyleId,
                })
              }
              className="w-full h-9 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
            >
              {CAPTION_STYLE_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#E6DFD5] flex flex-wrap items-center justify-between gap-2 shrink-0 bg-[#FFFFFF]">
          <button
            type="button"
            onClick={() => {
              onResetSample();
              onClose();
            }}
            className="h-9 px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF7F2] hover:bg-[#F2ECE3] text-xs font-semibold text-[#6B645C] hover:text-[#2D2A26] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Reset Sample Episode</span>
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 rounded-xl text-xs font-semibold text-[#6B645C] hover:bg-[#FAF7F2] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="h-9 px-4 rounded-xl bg-[#D97D6E] hover:bg-[#C36455] text-white text-xs font-bold cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface AutoEditModalProps {
  busy: boolean;
  onRunAutoEdit: (script: string) => void;
  onClose: () => void;
}

export function AutoEditModal({ busy, onRunAutoEdit, onClose }: AutoEditModalProps) {
  const [script, setScript] = useState(SAMPLE_SCRIPT);

  return (
    <div className="fixed inset-0 z-50 bg-[#2D2A26]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-[#FFFFFF] border border-[#E6DFD5] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-[#E6DFD5] flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-display text-base font-bold text-[#2D2A26]">Auto-Edit Script</h2>
            <p className="text-xs text-[#6B645C]">
              Paste your scene script and build the full timeline automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl hover:bg-[#FAF7F2] flex items-center justify-center text-[#6B645C] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex-1 min-h-0 overflow-y-auto cozy-scroll flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B645C]">
              Just paste your script—poses, expressions, props, effects, smooth transitions &amp; SFX are added automatically!
            </span>
            <button
              type="button"
              onClick={() => setScript(SAMPLE_SCRIPT)}
              className="text-xs font-semibold text-[#D97D6E] hover:underline cursor-pointer shrink-0"
            >
              Load sample 30-day glow-up script
            </button>
          </div>

          <textarea
            value={script}
            onChange={(e) => setScript(e.target.value)}
            className="flex-1 min-h-[260px] w-full p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs leading-relaxed text-[#2D2A26] font-mono cozy-scroll resize-none"
          />
        </div>

        <div className="px-5 py-3.5 border-t border-[#E6DFD5] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-9 px-4 rounded-xl text-xs font-semibold text-[#6B645C] hover:bg-[#FAF7F2] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !script.trim()}
            onClick={() => onRunAutoEdit(script)}
            className="h-9 px-4 rounded-xl bg-[#D97D6E] hover:bg-[#C36455] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
            <span>{busy ? 'Building Timeline…' : 'Build Episode Slides'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface ExportModalProps {
  isExporting: boolean;
  progressPct: number;
  statusLabel: string;
  errorMsg: string | null;
  result: ExportResult | null;
  onCancel: () => void;
  onPlayFullscreen: () => void;
  onClose: () => void;
}

export function ExportModal({
  isExporting,
  progressPct,
  statusLabel,
  errorMsg,
  result,
  onCancel,
  onPlayFullscreen,
  onClose,
}: ExportModalProps) {
  const handleManualDownload = () => {
    if (!result) return;
    try {
      const a = document.createElement('a');
      a.href = result.objectUrl;
      a.download = `lara-episode.${result.extension}`;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try {
          document.body.removeChild(a);
        } catch {
          // ignore
        }
      }, 300);
    } catch {
      // user can right-click video preview
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#2D2A26]/45 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md max-h-[85vh] rounded-2xl bg-[#FFFFFF] border border-[#E6DFD5] shadow-2xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-[#E6DFD5] flex items-center justify-between shrink-0">
          <h2 className="font-display text-base font-bold text-[#2D2A26]">
            {isExporting
              ? 'Rendering Video'
              : result
              ? 'Video Ready to Save'
              : 'Export Issue'}
          </h2>
          {!isExporting && (
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl hover:bg-[#FAF7F2] flex items-center justify-center text-[#6B645C] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 flex-1 min-h-0 overflow-y-auto cozy-scroll flex flex-col gap-4">
          {isExporting && (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#2D2A26]">
                  <span>Rendering Video… {progressPct}%</span>
                  <span className="font-mono tabular-nums text-[#6B645C]">{progressPct}%</span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#EFE8DF] overflow-hidden">
                  <div
                    className="h-full bg-[#D97D6E] rounded-full transition-all duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <p className="text-xs text-[#6B645C]">{statusLabel}</p>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onCancel}
                  className="h-9 px-4 rounded-xl border border-[#E6DFD5] bg-[#FAF7F2] hover:bg-[#F2ECE3] text-xs font-semibold text-[#2D2A26] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </>
          )}

          {!isExporting && errorMsg && (
            <div className="space-y-4">
              <p className="text-xs text-[#B44639] bg-[#FDF2F0] border border-[#F0D3CE] rounded-xl p-3">
                {errorMsg}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPlayFullscreen();
                  }}
                  className="h-9 px-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs font-semibold text-[#2D2A26] cursor-pointer"
                >
                  Play Fullscreen
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-4 rounded-xl bg-[#D97D6E] text-white text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {!isExporting && result && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#4C735B]">
                <CheckCircle2 className="w-4 h-4 text-[#7FA38D]" />
                <span>
                  Exported {result.extension.toUpperCase()} · {result.duration.toFixed(1)}s ·{' '}
                  {result.withAudio ? 'With Sound' : 'Video Only'}
                </span>
              </div>

              {/* 1. Compact playable video preview */}
              <div className="flex justify-center bg-[#FAF7F2] border border-[#E6DFD5] rounded-2xl p-2">
                <video
                  src={result.objectUrl}
                  controls
                  playsInline
                  className="h-[260px] w-auto rounded-xl bg-black"
                />
              </div>

              {/* 2. Prominent green Save Video File Now button */}
              <button
                type="button"
                onClick={handleManualDownload}
                className="w-full h-11 rounded-xl bg-[#2E8555] hover:bg-[#246E45] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Save Video File Now ({formatBytes(result.sizeBytes)})</span>
              </button>

              {/* 3. Secondary Play Fullscreen and Close buttons */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPlayFullscreen();
                  }}
                  className="flex-1 h-9 rounded-xl border border-[#E6DFD5] bg-[#FAF7F2] hover:bg-[#F2ECE3] text-xs font-semibold text-[#2D2A26] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Play Fullscreen</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-9 rounded-xl border border-[#E6DFD5] bg-[#FFFFFF] hover:bg-[#FAF7F2] text-xs font-semibold text-[#6B645C] hover:text-[#2D2A26] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
