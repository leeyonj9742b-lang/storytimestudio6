import type {
  BackgroundId,
  CaptionStyleId,
  CharacterId,
  CharacterSlot,
  ExpressionId,
  FacialOverlayId,
  OutfitId,
  PosePresetId,
  PropId,
  ScreenEffectId,
  SkinConditionId,
  Slide,
  TransitionId,
  VoicePresetId,
} from '../types/studio';
import {
  BACKGROUND_OPTIONS,
  createDefaultOverlayState,
  EFFECT_OPTIONS,
  EXPRESSION_OPTIONS,
  FACIAL_OVERLAY_OPTIONS,
  OUTFIT_OPTIONS,
  POSE_PRESETS,
  PROP_OPTIONS,
  SKIN_CONDITION_OPTIONS,
  TRANSITION_OPTIONS,
} from '../data/presets';
import {
  buildVoiceCacheKey,
  decodeGeminiAudioBase64,
  getCachedVoice,
  storeCachedVoice,
} from './audioEngine';

let idCounter = 0;

function makeId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

function matchBackground(text: string): BackgroundId {
  const lower = text.toLowerCase();
  if (/vanity|mirror|makeup|skincare/.test(lower)) return 'vanity_table';
  if (/cafe|coffee|latte|shop/.test(lower)) return 'campus_cafe';
  if (/lecture|study|class|library|lab/.test(lower)) return 'lecture_hall';
  if (/hall|locker|corridor/.test(lower)) return 'hallway';
  if (/grad|stage|diploma|ceremony/.test(lower)) return 'grad_stage';
  if (/sunburst|pink|intro|hook/.test(lower)) return 'pink_sunburst';
  if (/bed|room|dorm|night/.test(lower)) return 'cozy_bedroom';
  return 'cozy_bedroom';
}

function matchCharacter(token: string): CharacterId {
  const lower = token.toLowerCase();
  if (lower.includes('maya')) return 'maya';
  if (lower.includes('liam')) return 'liam';
  if (lower.includes('chloe')) return 'chloe';
  if (lower.includes('miller') || lower.includes('prof')) return 'miller';
  if (lower.includes('zoe')) return 'zoe';
  return 'lara';
}

function matchOutfit(text: string): OutfitId {
  const lower = text.toLowerCase();
  if (/hoodie|messy|bun/.test(lower)) return 'messy_hoodie';
  if (/sweater|jeans|cream/.test(lower)) return 'cream_sweater';
  if (/dress|chic|glow-up|glow up/.test(lower)) return 'glowup_dress';
  if (/gown|graduation/.test(lower)) return 'grad_gown';
  return 'signature';
}

function matchExpression(text: string): ExpressionId {
  const lower = text.toLowerCase();
  if (/shock|gasp|surpris|wow/.test(lower)) return 'shocked';
  if (/suspicious|side-eye|side eye|doubt/.test(lower)) return 'suspicious';
  if (/annoy|mad|angry|frustrat/.test(lower)) return 'annoyed';
  if (/think|wonder|hmm/.test(lower)) return 'thinking';
  if (/sad|cry|tear|upset/.test(lower)) return 'sad';
  if (/smirk|smug|sassy/.test(lower)) return 'smirk';
  return 'happy';
}

function matchSkinConditions(text: string): SkinConditionId[] {
  const lower = text.toLowerCase();
  const out: SkinConditionId[] = [];
  if (/acne|pimple|breakout/.test(lower)) out.push('acne');
  if (/dark circle|eye circle|bags/.test(lower)) out.push('dark_circles');
  if (/dull|tired/.test(lower)) out.push('dull_skin');
  if (/glass|glow/.test(lower)) out.push('glass_glow');
  if (/stain|coffee stain|spill/.test(lower)) out.push('coffee_stain');
  return out;
}

function matchFacialOverlay(text: string): FacialOverlayId {
  const lower = text.toLowerCase();
  if (/cream dot|dots/.test(lower)) return 'cream_dots';
  if (/sheet mask/.test(lower)) return 'sheet_mask';
  if (/patch|under-eye/.test(lower)) return 'eye_patches';
  if (/sparkl/.test(lower)) return 'sparkling_clean';
  return 'none';
}

