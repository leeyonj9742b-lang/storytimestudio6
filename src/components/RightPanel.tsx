import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Loader2,
  MessageSquareQuote,
  Mic,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppSettings,
  BubbleTailDirection,
  CaptionStyleId,
  CharacterId,
  EmotionOverrideId,
  ExpressionId,
  OutfitId,
  Slide,
  VoiceEngine,
  VoicePresetId,
} from '../types/studio';
import {
  getRankedFemaleVoices,
  type RankedVoiceOption,
} from '../services/freeVoiceEngine';
import { getCachedSlideVoice } from '../services/audioEngine';
import {
  CAPTION_STYLE_OPTIONS,
  CHARACTER_OPTIONS,
  EMOTION_OPTIONS,
  EXPRESSION_OPTIONS,
  OUTFIT_OPTIONS,
} from '../data/presets';

interface AccordionSectionProps {
  title: string;
  open: boolean;
  onToggle: () => void;
  badge?: string;
  children: ReactNode;
}

function AccordionSection({ title, open, onToggle, badge, children }: AccordionSectionProps) {
  return (
    <div className="shrink-0 rounded-2xl border border-[#E6DFD5] bg-[#FAF7F2]/60 overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full shrink-0 px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-[#FAF7F2] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold text-[#2D2A26] truncate leading-snug">{title}</span>
          {badge && (
            <span className="text-[10px] font-bold text-[#4C735B] bg-[#EFF5F1] px-1.5 py-0.5 rounded-md shrink-0">
              {badge}
            </span>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-[#6B645C] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open && (
        <div className="px-3.5 pb-4 pt-3 border-t border-[#E6DFD5]/80 bg-[#FFFFFF] flex flex-col gap-3">
          {children}
        </div>
      )}
    </div>
  );
}

interface RightPanelProps {
  slide: Slide;
  settings: AppSettings;
  collapsed: boolean;
  isGeneratingSlideVoice: boolean;
  onToggleCollapse: () => void;
  onUpdateSlide: (patch: Partial<Slide>) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onGenerateSlideVoice: () => void;
  onUploadSlideAudio: (file: File) => void;
  onRecordedSlideAudio: (blob: Blob) => void;
  onClearSlideVoice: () => void;
}

export function RightPanel({
  slide,
  settings,
  collapsed,
  isGeneratingSlideVoice,
  onToggleCollapse,
  onUpdateSlide,
  onUpdateSettings,
  onGenerateSlideVoice,
  onUploadSlideAudio,
  onRecordedSlideAudio,
  onClearSlideVoice,
}: RightPanelProps) {
  const [tab, setTab] = useState<'voice' | 'hud'>('voice');
  const [freeVoices, setFreeVoices] = useState<RankedVoiceOption[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const [sections, setSections] = useState({
    dialogue: true,
    captions: true,
    bubble: false,
    comment: false,
    poll: false,
    comparison: false,
    hudRibbon: true,
    hudMeters: true,
  });

  useEffect(() => {
    return () => {
      try {
        recorderRef.current?.stop();
      } catch {
        // ignore
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const toggleRecording = async () => {
    setMicError(null);
    if (isRecording) {
      try {
        recorderRef.current?.stop();
      } catch {
        setIsRecording(false);
      }
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicError('Microphone recording is not available in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        setIsRecording(false);
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          onRecordedSlideAudio(blob);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      setMicError('Microphone permission denied. Allow mic access to record.');
    }
  };

  const cachedAudio = getCachedSlideVoice(slide, settings.voicePreset);

  useEffect(() => {
    const refreshVoices = () => setFreeVoices(getRankedFemaleVoices());
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
      return () => {
        window.speechSynthesis.removeEventListener('voiceschanged', refreshVoices);
      };
    }
  }, []);

  const toggleSection = (key: keyof typeof sections) =>
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));

  if (collapsed) {
    return (
      <aside className="w-10 shrink-0 bg-[#FFFFFF] border-l border-[#E6DFD5] flex flex-col items-center py-3 gap-3 z-20">
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand Story & Voice Panel"
          className="w-7 h-7 rounded-xl bg-[#FAF7F2] hover:bg-[#F2ECE3] border border-[#E6DFD5] flex items-center justify-center text-[#2D2A26] cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-[11px] font-semibold text-[#6B645C] [writing-mode:vertical-rl] select-none">
          Voice &amp; HUD
        </span>
      </aside>
    );
  }

  return (
    <aside className="w-[310px] shrink-0 h-full max-h-[calc(100vh-162px)] bg-[#FFFFFF] border-l border-[#E6DFD5] flex flex-col min-h-0 overflow-hidden max-xl:fixed max-xl:top-[52px] max-xl:bottom-[110px] max-xl:right-0 max-xl:h-auto max-xl:z-40 max-xl:shadow-2xl">
      {/* Header + Tabs */}
      <div className="px-4 py-3 border-b border-[#E6DFD5] flex items-center gap-2 shrink-0 bg-[#FFFFFF]">
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Collapse panel"
          className="w-8 h-8 rounded-xl border border-[#E6DFD5] bg-[#FAF7F2] hover:bg-[#F2ECE3] flex items-center justify-center text-[#6B645C] shrink-0 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        <div className="flex-1 flex bg-[#FAF7F2] p-1 rounded-xl border border-[#E6DFD5]">
          <button
            type="button"
            onClick={() => setTab('voice')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'voice'
                ? 'bg-[#FFFFFF] text-[#2D2A26] shadow-xs'
                : 'text-[#6B645C] hover:text-[#2D2A26]'
            }`}
          >
            <MessageSquareQuote className="w-3.5 h-3.5 shrink-0" />
            <span>Voice &amp; Cards</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('hud')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'hud'
                ? 'bg-[#FFFFFF] text-[#2D2A26] shadow-xs'
                : 'text-[#6B645C] hover:text-[#2D2A26]'
            }`}
          >
            <Gauge className="w-3.5 h-3.5 shrink-0" />
            <span>Story HUD</span>
          </button>
        </div>
      </div>

      {/* Scrollable Body with Generous Padding & Accordions */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden cozy-scroll p-4 pb-24 flex flex-col gap-3">
        {tab === 'voice' ? (
          <>
            <AccordionSection
              title="Dialogue & AI Voiceover"
              open={sections.dialogue}
              onToggle={() => toggleSection('dialogue')}
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-[#6B645C]">Speaker</label>
                  <input
                    type="text"
                    value={slide.speakerName}
                    onChange={(e) => onUpdateSlide({ speakerName: e.target.value })}
                    placeholder="Lara"
                    className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-[#6B645C]">Emotion Tone</label>
                  <select
                    value={slide.emotionOverride}
                    onChange={(e) =>
                      onUpdateSlide({ emotionOverride: e.target.value as EmotionOverrideId })
                    }
                    className="w-full h-9 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                  >
                    {EMOTION_OPTIONS.map((em) => (
                      <option key={em.id} value={em.id}>
                        {em.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-semibold text-[#6B645C]">Voice Engine</label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F2ECE3] border border-[#E6DFD5]">
                  {(
                    [
                      { id: 'gemini' as VoiceEngine, label: 'Gemini AI' },
                      { id: 'free_browser' as VoiceEngine, label: 'Free Unlimited' },
                    ]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateSettings({ voiceEngine: opt.id })}
                      className={`h-8 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        settings.voiceEngine === opt.id
                          ? 'bg-[#FFFFFF] text-[#2D2A26] shadow-xs'
                          : 'text-[#6B645C] hover:text-[#2D2A26]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {settings.voiceEngine === 'free_browser' ? (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-semibold text-[#6B645C]">
                    Girl Voice (No Limit)
                  </label>
                  <select
                    value={settings.freeVoiceName}
                    onChange={(e) => onUpdateSettings({ freeVoiceName: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                  >
                    <option value="">Auto (Best Girl Voice)</option>
                    {freeVoices.map((v) => (
                      <option key={v.name} value={v.name}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-semibold text-[#6B645C]">
                    AI Female Voice Preset
                  </label>
                  <select
                    value={settings.voicePreset}
                    onChange={(e) =>
                      onUpdateSettings({ voicePreset: e.target.value as VoicePresetId })
                    }
                    className="w-full h-9 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                  >
                    <option value="Aoede">Aoede (Bright / Expressive)</option>
                    <option value="Kore">Kore (Warm / Storyteller)</option>
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#2D2A26]">Dialogue / Narration</label>
                <textarea
                  rows={3}
                  value={slide.dialogue}
                  onChange={(e) => onUpdateSlide({ dialogue: e.target.value })}
                  placeholder="Write punchy storytime dialogue..."
                  className="w-full p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26] resize-none leading-relaxed"
                />
              </div>

              <button
                type="button"
                disabled={isGeneratingSlideVoice}
                onClick={onGenerateSlideVoice}
                className="w-full h-9 rounded-xl bg-[#7FA38D] hover:bg-[#638872] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {isGeneratingSlideVoice ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Mic className="w-3.5 h-3.5" />
                )}
                <span>
                  {isGeneratingSlideVoice
                    ? 'Generating Voice…'
                    : settings.voiceEngine === 'free_browser'
                    ? 'Preview Free Girl Voice'
                    : 'Generate Slide Voice'}
                </span>
              </button>

              {cachedAudio && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#EEF5F0] border border-[#CBE0D2] text-[11px] font-semibold text-[#3C5C47]">
                  <span className="truncate">
                    Audio ready ({cachedAudio.duration.toFixed(1)}s •{' '}
                    {cachedAudio.source === 'gemini' ? 'Gemini AI' : 'Custom'})
                  </span>
                  <button
                    type="button"
                    onClick={onClearSlideVoice}
                    title="Remove audio from this slide"
                    className="p-1 rounded-lg hover:bg-[#DDECE2] text-[#3C5C47] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-semibold text-[#6B645C]">
                  Free Own / External Voice (Unlimited • MP4 Ready)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => audioFileInputRef.current?.click()}
                    className="h-9 px-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F2ECE3] border border-[#E6DFD5] text-[#2D2A26] text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#D97D6E] shrink-0" />
                    <span className="truncate">Upload Audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleRecording}
                    className={`h-9 px-2.5 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      isRecording
                        ? 'bg-[#D9534F] border-[#C13E3A] text-white'
                        : 'bg-[#FAF7F2] hover:bg-[#F2ECE3] border-[#E6DFD5] text-[#2D2A26]'
                    }`}
                  >
                    {isRecording ? (
                      <Square className="w-3.5 h-3.5 shrink-0 fill-current" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-[#D97D6E] shrink-0" />
                    )}
                    <span className="truncate">{isRecording ? 'Stop Rec' : 'Record Mic'}</span>
                  </button>
                </div>
                <input
                  ref={audioFileInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadSlideAudio(file);
                    e.target.value = '';
                  }}
                />
                {micError && <p className="text-[11px] text-[#C13E3A]">{micError}</p>}
              </div>

              {settings.voiceEngine === 'free_browser' ? (
                <p className="text-[11px] leading-relaxed text-[#6B645C]">
                  Browser speech preview is instant &amp; unlimited. For realistic MP4 audio, upload/record a clip above or use 1-Shot Gemini AI (<strong>Generate All Voices</strong>).
                </p>
              ) : (
                <p className="text-[11px] leading-relaxed text-[#6B645C]">
                  Tip: <strong>Generate All Voices</strong> (top bar) packs your entire episode into <strong>1 single Gemini request</strong>—10× more free realistic girl voice per day!
                </p>
              )}
            </AccordionSection>

            <AccordionSection
              title="Viral Captions"
              open={sections.captions}
              onToggle={() => toggleSection('captions')}
              badge={slide.showCaptions ? 'On' : undefined}
            >
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-[#2D2A26]">Show Captions</span>
                <input
                  type="checkbox"
                  checked={slide.showCaptions}
                  onChange={(e) => onUpdateSlide({ showCaptions: e.target.checked })}
                  className="accent-[#D97D6E] w-4 h-4"
                />
              </label>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-[#6B645C]">Caption Style</label>
                <select
                  value={slide.captionStyle}
                  onChange={(e) =>
                    onUpdateSlide({ captionStyle: e.target.value as CaptionStyleId })
                  }
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                >
                  {CAPTION_STYLE_OPTIONS.map((cs) => (
                    <option key={cs.id} value={cs.id}>
                      {cs.label}
                    </option>
                  ))}
                </select>
              </div>
            </AccordionSection>

            <AccordionSection
              title="Speech Bubble"
              open={sections.bubble}
              onToggle={() => toggleSection('bubble')}
              badge={slide.overlays.bubble.enabled ? 'On' : undefined}
            >
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-[#2D2A26]">Enable Bubble</span>
                <input
                  type="checkbox"
                  checked={slide.overlays.bubble.enabled}
                  onChange={(e) =>
                    onUpdateSlide({
                      overlays: {
                        ...slide.overlays,
                        bubble: { ...slide.overlays.bubble, enabled: e.target.checked },
                      },
                    })
                  }
                  className="accent-[#D97D6E] w-4 h-4"
                />
              </label>
              <input
                type="text"
                value={slide.overlays.bubble.text}
                onChange={(e) =>
                  onUpdateSlide({
                    overlays: {
                      ...slide.overlays,
                      bubble: { ...slide.overlays.bubble, text: e.target.value },
                    },
                  })
                }
                placeholder="Bubble text..."
                className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
              />
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#FAF7F2] rounded-xl border border-[#E6DFD5]">
                {(['left', 'center', 'right'] as BubbleTailDirection[]).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    onClick={() =>
                      onUpdateSlide({
                        overlays: {
                          ...slide.overlays,
                          bubble: { ...slide.overlays.bubble, tail: dir },
                        },
                      })
                    }
                    className={`py-1.5 text-xs font-semibold rounded-lg capitalize cursor-pointer ${
                      slide.overlays.bubble.tail === dir
                        ? 'bg-[#FFFFFF] text-[#2D2A26] shadow-xs'
                        : 'text-[#6B645C]'
                    }`}
                  >
                    {dir}
                  </button>
                ))}
              </div>
            </AccordionSection>

            <AccordionSection
              title="Viewer Comment Card"
              open={sections.comment}
              onToggle={() => toggleSection('comment')}
              badge={slide.overlays.comment.enabled ? 'On' : undefined}
            >
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-[#2D2A26]">Enable Card</span>
                <input
                  type="checkbox"
                  checked={slide.overlays.comment.enabled}
                  onChange={(e) =>
                    onUpdateSlide({
                      overlays: {
                        ...slide.overlays,
                        comment: { ...slide.overlays.comment, enabled: e.target.checked },
                      },
                    })
                  }
                  className="accent-[#D97D6E] w-4 h-4"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={slide.overlays.comment.username}
                  onChange={(e) =>
                    onUpdateSlide({
                      overlays: {
                        ...slide.overlays,
                        comment: { ...slide.overlays.comment, username: e.target.value },
                      },
                    })
                  }
                  placeholder="@viewer"
                  className="h-9 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs"
                />
                <input
                  type="text"
                  value={slide.overlays.comment.likes}
                  onChange={(e) =>
                    onUpdateSlide({
                      overlays: {
                        ...slide.overlays,
                        comment: { ...slide.overlays.comment, likes: e.target.value },
                      },
                    })
                  }
                  placeholder="18.4K"
                  className="h-9 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs"
                />
              </div>
              <input
                type="text"
                value={slide.overlays.comment.text}
                onChange={(e) =>
                  onUpdateSlide({
                    overlays: {
                      ...slide.overlays,
                      comment: { ...slide.overlays.comment, text: e.target.value },
                    },
                  })
                }
                placeholder="Comment message..."
                className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs"
              />
            </AccordionSection>

            <AccordionSection
              title="Interactive Poll"
              open={sections.poll}
              onToggle={() => toggleSection('poll')}
              badge={slide.overlays.poll.enabled ? 'On' : undefined}
            >
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-[#2D2A26]">Enable Poll</span>
                <input
                  type="checkbox"
                  checked={slide.overlays.poll.enabled}
                  onChange={(e) =>
                    onUpdateSlide({
                      overlays: {
                        ...slide.overlays,
                        poll: { ...slide.overlays.poll, enabled: e.target.checked },
                      },
                    })
                  }
                  className="accent-[#D97D6E] w-4 h-4"
                />
              </label>
              <input
                type="text"
                value={slide.overlays.poll.question}
                onChange={(e) =>
                  onUpdateSlide({
                    overlays: {
                      ...slide.overlays,
                      poll: { ...slide.overlays.poll, question: e.target.value },
                    },
                  })
                }
                placeholder="Poll question..."
                className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={slide.overlays.poll.optionA}
                  onChange={(e) =>
                    onUpdateSlide({
                      overlays: {
                        ...slide.overlays,
                        poll: { ...slide.overlays.poll, optionA: e.target.value },
                      },
                    })
                  }
                  className="col-span-2 h-9 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={slide.overlays.poll.optionAPct}
                  onChange={(e) => {
                    const a = Math.max(0, Math.min(100, parseInt(e.target.value || '0', 10)));
                    onUpdateSlide({
                      overlays: {
                        ...slide.overlays,
                        poll: { ...slide.overlays.poll, optionAPct: a, optionBPct: 100 - a },
                      },
                    });
                  }}
                  className="h-9 px-2 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={slide.overlays.poll.optionB}
                  onChange={(e) =>
                    onUpdateSlide({
                      overlays: {
                        ...slide.overlays,
                        poll: { ...slide.overlays.poll, optionB: e.target.value },
                      },
                    })
                  }
                  className="col-span-2 h-9 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={slide.overlays.poll.optionBPct}
                  onChange={(e) => {
                    const b = Math.max(0, Math.min(100, parseInt(e.target.value || '0', 10)));
                    onUpdateSlide({
                      overlays: {
                        ...slide.overlays,
                        poll: { ...slide.overlays.poll, optionBPct: b, optionAPct: 100 - b },
                      },
                    });
                  }}
                  className="h-9 px-2 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs font-mono"
                />
              </div>
            </AccordionSection>

            <AccordionSection
              title="VS / = Comparison"
              open={sections.comparison}
              onToggle={() => toggleSection('comparison')}
              badge={slide.overlays.comparison.enabled ? 'On' : undefined}
            >
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-[#2D2A26]">Enable Card</span>
                <input
                  type="checkbox"
                  checked={slide.overlays.comparison.enabled}
                  onChange={(e) =>
                    onUpdateSlide({
                      overlays: {
                        ...slide.overlays,
                        comparison: { ...slide.overlays.comparison, enabled: e.target.checked },
                      },
                    })
                  }
                  className="accent-[#D97D6E] w-4 h-4"
                />
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={slide.overlays.comparison.title}
                  onChange={(e) =>
                    onUpdateSlide({
                      overlays: {
                        ...slide.overlays,
                        comparison: { ...slide.overlays.comparison, title: e.target.value },
                      },
                    })
                  }
                  className="flex-1 h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSlide({
                      overlays: {
                        ...slide.overlays,
                        comparison: {
                          ...slide.overlays.comparison,
                          mode: slide.overlays.comparison.mode === 'vs' ? 'eq' : 'vs',
                        },
                      },
                    })
                  }
                  className="h-9 px-3.5 rounded-xl bg-[#D97D6E] text-white text-xs font-bold cursor-pointer"
                >
                  {slide.overlays.comparison.mode === 'vs' ? 'VS' : '='}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <select
                    value={slide.overlays.comparison.leftChar}
                    onChange={(e) =>
                      onUpdateSlide({
                        overlays: {
                          ...slide.overlays,
                          comparison: {
                            ...slide.overlays.comparison,
                            leftChar: e.target.value as CharacterId,
                          },
                        },
                      })
                    }
                    className="w-full h-8 px-2 rounded-lg bg-[#FAF7F2] border border-[#E6DFD5] text-[11px]"
                  >
                    {CHARACTER_OPTIONS.filter((c) => c.id !== 'custom').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={slide.overlays.comparison.leftOutfit}
                    onChange={(e) =>
                      onUpdateSlide({
                        overlays: {
                          ...slide.overlays,
                          comparison: {
                            ...slide.overlays.comparison,
                            leftOutfit: e.target.value as OutfitId,
                          },
                        },
                      })
                    }
                    className="w-full h-8 px-2 rounded-lg bg-[#FAF7F2] border border-[#E6DFD5] text-[11px]"
                  >
                    {OUTFIT_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={slide.overlays.comparison.leftExpression}
                    onChange={(e) =>
                      onUpdateSlide({
                        overlays: {
                          ...slide.overlays,
                          comparison: {
                            ...slide.overlays.comparison,
                            leftExpression: e.target.value as ExpressionId,
                          },
                        },
                      })
                    }
                    className="w-full h-8 px-2 rounded-lg bg-[#FAF7F2] border border-[#E6DFD5] text-[11px]"
                  >
                    {EXPRESSION_OPTIONS.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <select
                    value={slide.overlays.comparison.rightChar}
                    onChange={(e) =>
                      onUpdateSlide({
                        overlays: {
                          ...slide.overlays,
                          comparison: {
                            ...slide.overlays.comparison,
                            rightChar: e.target.value as CharacterId,
                          },
                        },
                      })
                    }
                    className="w-full h-8 px-2 rounded-lg bg-[#FAF7F2] border border-[#E6DFD5] text-[11px]"
                  >
                    {CHARACTER_OPTIONS.filter((c) => c.id !== 'custom').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={slide.overlays.comparison.rightOutfit}
                    onChange={(e) =>
                      onUpdateSlide({
                        overlays: {
                          ...slide.overlays,
                          comparison: {
                            ...slide.overlays.comparison,
                            rightOutfit: e.target.value as OutfitId,
                          },
                        },
                      })
                    }
                    className="w-full h-8 px-2 rounded-lg bg-[#FAF7F2] border border-[#E6DFD5] text-[11px]"
                  >
                    {OUTFIT_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={slide.overlays.comparison.rightExpression}
                    onChange={(e) =>
                      onUpdateSlide({
                        overlays: {
                          ...slide.overlays,
                          comparison: {
                            ...slide.overlays.comparison,
                            rightExpression: e.target.value as ExpressionId,
                          },
                        },
                      })
                    }
                    className="w-full h-8 px-2 rounded-lg bg-[#FAF7F2] border border-[#E6DFD5] text-[11px]"
                  >
                    {EXPRESSION_OPTIONS.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </AccordionSection>
          </>
        ) : (
          <>
            <AccordionSection
              title="HUD Ribbon & Countdown"
              open={sections.hudRibbon}
              onToggle={() => toggleSection('hudRibbon')}
              badge={slide.hud.enabled ? 'On' : undefined}
            >
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-[#2D2A26]">Show Top Story HUD</span>
                <input
                  type="checkbox"
                  checked={slide.hud.enabled}
                  onChange={(e) =>
                    onUpdateSlide({ hud: { ...slide.hud, enabled: e.target.checked } })
                  }
                  className="accent-[#D97D6E] w-4 h-4"
                />
              </label>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#2D2A26]">Bottom Tag Ribbon</label>
                <input
                  type="text"
                  value={slide.hud.tagText}
                  onChange={(e) =>
                    onUpdateSlide({ hud: { ...slide.hud, tagText: e.target.value } })
                  }
                  placeholder="DAY 1 • ROCK BOTTOM"
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <label className="font-semibold text-[#2D2A26]">Days Till Graduation</label>
                  <span className="font-mono tabular-nums text-[#D97D6E] font-bold">
                    {slide.hud.daysLeft}d
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={slide.hud.daysLeft}
                  onChange={(e) =>
                    onUpdateSlide({
                      hud: { ...slide.hud, daysLeft: parseInt(e.target.value, 10) },
                    })
                  }
                  className="cozy-slider"
                />
              </div>
            </AccordionSection>

            <AccordionSection
              title="Progress Meters"
              open={sections.hudMeters}
              onToggle={() => toggleSection('hudMeters')}
            >
              <div className="space-y-2.5">
                <div className="flex justify-between text-xs">
                  <label className="font-semibold text-[#2D2A26]">Glow-Up %</label>
                  <span className="font-mono tabular-nums text-[#6B645C]">
                    {slide.hud.glowUpPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={slide.hud.glowUpPct}
                  onChange={(e) =>
                    onUpdateSlide({
                      hud: { ...slide.hud, glowUpPct: parseInt(e.target.value, 10) },
                    })
                  }
                  className="cozy-slider"
                />
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#6B645C]">Delta Badge</span>
                  <input
                    type="number"
                    min={-100}
                    max={100}
                    value={slide.hud.glowUpDelta}
                    onChange={(e) =>
                      onUpdateSlide({
                        hud: { ...slide.hud, glowUpDelta: parseInt(e.target.value || '0', 10) },
                      })
                    }
                    className="w-20 h-8 px-2.5 rounded-lg bg-[#FAF7F2] border border-[#E6DFD5] text-right font-mono"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-[#E6DFD5]">
                <div className="flex justify-between text-xs">
                  <label className="font-semibold text-[#2D2A26]">Confidence %</label>
                  <span className="font-mono tabular-nums text-[#6B645C]">
                    {slide.hud.confidencePct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={slide.hud.confidencePct}
                  onChange={(e) =>
                    onUpdateSlide({
                      hud: { ...slide.hud, confidencePct: parseInt(e.target.value, 10) },
                    })
                  }
                  className="cozy-slider"
                />
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#6B645C]">Delta Badge</span>
                  <input
                    type="number"
                    min={-100}
                    max={100}
                    value={slide.hud.confidenceDelta}
                    onChange={(e) =>
                      onUpdateSlide({
                        hud: {
                          ...slide.hud,
                          confidenceDelta: parseInt(e.target.value || '0', 10),
                        },
                      })
                    }
                    className="w-20 h-8 px-2.5 rounded-lg bg-[#FAF7F2] border border-[#E6DFD5] text-right font-mono"
                  />
                </div>
              </div>
            </AccordionSection>
          </>
        )}
      </div>
    </aside>
  );
}
