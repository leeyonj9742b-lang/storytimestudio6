import type {
  AppSettings,
  BackgroundId,
  CaptionStyleId,
  CharacterArmAngles,
  CharacterId,
  EmotionOverrideId,
  ExpressionId,
  FacialOverlayId,
  OptionItem,
  OutfitId,
  PosePresetId,
  PropId,
  ScreenEffectId,
  SkinConditionId,
  Slide,
  TransitionId,
} from '../types/studio';

export const STAGE_WIDTH = 1080;
export const STAGE_HEIGHT = 1920;
export const OUTLINE_COLOR = '#3D281E';
export const OUTLINE_WIDTH = 7;

export interface CharacterProfile {
  id: Exclude<CharacterId, 'custom'>;
  name: string;
  role: string;
  gender: 'female' | 'male';
  skin: string;
  skinShadow: string;
  blush: string;
  hair: string;
  hairHighlight: string;
  hairStyle: 'lara_long' | 'maya_wavy' | 'liam_short' | 'chloe_ponytail' | 'miller_classic' | 'zoe_bob';
  eyeColor: string;
  hasFreckles?: boolean;
  hasGlasses?: boolean;
  hasHairClip?: boolean;
  hasSilverStreak?: boolean;
  signatureTop: string;
  signatureTopAccent: string;
  signatureBottom: string;
  signatureType: 'cardigan_skirt' | 'crop_jeans' | 'varsity_pants' | 'blazer_skirt' | 'tweed_pants' | 'mockneck_skirt';
  shoeColor: string;
}

export const CHARACTER_PROFILES: Record<Exclude<CharacterId, 'custom'>, CharacterProfile> = {
  lara: {
    id: 'lara',
    name: 'Lara',
    role: 'Protagonist',
    gender: 'female',
    skin: '#F8DEC9',
    skinShadow: '#E5BDA0',
    blush: '#F09D92',
    hair: '#5A3828',
    hairHighlight: '#7D513C',
    hairStyle: 'lara_long',
    eyeColor: '#4A6E58',
    signatureTop: '#D97D6E',
    signatureTopAccent: '#F8EDE7',
    signatureBottom: '#4E4A45',
    signatureType: 'cardigan_skirt',
    shoeColor: '#3D281E',
  },
  maya: {
    id: 'maya',
    name: 'Maya',
    role: 'Fake Best Friend',
    gender: 'female',
    skin: '#F3D2B8',
    skinShadow: '#DFB08E',
    blush: '#EC958C',
    hair: '#9D5333',
    hairHighlight: '#C4744F',
    hairStyle: 'maya_wavy',
    eyeColor: '#694A33',
    hasFreckles: true,
    signatureTop: '#E59BB0',
    signatureTopAccent: '#FFF4F7',
    signatureBottom: '#5F7794',
    signatureType: 'crop_jeans',
    shoeColor: '#FAF4ED',
  },
  liam: {
    id: 'liam',
    name: 'Liam',
    role: 'Supportive Classmate',
    gender: 'male',
    skin: '#EED0B5',
    skinShadow: '#D8AF8E',
    blush: '#E49B8E',
    hair: '#3F322A',
    hairHighlight: '#614E42',
    hairStyle: 'liam_short',
    eyeColor: '#4D6A87',
    signatureTop: '#7FA38D',
    signatureTopAccent: '#FAF5EB',
    signatureBottom: '#3E4652',
    signatureType: 'varsity_pants',
    shoeColor: '#4E4039',
  },
  chloe: {
    id: 'chloe',
    name: 'Chloe',
    role: 'Ex-Lab Partner',
    gender: 'female',
    skin: '#F7DFCE',
    skinShadow: '#E3BFA6',
    blush: '#F1A69B',
    hair: '#D9B166',
    hairHighlight: '#EDD08C',
    hairStyle: 'chloe_ponytail',
    eyeColor: '#567B96',
    hasHairClip: true,
    signatureTop: '#8FA7BC',
    signatureTopAccent: '#F2F5F8',
    signatureBottom: '#3C393D',
    signatureType: 'blazer_skirt',
    shoeColor: '#3D281E',
  },
  miller: {
    id: 'miller',
    name: 'Prof. Miller',
    role: 'University Professor',
    gender: 'male',
    skin: '#E6C2A5',
    skinShadow: '#CE9F7D',
    blush: '#DF9588',
    hair: '#4B4542',
    hairHighlight: '#9A9692',
    hairStyle: 'miller_classic',
    eyeColor: '#4E5B52',
    hasGlasses: true,
    hasSilverStreak: true,
    signatureTop: '#7B6759',
    signatureTopAccent: '#E9DFD3',
    signatureBottom: '#433F3B',
    signatureType: 'tweed_pants',
    shoeColor: '#2F251F',
  },
  zoe: {
    id: 'zoe',
    name: 'Zoe',
    role: 'Campus Gossip',
    gender: 'female',
    skin: '#DFB08C',
    skinShadow: '#C4906B',
    blush: '#D87E78',
    hair: '#2E2326',
    hairHighlight: '#554147',
    hairStyle: 'zoe_bob',
    eyeColor: '#4D3324',
    signatureTop: '#A47CB5',
    signatureTopAccent: '#F6EFF9',
    signatureBottom: '#322E36',
    signatureType: 'mockneck_skirt',
    shoeColor: '#2D2629',
  },
};