function matchProp(text: string): PropId {
  const lower = text.toLowerCase();
  if (/spilled coffee/.test(lower)) return 'spilled_coffee';
  if (/iced coffee|coffee|latte/.test(lower)) return 'iced_coffee';
  if (/cleanser|wash/.test(lower)) return 'cleanser_bottle';
  if (/cream jar|moisturiz/.test(lower)) return 'cream_jar';
  if (/serum|dropper/.test(lower)) return 'serum_dropper';
  if (/brush|comb/.test(lower)) return 'hairbrush';
  if (/notebook|pen/.test(lower)) return 'notebook_pen';
  if (/textbook|books/.test(lower)) return 'textbooks';
  if (/laptop|tablet/.test(lower)) return 'laptop';
  if (/usb|flash/.test(lower)) return 'usb_drive';
  if (/exam|paper|grade/.test(lower)) return 'exam_paper';
  if (/campus id|id card/.test(lower)) return 'campus_id';
  if (/phone|smartphone/.test(lower)) return 'smartphone';
  if (/tissue/.test(lower)) return 'tissue_box';
  if (/gift|bouquet|flower/.test(lower)) return 'gift_bag';
  if (/secret note|note|letter/.test(lower)) return 'secret_note';
  if (/diploma/.test(lower)) return 'diploma';
  if (/grad cap|cap/.test(lower)) return 'grad_cap';
  if (/polaroid|camera/.test(lower)) return 'polaroid_camera';
  return 'none';
}

function matchEffect(text: string): ScreenEffectId {
  const lower = text.toLowerCase();
  if (/flashback|memory|vintage|sepia/.test(lower)) return 'flashback';
  if (/spotlight|vignette|dramatic dark/.test(lower)) return 'spotlight';
  if (/heartbeat|shock pulse|pulse/.test(lower)) return 'heartbeat';
  if (/question|\?\?\?/.test(lower)) return 'question_marks';
  if (/exclamation|!/.test(lower)) return 'exclamation_pop';
  if (/shake/.test(lower)) return 'shake';
  if (/zoom|punch/.test(lower)) return 'zoom_punch';
  if (/crack|betray/.test(lower)) return 'screen_crack';
  if (/sparkl|starburst/.test(lower)) return 'sparkle_burst';
  if (/confetti|celebrat/.test(lower)) return 'confetti';
  return 'none';
}

function matchTransition(text: string): TransitionId {
  const lower = text.toLowerCase();
  if (/whip.*left|pan.*left/.test(lower)) return 'whip_left';
  if (/whip.*right|pan.*right/.test(lower)) return 'whip_right';
  if (/zoom|punch/.test(lower)) return 'zoom_punch';
  if (/flash|white/.test(lower)) return 'flash_white';
  if (/fade|dissolve|cross/.test(lower)) return 'fade';
  return 'cut';
}

