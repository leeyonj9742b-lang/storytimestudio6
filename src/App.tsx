import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppSettings,
  CharacterSlot,
  ExportResult,
  Slide,
} from './types/studio';
import {
  createDefaultOverlayState,
  createSampleEpisode,
  POSE_PRESETS,
} from './data/presets';
import { loadSettings, loadSlides, saveSettings, saveSlides } from './services/storage';
import {
  clearSlideVoiceCache,
  getCachedSlideVoice,
  importAudioBlobForSlide,
  playAudioBuffer,
  playEffectSfx,
  stopActiveAudio,
} from './services/audioEngine';
import {
  autoEditScriptWithGemini,
  generateEpisodeVoiceoverOneShot,
  generateSlideVoiceover,
} from './services/geminiService';
import {
  estimateFreeVoiceDuration,
  getFreeVoiceDisplayName,
  speakFreeVoice,
  stopFreeVoice,
} from './services/freeVoiceEngine';
import { exportEpisodeVideo } from './services/videoExporter';
import { TopBar } from './components/TopBar';
import { LeftPanel } from './components/LeftPanel';
import { RightPanel } from './components/RightPanel';
import { StageViewport } from './components/StageViewport';
import { TimelineStrip } from './components/TimelineStrip';
import { AutoEditModal, ExportModal, SettingsModal } from './components/Modals';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [slides, setSlides] = useState<Slide[]>(() => loadSlides());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeSlideId, setActiveSlideId] = useState<string>(() => loadSlides()[0]?.id || 'slide-1');
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);

  const [leftCollapsed, setLeftCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1280 : false
  );
  const [rightCollapsed, setRightCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1280 : false
  );

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [playMode, setPlayMode] = useState<'slide' | 'episode'>('slide');
  const [slideTime, setSlideTime] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  // Modals
  const [showSettings, setShowSettings] = useState(false);
  const [showAutoEdit, setShowAutoEdit] = useState(false);
  const [autoEditBusy, setAutoEditBusy] = useState(false);

  // Voice generation state
  const [isGeneratingSlideVoice, setIsGeneratingSlideVoice] = useState(false);
  const [isGeneratingAllVoices, setIsGeneratingAllVoices] = useState(false);
  const [voiceGenProgress, setVoiceGenProgress] = useState('');

  // Export state
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  // Toast notice
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  // Persist slides & settings automatically
  useEffect(() => {
    saveSlides(slides);
  }, [slides]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const activeSlideIndex = Math.max(
    0,
    slides.findIndex((s) => s.id === activeSlideId)
  );
  const activeSlide = slides[activeSlideIndex] || slides[0];

  // Ensure selected character stays valid when switching slides
  useEffect(() => {
    if (!activeSlide) return;
    if (!selectedCharId || !activeSlide.characters.some((c) => c.id === selectedCharId)) {
      setSelectedCharId(activeSlide.characters[0]?.id || null);
    }
  }, [activeSlide, selectedCharId]);

  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    stopActiveAudio();
    stopFreeVoice();
  }, []);

  const triggerSlideAudio = useCallback(
    (slide: Slide) => {
      stopActiveAudio();
      stopFreeVoice();
      if (settings.muted) return;
      playEffectSfx(slide.effect, false);
      if (settings.voiceEngine === 'free_browser') {
        speakFreeVoice(slide, settings.freeVoiceName);
        return;
      }
      const cached = getCachedSlideVoice(slide, settings.voicePreset);
      if (cached) {
        playAudioBuffer(cached.audioBuffer, false);
      }
    },
    [settings.muted, settings.voiceEngine, settings.voicePreset, settings.freeVoiceName]
  );

  const playSlide = useCallback(() => {
    if (!activeSlide) return;
    setPlayMode('slide');
    setSlideTime(0);
    setIsPlaying(true);
    triggerSlideAudio(activeSlide);
  }, [activeSlide, triggerSlideAudio]);

  const playEpisode = useCallback(() => {
    if (!slides.length) return;
    setPlayMode('episode');
    setActiveSlideId(slides[0].id);
    setSlideTime(0);
    setIsPlaying(true);
    triggerSlideAudio(slides[0]);
  }, [slides, triggerSlideAudio]);

  const enterFullscreen = useCallback(() => {
    setFullscreen(true);
    playEpisode();
  }, [playEpisode]);

  // Playback rAF loop
  useEffect(() => {
    if (!isPlaying || !activeSlide) return;
    let rafId = 0;
    let lastWall = performance.now();
    let elapsed = slideTime;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastWall) / 1000);
      lastWall = now;
      elapsed += dt;

      if (elapsed >= activeSlide.duration) {
        if (playMode === 'episode' && activeSlideIndex < slides.length - 1) {
          const nextSlide = slides[activeSlideIndex + 1];
          setActiveSlideId(nextSlide.id);
          setSlideTime(0);
          triggerSlideAudio(nextSlide);
          return;
        }
        setSlideTime(0);
        setIsPlaying(false);
        stopActiveAudio();
        stopFreeVoice();
        if (fullscreen) setFullscreen(false);
        return;
      }

      setSlideTime(elapsed);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, activeSlide, activeSlideIndex, playMode, slides, fullscreen, triggerSlideAudio]);

  // Keyboard shortcuts (Space to play/pause, Esc to close modals/exit fullscreen)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.code === 'Escape') {
        if (fullscreen) {
          setFullscreen(false);
          stopPlayback();
        } else if (showSettings) {
          setShowSettings(false);
        } else if (showAutoEdit) {
          setShowAutoEdit(false);
        } else if (exportModalOpen && !isExporting) {
          setExportModalOpen(false);
        }
        return;
      }

      if (e.code === 'Space' && !inInput && !showSettings && !showAutoEdit && !exportModalOpen) {
        e.preventDefault();
        if (isPlaying) {
          stopPlayback();
        } else {
          playSlide();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreen, showSettings, showAutoEdit, exportModalOpen, isExporting, isPlaying, playSlide, stopPlayback]);

  // Slide & character mutation helpers
  const updateActiveSlide = (patch: Partial<Slide>) => {
    setSlides((prev) =>
      prev.map((s) => (s.id === activeSlide.id ? { ...s, ...patch } : s))
    );
  };

  const updateCharacter = (charId: string, patch: Partial<CharacterSlot>) => {
    setSlides((prev) =>
      prev.map((s) => {
        if (s.id !== activeSlide.id) return s;
        return {
          ...s,
          characters: s.characters.map((c) => (c.id === charId ? { ...c, ...patch } : c)),
        };
      })
    );
  };

  const addCharacter = () => {
    if (activeSlide.characters.length >= 3) return;
    const pool = ['lara', 'maya', 'liam', 'chloe', 'miller', 'zoe'] as const;
    const used = new Set(activeSlide.characters.map((c) => c.characterId));
    const pick = pool.find((id) => !used.has(id)) || 'liam';
    const slot: CharacterSlot = {
      id: uid('char'),
      characterId: pick,
      x: activeSlide.characters.length === 1 ? 0.68 : 0.5,
      yOffset: 0,
      scale: 0.96,
      flipX: activeSlide.characters.length > 0,
      posture: 'standing',
      outfit: 'signature',
      expression: 'happy',
      skinConditions: [],
      facialOverlay: 'none',
      posePreset: 'neutral',
      useManualArmFK: false,
      arms: { ...POSE_PRESETS.neutral.arms },
      leftHandProp: 'none',
      rightHandProp: 'none',
      isSpeaker: false,
    };
    updateActiveSlide({ characters: [...activeSlide.characters, slot] });
    setSelectedCharId(slot.id);
  };

  const removeCharacter = (charId: string) => {
    if (activeSlide.characters.length <= 1) return;
    const next = activeSlide.characters.filter((c) => c.id !== charId);
    updateActiveSlide({ characters: next });
    setSelectedCharId(next[0]?.id || null);
  };

  const addSlide = () => {
    const newSlide: Slide = {
      id: uid('slide'),
      title: `Scene ${slides.length + 1}`,
      duration: 4.0,
      background: 'cozy_bedroom',
      tableMode: 'auto',
      tableProp: 'none',
      effect: 'none',
      characters: [
        {
          id: uid('char'),
          characterId: 'lara',
          x: 0.5,
          yOffset: 0,
          scale: 1.0,
          flipX: false,
          posture: 'standing',
          outfit: 'signature',
          expression: 'happy',
          skinConditions: [],
          facialOverlay: 'none',
          posePreset: 'waving',
          useManualArmFK: false,
          arms: { ...POSE_PRESETS.waving.arms },
          leftHandProp: 'none',
          rightHandProp: 'none',
          isSpeaker: true,
        },
      ],
      dialogue: 'Add your next storytime line right here!',
      speakerName: 'Lara',
      emotionOverride: 'auto',
      captionStyle: settings.defaultCaptionStyle,
      showCaptions: true,
      hud: {
        ...activeSlide.hud,
      },
      overlays: createDefaultOverlayState(),
    };
    setSlides((prev) => [...prev, newSlide]);
    setActiveSlideId(newSlide.id);
    setSlideTime(0);
  };

  const duplicateSlide = (id: string) => {
    const idx = slides.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const src = slides[idx];
    const copy: Slide = {
      ...JSON.parse(JSON.stringify(src)),
      id: uid('slide'),
      title: `${src.title} Copy`,
    };
    copy.characters = copy.characters.map((c) => ({ ...c, id: uid('char') }));
    setSlides((prev) => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
    setActiveSlideId(copy.id);
  };

  const deleteSlide = (id: string) => {
    if (slides.length <= 1) return;
    const idx = slides.findIndex((s) => s.id === id);
    const next = slides.filter((s) => s.id !== id);
    setSlides(next);
    if (id === activeSlideId) {
      setActiveSlideId(next[Math.max(0, idx - 1)].id);
      setSlideTime(0);
    }
  };

  const moveSlide = (id: string, dir: -1 | 1) => {
    const idx = slides.findIndex((s) => s.id === id);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= slides.length) return;
    const copy = [...slides];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setSlides(copy);
  };

  // AI Auto-Edit Script
  const handleRunAutoEdit = async (script: string) => {
    setAutoEditBusy(true);
    try {
      const res = await autoEditScriptWithGemini(
        script,
        settings.autoEditEngine,
        settings.defaultCaptionStyle
      );
      if (res.slides.length > 0) {
        const allParsedSlides = [...res.slides];
        stopPlayback();
        setSlides(allParsedSlides);
        setActiveSlideId(allParsedSlides[0].id);
        setSelectedCharId(allParsedSlides[0].characters[0]?.id || null);
        setSlideTime(0);
        setShowAutoEdit(false);
        showToast(
          res.notice ||
            `Built ${allParsedSlides.length} slides using ${
              res.usedSource === 'gemini' ? 'Gemini AI' : 'local parser'
            }.`
        );
      } else {
        showToast('Could not find any scenes in that script.');
      }
    } finally {
      setAutoEditBusy(false);
    }
  };

  // Voice generation for single slide (Gemini AI or instant Unlimited Free Girl Voice)
  const handleGenerateSlideVoice = async () => {
    if (!activeSlide) return;
    if (settings.voiceEngine === 'free_browser') {
      const est = estimateFreeVoiceDuration(activeSlide);
      updateActiveSlide({ duration: est });
      const ok = speakFreeVoice(activeSlide, settings.freeVoiceName);
      if (ok) {
        const label = getFreeVoiceDisplayName(settings.freeVoiceName);
        showToast(`Playing free girl voice (${label}, ${est.toFixed(1)}s — unlimited!).`);
      } else {
        showToast('Your browser does not support free speech synthesis.');
      }
      return;
    }

    setIsGeneratingSlideVoice(true);
    try {
      const res = await generateSlideVoiceover(activeSlide, settings.voicePreset);
      if (res.ok && res.duration) {
        const synced = Math.round((res.duration + 0.35) * 10) / 10;
        updateActiveSlide({ duration: Math.max(1.5, Math.min(12, synced)) });
        showToast(
          res.cached
            ? 'Loaded cached AI voice clip!'
            : `Generated ${settings.voicePreset} voice (${res.duration.toFixed(1)}s).`
        );
      } else {
        showToast(res.error || 'Could not generate AI voiceover.');
      }
    } finally {
      setIsGeneratingSlideVoice(false);
    }
  };

  // Upload any external audio clip (CapCut / ElevenLabs / phone voice memo) to the active slide
  const handleUploadSlideAudio = async (file: File) => {
    if (!activeSlide) return;
    try {
      const { duration } = await importAudioBlobForSlide(activeSlide, settings.voicePreset, file);
      const synced = Math.max(1.2, Math.min(20, Math.round((duration + 0.25) * 10) / 10));
      updateActiveSlide({ duration: synced });
      const cached = getCachedSlideVoice(activeSlide, settings.voicePreset);
      if (cached && !settings.muted) {
        stopActiveAudio();
        stopFreeVoice();
        playAudioBuffer(cached.audioBuffer, false);
      }
      showToast(`Attached "${file.name}" (${duration.toFixed(1)}s) — ready for MP4 export!`);
    } catch {
      showToast('Could not decode that audio file. Try MP3, WAV, or M4A.');
    }
  };

  // Attach a freshly recorded browser mic clip to the active slide
  const handleRecordedSlideAudio = async (blob: Blob) => {
    if (!activeSlide) return;
    try {
      const { duration } = await importAudioBlobForSlide(activeSlide, settings.voicePreset, blob);
      const synced = Math.max(1.2, Math.min(20, Math.round((duration + 0.25) * 10) / 10));
      updateActiveSlide({ duration: synced });
      const cached = getCachedSlideVoice(activeSlide, settings.voicePreset);
      if (cached && !settings.muted) {
        stopActiveAudio();
        stopFreeVoice();
        playAudioBuffer(cached.audioBuffer, false);
      }
      showToast(`Saved your voice recording (${duration.toFixed(1)}s) — included in MP4 export!`);
    } catch {
      showToast('Could not save microphone recording.');
    }
  };

  const handleClearSlideVoice = () => {
    if (!activeSlide) return;
    clearSlideVoiceCache(activeSlide);
    stopActiveAudio();
    showToast('Cleared audio clip from this slide.');
  };

  // Voice generation for all slides:
  // Uses 1 SINGLE Gemini TTS request for the whole episode (10x Free Tier quota!) and slices per scene.
  const handleGenerateAllVoices = async () => {
    if (isGeneratingAllVoices) return;
    if (settings.voiceEngine === 'free_browser') {
      const updated = slides.map((s) =>
        s.dialogue.trim() ? { ...s, duration: estimateFreeVoiceDuration(s) } : s
      );
      setSlides(updated);
      showToast('All slides synced for Browser Speech — press Play Episode!');
      return;
    }

    setIsGeneratingAllVoices(true);
    setVoiceGenProgress('1-Shot Episode…');

    try {
      const res = await generateEpisodeVoiceoverOneShot(slides, settings.voicePreset);

      if (Object.keys(res.durations).length > 0) {
        setSlides((prev) =>
          prev.map((s) => {
            const d = res.durations[s.id];
            if (!d) return s;
            return {
              ...s,
              duration: Math.max(1.5, Math.min(14, Math.round((d + 0.3) * 10) / 10)),
            };
          })
        );
      }

      if (res.ok) {
        if (res.count === 0 && res.cachedCount > 0) {
          showToast(`All ${res.cachedCount} slide voices are already cached and ready!`);
        } else {
          showToast(
            `Ready! Generated ${res.count} realistic ${settings.voicePreset} scenes in just 1 request (saves your daily quota!).`
          );
        }
      } else {
        showToast(res.error || 'Could not generate episode voiceover.');
      }
    } finally {
      setIsGeneratingAllVoices(false);
      setVoiceGenProgress('');
    }
  };

  // Client-side MP4 / WebM Export
  const handleStartExport = async (withAudio: boolean) => {
    stopPlayback();
    if (exportResult?.objectUrl) {
      URL.revokeObjectURL(exportResult.objectUrl);
    }
    setExportResult(null);
    setExportError(null);
    setExportProgress(0);
    setExportStatus('Initializing encoder…');
    setExportModalOpen(true);
    setIsExporting(true);

    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const res = await exportEpisodeVideo({
        slides,
        withAudio,
        voicePreset: settings.voicePreset,
        onProgress: (pct, label) => {
          setExportProgress(pct);
          setExportStatus(label);
        },
        signal: controller.signal,
      });
      setExportResult(res);
    } catch (err) {
      if (controller.signal.aborted) {
        setExportModalOpen(false);
      } else {
        setExportError(err instanceof Error ? err.message : 'Could not export video.');
      }
    } finally {
      setIsExporting(false);
      exportAbortRef.current = null;
    }
  };

  const handleCancelExport = () => {
    exportAbortRef.current?.abort();
  };

  const handleResetSample = () => {
    stopPlayback();
    const fresh = createSampleEpisode();
    setSlides(fresh);
    setActiveSlideId(fresh[0].id);
    setSlideTime(0);
    showToast('Reset to the sample 5-slide 30-Day Glow-Up episode.');
  };

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#FAF7F2] text-[#2D2A26]">
      <TopBar
        muted={settings.muted}
        isGeneratingVoices={isGeneratingAllVoices}
        voiceGenProgress={voiceGenProgress}
        onOpenAutoEdit={() => setShowAutoEdit(true)}
        onGenerateAllVoices={handleGenerateAllVoices}
        onToggleMute={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
        onPlayFullscreen={enterFullscreen}
        onStartExport={handleStartExport}
        onOpenSettings={() => setShowSettings(true)}
      />

      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {(!leftCollapsed || !rightCollapsed) && (
          <div
            onClick={() => {
              setLeftCollapsed(true);
              setRightCollapsed(true);
            }}
            className="hidden max-xl:block fixed inset-0 top-[52px] bottom-[110px] bg-[#2D2A26]/20 z-30"
          />
        )}
        <LeftPanel
          slide={activeSlide}
          selectedCharId={selectedCharId}
          collapsed={leftCollapsed}
          onToggleCollapse={() => setLeftCollapsed((v) => !v)}
          onSelectChar={setSelectedCharId}
          onUpdateSlide={updateActiveSlide}
          onUpdateCharacter={updateCharacter}
          onAddCharacter={addCharacter}
          onRemoveCharacter={removeCharacter}
        />

        <StageViewport
          slide={activeSlide}
          prevSlide={activeSlideIndex > 0 ? slides[activeSlideIndex - 1] : null}
          slideIndex={activeSlideIndex}
          totalSlides={slides.length}
          slideTime={slideTime}
          isPlaying={isPlaying}
          playMode={playMode}
          selectedCharId={selectedCharId}
          fullscreen={fullscreen}
          onSelectChar={setSelectedCharId}
          onMoveCharacter={(charId, x) => updateCharacter(charId, { x })}
          onPlaySlide={playSlide}
          onPlayEpisode={playEpisode}
          onStopPlayback={stopPlayback}
          onExitFullscreen={() => {
            setFullscreen(false);
            stopPlayback();
          }}
        />

        <RightPanel
          slide={activeSlide}
          settings={settings}
          collapsed={rightCollapsed}
          isGeneratingSlideVoice={isGeneratingSlideVoice}
          onToggleCollapse={() => setRightCollapsed((v) => !v)}
          onUpdateSlide={updateActiveSlide}
          onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
          onGenerateSlideVoice={handleGenerateSlideVoice}
          onUploadSlideAudio={handleUploadSlideAudio}
          onRecordedSlideAudio={handleRecordedSlideAudio}
          onClearSlideVoice={handleClearSlideVoice}
        />
      </div>

      <TimelineStrip
        slides={slides}
        activeSlideId={activeSlide.id}
        onSelectSlide={(id) => {
          stopPlayback();
          setActiveSlideId(id);
          setSlideTime(0);
        }}
        onAddSlide={addSlide}
        onDuplicateSlide={duplicateSlide}
        onDeleteSlide={deleteSlide}
        onMoveSlide={moveSlide}
      />

      {/* Modals */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onSave={(next) => {
            setSettings(next);
            showToast('Settings saved to browser storage.');
          }}
          onResetSample={handleResetSample}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showAutoEdit && (
        <AutoEditModal
          busy={autoEditBusy}
          onRunAutoEdit={handleRunAutoEdit}
          onClose={() => setShowAutoEdit(false)}
        />
      )}

      {exportModalOpen && (
        <ExportModal
          isExporting={isExporting}
          progressPct={exportProgress}
          statusLabel={exportStatus}
          errorMsg={exportError}
          result={exportResult}
          onCancel={handleCancelExport}
          onPlayFullscreen={enterFullscreen}
          onClose={() => setExportModalOpen(false)}
        />
      )}

      {/* Subtle Toast Notice */}
      {toast && (
        <div className="fixed bottom-[122px] left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-[#2D2A26] text-[#FAF7F2] text-xs font-semibold shadow-lg whitespace-nowrap max-w-[90vw] truncate">
          {toast}
        </div>
      )}
    </div>
  );
}