export const CHARACTER_OPTIONS: OptionItem<CharacterId>[] = [
  { id: 'lara', label: 'Lara (Protagonist)' },
  { id: 'maya', label: 'Maya (Fake Bestie)' },
  { id: 'liam', label: 'Liam (Classmate)' },
  { id: 'chloe', label: 'Chloe (Ex-Lab Partner)' },
  { id: 'miller', label: 'Prof. Miller' },
  { id: 'zoe', label: 'Zoe (Campus Gossip)' },
  { id: 'custom', label: 'Custom PNG Upload' },
];

export const OUTFIT_OPTIONS: OptionItem<OutfitId>[] = [
  { id: 'signature', label: 'Character Signature' },
  { id: 'messy_hoodie', label: 'Messy Bun + Grey Hoodie' },
  { id: 'cream_sweater', label: 'Cream Sweater + Jeans' },
  { id: 'glowup_dress', label: 'Chic Glow-Up Dress' },
  { id: 'grad_gown', label: 'Graduation Gown & Cap' },
];

export const EXPRESSION_OPTIONS: OptionItem<ExpressionId>[] = [
  { id: 'happy', label: 'Happy' },
  { id: 'shocked', label: 'Shocked' },
  { id: 'suspicious', label: 'Suspicious' },
  { id: 'annoyed', label: 'Annoyed' },
  { id: 'thinking', label: 'Thinking' },
  { id: 'sad', label: 'Sad / Crying' },
  { id: 'smirk', label: 'Smirk' },
];

export const SKIN_CONDITION_OPTIONS: OptionItem<SkinConditionId>[] = [
  { id: 'acne', label: 'Acne / Pimples' },
  { id: 'dark_circles', label: 'Dark Eye Circles' },
  { id: 'dull_skin', label: 'Dull / Tired Skin' },
  { id: 'glass_glow', label: 'Glass-Skin Glow' },
  { id: 'coffee_stain', label: 'Coffee Stain on Shirt' },
];

export const FACIAL_OVERLAY_OPTIONS: OptionItem<FacialOverlayId>[] = [
  { id: 'none', label: 'None' },
  { id: 'cream_dots', label: 'Cream Dots' },
  { id: 'sheet_mask', label: 'Sheet Mask' },
  { id: 'eye_patches', label: 'Under-Eye Patches' },
  { id: 'sparkling_clean', label: 'Sparkling Clean' },
];