const SCENE_HEADER_LINE_RE =
  /^\s*(?:#{1,6}\s*)?(?:\*{1,2}\s*)?(?:\[\s*(?:Scene|Slide)\s+\d+[^\]]*\]|\(\s*(?:Scene|Slide)\s+\d+[^)]*\)|(?:Scene|Slide)\s+\d+(?:\s*[:\-–—•|].*)?|\d+\.\s+\S.*)(?:\s*\*{1,2})?\s*$/i;

const EXPLICIT_SCENE_TAG_RE =
  /^\s*(?:#{1,6}\s*)?(?:\*{1,2}\s*)?(?:\[\s*)?(?:\(\s*)?(Scene|Slide)\s+(\d+)(?:\s*[:\-–—•|]\s*([^\]\)*]+))?(?:\s*[\]\)])?(?:\s*\*{1,2})?\s*$/i;

const METADATA_LINE_RE =
  /^(?:Days|Glow[-\s]*Up|Confidence|Tag|Background|Characters?|Effect|Effects|Transition)\s*:/i;

function extractSceneHeaderInfo(headerLine: string): {
  isExplicit: boolean;
  label?: string;
  subtitle?: string;
} {
  const m = headerLine.match(EXPLICIT_SCENE_TAG_RE);
  if (!m) return { isExplicit: false };
  const num = m[2];
  const subtitle = m[3]?.trim();
  return {
    isExplicit: true,
    label: `Scene ${num}`,
    subtitle: subtitle || undefined,
  };
}

function splitScriptIntoSceneBlocks(rawScript: string): string[] {
  const normalized = rawScript.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const blocks: string[][] = [];
  let current: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const isHeader =
      EXPLICIT_SCENE_TAG_RE.test(trimmed) ||
      (SCENE_HEADER_LINE_RE.test(trimmed) && /^\s*\d+\.\s+/.test(trimmed));

    if (isHeader && current.length > 0) {
      const joined = current.join('\n').trim();
      if (joined) blocks.push(current);
      current = [line];
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) {
    const joined = current.join('\n').trim();
    if (joined) blocks.push(current);
  }

  // Drop leading preamble (e.g. a title line before "[Scene 1]") when real scene headers exist
  if (blocks.length > 1) {
    const firstHeader = blocks[0].find((l) => l.trim().length > 0)?.trim() || '';
    const hasExplicitLater = blocks
      .slice(1)
      .some((b) => EXPLICIT_SCENE_TAG_RE.test((b.find((l) => l.trim().length > 0) || '').trim()));
    if (hasExplicitLater && !EXPLICIT_SCENE_TAG_RE.test(firstHeader)) {
      blocks.shift();
    }
  }

  return blocks
    .map((b) => b.join('\n').trim())
    .filter(Boolean);
}

/**
 * Reliable local script parser fallback. Builds and returns the COMPLETE ordered Slide[] array.
 */
export function parseScriptLocally(
  rawScript: string,
  defaultCaptionStyle: CaptionStyleId
): Slide[] {
  const blocks = splitScriptIntoSceneBlocks(rawScript);
  if (blocks.length === 0) return [];

  const allParsedSlides: Slide[] = [];

  for (let idx = 0; idx < blocks.length; idx++) {
    const block = blocks[idx];
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const headerInfo = extractSceneHeaderInfo(lines[0] || '');

    const daysMatch = block.match(/Days\s*:\s*(\d+)/i);
    const glowMatch = block.match(/Glow[-\s]*Up\s*:\s*(\d+)/i);
    const confMatch = block.match(/Confidence\s*:\s*(\d+)/i);
    const tagMatch = block.match(/Tag\s*:\s*(.+)/i);
    const bgMatch = block.match(/Background\s*:\s*(.+)/i);
    const fxMatch = block.match(/Effects?\s*:\s*(.+)/i);
    const transMatch = block.match(/Transition\s*:\s*(.+)/i);
    const charsMatch = block.match(/Characters?\s*:\s*(.+)/i);

    let speakerName = 'Lara';
    let dialogueLines: string[] = [];

    for (let li = 0; li < lines.length; li++) {
      const rawLine = lines[li];
      if (li === 0 && headerInfo.isExplicit) continue;
      if (METADATA_LINE_RE.test(rawLine)) continue;

      const cleanedLine = rawLine.replace(/^\*{1,2}([^*]+)\*{1,2}\s*:/, '$1:');
      const m = cleanedLine.match(
        /^(Lara|Maya|Liam|Chloe|Prof\.?\s*Miller|Miller|Zoe|Narrator)(?:\s*\([^)]*\))?\s*:\s*(.+)$/i
      );
      if (m) {
        speakerName = m[1].trim();
        dialogueLines = [m[2].trim()];
      } else {
        // Check if this is another speaker line like "Voiceover: ..."
        const genericSpeaker = cleanedLine.match(/^(Voiceover|VO|Host|Speaker)\s*:\s*(.+)$/i);
        if (genericSpeaker) {
          speakerName = genericSpeaker[1].trim();
          dialogueLines = [genericSpeaker[2].trim()];
        } else if (dialogueLines.length === 0) {
          dialogueLines.push(rawLine);
        } else {
          dialogueLines.push(rawLine);
        }
      }
    }

    let dialogue = dialogueLines.join(' ').trim();
    if (!dialogue) {
      const fallbackLine = [...lines]
        .reverse()
        .find((l, i) => !(i === lines.length - 1 && headerInfo.isExplicit) && !METADATA_LINE_RE.test(l));
      dialogue = (fallbackLine || headerInfo.subtitle || lines[lines.length - 1] || '').trim();
    }

    const characters: CharacterSlot[] = [];
    if (charsMatch) {
      // Split entries like "Lara (Outfit, Expr, ...), Maya (...)"
      const entries = charsMatch[1]
        .split(/\)\s*,\s*/)
        .map((e) => (e.includes('(') && !e.endsWith(')') ? `${e})` : e));
      entries.slice(0, 3).forEach((entry, ci) => {
        const cid = matchCharacter(entry);
        const prop = matchProp(entry);
        const positions =
          entries.length === 1 ? [0.5] : entries.length === 2 ? [0.34, 0.68] : [0.24, 0.52, 0.78];
        characters.push({
          id: makeId('char'),
          characterId: cid,
          x: positions[ci] ?? 0.5,
          yOffset: 0,
          scale: entries.length === 3 ? 0.9 : 1.0,
          flipX: ci === entries.length - 1 && entries.length > 1,
          posture: 'standing',
          outfit: matchOutfit(entry),
          expression: matchExpression(entry),
          skinConditions: matchSkinConditions(entry),
          facialOverlay: matchFacialOverlay(entry),
          posePreset: 'neutral',
          useManualArmFK: false,
          arms: { ...POSE_PRESETS.neutral.arms },
          leftHandProp: prop,
          rightHandProp: 'none',
          isSpeaker: speakerName.toLowerCase().includes(cid),
        });
      });
    } else {
      const cid = matchCharacter(speakerName);
      characters.push({
        id: makeId('char'),
        characterId: cid,
        x: 0.5,
        yOffset: 0,
        scale: 1.0,
        flipX: false,
        posture: 'standing',
        outfit: 'signature',
        expression: matchExpression(dialogue),
        skinConditions: [],
        facialOverlay: 'none',
        posePreset: 'neutral',
        useManualArmFK: false,
        arms: { ...POSE_PRESETS.neutral.arms },
        leftHandProp: 'none',
        rightHandProp: 'none',
        isSpeaker: true,
      });
    }

    const estDuration = Math.max(
      2.6,
      Math.min(8.5, Math.round((dialogue.split(/\s+/).filter(Boolean).length * 0.34 + 1.1) * 10) / 10)
    );

    const fxText = fxMatch?.[1] || '';
    const hasSpoilerBlur =
      /spoiler|mystery\s*blur|\bblur\b/i.test(fxText) || /spoiler\s*blur/i.test(block);
    const hasFastForward =
      /fast\s*forward|time[-\s]*lapse|speed\s*lines|>>/i.test(fxText) ||
      /fast\s*forward/i.test(block);

    const slideTitle = tagMatch?.[1]?.trim() || headerInfo.subtitle || headerInfo.label || `Scene ${idx + 1}`;
    const tagText =
      tagMatch?.[1]?.trim() ||
      (headerInfo.label ? headerInfo.label.toUpperCase() : `SCENE ${idx + 1}`);

    allParsedSlides.push({
      id: makeId('slide'),
      title: slideTitle,
      duration: estDuration,
      background: bgMatch ? matchBackground(bgMatch[1]) : matchBackground(block),
      tableMode: 'auto',
      tableProp: 'none',
      effect: fxMatch ? matchEffect(fxMatch[1]) : 'none',
      spoilerBlur: hasSpoilerBlur,
      spoilerBlurPx: 14,
      fastForward: hasFastForward,
      transition: transMatch ? matchTransition(transMatch[1]) : 'cut',
      characters,
      dialogue,
      speakerName,
      emotionOverride: 'auto',
      captionStyle: defaultCaptionStyle,
      showCaptions: true,
      hud: {
        enabled: true,
        daysLeft: daysMatch ? parseInt(daysMatch[1], 10) : Math.max(0, 30 - idx * 4),
        glowUpPct: glowMatch ? parseInt(glowMatch[1], 10) : Math.min(100, 12 + idx * 12),
        glowUpDelta: idx === 0 ? 0 : 12,
        confidencePct: confMatch ? parseInt(confMatch[1], 10) : Math.min(100, 15 + idx * 12),
        confidenceDelta: idx === 0 ? 0 : 10,
        tagText,
      },
      overlays: createDefaultOverlayState(),
    });
  }

  return allParsedSlides;
}

