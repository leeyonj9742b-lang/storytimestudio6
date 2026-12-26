import type {
  BackgroundId,
  CaptionStyleId,
  CharacterId,
  CharacterSlot,
  EmotionOverrideId,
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
  EMOTION_OPTIONS,
  EXPRESSION_OPTIONS,
  FACIAL_OVERLAY_OPTIONS,
  OUTFIT_OPTIONS,
  POSE_PRESETS,
  PROP_OPTIONS,
  SKIN_CONDITION_OPTIONS,
  TRANSITION_OPTIONS,
} from '../data/presets';
import {
  audioBufferToWavBlob,
  buildVoiceCacheKey,
  decodeGeminiAudioBase64,
  getCachedVoice,
  resolveSlideVoiceTone,
  sliceAudioBufferIntoSegments,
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
  if (/shock|gasp|surpris|wow|omg|\?!|wait what|no way|caught|reveal/.test(lower)) return 'shocked';
  if (/smirk|smug|sassy|oops|good thing|funny how|watch this|glow up|obviously/.test(lower)) {
    return 'smirk';
  }
  if (/\b(annoy|annoyed|mad|angry|frustrat|fake|lie|lied|betray|betrayed|cheat|cheated|stolen|never forgive)\b/.test(lower)) {
    return 'annoyed';
  }
  if (/suspicious|side-eye|side eye|doubt|secret|\?\?\?/.test(lower)) return 'suspicious';
  if (/sad|cry|tear|upset|alone|lonely|nobody|hurt|heartbreak|sorry/.test(lower)) return 'sad';
  if (/think|wonder|hmm|remember|reset|plan|promise|last year|before/.test(lower)) return 'thinking';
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

function inferDramaticPose(
  expression: ExpressionId,
  text: string,
  isSpeaker: boolean,
  idx: number
): PosePresetId {
  const lower = text.toLowerCase();
  if (/\b(stop|no way|hold on|back off|don't touch|never)\b/.test(lower)) return 'hand_stop';
  if (/\b(hey|hi|hello|bye|welcome|thank|see ya)\b/.test(lower)) return 'waving';
  if (/\b(think|wonder|hmm|maybe|plan|reset|remember|promise)\b/.test(lower)) return 'thinking';
  if (/\b(omg|what\?|shock|no!|yay|finally|we did|won|surprise|gasp)\b/.test(lower)) {
    return 'hands_up';
  }
  if (/\b(oops|sorry|please|funny|obviously|cute|sure)\b/.test(lower) && expression === 'smirk') {
    return 'hands_on_hips';
  }

  if (expression === 'shocked') return 'hands_up';
  if (expression === 'smirk') return 'hands_on_hips';
  if (expression === 'annoyed') return isSpeaker ? 'hand_stop' : 'arms_crossed';
  if (expression === 'suspicious') return 'arms_crossed';
  if (expression === 'thinking') return 'thinking';
  if (expression === 'sad') return isSpeaker ? 'hands_up' : 'arms_crossed';

  const happyCycle: PosePresetId[] = ['waving', 'hands_on_hips', 'hands_up'];
  return happyCycle[idx % happyCycle.length];
}

function inferHeadTilt(expression: ExpressionId, isSpeaker: boolean): number {
  const sign = isSpeaker ? 1 : -1;
  switch (expression) {
    case 'smirk':
      return 6 * sign;
    case 'thinking':
      return 7;
    case 'suspicious':
      return -6 * sign;
    case 'shocked':
      return -4;
    case 'sad':
      return -7;
    case 'annoyed':
      return -5 * sign;
    case 'happy':
    default:
      return 4 * sign;
  }
}

function inferPosture(text: string, bg: BackgroundId): 'standing' | 'seated' {
  const lower = text.toLowerCase();
  if (/\b(walk|walking|strut|run|running|rush|hallway|enter|leaving|step)\b/.test(lower)) {
    return 'standing';
  }
  if (/\b(sit|sitting|seated|sat down|desk|chair|couch|bed|table|mirror|vanity)\b/.test(lower)) {
    return bg === 'grad_stage' ? 'standing' : 'seated';
  }
  if (bg === 'vanity_table') return 'seated';
  return 'standing';
}

function inferWalkBob(text: string, bg: BackgroundId, posture: 'standing' | 'seated'): boolean {
  if (posture === 'seated') return false;
  const lower = text.toLowerCase();
  if (/\b(walk|walking|strut|run|running|rush|stroll|entering|leaving|arrived|march)\b/.test(lower)) {
    return true;
  }
  return bg === 'hallway' && !/\b(stop|stand|freeze|wait)\b/.test(lower);
}

function inferDramaticEffect(
  text: string,
  expression: ExpressionId,
  idx: number,
  total: number
): ScreenEffectId {
  const lower = text.toLowerCase();
  if (/\b(betray|cheat|lied|fake|ruined|stolen|shatter|break|heartbreak|never forgive)\b/.test(lower)) {
    return 'screen_crack';
  }
  if (/\b(spill|spilled|oops|crash|slam|dropped|disaster|explode|yell|scream)\b/.test(lower)) {
    return 'shake';
  }
  if (/\b(twist|reveal|omg|caught|secret|wait[—\-]|suddenly|truth|expose)\b/.test(lower) || lower.includes('?!')) {
    return 'zoom_punch';
  }
  if (/\b(heart|crush|nervous|blush|gasp|anxious|butterflies|beat|scared)\b/.test(lower)) {
    return 'heartbeat';
  }
  if (/\b(flashback|remember|used to|before|back then|ago|memory|last year)\b/.test(lower)) {
    return 'flashback';
  }
  if (/\b(alone|midnight|lonely|cry|crying|quiet|dark|empty|hurt)\b/.test(lower)) {
    return 'spotlight';
  }
  if (/\?\?|confused|why|how could|who did|wait what/.test(lower)) {
    return 'question_marks';
  }
  if (/\b(grad|graduation|diploma|100%|won|winner|party|celebrate|best .* ever|finally made it)\b/.test(lower)) {
    return 'confetti';
  }
  if (/\b(glow|glowing|sparkle|pretty|stunning|gorgeous|skincare|shine|slay|reset|ready)\b/.test(lower)) {
    return 'sparkle_burst';
  }
  if (lower.includes('!')) return 'exclamation_pop';

  if (expression === 'shocked') return 'zoom_punch';
  if (expression === 'sad') return 'spotlight';
  if (expression === 'annoyed') return 'shake';
  if (expression === 'smirk') return 'sparkle_burst';
  if (expression === 'thinking') return 'question_marks';
  if (expression === 'suspicious') return 'heartbeat';
  if (idx === total - 1 && total >= 3) return 'confetti';
  return idx === 0 ? 'zoom_punch' : 'sparkle_burst';
}

function inferSmoothTransition(
  effect: ScreenEffectId,
  expression: ExpressionId,
  idx: number
): TransitionId {
  if (idx === 0) return 'fade';
  if (effect === 'flashback' || effect === 'spotlight' || expression === 'sad') return 'fade';
  if (effect === 'screen_crack' || effect === 'zoom_punch' || expression === 'shocked') {
    return 'zoom_punch';
  }
  if (effect === 'confetti' || effect === 'sparkle_burst') return 'flash_white';
  return idx % 2 === 1 ? 'whip_left' : 'whip_right';
}

function inferEmotionOverride(
  expression: ExpressionId,
  dialogue: string
): EmotionOverrideId {
  const lower = dialogue.toLowerCase();
  if (/\b(whisper|secret|shh|quietly)\b/.test(lower) || dialogue.includes('...')) return 'whisper';
  if (/\b(oops|obviously|funny how|sure|good thing)\b/.test(lower) || expression === 'smirk') {
    return 'sarcastic';
  }
  if (expression === 'shocked' || dialogue.includes('?!')) return 'dramatic';
  if (expression === 'sad') return 'emotional';
  if (expression === 'happy' && dialogue.includes('!')) return 'excited';
  if (expression === 'happy') return 'cheerful';
  return 'dramatic';
}

function inferTableProp(bg: BackgroundId, text: string): PropId {
  const lower = text.toLowerCase();
  if (/spilled/.test(lower)) return 'spilled_coffee';
  if (/coffee|latte/.test(lower)) return 'iced_coffee';
  if (/serum|skincare|cleanser/.test(lower)) return 'cleanser_bottle';
  if (/cream|moistur/.test(lower)) return 'cream_jar';
  if (/laptop|thesis|essay/.test(lower)) return 'laptop';
  if (/textbook|study|exam|grade/.test(lower)) return 'exam_paper';
  if (/note|letter/.test(lower)) return 'secret_note';
  if (/diploma/.test(lower)) return 'diploma';
  if (bg === 'campus_cafe') return 'iced_coffee';
  if (bg === 'vanity_table') return 'cleanser_bottle';
  if (bg === 'lecture_hall') return 'notebook_pen';
  return 'none';
}

function inferHandProp(bg: BackgroundId, text: string, charId: CharacterId): PropId {
  const matched = matchProp(text);
  if (matched !== 'none') return matched;
  if (bg === 'grad_stage') return charId === 'lara' ? 'diploma' : 'polaroid_camera';
  if (bg === 'vanity_table') return 'serum_dropper';
  if (bg === 'lecture_hall') return 'notebook_pen';
  if (bg === 'campus_cafe') return 'iced_coffee';
  return 'none';
}

function inferMentionedListener(
  text: string,
  speakerCharId: CharacterId
): CharacterId | null {
  const candidates: CharacterId[] = ['lara', 'maya', 'liam', 'chloe', 'miller', 'zoe'];
  const lower = text.toLowerCase();
  for (const cid of candidates) {
    if (cid === speakerCharId) continue;
    const regex = new RegExp(`\\b${cid}\\b`, 'i');
    if (regex.test(lower)) return cid;
  }
  return null;
}

/**
 * Reliable local script parser fallback with full dramatic Auto-Directing.
 * Builds and returns the COMPLETE ordered Slide[] array.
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
        const genericSpeaker = cleanedLine.match(/^(Voiceover|VO|Host|Speaker)\s*:\s*(.+)$/i);
        if (genericSpeaker) {
          speakerName = genericSpeaker[1].trim();
          dialogueLines = [genericSpeaker[2].trim()];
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

    const bg = bgMatch ? matchBackground(bgMatch[1]) : matchBackground(block);
    const autoPosture = inferPosture(block, bg);
    const autoWalk = inferWalkBob(block, bg, autoPosture);

    const characters: CharacterSlot[] = [];
    if (charsMatch) {
      const entries = charsMatch[1]
        .split(/\)\s*,\s*/)
        .map((e) => (e.includes('(') && !e.endsWith(')') ? `${e})` : e));
      entries.slice(0, 3).forEach((entry, ci) => {
        const cid = matchCharacter(entry);
        const explicitProp = matchProp(entry);
        const isSpeaker = speakerName.toLowerCase().includes(cid);
        const expr = matchExpression(entry);
        const pose = inferDramaticPose(expr, `${entry} ${dialogue}`, isSpeaker, idx + ci);
        const entryPosture = /\bsit|seated\b/i.test(entry) ? 'seated' : autoPosture;
        const entryWalk =
          /\bwalk|strut|run|rush\b/i.test(entry) ? true : entryPosture === 'seated' ? false : autoWalk;
        const positions =
          entries.length === 1 ? [0.5] : entries.length === 2 ? [0.34, 0.68] : [0.24, 0.52, 0.78];
        characters.push({
          id: makeId('char'),
          characterId: cid,
          x: positions[ci] ?? 0.5,
          yOffset: entryPosture === 'seated' ? 10 : 0,
          scale: entries.length === 1 ? 1.06 : entries.length === 3 ? 0.9 : 1.0,
          flipX: ci === entries.length - 1 && entries.length > 1,
          posture: entryPosture,
          walkBobEnabled: entryWalk,
          headTilt: inferHeadTilt(expr, isSpeaker),
          outfit: matchOutfit(entry),
          expression: expr,
          skinConditions: matchSkinConditions(entry),
          facialOverlay: matchFacialOverlay(entry),
          posePreset: pose,
          useManualArmFK: false,
          arms: { ...POSE_PRESETS[pose].arms },
          leftHandProp:
            explicitProp !== 'none'
              ? explicitProp
              : isSpeaker
              ? inferHandProp(bg, block, cid)
              : 'none',
          rightHandProp: 'none',
          isSpeaker,
        });
      });
    } else {
      const cid = matchCharacter(speakerName);
      const expr = matchExpression(dialogue);
      const listener = inferMentionedListener(`${block} ${dialogue}`, cid);
      const speakerPose = inferDramaticPose(expr, dialogue, true, idx);
      const speakerProp = inferHandProp(bg, block, cid);

      if (listener) {
        const listenerExpr: ExpressionId =
          expr === 'smirk' || expr === 'annoyed'
            ? 'shocked'
            : expr === 'shocked'
            ? 'suspicious'
            : 'happy';
        const listenerPose = inferDramaticPose(listenerExpr, dialogue, false, idx + 1);
        characters.push(
          {
            id: makeId('char'),
            characterId: listener,
            x: 0.34,
            yOffset: autoPosture === 'seated' ? 10 : 0,
            scale: 0.98,
            flipX: false,
            posture: autoPosture,
            walkBobEnabled: autoWalk,
            headTilt: inferHeadTilt(listenerExpr, false),
            outfit: idx === 0 && listener === 'lara' ? 'messy_hoodie' : 'signature',
            expression: listenerExpr,
            skinConditions: idx === 0 && listener === 'lara' ? ['dark_circles'] : [],
            facialOverlay: 'none',
            posePreset: listenerPose,
            useManualArmFK: false,
            arms: { ...POSE_PRESETS[listenerPose].arms },
            leftHandProp: 'none',
            rightHandProp: 'none',
            isSpeaker: false,
          },
          {
            id: makeId('char'),
            characterId: cid,
            x: 0.68,
            yOffset: autoPosture === 'seated' ? 10 : 0,
            scale: 1.02,
            flipX: true,
            posture: autoPosture,
            walkBobEnabled: autoWalk,
            headTilt: inferHeadTilt(expr, true),
            outfit:
              bg === 'grad_stage'
                ? 'grad_gown'
                : bg === 'vanity_table'
                ? 'messy_hoodie'
                : 'signature',
            expression: expr,
            skinConditions: bg === 'grad_stage' ? ['glass_glow'] : [],
            facialOverlay: bg === 'vanity_table' ? 'cream_dots' : 'none',
            posePreset: speakerPose,
            useManualArmFK: false,
            arms: { ...POSE_PRESETS[speakerPose].arms },
            leftHandProp: speakerProp,
            rightHandProp: 'none',
            isSpeaker: true,
          }
        );
      } else {
        characters.push({
          id: makeId('char'),
          characterId: cid,
          x: 0.5,
          yOffset: autoPosture === 'seated' ? 10 : 0,
          scale: 1.06,
          flipX: false,
          posture: autoPosture,
          walkBobEnabled: autoWalk,
          headTilt: inferHeadTilt(expr, true),
          outfit:
            bg === 'grad_stage'
              ? 'grad_gown'
              : bg === 'vanity_table'
              ? 'messy_hoodie'
              : idx >= blocks.length - 2 && cid === 'lara'
              ? 'glowup_dress'
              : 'signature',
          expression: expr,
          skinConditions: bg === 'grad_stage' ? ['glass_glow'] : [],
          facialOverlay: bg === 'vanity_table' ? 'cream_dots' : 'none',
          posePreset: speakerPose,
          useManualArmFK: false,
          arms: { ...POSE_PRESETS[speakerPose].arms },
          leftHandProp: speakerProp,
          rightHandProp: 'none',
          isSpeaker: true,
        });
      }
    }

    const primaryExpr =
      characters.find((c) => c.isSpeaker)?.expression || characters[0]?.expression || 'happy';

    const estDuration = Math.max(
      2.6,
      Math.min(8.5, Math.round((dialogue.split(/\s+/).filter(Boolean).length * 0.34 + 1.1) * 10) / 10)
    );

    const fxText = fxMatch?.[1]?.trim() || '';
    const explicitNoFx = fxMatch && /^none$/i.test(fxText);
    const resolvedEffect: ScreenEffectId = fxMatch
      ? explicitNoFx
        ? 'none'
        : matchEffect(fxText) !== 'none'
        ? matchEffect(fxText)
        : inferDramaticEffect(block, primaryExpr, idx, blocks.length)
      : inferDramaticEffect(block, primaryExpr, idx, blocks.length);

    const transText = transMatch?.[1]?.trim() || '';
    const explicitCut = transMatch && /^(?:hard\s*)?cut|none|instant/i.test(transText);
    const resolvedTransition: TransitionId = transMatch
      ? explicitCut
        ? 'cut'
        : matchTransition(transText)
      : inferSmoothTransition(resolvedEffect, primaryExpr, idx);

    const hasSpoilerBlur =
      /spoiler|mystery\s*blur|\bblur\b|sneak\s*peek|wait\s+till\s+day\s+30|\?\?\?/i.test(
        `${fxText} ${block}`
      );
    const hasFastForward =
      /fast\s*forward|time[-\s]*lapse|speed\s*lines|>>|weeks\s+later|days\s+later|montage/i.test(
        `${fxText} ${block}`
      );

    const slideTitle =
      tagMatch?.[1]?.trim() || headerInfo.subtitle || headerInfo.label || `Scene ${idx + 1}`;
    const tagText =
      tagMatch?.[1]?.trim() ||
      (headerInfo.label ? headerInfo.label.toUpperCase() : `SCENE ${idx + 1}`);

    allParsedSlides.push({
      id: makeId('slide'),
      title: slideTitle,
      duration: estDuration,
      background: bg,
      tableMode: 'auto',
      tableProp: inferTableProp(bg, block),
      effect: resolvedEffect,
      spoilerBlur: hasSpoilerBlur,
      spoilerBlurPx: 14,
      fastForward: hasFastForward,
      transition: resolvedTransition,
      characters,
      dialogue,
      speakerName,
      emotionOverride: inferEmotionOverride(primaryExpr, dialogue),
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
        tableProp?: string;
        effect?: string;
        spoilerBlur?: boolean;
        fastForward?: boolean;
        transition?: string;
        emotionOverride?: string;
        speakerName?: string;
        dialogue?: string;
        characters?: Array<{
          characterId?: string;
          posture?: string;
          walkBobEnabled?: boolean;
          headTilt?: number;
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
    const validEmotions = new Set(EMOTION_OPTIONS.map((o) => o.id));

    const allParsedSlides: Slide[] = parsed.map((item, idx) => {
      const dialogue = (item.dialogue || '').trim();
      const bg: BackgroundId = validBgs.has(item.background as BackgroundId)
        ? (item.background as BackgroundId)
        : matchBackground(`${item.background || ''} ${item.title || ''} ${dialogue}`);

      const rawChars = (item.characters || []).slice(0, 3);
      const positions =
        rawChars.length <= 1 ? [0.5] : rawChars.length === 2 ? [0.34, 0.68] : [0.24, 0.52, 0.78];

      const characters: CharacterSlot[] = rawChars.map((rc, ci) => {
        const cid = matchCharacter(rc.characterId || 'lara');
        const isSpeaker = (item.speakerName || '').toLowerCase().includes(cid);
        const expr: ExpressionId = validExpr.has(rc.expression as ExpressionId)
          ? (rc.expression as ExpressionId)
          : matchExpression(dialogue);
        const rawPose = validPoses.has(rc.posePreset as PosePresetId)
          ? (rc.posePreset as PosePresetId)
          : 'neutral';
        const pose: PosePresetId =
          rawPose === 'neutral'
            ? inferDramaticPose(expr, dialogue, isSpeaker, idx + ci)
            : rawPose;
        const posture: 'standing' | 'seated' =
          rc.posture === 'seated' || rc.posture === 'standing'
            ? rc.posture
            : inferPosture(`${item.title || ''} ${dialogue}`, bg);
        const walkBobEnabled =
          typeof rc.walkBobEnabled === 'boolean'
            ? posture === 'seated'
              ? false
              : rc.walkBobEnabled
            : inferWalkBob(`${item.title || ''} ${dialogue}`, bg, posture);
        const headTilt =
          typeof rc.headTilt === 'number' && Number.isFinite(rc.headTilt)
            ? Math.max(-15, Math.min(15, Math.round(rc.headTilt)))
            : inferHeadTilt(expr, isSpeaker);
        const leftProp = validProps.has(rc.leftHandProp as PropId)
          ? (rc.leftHandProp as PropId)
          : 'none';
        const rightProp = validProps.has(rc.rightHandProp as PropId)
          ? (rc.rightHandProp as PropId)
          : 'none';

        return {
          id: makeId('char'),
          characterId: cid,
          x: positions[ci] ?? 0.5,
          yOffset: posture === 'seated' ? 10 : 0,
          scale: rawChars.length === 1 ? 1.06 : rawChars.length === 3 ? 0.9 : 1.0,
          flipX: ci === rawChars.length - 1 && rawChars.length > 1,
          posture,
          walkBobEnabled,
          headTilt,
          outfit: validOutfits.has(rc.outfit as OutfitId) ? (rc.outfit as OutfitId) : 'signature',
          expression: expr,
          skinConditions: (rc.skinConditions || []).filter((s): s is SkinConditionId =>
            validSkin.has(s as SkinConditionId)
          ),
          facialOverlay: validOverlays.has(rc.facialOverlay as FacialOverlayId)
            ? (rc.facialOverlay as FacialOverlayId)
            : 'none',
          posePreset: pose,
          useManualArmFK: false,
          arms: { ...POSE_PRESETS[pose].arms },
          leftHandProp:
            leftProp !== 'none'
              ? leftProp
              : isSpeaker && rightProp === 'none'
              ? inferHandProp(bg, `${item.title || ''} ${dialogue}`, cid)
              : 'none',
          rightHandProp: rightProp,
          isSpeaker,
        };
      });

      const estDuration = Math.max(
        2.6,
        Math.min(8.5, Math.round((dialogue.split(/\s+/).filter(Boolean).length * 0.34 + 1.1) * 10) / 10)
      );

      const fallbackCid = matchCharacter(item.speakerName || 'lara');
      const fallbackExpr = matchExpression(dialogue);
      const fallbackPose = inferDramaticPose(fallbackExpr, dialogue, true, idx);
      const fallbackPosture = inferPosture(`${item.title || ''} ${dialogue}`, bg);
      const fallbackCharacters: CharacterSlot[] = [
        {
          id: makeId('char'),
          characterId: fallbackCid,
          x: 0.5,
          yOffset: fallbackPosture === 'seated' ? 10 : 0,
          scale: 1.06,
          flipX: false,
          posture: fallbackPosture,
          walkBobEnabled: inferWalkBob(`${item.title || ''} ${dialogue}`, bg, fallbackPosture),
          headTilt: inferHeadTilt(fallbackExpr, true),
          outfit: 'signature',
          expression: fallbackExpr,
          skinConditions: [],
          facialOverlay: 'none',
          posePreset: fallbackPose,
          useManualArmFK: false,
          arms: { ...POSE_PRESETS[fallbackPose].arms },
          leftHandProp: inferHandProp(bg, `${item.title || ''} ${dialogue}`, fallbackCid),
          rightHandProp: 'none',
          isSpeaker: true,
        },
      ];

      const finalChars = characters.length ? characters : fallbackCharacters;
      const primaryExpr =
        finalChars.find((c) => c.isSpeaker)?.expression || finalChars[0]?.expression || 'happy';

      const rawEffect: ScreenEffectId = validFx.has(item.effect as ScreenEffectId)
        ? (item.effect as ScreenEffectId)
        : matchEffect(`${item.effect || ''} ${item.title || ''} ${dialogue}`);
      const resolvedEffect: ScreenEffectId =
        rawEffect === 'none'
          ? inferDramaticEffect(`${item.title || ''} ${dialogue}`, primaryExpr, idx, parsed.length)
          : rawEffect;

      const rawTransition: TransitionId = validTransitions.has(item.transition as TransitionId)
        ? (item.transition as TransitionId)
        : matchTransition(item.transition || '');
      const resolvedTransition: TransitionId =
        rawTransition === 'cut'
          ? inferSmoothTransition(resolvedEffect, primaryExpr, idx)
          : rawTransition;

      const rawTableProp = validProps.has(item.tableProp as PropId)
        ? (item.tableProp as PropId)
        : 'none';
      const resolvedTableProp =
        rawTableProp !== 'none' ? rawTableProp : inferTableProp(bg, `${item.title || ''} ${dialogue}`);

      const rawEmotion = validEmotions.has(item.emotionOverride as EmotionOverrideId)
        ? (item.emotionOverride as EmotionOverrideId)
        : 'auto';
      const resolvedEmotion =
        rawEmotion !== 'auto' ? rawEmotion : inferEmotionOverride(primaryExpr, dialogue);

      return {
        id: makeId('slide'),
        title: item.title || `Scene ${idx + 1}`,
        duration: estDuration,
        background: bg,
        tableMode: 'auto',
        tableProp: resolvedTableProp,
        effect: resolvedEffect,
        spoilerBlur:
          Boolean(item.spoilerBlur) ||
          /spoiler|mystery\s*blur|sneak\s*peek|wait\s+till\s+day\s+30|\?\?\?/i.test(
            `${item.title || ''} ${dialogue}`
          ),
        spoilerBlurPx: 14,
        fastForward:
          Boolean(item.fastForward) ||
          /fast\s*forward|time[-\s]*lapse|>>|weeks\s+later|days\s+later|montage/i.test(
            `${item.title || ''} ${dialogue}`
          ),
        transition: resolvedTransition,
        characters: finalChars,
        dialogue,
        speakerName: item.speakerName || 'Lara',
        emotionOverride: resolvedEmotion,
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
  dailyLimit?: boolean;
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
      let dailyLimit = false;
      let retryAfterSeconds: number | undefined;
      try {
        const errData = (await res.json()) as {
          error?: string;
          rateLimited?: boolean;
          dailyLimit?: boolean;
          retryAfterSeconds?: number;
        };
        if (errData?.error) errMsg = errData.error;
        if (typeof errData?.rateLimited === 'boolean') rateLimited = errData.rateLimited;
        if (typeof errData?.dailyLimit === 'boolean') dailyLimit = errData.dailyLimit;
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
        dailyLimit,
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

export interface EpisodeVoiceGenResult {
  ok: boolean;
  count: number;
  cachedCount: number;
  durations: Record<string, number>;
  error?: string;
  rateLimited?: boolean;
  dailyLimit?: boolean;
  retryAfterSeconds?: number;
}

/**
 * Packs ALL uncached slide lines into ONE single Gemini TTS request (stretching Google's
 * Free Tier 10 req/day quota from 10 lines/day to ~10 FULL EPISODES/day!), then slices the
 * returned WAV AudioBuffer into per-slide clips at natural silence gaps.
 */
export async function generateEpisodeVoiceoverOneShot(
  slides: Slide[],
  voicePreset: VoicePresetId
): Promise<EpisodeVoiceGenResult> {
  const spoken = slides.filter((s) => s.dialogue.trim().length > 0);
  if (spoken.length === 0) {
    return {
      ok: false,
      count: 0,
      cachedCount: 0,
      durations: {},
      error: 'No dialogue lines found on any slide.',
    };
  }

  const durations: Record<string, number> = {};
  const uncached: Slide[] = [];
  let cachedCount = 0;

  for (const s of spoken) {
    const key = buildVoiceCacheKey(s, voicePreset, resolveSlideVoiceTone(s));
    const hit = getCachedVoice(key);
    if (hit) {
      durations[s.id] = hit.duration;
      cachedCount++;
    } else {
      uncached.push(s);
    }
  }

  if (uncached.length === 0) {
    return { ok: true, count: 0, cachedCount, durations };
  }

  // Build one cohesive multi-paragraph episode script with clean silent pauses between scenes
  const combinedText = uncached.map((s) => s.dialogue.trim()).join('\n\n\n');
  if (combinedText.length > 5900) {
    return {
      ok: false,
      count: 0,
      cachedCount,
      durations,
      error: 'Episode script is too long for a single voice call (max ~5,900 characters). Generate slides individually or shorten a few lines.',
    };
  }

  const actingDirection =
    "Read each paragraph as a separate short storytime scene line in a lively, cheerful, expressive young woman's voice with natural emotion (excited on '!', dramatic on twists, soft on emotional lines). Leave a clear 0.9-second silent pause between each paragraph. Do NOT speak any scene numbers or labels.";

  try {
    const res = await fetch('/api/gemini/voiceover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: combinedText,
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
      let dailyLimit = false;
      let retryAfterSeconds: number | undefined;
      try {
        const errData = (await res.json()) as {
          error?: string;
          rateLimited?: boolean;
          dailyLimit?: boolean;
          retryAfterSeconds?: number;
        };
        if (errData?.error) errMsg = errData.error;
        if (typeof errData?.rateLimited === 'boolean') rateLimited = errData.rateLimited;
        if (typeof errData?.dailyLimit === 'boolean') dailyLimit = errData.dailyLimit;
        if (typeof errData?.retryAfterSeconds === 'number') {
          retryAfterSeconds = errData.retryAfterSeconds;
        }
      } catch {
        // ignore JSON parse errors
      }
      return {
        ok: false,
        count: 0,
        cachedCount,
        durations,
        rateLimited,
        dailyLimit,
        retryAfterSeconds,
        error: errMsg,
      };
    }

    const data = (await res.json()) as {
      audioBase64?: string;
      mimeType?: string;
    };
    if (!data?.audioBase64) {
      return {
        ok: false,
        count: 0,
        cachedCount,
        durations,
        error: 'No audio bytes returned by Gemini.',
      };
    }

    const decoded = await decodeGeminiAudioBase64(data.audioBase64, data.mimeType || 'audio/wav');
    const weights = uncached.map((s) => {
      const txt = s.dialogue.trim();
      const words = txt.split(/\s+/).filter(Boolean).length;
      const punctBonus = (txt.match(/[.!?…—]/g) || []).length * 0.8;
      return Math.max(2, words + punctBonus);
    });

    const segments = sliceAudioBufferIntoSegments(decoded.audioBuffer, weights);
    for (let i = 0; i < uncached.length; i++) {
      const slide = uncached[i];
      const segBuf = segments[i] || decoded.audioBuffer;
      const wavBlob = audioBufferToWavBlob(segBuf);
      const objectUrl = URL.createObjectURL(wavBlob);
      const key = buildVoiceCacheKey(slide, voicePreset, resolveSlideVoiceTone(slide));
      const dur = Math.max(1.0, segBuf.duration);
      storeCachedVoice({
        key,
        audioBuffer: segBuf,
        wavBlob,
        objectUrl,
        duration: dur,
        source: 'gemini',
      });
      durations[slide.id] = dur;
    }

    return {
      ok: true,
      count: uncached.length,
      cachedCount,
      durations,
    };
  } catch (err) {
    return {
      ok: false,
      count: 0,
      cachedCount,
      durations,
      error: err instanceof Error ? err.message : 'Failed to generate episode voiceover.',
    };
  }
}
