export type CharacterId = 'lara' | 'maya' | 'liam' | 'chloe' | 'miller' | 'zoe' | 'custom';

export type OutfitId =
  | 'signature'
  | 'messy_hoodie'
  | 'cream_sweater'
  | 'glowup_dress'
  | 'grad_gown';

export type ExpressionId =
  | 'happy'
  | 'shocked'
  | 'suspicious'
  | 'annoyed'
  | 'thinking'
  | 'sad'
  | 'smirk';

export type SkinConditionId =
  | 'acne'
  | 'dark_circles'
  | 'dull_skin'
  | 'glass_glow'
  | 'coffee_stain';

export type FacialOverlayId =
  | 'none'
  | 'cream_dots'
  | 'sheet_mask'
  | 'eye_patches'
  | 'sparkling_clean';

export type PosePresetId =
  | 'neutral'
  | 'hand_stop'
  | 'arms_crossed'
  | 'thinking'
  | 'waving'
  | 'hands_on_hips'
  | 'hands_up';

export type PropId =
  | 'none'
  | 'cleanser_bottle'
  | 'cream_jar'
  | 'serum_dropper'
  | 'hairbrush'
  | 'notebook_pen'
  | 'textbooks'
  | 'laptop'
  | 'usb_drive'
  | 'exam_paper'
  | 'campus_id'
  | 'smartphone'
  | 'iced_coffee'
  | 'spilled_coffee'
  | 'tissue_box'
  | 'gift_bag'
  | 'secret_note'
  | 'diploma'
  | 'grad_cap'
  | 'polaroid_camera';

export type BackgroundId =
  | 'cozy_bedroom'
  | 'vanity_table'
  | 'campus_cafe'
  | 'lecture_hall'
  | 'hallway'
  | 'grad_stage'
  | 'pink_sunburst';

export type TableMode = 'auto' | 'on' | 'off';

export type ScreenEffectId =
  | 'none'
  | 'shake'
  | 'zoom_punch'
  | 'screen_crack'
  | 'flashback'
  | 'spotlight'
  | 'heartbeat'
  | 'question_marks'
  | 'exclamation_pop'
  | 'sparkle_burst'
  | 'confetti';

export type TransitionId =
  | 'cut'
  | 'whip_left'
  | 'whip_right'
  | 'zoom_punch'
  | 'flash_white'
  | 'fade';

export type CaptionStyleId = 'terracotta' | 'honey' | 'charcoal';

export type VoicePresetId = 'Aoede' | 'Kore';

export type VoiceEngine = 'gemini' | 'free_browser';

export type AutoEditEngine = 'gemini' | 'local';

export type EmotionOverrideId =
  | 'auto'
  | 'cheerful'
  | 'dramatic'
  | 'whisper'
  | 'sarcastic'
  | 'emotional'
  | 'excited';

export type BubbleTailDirection = 'left' | 'center' | 'right';

export interface CharacterArmAngles {
  leftShoulder: number;  // degrees (-180 to +180), 0 = straight down, positive = outward/up
  leftElbow: number;     // degrees (-180 to +180), positive = bend inward/up
  rightShoulder: number;
  rightElbow: number;
}

export interface CharacterSlot {
  id: string;
  characterId: CharacterId;
  customImageUrl?: string;
  customName?: string;
  x: number; // 0.0 to 1.0 of canvas width
  yOffset: number; // vertical fine offset (-120 to 120)
  scale: number; // 0.5 to 1.6
  flipX: boolean;
  posture: 'standing' | 'seated';
  outfit: OutfitId;
  expression: ExpressionId;
  skinConditions: SkinConditionId[];
  facialOverlay: FacialOverlayId;
  headTilt?: number; // degrees (-30 to +30)
  posePreset: PosePresetId;
  useManualArmFK: boolean;
  arms: CharacterArmAngles;
  walkBobEnabled?: boolean;
  leftHandProp: PropId;
  rightHandProp: PropId;
  isSpeaker: boolean;
}

export interface HudConfig {
  enabled: boolean;
  daysLeft: number;
  glowUpPct: number;
  glowUpDelta: number; // e.g. +15 or -5
  confidencePct: number;
  confidenceDelta: number;
  tagText: string;
}

export interface SpeechBubbleOverlay {
  enabled: boolean;
  text: string;
  tail: BubbleTailDirection;
  y: number; // 0.1 to 0.65
}

export interface CommentCardOverlay {
  enabled: boolean;
  username: string;
  text: string;
  likes: string;
}

export interface ComparisonCardOverlay {
  enabled: boolean;
  title: string;
  mode: 'vs' | 'eq';
  leftChar: CharacterId;
  leftOutfit: OutfitId;
  leftExpression: ExpressionId;
  leftLabel: string;
  rightChar: CharacterId;
  rightOutfit: OutfitId;
  rightExpression: ExpressionId;
  rightLabel: string;
}

export interface PollOverlay {
  enabled: boolean;
  question: string;
  optionA: string;
  optionAPct: number;
  optionB: string;
  optionBPct: number;
}

export interface SlideOverlays {
  bubble: SpeechBubbleOverlay;
  comment: CommentCardOverlay;
  comparison: ComparisonCardOverlay;
  poll: PollOverlay;
}

export interface Slide {
  id: string;
  title: string;
  duration: number; // seconds
  background: BackgroundId;
  tableMode: TableMode;
  tableProp: PropId;
  effect: ScreenEffectId;
  spoilerBlur?: boolean;
  spoilerBlurPx?: number; // 0 to 25
  fastForward?: boolean;
  transition?: TransitionId;
  characters: CharacterSlot[];
  dialogue: string;
  speakerName: string;
  emotionOverride: EmotionOverrideId;
  captionStyle: CaptionStyleId;
  showCaptions: boolean;
  hud: HudConfig;
  overlays: SlideOverlays;
  voiceCacheKey?: string;
}

export interface AppSettings {
  voiceEngine: VoiceEngine;
  voicePreset: VoicePresetId;
  freeVoiceName: string;
  autoEditEngine: AutoEditEngine;
  defaultCaptionStyle: CaptionStyleId;
  muted: boolean;
}

export interface VoiceCacheEntry {
  key: string;
  audioBuffer: AudioBuffer;
  wavBlob: Blob;
  objectUrl: string;
  duration: number;
  source: 'gemini' | 'browser';
}

export interface ExportResult {
  blob: Blob;
  objectUrl: string;
  extension: 'mp4' | 'webm';
  mimeType: string;
  sizeBytes: number;
  withAudio: boolean;
  duration: number;
}

export interface OptionItem<T extends string = string> {
  id: T;
  label: string;
}