/**
 * Calls our server-side /api/gemini/auto-edit endpoint (backed by Gemini Interactions API).
 * Falls back cleanly to local regex parser if the user chose Local mode or the server request fails.
 */
export async function autoEditScriptWithGemini(
  script: string,
  engine: 'gemini' | 'local',
  defaultCaptionStyle: CaptionStyleId
): Promise<{ slides: Slide[]; usedSource: 'gemini' | 'local'; notice?: string }> {
  if (engine === 'local') {
    return {
      slides: parseScriptLocally(script, defaultCaptionStyle),
      usedSource: 'local',
    };
  }

  try {
    const res = await fetch('/api/gemini/auto-edit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ script }),
    });

    if (!res.ok) {
      let serverMsg = `Gemini service returned HTTP ${res.status}`;
      try {
        const errData = (await res.json()) as { error?: string };
        if (errData?.error) serverMsg = errData.error;
      } catch {
        // ignore JSON parse errors
      }
      return {
        slides: parseScriptLocally(script, defaultCaptionStyle),
        usedSource: 'local',
        notice: `${serverMsg} — used local script parser.`,
      };
    }

    const data = (await res.json()) as {
      slides?: Array<{
        title?: string;
        daysLeft?: number;
        glowUpPct?: number;
        confidencePct?: number;
        tagText?: string;
        background?: string;
        effect?: string;
        spoilerBlur?: boolean;
        fastForward?: boolean;
        transition?: string;
        speakerName?: string;
        dialogue?: string;
        characters?: Array<{
          characterId?: string;
          outfit?: string;
          expression?: string;
          skinConditions?: string[];
          facialOverlay?: string;
          posePreset?: string;
          leftHandProp?: string;
          rightHandProp?: string;
        }>;
      }>;
    };

    const parsed = data.slides;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('Empty JSON slide list');
    }

    const validBgs = new Set(BACKGROUND_OPTIONS.map((o) => o.id));
    const validFx = new Set(EFFECT_OPTIONS.map((o) => o.id));
    const validTransitions = new Set(TRANSITION_OPTIONS.map((o) => o.id));
    const validOutfits = new Set(OUTFIT_OPTIONS.map((o) => o.id));
    const validExpr = new Set(EXPRESSION_OPTIONS.map((o) => o.id));
    const validSkin = new Set(SKIN_CONDITION_OPTIONS.map((o) => o.id));
    const validOverlays = new Set(FACIAL_OVERLAY_OPTIONS.map((o) => o.id));
    const validProps = new Set(PROP_OPTIONS.map((o) => o.id));
    const validPoses = new Set(Object.keys(POSE_PRESETS) as PosePresetId[]);

    const allParsedSlides: Slide[] = parsed.map((item, idx) => {
      const rawChars = (item.characters || []).slice(0, 3);
      const positions =
        rawChars.length <= 1 ? [0.5] : rawChars.length === 2 ? [0.34, 0.68] : [0.24, 0.52, 0.78];

      const characters: CharacterSlot[] = rawChars.map((rc, ci) => {
        const cid = matchCharacter(rc.characterId || 'lara');
        const pose: PosePresetId = validPoses.has(rc.posePreset as PosePresetId)
          ? (rc.posePreset as PosePresetId)
          : 'neutral';
        return {
          id: makeId('char'),
          characterId: cid,
          x: positions[ci] ?? 0.5,
          yOffset: 0,
          scale: rawChars.length === 3 ? 0.9 : 1.0,
          flipX: ci === rawChars.length - 1 && rawChars.length > 1,
          posture: 'standing',
          outfit: validOutfits.has(rc.outfit as OutfitId) ? (rc.outfit as OutfitId) : 'signature',
          expression: validExpr.has(rc.expression as ExpressionId)
            ? (rc.expression as ExpressionId)
            : 'happy',
          skinConditions: (rc.skinConditions || []).filter((s): s is SkinConditionId =>
            validSkin.has(s as SkinConditionId)
          ),
          facialOverlay: validOverlays.has(rc.facialOverlay as FacialOverlayId)
            ? (rc.facialOverlay as FacialOverlayId)
            : 'none',
          posePreset: pose,
          useManualArmFK: false,
          arms: { ...POSE_PRESETS[pose].arms },
          leftHandProp: validProps.has(rc.leftHandProp as PropId) ? (rc.leftHandProp as PropId) : 'none',
          rightHandProp: validProps.has(rc.rightHandProp as PropId) ? (rc.rightHandProp as PropId) : 'none',
          isSpeaker: (item.speakerName || '').toLowerCase().includes(cid),
        };
      });

      const dialogue = (item.dialogue || '').trim();
      const estDuration = Math.max(
        2.6,
        Math.min(8.5, Math.round((dialogue.split(/\s+/).filter(Boolean).length * 0.34 + 1.1) * 10) / 10)
      );

      const fallbackCharacters: CharacterSlot[] = [
        {
          id: makeId('char'),
          characterId: matchCharacter(item.speakerName || 'lara'),
          x: 0.5,
          yOffset: 0,
          scale: 1.0,
          flipX: false,
          posture: 'standing',
          outfit: 'signature',
          expression: matchExpression(dialogue),
          skinConditions: [],
          facialOverlay: 'none',
          posePreset: 'neutral',
          useManualArmFK: false,
          arms: { ...POSE_PRESETS.neutral.arms },
          leftHandProp: 'none',
          rightHandProp: 'none',
          isSpeaker: true,
        },
      ];

      return {
        id: makeId('slide'),
        title: item.title || `Scene ${idx + 1}`,
        duration: estDuration,
        background: validBgs.has(item.background as BackgroundId)
          ? (item.background as BackgroundId)
          : matchBackground(item.background || ''),
        tableMode: 'auto',
        tableProp: 'none',
        effect: validFx.has(item.effect as ScreenEffectId)
          ? (item.effect as ScreenEffectId)
          : matchEffect(item.effect || ''),
        spoilerBlur: Boolean(item.spoilerBlur),
        spoilerBlurPx: 14,
        fastForward: Boolean(item.fastForward),
        transition: validTransitions.has(item.transition as TransitionId)
          ? (item.transition as TransitionId)
          : matchTransition(item.transition || ''),
        characters: characters.length ? characters : fallbackCharacters,
        dialogue,
        speakerName: item.speakerName || 'Lara',
        emotionOverride: 'auto',
        captionStyle: defaultCaptionStyle,
        showCaptions: true,
        hud: {
          enabled: true,
          daysLeft: typeof item.daysLeft === 'number' ? item.daysLeft : Math.max(0, 30 - idx * 4),
          glowUpPct:
            typeof item.glowUpPct === 'number' ? item.glowUpPct : Math.min(100, 12 + idx * 12),
          glowUpDelta: idx === 0 ? 0 : 12,
          confidencePct:
            typeof item.confidencePct === 'number'
              ? item.confidencePct
              : Math.min(100, 15 + idx * 12),
          confidenceDelta: idx === 0 ? 0 : 10,
          tagText: item.tagText || `SCENE ${idx + 1}`,
        },
        overlays: createDefaultOverlayState(),
      };
    });

    return { slides: allParsedSlides, usedSource: 'gemini' };
  } catch {
    return {
      slides: parseScriptLocally(script, defaultCaptionStyle),
      usedSource: 'local',
      notice: 'Gemini request failed — used local script parser.',
    };
  }
}

