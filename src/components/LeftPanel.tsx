import { useState, type ReactNode } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FlipHorizontal2,
  Layers,
  Plus,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import type {
  CharacterId,
  CharacterSlot,
  SkinConditionId,
  Slide,
  TableMode,
} from '../types/studio';
import {
  BACKGROUND_OPTIONS,
  CHARACTER_OPTIONS,
  CHARACTER_PROFILES,
  EFFECT_OPTIONS,
  EXPRESSION_OPTIONS,
  FACIAL_OVERLAY_OPTIONS,
  OUTFIT_OPTIONS,
  POSE_OPTIONS,
  POSE_PRESETS,
  PROP_OPTIONS,
  SKIN_CONDITION_OPTIONS,
  TRANSITION_OPTIONS,
} from '../data/presets';

interface AccordionSectionProps {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

function AccordionSection({ title, open, onToggle, children }: AccordionSectionProps) {
  return (
    <div className="shrink-0 rounded-2xl border border-[#E6DFD5] bg-[#FAF7F2]/60 overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full shrink-0 px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-[#FAF7F2] transition-colors cursor-pointer"
      >
        <span className="text-xs font-bold text-[#2D2A26] leading-snug">{title}</span>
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

interface LeftPanelProps {
  slide: Slide;
  selectedCharId: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectChar: (id: string) => void;
  onUpdateSlide: (patch: Partial<Slide>) => void;
  onUpdateCharacter: (charId: string, patch: Partial<CharacterSlot>) => void;
  onAddCharacter: () => void;
  onRemoveCharacter: (charId: string) => void;
}

export function LeftPanel({
  slide,
  selectedCharId,
  collapsed,
  onToggleCollapse,
  onSelectChar,
  onUpdateSlide,
  onUpdateCharacter,
  onAddCharacter,
  onRemoveCharacter,
}: LeftPanelProps) {
  const [tab, setTab] = useState<'scene' | 'character'>('character');
  const [sections, setSections] = useState({
    sceneSetup: true,
    tableEffects: true,
    castList: true,
    look: true,
    pose: true,
    skin: false,
    props: false,
  });

  const toggleSection = (key: keyof typeof sections) =>
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const activeChar =
    slide.characters.find((c) => c.id === selectedCharId) || slide.characters[0] || null;

  const toggleSkinCondition = (cond: SkinConditionId) => {
    if (!activeChar) return;
    const exists = activeChar.skinConditions.includes(cond);
    const next = exists
      ? activeChar.skinConditions.filter((c) => c !== cond)
      : [...activeChar.skinConditions, cond];
    onUpdateCharacter(activeChar.id, { skinConditions: next });
  };

  const handleCustomPngUpload = (file: File | undefined) => {
    if (!file || !activeChar) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateCharacter(activeChar.id, {
          characterId: 'custom',
          customImageUrl: reader.result,
          customName: file.name.replace(/\.[^.]+$/, ''),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  if (collapsed) {
    return (
      <aside className="w-10 shrink-0 bg-[#FFFFFF] border-r border-[#E6DFD5] flex flex-col items-center py-3 gap-3 z-20">
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand Scene & Cast Panel"
          className="w-7 h-7 rounded-xl bg-[#FAF7F2] hover:bg-[#F2ECE3] border border-[#E6DFD5] flex items-center justify-center text-[#2D2A26] cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <span className="text-[11px] font-semibold text-[#6B645C] [writing-mode:vertical-rl] rotate-180 select-none">
          Scene &amp; Cast
        </span>
      </aside>
    );
  }

  return (
    <aside className="w-[310px] shrink-0 h-full max-h-[calc(100vh-162px)] bg-[#FFFFFF] border-r border-[#E6DFD5] flex flex-col min-h-0 overflow-hidden max-xl:fixed max-xl:top-[52px] max-xl:bottom-[110px] max-xl:left-0 max-xl:h-auto max-xl:z-40 max-xl:shadow-2xl">
      {/* Header + Tabs */}
      <div className="px-4 py-3 border-b border-[#E6DFD5] flex items-center gap-2 shrink-0 bg-[#FFFFFF]">
        <div className="flex-1 flex bg-[#FAF7F2] p-1 rounded-xl border border-[#E6DFD5]">
          <button
            type="button"
            onClick={() => setTab('scene')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'scene'
                ? 'bg-[#FFFFFF] text-[#2D2A26] shadow-xs'
                : 'text-[#6B645C] hover:text-[#2D2A26]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>Scene</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('character')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'character'
                ? 'bg-[#FFFFFF] text-[#2D2A26] shadow-xs'
                : 'text-[#6B645C] hover:text-[#2D2A26]'
            }`}
          >
            <UserRound className="w-3.5 h-3.5 shrink-0" />
            <span>Cast</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          title="Collapse panel"
          className="w-8 h-8 rounded-xl border border-[#E6DFD5] bg-[#FAF7F2] hover:bg-[#F2ECE3] flex items-center justify-center text-[#6B645C] shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body with Generous Padding & Accordions */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden cozy-scroll p-4 pb-24 flex flex-col gap-3">
        {tab === 'scene' ? (
          <>
            <AccordionSection
              title="Scene Setup"
              open={sections.sceneSetup}
              onToggle={() => toggleSection('sceneSetup')}
            >
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#2D2A26]">Slide Title</label>
                <input
                  type="text"
                  value={slide.title}
                  onChange={(e) => onUpdateSlide({ title: e.target.value })}
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#2D2A26]">Background</label>
                <select
                  value={slide.background}
                  onChange={(e) =>
                    onUpdateSlide({ background: e.target.value as Slide['background'] })
                  }
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                >
                  {BACKGROUND_OPTIONS.map((bg) => (
                    <option key={bg.id} value={bg.id}>
                      {bg.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-[#2D2A26]">Slide Duration</label>
                  <span className="font-mono tabular-nums text-[#6B645C]">
                    {slide.duration.toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={1.5}
                  max={12}
                  step={0.1}
                  value={slide.duration}
                  onChange={(e) => onUpdateSlide({ duration: parseFloat(e.target.value) })}
                  className="cozy-slider"
                />
              </div>
            </AccordionSection>

            <AccordionSection
              title="Table & Screen Effects"
              open={sections.tableEffects}
              onToggle={() => toggleSection('tableEffects')}
            >
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#2D2A26]">Foreground Table</label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#FAF7F2] rounded-xl border border-[#E6DFD5]">
                  {(['auto', 'on', 'off'] as TableMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateSlide({ tableMode: mode })}
                      className={`py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors cursor-pointer ${
                        slide.tableMode === mode
                          ? 'bg-[#FFFFFF] text-[#2D2A26] shadow-xs'
                          : 'text-[#6B645C]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#2D2A26]">Table Prop</label>
                <select
                  value={slide.tableProp}
                  onChange={(e) =>
                    onUpdateSlide({ tableProp: e.target.value as Slide['tableProp'] })
                  }
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                >
                  {PROP_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="block text-xs font-semibold text-[#2D2A26] leading-snug">
                  Screen Effect &amp; SFX
                </label>
                <select
                  value={slide.effect}
                  onChange={(e) =>
                    onUpdateSlide({ effect: e.target.value as Slide['effect'] })
                  }
                  className="w-full h-9 shrink-0 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                >
                  {EFFECT_OPTIONS.map((fx) => (
                    <option key={fx.id} value={fx.id}>
                      {fx.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Spoiler Blur ("Mystery Blur") */}
              <div className="flex flex-col gap-2 pt-2 border-t border-[#E6DFD5]/80">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-xs font-semibold text-[#2D2A26] leading-snug">
                    Spoiler Blur (Mystery Reveal)
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(slide.spoilerBlur)}
                    onChange={(e) =>
                      onUpdateSlide({
                        spoilerBlur: e.target.checked,
                        spoilerBlurPx: slide.spoilerBlurPx ?? 14,
                      })
                    }
                    className="accent-[#D97D6E] w-4 h-4 shrink-0"
                  />
                </label>
                {slide.spoilerBlur && (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#6B645C] font-medium">Blur Intensity</span>
                      <span className="font-mono tabular-nums text-[#6B645C]">
                        {Math.round(slide.spoilerBlurPx ?? 14)}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      step={1}
                      value={slide.spoilerBlurPx ?? 14}
                      onChange={(e) =>
                        onUpdateSlide({ spoilerBlurPx: parseInt(e.target.value, 10) })
                      }
                      className="cozy-slider"
                    />
                  </div>
                )}
              </div>

              {/* Fast Forward Time-Lapse */}
              <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
                <span className="text-xs font-semibold text-[#2D2A26] leading-snug">
                  Fast Forward (&gt;&gt;) Time-Lapse
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(slide.fastForward)}
                  onChange={(e) => onUpdateSlide({ fastForward: e.target.checked })}
                  className="accent-[#7FA38D] w-4 h-4 shrink-0"
                />
              </label>

              {/* Scene-to-Scene Transition */}
              <div className="flex flex-col gap-1.5 pt-2 border-t border-[#E6DFD5]/80">
                <label className="block text-xs font-semibold text-[#2D2A26] leading-snug">
                  Transition Into This Slide
                </label>
                <select
                  value={slide.transition ?? 'cut'}
                  onChange={(e) =>
                    onUpdateSlide({
                      transition: e.target.value as NonNullable<Slide['transition']>,
                    })
                  }
                  className="w-full h-9 shrink-0 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                >
                  {TRANSITION_OPTIONS.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.label}
                    </option>
                  ))}
                </select>
              </div>
            </AccordionSection>
          </>
        ) : (
          <>
            <AccordionSection
              title={`Cast Members (${slide.characters.length}/3)`}
              open={sections.castList}
              onToggle={() => toggleSection('castList')}
            >
              <div className="flex flex-col gap-2">
                {slide.characters.map((c) => {
                  const isActive = activeChar?.id === c.id;
                  const label =
                    c.characterId === 'custom'
                      ? c.customName || 'Custom PNG'
                      : CHARACTER_PROFILES[c.characterId].name;
                  return (
                    <div
                      key={c.id}
                      onClick={() => onSelectChar(c.id)}
                      className={`px-3 py-2 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#FDF4F2] border-[#D97D6E] text-[#2D2A26]'
                          : 'bg-[#FAF7F2] border-[#E6DFD5] text-[#6B645C] hover:text-[#2D2A26]'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{label}</div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-[#6B645C] capitalize">
                          {c.expression}
                        </span>
                        {slide.characters.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveCharacter(c.id);
                            }}
                            className="p-1 rounded-lg hover:bg-[#FFFFFF] text-[#6B645C] hover:text-[#C34C3E] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={slide.characters.length >= 3}
                onClick={onAddCharacter}
                className="w-full h-9 rounded-xl bg-[#FAF7F2] hover:bg-[#F2ECE3] border border-dashed border-[#D5CBBF] disabled:opacity-40 text-xs font-semibold text-[#2D2A26] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Character</span>
              </button>
            </AccordionSection>

            {activeChar && (
              <>
                <AccordionSection
                  title="Character & Look"
                  open={sections.look}
                  onToggle={() => toggleSection('look')}
                >
                  <div className="flex flex-col gap-1.5">
                    <label className="block text-xs font-semibold text-[#2D2A26] leading-snug">Character</label>
                    <select
                      value={activeChar.characterId}
                      onChange={(e) =>
                        onUpdateCharacter(activeChar.id, {
                          characterId: e.target.value as CharacterId,
                        })
                      }
                      className="w-full h-9 shrink-0 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                    >
                      {CHARACTER_OPTIONS.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {activeChar.characterId === 'custom' && (
                    <label className="w-full shrink-0 py-2.5 px-3 rounded-xl border border-dashed border-[#D97D6E] bg-[#FDF4F2] text-xs font-semibold text-[#C36455] flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#FAEAE7]">
                      <Upload className="w-3.5 h-3.5 shrink-0" />
                      <span>Upload Character PNG</span>
                      <input
                        type="file"
                        accept="image/png,image/webp,image/jpeg"
                        className="hidden"
                        onChange={(e) => handleCustomPngUpload(e.target.files?.[0])}
                      />
                    </label>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <label className="block text-xs font-semibold text-[#2D2A26] leading-snug">Outfit</label>
                    <select
                      value={activeChar.outfit}
                      onChange={(e) =>
                        onUpdateCharacter(activeChar.id, {
                          outfit: e.target.value as CharacterSlot['outfit'],
                        })
                      }
                      className="w-full h-9 shrink-0 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                    >
                      {OUTFIT_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="block text-xs font-semibold text-[#2D2A26] leading-snug">Expression</label>
                    <select
                      value={activeChar.expression}
                      onChange={(e) =>
                        onUpdateCharacter(activeChar.id, {
                          expression: e.target.value as CharacterSlot['expression'],
                        })
                      }
                      className="w-full h-9 shrink-0 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                    >
                      {EXPRESSION_OPTIONS.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#2D2A26]">Movement</label>
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#FAF7F2] rounded-xl border border-[#E6DFD5]">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCharacter(activeChar.id, {
                            posture: 'standing',
                            walkBobEnabled: false,
                          })
                        }
                        className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          activeChar.posture === 'standing' && !activeChar.walkBobEnabled
                            ? 'bg-[#FFFFFF] text-[#2D2A26] shadow-xs'
                            : 'text-[#6B645C] hover:text-[#2D2A26]'
                        }`}
                      >
                        Stand Up
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCharacter(activeChar.id, {
                            posture: 'seated',
                            walkBobEnabled: false,
                          })
                        }
                        className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          activeChar.posture === 'seated'
                            ? 'bg-[#FFFFFF] text-[#2D2A26] shadow-xs'
                            : 'text-[#6B645C] hover:text-[#2D2A26]'
                        }`}
                      >
                        Sit Down
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCharacter(activeChar.id, {
                            posture: 'standing',
                            walkBobEnabled: true,
                          })
                        }
                        className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          activeChar.posture === 'standing' && activeChar.walkBobEnabled
                            ? 'bg-[#EFF5F1] text-[#4C735B] shadow-xs'
                            : 'text-[#6B645C] hover:text-[#2D2A26]'
                        }`}
                      >
                        Walk
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCharacter(activeChar.id, { flipX: !activeChar.flipX })
                      }
                      className={`h-9 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        activeChar.flipX
                          ? 'bg-[#FDF4F2] border-[#D97D6E] text-[#C36455]'
                          : 'bg-[#FAF7F2] border-[#E6DFD5] text-[#2D2A26]'
                      }`}
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                      <span>Flip</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCharacter(activeChar.id, { isSpeaker: !activeChar.isSpeaker })
                      }
                      className={`h-9 rounded-xl border text-xs font-semibold cursor-pointer ${
                        activeChar.isSpeaker
                          ? 'bg-[#EFF5F1] border-[#7FA38D] text-[#4C735B]'
                          : 'bg-[#FAF7F2] border-[#E6DFD5] text-[#6B645C]'
                      }`}
                    >
                      Talks
                    </button>
                  </div>

                  <div className="space-y-2 pt-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#2D2A26]">Scale</span>
                      <span className="font-mono tabular-nums text-[#6B645C]">
                        {activeChar.scale.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.55}
                      max={1.45}
                      step={0.02}
                      value={activeChar.scale}
                      onChange={(e) =>
                        onUpdateCharacter(activeChar.id, { scale: parseFloat(e.target.value) })
                      }
                      className="cozy-slider"
                    />
                  </div>
                </AccordionSection>

                <AccordionSection
                  title="Pose & Arm Animation"
                  open={sections.pose}
                  onToggle={() => toggleSection('pose')}
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs">
                      <label className="font-semibold text-[#2D2A26] leading-snug">Head Tilt</label>
                      <span className="font-mono tabular-nums text-[#6B645C]">
                        {Math.round(activeChar.headTilt ?? 0)}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-30}
                      max={30}
                      step={1}
                      value={activeChar.headTilt ?? 0}
                      onChange={(e) =>
                        onUpdateCharacter(activeChar.id, {
                          headTilt: parseFloat(e.target.value),
                        })
                      }
                      className="cozy-slider"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5 pt-2 border-t border-[#E6DFD5]/80">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-[#2D2A26] leading-snug">Arm Pose Preset</label>
                      <label className="flex items-center gap-1.5 text-xs text-[#6B645C] cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={activeChar.useManualArmFK}
                          onChange={(e) =>
                            onUpdateCharacter(activeChar.id, {
                              useManualArmFK: e.target.checked,
                              arms: e.target.checked
                                ? { ...POSE_PRESETS[activeChar.posePreset].arms }
                                : activeChar.arms,
                            })
                          }
                          className="accent-[#D97D6E]"
                        />
                        <span>Manual FK</span>
                      </label>
                    </div>
                    <select
                      value={activeChar.posePreset}
                      onChange={(e) => {
                        const preset = e.target.value as CharacterSlot['posePreset'];
                        onUpdateCharacter(activeChar.id, {
                          posePreset: preset,
                          useManualArmFK: false,
                          arms: { ...POSE_PRESETS[preset].arms },
                        });
                      }}
                      className="w-full h-9 shrink-0 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                    >
                      {POSE_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-3 pt-1">
                    {(
                      [
                        ['leftShoulder', 'Left Shoulder'],
                        ['leftElbow', 'Left Elbow'],
                        ['rightShoulder', 'Right Shoulder'],
                        ['rightElbow', 'Right Elbow'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key} className="flex flex-col gap-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#6B645C] font-medium leading-snug">{label}</span>
                          <span className="font-mono tabular-nums text-[#6B645C]">
                            {Math.round(activeChar.arms[key])}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          step={1}
                          value={activeChar.arms[key]}
                          onChange={(e) =>
                            onUpdateCharacter(activeChar.id, {
                              useManualArmFK: true,
                              arms: {
                                ...activeChar.arms,
                                [key]: parseFloat(e.target.value),
                              },
                            })
                          }
                          className="cozy-slider"
                        />
                      </div>
                    ))}
                  </div>
                </AccordionSection>

                <AccordionSection
                  title="Skin & Facial Overlays"
                  open={sections.skin}
                  onToggle={() => toggleSection('skin')}
                >
                  <div className="flex flex-col gap-1.5">
                    <label className="block text-xs font-semibold text-[#2D2A26] leading-snug">Facial Overlay</label>
                    <select
                      value={activeChar.facialOverlay}
                      onChange={(e) =>
                        onUpdateCharacter(activeChar.id, {
                          facialOverlay: e.target.value as CharacterSlot['facialOverlay'],
                        })
                      }
                      className="w-full h-9 shrink-0 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                    >
                      {FACIAL_OVERLAY_OPTIONS.map((fo) => (
                        <option key={fo.id} value={fo.id}>
                          {fo.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="block text-xs font-semibold text-[#2D2A26] leading-snug">Skin Conditions</span>
                    <div className="flex flex-col gap-1.5">
                      {SKIN_CONDITION_OPTIONS.map((sc) => {
                        const checked = activeChar.skinConditions.includes(sc.id);
                        return (
                          <label
                            key={sc.id}
                            className="flex items-center gap-2.5 text-xs text-[#2D2A26] cursor-pointer py-0.5"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSkinCondition(sc.id)}
                              className="accent-[#D97D6E] rounded w-3.5 h-3.5 shrink-0"
                            />
                            <span>{sc.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </AccordionSection>

                <AccordionSection
                  title="Hand Props"
                  open={sections.props}
                  onToggle={() => toggleSection('props')}
                >
                  <div className="flex flex-col gap-1.5">
                    <label className="block text-xs font-semibold text-[#2D2A26] leading-snug">Left Hand Prop</label>
                    <select
                      value={activeChar.leftHandProp}
                      onChange={(e) =>
                        onUpdateCharacter(activeChar.id, {
                          leftHandProp: e.target.value as CharacterSlot['leftHandProp'],
                        })
                      }
                      className="w-full h-9 shrink-0 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                    >
                      {PROP_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="block text-xs font-semibold text-[#2D2A26] leading-snug">Right Hand Prop</label>
                    <select
                      value={activeChar.rightHandProp}
                      onChange={(e) =>
                        onUpdateCharacter(activeChar.id, {
                          rightHandProp: e.target.value as CharacterSlot['rightHandProp'],
                        })
                      }
                      className="w-full h-9 shrink-0 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#2D2A26]"
                    >
                      {PROP_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </AccordionSection>
              </>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
