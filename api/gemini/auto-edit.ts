import { GoogleGenAI } from '@google/genai';

interface ServerlessRequest {
  method?: string;
  body?: unknown;
}

interface ServerlessResponse {
  status(code: number): ServerlessResponse;
  json(payload: unknown): void;
  setHeader(name: string, value: string): void;
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const BACKGROUND_IDS = [
  'cozy_bedroom',
  'vanity_table',
  'campus_cafe',
  'lecture_hall',
  'hallway',
  'grad_stage',
  'pink_sunburst',
];
const EFFECT_IDS = [
  'none',
  'shake',
  'zoom_punch',
  'screen_crack',
  'flashback',
  'spotlight',
  'heartbeat',
  'question_marks',
  'exclamation_pop',
  'sparkle_burst',
  'confetti',
];
const TRANSITION_IDS = [
  'cut',
  'whip_left',
  'whip_right',
  'zoom_punch',
  'flash_white',
  'fade',
];
const OUTFIT_IDS = [
  'signature',
  'messy_hoodie',
  'cream_sweater',
  'glowup_dress',
  'grad_gown',
];
const EXPRESSION_IDS = [
  'happy',
  'shocked',
  'suspicious',
  'annoyed',
  'thinking',
  'sad',
  'smirk',
];
const SKIN_CONDITION_IDS = [
  'acne',
  'dark_circles',
  'dull_skin',
  'glass_glow',
  'coffee_stain',
];
const FACIAL_OVERLAY_IDS = [
  'none',
  'cream_dots',
  'sheet_mask',
  'eye_patches',
  'sparkling_clean',
];
const POSE_PRESET_IDS = [
  'neutral',
  'hand_stop',
  'arms_crossed',
  'thinking',
  'waving',
  'hands_on_hips',
  'hands_up',
];
const PROP_IDS = [
  'none',
  'cleanser_bottle',
  'cream_jar',
  'serum_dropper',
  'hairbrush',
  'notebook_pen',
  'textbooks',
  'laptop',
  'usb_drive',
  'exam_paper',
  'campus_id',
  'smartphone',
  'iced_coffee',
  'spilled_coffee',
  'tissue_box',
  'gift_bag',
  'secret_note',
  'diploma',
  'grad_cap',
  'polaroid_camera',
];

function parseBody(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object') {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

function extractHttpStatus(err: unknown): number {
  if (err && typeof err === 'object') {
    const rec = err as { status?: number; code?: number; statusCode?: number };
    const candidate = rec.status ?? rec.statusCode ?? rec.code;
    if (typeof candidate === 'number' && candidate >= 400 && candidate < 600) {
      return candidate;
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (/429|RESOURCE_EXHAUSTED/i.test(msg)) return 429;
    if (/403|PERMISSION_DENIED/i.test(msg)) return 403;
    if (/404|NOT_FOUND/i.test(msg)) return 404;
    if (/400|INVALID_ARGUMENT|API_KEY_INVALID/i.test(msg)) return 400;
  }
  return 500;
}

function formatGeminiError(status: number, fallback: string): string {
  if (status === 429) {
    return 'Gemini rate limit reached (3 requests/min on Free Tier). Please wait a moment and try again.';
  }
  if (status === 403) {
    return 'Gemini API permission denied (403). Please verify GEMINI_API_KEY in your server environment variables.';
  }
  if (status === 400) {
    return 'Gemini rejected the request (400). Please check your input or GEMINI_API_KEY.';
  }
  if (status === 404) {
    return 'Requested Gemini model was not found (404).';
  }
  return fallback;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY to your deployment environment variables.',
    });
    return;
  }

  const body = parseBody(req.body);
  const rawScript = typeof body.script === 'string' ? body.script.trim() : '';
  if (!rawScript) {
    res.status(400).json({ error: 'Please provide a script to auto-edit.' });
    return;
  }
  if (rawScript.length > 50000) {
    res.status(400).json({ error: 'Script is too long (maximum 50,000 characters).' });
    return;
  }

  const systemInstruction = `Convert the user's storytime script into a strict JSON array of timeline slides for a 9:16 animated video editor.
Allowed values:
- background: ${BACKGROUND_IDS.join(', ')}
- effect: ${EFFECT_IDS.join(', ')}
- transition: ${TRANSITION_IDS.join(', ')}
- spoilerBlur: true if script asks for "Spoiler Blur", "Mystery Blur", or teasing a reveal
- fastForward: true if script asks for "Fast Forward", "Time Lapse", or ">>"
- characterId: lara, maya, liam, chloe, miller, zoe
- outfit: ${OUTFIT_IDS.join(', ')}
- expression: ${EXPRESSION_IDS.join(', ')}
- skinConditions: array from [${SKIN_CONDITION_IDS.join(', ')}]
- facialOverlay: ${FACIAL_OVERLAY_IDS.join(', ')}
- posePreset: ${POSE_PRESET_IDS.join(', ')}
- prop: ${PROP_IDS.join(', ')}

Keep exact spoken dialogue text after ":" unchanged. IMPORTANT: Preserve EVERY single scene in exact order (for example, if the script contains [Scene 1] through [Scene 8], output ALL 8 slide objects—never skip, merge, or keep only the last scene). Return ONLY valid JSON matching the schema.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: `SCRIPT:\n${rawScript}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              daysLeft: { type: 'integer' },
              glowUpPct: { type: 'integer' },
              confidencePct: { type: 'integer' },
              tagText: { type: 'string' },
              background: { type: 'string' },
              effect: { type: 'string' },
              spoilerBlur: { type: 'boolean' },
              fastForward: { type: 'boolean' },
              transition: { type: 'string' },
              speakerName: { type: 'string' },
              dialogue: { type: 'string' },
              characters: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    characterId: { type: 'string' },
                    outfit: { type: 'string' },
                    expression: { type: 'string' },
                    skinConditions: { type: 'array', items: { type: 'string' } },
                    facialOverlay: { type: 'string' },
                    posePreset: { type: 'string' },
                    leftHandProp: { type: 'string' },
                    rightHandProp: { type: 'string' },
                  },
                  required: ['characterId', 'outfit', 'expression'],
                },
              },
            },
            required: ['title', 'background', 'dialogue', 'speakerName', 'characters'],
          },
        },
      },
    });

    const rawText = interaction.output_text?.trim() || '[]';
    const parsed = JSON.parse(rawText);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      res.status(502).json({ error: 'Gemini returned an empty slide list.' });
      return;
    }

    res.status(200).json({ slides: parsed });
  } catch (err) {
    const status = extractHttpStatus(err);
    console.error('[api/gemini/auto-edit] error:', status, err instanceof Error ? err.message : 'Unknown error');
    res.status(status).json({
      error: formatGeminiError(status, 'Gemini auto-edit request failed.'),
    });
  }
}