function buildActingDirection(slide: Slide): string {
  const mainExpr =
    slide.characters.find((c) => c.isSpeaker)?.expression ||
    slide.characters[0]?.expression ||
    'happy';
  const tone = slide.emotionOverride !== 'auto' ? slide.emotionOverride : mainExpr;
  const text = slide.dialogue;
  const cues: string[] = [
    "Speak in a lively, cheerful, expressive young woman's voice with natural emotion and energy; sound excited on '!', soft and sad on emotional scenes, and dramatic on plot twists.",
  ];

  if (tone === 'excited' || text.includes('!')) cues.push('Current beat: bright, excited, energetic delivery.');
  if (tone === 'dramatic' || text.includes('?!')) cues.push('Current beat: shocked plot-twist disbelief with crisp punch.');
  if (tone === 'whisper' || text.includes('...')) cues.push('Current beat: intimate, slightly hushed suspense with natural pause.');
  if (tone === 'sarcastic' || tone === 'smirk') cues.push('Current beat: playfully smug, teasing confidence.');
  if (tone === 'sad' || tone === 'emotional') cues.push('Current beat: soft, vulnerable, genuinely emotional warmth.');
  if (tone === 'suspicious') cues.push('Current beat: curious, skeptical, raised-eyebrow energy.');
  if (tone === 'annoyed') cues.push('Current beat: lightly exasperated, expressive eye-roll tone.');

  return cues.join(' ');
}