export const POSE_PRESETS: Record<PosePresetId, { label: string; arms: CharacterArmAngles }> = {
  neutral: {
    label: 'Neutral',
    arms: { leftShoulder: 10, leftElbow: 8, rightShoulder: 10, rightElbow: 8 },
  },
  hand_stop: {
    label: 'Hand Up "Stop"',
    arms: { leftShoulder: 12, leftElbow: 10, rightShoulder: 78, rightElbow: 64 },
  },
  arms_crossed: {
    label: 'Arms Crossed',
    arms: { leftShoulder: 38, leftElbow: 118, rightShoulder: 38, rightElbow: 118 },
  },
  thinking: {
    label: 'Thinking Hand on Chin',
    arms: { leftShoulder: 18, leftElbow: 92, rightShoulder: 58, rightElbow: 136 },
  },
  waving: {
    label: 'Waving',
    arms: { leftShoulder: 12, leftElbow: 10, rightShoulder: 122, rightElbow: 46 },
  },
  hands_on_hips: {
    label: 'Hands on Hips',
    arms: { leftShoulder: 50, leftElbow: 78, rightShoulder: 50, rightElbow: 78 },
  },
  hands_up: {
    label: 'Shocked Hands Up',
    arms: { leftShoulder: 142, leftElbow: 24, rightShoulder: 142, rightElbow: 24 },
  },
};

export const POSE_OPTIONS: OptionItem<PosePresetId>[] = (
  Object.keys(POSE_PRESETS) as PosePresetId[]
).map((id) => ({ id, label: POSE_PRESETS[id].label }));

export const PROP_OPTIONS: OptionItem<PropId>[] = [
  { id: 'none', label: 'None' },
  { id: 'cleanser_bottle', label: 'Facial Cleanser Bottle' },
  { id: 'cream_jar', label: 'Moisturizer Cream Jar' },
  { id: 'serum_dropper', label: 'Skincare Serum Dropper' },
  { id: 'hairbrush', label: 'Hairbrush / Comb' },
  { id: 'notebook_pen', label: 'Open Notebook & Pen' },
  { id: 'textbooks', label: 'Stack of Textbooks' },
  { id: 'laptop', label: 'Laptop / Tablet' },
  { id: 'usb_drive', label: 'USB Flash Drive' },
  { id: 'exam_paper', label: 'Graded Exam Paper' },
  { id: 'campus_id', label: 'Campus ID' },
  { id: 'smartphone', label: 'Smartphone' },
  { id: 'iced_coffee', label: 'Iced Coffee Cup' },
  { id: 'spilled_coffee', label: 'Spilled Coffee Cup' },
  { id: 'tissue_box', label: 'Tissue Box' },
  { id: 'gift_bag', label: 'Gift Bag / Bouquet' },
  { id: 'secret_note', label: 'Secret Note' },
  { id: 'diploma', label: 'Rolled Diploma' },
  { id: 'grad_cap', label: 'Graduation Cap' },
  { id: 'polaroid_camera', label: 'Polaroid Camera' },
];

export const BACKGROUND_OPTIONS: OptionItem<BackgroundId>[] = [
  { id: 'cozy_bedroom', label: 'Cozy Bedroom' },
  { id: 'vanity_table', label: 'Vanity Mirror Table' },
  { id: 'campus_cafe', label: 'Campus Cafe' },
  { id: 'lecture_hall', label: 'Study / Lecture Hall' },
  { id: 'hallway', label: 'University Hallway' },
  { id: 'grad_stage', label: 'Graduation Stage' },
  { id: 'pink_sunburst', label: 'Pastel Pink Sunburst' },
];