export interface VoiceGenResult {
  ok: boolean;
  source: 'gemini';
  duration?: number;
  cached?: boolean;
  error?: string;
  rateLimited?: boolean;
  retryAfterSeconds?: number;
}

/**
 * Generates expressive female AI voiceover via our server-side /api/gemini/voiceover endpoint.
 * Uses Aoede or Kore preset with explicit acting directions. ZERO robotic browser speech fallback.
 */
export async function generateSlideVoiceover(
  slide: Slide,
  voicePreset: VoicePresetId
): Promise<VoiceGenResult> {
  const cleanText = slide.dialogue.trim();
  if (!cleanText) return { ok: false, source: 'gemini', error: 'No dialogue text on this slide.' };

  const tone =
    slide.emotionOverride === 'auto'
      ? slide.characters.find((c) => c.isSpeaker)?.expression ||
        slide.characters[0]?.expression ||
        'happy'
      : slide.emotionOverride;

  const key = buildVoiceCacheKey(slide, voicePreset, tone);
  const existing = getCachedVoice(key);
  if (existing) {
    return { ok: true, source: 'gemini', duration: existing.duration, cached: true };
  }

  const actingDirection = buildActingDirection(slide);

  try {
    const res = await fetch('/api/gemini/voiceover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: cleanText,
        voicePreset,
        actingDirection,
      }),
    });

    if (!res.ok) {
      let errMsg =
        res.status === 404
          ? 'Voice API route (/api/gemini/voiceover) not found (404). Redeploy with the /api serverless functions enabled.'
          : `Gemini audio service returned HTTP ${res.status}.`;
      let rateLimited = res.status === 429;
      let retryAfterSeconds: number | undefined;
      try {
        const errData = (await res.json()) as {
          error?: string;
          rateLimited?: boolean;
          retryAfterSeconds?: number;
        };
        if (errData?.error) errMsg = errData.error;
        if (typeof errData?.rateLimited === 'boolean') rateLimited = errData.rateLimited;
        if (typeof errData?.retryAfterSeconds === 'number') {
          retryAfterSeconds = errData.retryAfterSeconds;
        }
      } catch {
        // ignore JSON parse errors
      }
      return {
        ok: false,
        source: 'gemini',
        rateLimited,
        retryAfterSeconds,
        error: errMsg,
      };
    }

    const data = (await res.json()) as {
      audioBase64?: string;
      mimeType?: string;
      cached?: boolean;
    };
    if (!data?.audioBase64) {
      return { ok: false, source: 'gemini', error: 'No audio bytes returned by Gemini.' };
    }

    const decoded = await decodeGeminiAudioBase64(data.audioBase64, data.mimeType || 'audio/wav');
    storeCachedVoice({
      key,
      audioBuffer: decoded.audioBuffer,
      wavBlob: decoded.wavBlob,
      objectUrl: decoded.objectUrl,
      duration: decoded.duration,
      source: 'gemini',
    });

    return {
      ok: true,
      source: 'gemini',
      duration: decoded.duration,
      cached: Boolean(data.cached),
    };
  } catch (err) {
    return {
      ok: false,
      source: 'gemini',
      error: err instanceof Error ? err.message : 'Failed to generate AI voiceover.',
    };
  }
}