export const EFFECT_OPTIONS: OptionItem<ScreenEffectId>[] = [
  { id: 'none', label: 'None' },
  { id: 'flashback', label: 'Flashback / Memory Filter' },
  { id: 'spotlight', label: 'Dramatic Dark Vignette / Spotlight' },
  { id: 'heartbeat', label: 'Heartbeat / Shock Pulse' },
  { id: 'question_marks', label: 'Floating Question Marks (???)' },
  { id: 'exclamation_pop', label: 'Exclamation Pop (!)' },
  { id: 'sparkle_burst', label: 'Sparkle & Starburst' },
  { id: 'confetti', label: 'Confetti Celebration' },
  { id: 'shake', label: 'Screen Shake' },
  { id: 'zoom_punch', label: 'Zoom Punch' },
  { id: 'screen_crack', label: 'Screen Crack (Betrayal)' },
];

export const TRANSITION_OPTIONS: OptionItem<TransitionId>[] = [
  { id: 'cut', label: 'Hard Cut (Instant)' },
  { id: 'whip_left', label: 'Whip Pan Left' },
  { id: 'whip_right', label: 'Whip Pan Right' },
  { id: 'zoom_punch', label: 'Zoom Punch In' },
  { id: 'flash_white', label: 'Flash White' },
  { id: 'fade', label: 'Cross Dissolve / Fade' },
];

export const CAPTION_STYLE_OPTIONS: OptionItem<CaptionStyleId>[] = [
  { id: 'terracotta', label: 'Warm Terracotta' },
  { id: 'honey', label: 'Soft Honey Gold' },
  { id: 'charcoal', label: 'Charcoal Scrim Bar' },
];

export const EMOTION_OPTIONS: OptionItem<EmotionOverrideId>[] = [
  { id: 'auto', label: 'Auto (from Expression)' },
  { id: 'cheerful', label: 'Cheerful / Upbeat' },
  { id: 'dramatic', label: 'Dramatic / Shocked' },
  { id: 'whisper', label: 'Hushed / Secretive' },
  { id: 'sarcastic', label: 'Sarcastic / Smug' },
  { id: 'emotional', label: 'Soft / Emotional' },
  { id: 'excited', label: 'Excited / Hype' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  voiceEngine: 'gemini',
  voicePreset: 'Aoede',
  freeVoiceName: '',
  autoEditEngine: 'gemini',
  defaultCaptionStyle: 'terracotta',
  muted: false,
};

export const SAMPLE_SCRIPT = `Scene 1
Days: 30
Glow-Up: 12%
Confidence: 18%
Tag: DAY 1 • ROCK BOTTOM
Background: Campus Cafe
Characters: Lara (Messy Bun + Grey Hoodie, Sad, Dark Circles, Acne, Coffee Stain, Spilled Coffee), Maya (Signature, Smirk, Iced Coffee)
Effect: Screen Shake
Maya: Oops! Good thing you always look like you just rolled out of bed anyway, Lara!

Scene 2
Days: 24
Glow-Up: 34%
Confidence: 42%
Tag: DAY 6 • QUIET RESET
Background: Vanity Mirror Table
Characters: Lara (Messy Bun + Grey Hoodie, Thinking, Cream Dots, Serum Dropper)
Effect: None
Lara: Okay, no more crying over fake friends. Thirty days till graduation—I'm resetting everything.

Scene 3
Days: 14
Glow-Up: 61%
Confidence: 68%
Tag: DAY 16 • CONSISTENCY
Background: Study / Lecture Hall
Characters: Lara (Cream Sweater + Jeans, Happy, Under-Eye Patches, Notebook & Pen), Liam (Signature, Happy, Iced Coffee)
Effect: Sparkle Burst
Liam: Wait—did you finish the entire lab draft already? You're literally glowing today!

Scene 4
Days: 5
Glow-Up: 88%
Confidence: 85%
Tag: DAY 25 • PLOT TWIST
Background: University Hallway
Characters: Lara (Chic Glow-Up Dress, Smirk, Glass-Skin Glow, Laptop), Maya (Signature, Shocked, Smartphone)
Effect: Zoom Punch
Lara: Funny how you stopped answering my texts until Prof. Miller picked my thesis to present!

Scene 5
Days: 0
Glow-Up: 100%
Confidence: 98%
Tag: GRADUATION DAY • 100%
Background: Graduation Stage
Characters: Lara (Graduation Gown, Happy, Glass-Skin Glow, Rolled Diploma), Liam (Graduation Gown, Happy, Polaroid Camera)
Effect: Confetti
Lara: Thirty days, zero fake energy, and one diploma later... best glow-up of my life!`;

export function createDefaultOverlayState() {
  return {
    bubble: { enabled: false, text: '', tail: 'left' as const, y: 0.28 },
    comment: { enabled: false, username: '@campus_tea', text: 'Wait she actually ate that response!!', likes: '42.8K' },
    comparison: {
      enabled: false,
      title: 'Before vs After',
      mode: 'vs' as const,
      leftChar: 'lara' as CharacterId,
      leftOutfit: 'messy_hoodie' as OutfitId,
      leftExpression: 'sad' as ExpressionId,
      leftLabel: 'Day 1',
      rightChar: 'lara' as CharacterId,
      rightOutfit: 'glowup_dress' as OutfitId,
      rightExpression: 'smirk' as ExpressionId,
      rightLabel: 'Day 30',
    },
    poll: {
      enabled: false,
      question: 'Should Lara forgive Maya?',
      optionA: 'Never, move on!',
      optionAPct: 89,
      optionB: 'Hear her out',
      optionBPct: 11,
    },
  };
}

export function createSampleEpisode(): Slide[] {
  return [
    {
      id: 'slide-1',
      title: 'Coffee Spill Hook',
      duration: 4.8,
      background: 'campus_cafe',
      tableMode: 'auto',
      tableProp: 'spilled_coffee',
      effect: 'shake',
      characters: [
        {
          id: 'char-1a',
          characterId: 'lara',
          x: 0.34,
          yOffset: 0,
          scale: 1.0,
          flipX: false,
          posture: 'standing',
          outfit: 'messy_hoodie',
          expression: 'sad',
          skinConditions: ['acne', 'dark_circles', 'coffee_stain', 'dull_skin'],
          facialOverlay: 'none',
          posePreset: 'hands_up',
          useManualArmFK: false,
          arms: { leftShoulder: 108, leftElbow: 52, rightShoulder: 108, rightElbow: 52 },
          leftHandProp: 'tissue_box',
          rightHandProp: 'none',
          isSpeaker: false,
        },
        {
          id: 'char-1b',
          characterId: 'maya',
          x: 0.69,
          yOffset: 0,
          scale: 0.98,
          flipX: true,
          posture: 'standing',
          outfit: 'signature',
          expression: 'smirk',
          skinConditions: [],
          facialOverlay: 'none',
          posePreset: 'hands_on_hips',
          useManualArmFK: false,
          arms: { ...POSE_PRESETS.hands_on_hips.arms },
          leftHandProp: 'none',
          rightHandProp: 'iced_coffee',
          isSpeaker: true,
        },
      ],
      dialogue: 'Oops! Good thing you always look like you just rolled out of bed anyway, Lara!',
      speakerName: 'Maya',
      emotionOverride: 'sarcastic',
      captionStyle: 'terracotta',
      showCaptions: true,
      hud: {
        enabled: true,
        daysLeft: 30,
        glowUpPct: 12,
        glowUpDelta: -8,
        confidencePct: 18,
        confidenceDelta: -10,
        tagText: 'DAY 1 • ROCK BOTTOM',
      },
      overlays: {
        ...createDefaultOverlayState(),
        comment: {
          enabled: true,
          username: '@campus_tea',
          text: 'The way Maya smirked after spilling it?! Girl run.',
          likes: '18.4K',
        },
      },
    },
    {
      id: 'slide-2',
      title: 'Midnight Skincare Reset',
      duration: 4.5,
      background: 'vanity_table',
      tableMode: 'on',
      tableProp: 'cleanser_bottle',
      effect: 'none',
      characters: [
        {
          id: 'char-2a',
          characterId: 'lara',
          x: 0.5,
          yOffset: 10,
          scale: 1.08,
          flipX: false,
          posture: 'seated',
          outfit: 'messy_hoodie',
          expression: 'thinking',
          skinConditions: ['dark_circles'],
          facialOverlay: 'cream_dots',
          posePreset: 'thinking',
          useManualArmFK: false,
          arms: { ...POSE_PRESETS.thinking.arms },
          leftHandProp: 'cream_jar',
          rightHandProp: 'serum_dropper',
          isSpeaker: true,
        },
      ],
      dialogue: "No more crying over fake friends. Thirty days till graduation—I'm resetting everything!",
      speakerName: 'Lara',
      emotionOverride: 'auto',
      captionStyle: 'terracotta',
      showCaptions: true,
      hud: {
        enabled: true,
        daysLeft: 24,
        glowUpPct: 34,
        glowUpDelta: 22,
        confidencePct: 42,
        confidenceDelta: 24,
        tagText: 'DAY 6 • QUIET RESET',
      },
      overlays: {
        ...createDefaultOverlayState(),
        poll: {
          enabled: true,
          question: 'Should Lara drop Maya?',
          optionA: '100% Yes!',
          optionAPct: 92,
          optionB: 'Give 1 chance',
          optionBPct: 8,
        },
      },
    },
    {
      id: 'slide-3',
      title: 'Library Comeback',
      duration: 4.4,
      background: 'lecture_hall',
      tableMode: 'auto',
      tableProp: 'textbooks',
      effect: 'sparkle_burst',
      characters: [
        {
          id: 'char-3a',
          characterId: 'lara',
          x: 0.36,
          yOffset: 0,
          scale: 1.0,
          flipX: false,
          posture: 'seated',
          outfit: 'cream_sweater',
          expression: 'happy',
          skinConditions: ['glass_glow'],
          facialOverlay: 'sparkling_clean',
          posePreset: 'waving',
          useManualArmFK: false,
          arms: { ...POSE_PRESETS.waving.arms },
          leftHandProp: 'notebook_pen',
          rightHandProp: 'none',
          isSpeaker: false,
        },
        {
          id: 'char-3b',
          characterId: 'liam',
          x: 0.68,
          yOffset: 0,
          scale: 1.02,
          flipX: true,
          posture: 'seated',
          outfit: 'signature',
          expression: 'shocked',
          skinConditions: [],
          facialOverlay: 'none',
          posePreset: 'neutral',
          useManualArmFK: false,
          arms: { ...POSE_PRESETS.neutral.arms },
          leftHandProp: 'iced_coffee',
          rightHandProp: 'exam_paper',
          isSpeaker: true,
        },
      ],
      dialogue: "Wait—you already aced the lab draft? You're literally glowing today, Lara!",
      speakerName: 'Liam',
      emotionOverride: 'excited',
      captionStyle: 'honey',
      showCaptions: true,
      hud: {
        enabled: true,
        daysLeft: 14,
        glowUpPct: 64,
        glowUpDelta: 30,
        confidencePct: 71,
        confidenceDelta: 29,
        tagText: 'DAY 16 • CONSISTENCY',
      },
      overlays: createDefaultOverlayState(),
    },
    {
      id: 'slide-4',
      title: 'Hallway Plot Twist',
      duration: 4.8,
      background: 'hallway',
      tableMode: 'off',
      tableProp: 'none',
      effect: 'zoom_punch',
      characters: [
        {
          id: 'char-4a',
          characterId: 'lara',
          x: 0.35,
          yOffset: 0,
          scale: 1.02,
          flipX: false,
          posture: 'standing',
          outfit: 'glowup_dress',
          expression: 'smirk',
          skinConditions: ['glass_glow'],
          facialOverlay: 'none',
          posePreset: 'hand_stop',
          useManualArmFK: false,
          arms: { ...POSE_PRESETS.hand_stop.arms },
          leftHandProp: 'laptop',
          rightHandProp: 'none',
          isSpeaker: true,
        },
        {
          id: 'char-4b',
          characterId: 'maya',
          x: 0.71,
          yOffset: 0,
          scale: 0.96,
          flipX: true,
          posture: 'standing',
          outfit: 'signature',
          expression: 'shocked',
          skinConditions: [],
          facialOverlay: 'none',
          posePreset: 'hands_up',
          useManualArmFK: false,
          arms: { ...POSE_PRESETS.hands_up.arms },
          leftHandProp: 'smartphone',
          rightHandProp: 'none',
          isSpeaker: false,
        },
      ],
      dialogue: "Funny how you ignored my texts until Prof. Miller picked my thesis to present!",
      speakerName: 'Lara',
      emotionOverride: 'sarcastic',
      captionStyle: 'terracotta',
      showCaptions: true,
      hud: {
        enabled: true,
        daysLeft: 5,
        glowUpPct: 88,
        glowUpDelta: 24,
        confidencePct: 89,
        confidenceDelta: 18,
        tagText: 'DAY 25 • PLOT TWIST',
      },
      overlays: {
        ...createDefaultOverlayState(),
        comparison: {
          enabled: true,
          title: '30-Day Transformation',
          mode: 'vs',
          leftChar: 'lara',
          leftOutfit: 'messy_hoodie',
          leftExpression: 'sad',
          leftLabel: 'Day 1',
          rightChar: 'lara',
          rightOutfit: 'glowup_dress',
          rightExpression: 'smirk',
          rightLabel: 'Day 25',
        },
      },
    },
    {
      id: 'slide-5',
      title: 'Graduation Glow-Up',
      duration: 4.9,
      background: 'grad_stage',
      tableMode: 'off',
      tableProp: 'none',
      effect: 'confetti',
      characters: [
        {
          id: 'char-5a',
          characterId: 'lara',
          x: 0.36,
          yOffset: 0,
          scale: 1.04,
          flipX: false,
          posture: 'standing',
          outfit: 'grad_gown',
          expression: 'happy',
          skinConditions: ['glass_glow'],
          facialOverlay: 'sparkling_clean',
          posePreset: 'waving',
          useManualArmFK: false,
          arms: { ...POSE_PRESETS.waving.arms },
          leftHandProp: 'diploma',
          rightHandProp: 'none',
          isSpeaker: true,
        },
        {
          id: 'char-5b',
          characterId: 'liam',
          x: 0.67,
          yOffset: 0,
          scale: 1.03,
          flipX: true,
          posture: 'standing',
          outfit: 'grad_gown',
          expression: 'happy',
          skinConditions: [],
          facialOverlay: 'none',
          posePreset: 'neutral',
          useManualArmFK: false,
          arms: { leftShoulder: 16, leftElbow: 10, rightShoulder: 44, rightElbow: 84 },
          leftHandProp: 'diploma',
          rightHandProp: 'polaroid_camera',
          isSpeaker: false,
        },
      ],
      dialogue: "Thirty days, zero fake energy, and one diploma later... best glow-up of my life!",
      speakerName: 'Lara',
      emotionOverride: 'cheerful',
      captionStyle: 'charcoal',
      showCaptions: true,
      hud: {
        enabled: true,
        daysLeft: 0,
        glowUpPct: 100,
        glowUpDelta: 12,
        confidencePct: 98,
        confidenceDelta: 9,
        tagText: 'GRADUATION DAY • 100%',
      },
      overlays: {
        ...createDefaultOverlayState(),
        bubble: {
          enabled: true,
          text: 'BEST DAY EVER!!',
          tail: 'left',
          y: 0.25,
        },
      },
    },
  ];
}
