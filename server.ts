import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared server-side Gemini clients (never exposed to browser code)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for TTS models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_VOICES = new Set(['Aoede', 'Kore']);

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

function isDailyQuotaLimit(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /per\s+day|requests\s+per\s+day|daily|retry\s+in\s+\d+h/i.test(msg);
}

function extractRetryAfterSeconds(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const hmsMatch = msg.match(/retry\s+in\s+(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?/i);
  if (hmsMatch && (hmsMatch[1] || hmsMatch[2] || hmsMatch[3])) {
    const h = hmsMatch[1] ? parseInt(hmsMatch[1], 10) : 0;
    const m = hmsMatch[2] ? parseInt(hmsMatch[2], 10) : 0;
    const s = hmsMatch[3] ? Math.ceil(parseFloat(hmsMatch[3])) : 0;
    const total = h * 3600 + m * 60 + s;
    if (total > 0) return total;
  }
  return 25;
}

function formatWaitDuration(seconds: number): string {
  if (seconds >= 3600) {
    const h = Math.floor(seconds / 3600);
    const m = Math.ceil((seconds % 3600) / 60);
    return m > 0 ? `~${h}h ${m}m` : `~${h}h`;
  }
  if (seconds >= 60) {
    return `~${Math.ceil(seconds / 60)}m`;
  }
  return `~${seconds}s`;
}

function formatGeminiError(
  status: number,
  fallback: string,
  retryAfterSeconds?: number,
  dailyLimit?: boolean
): string {
  if (status === 429) {
    const waitHint = retryAfterSeconds ? formatWaitDuration(retryAfterSeconds) : 'a moment';
    if (dailyLimit) {
      return `Gemini daily Free Tier limit reached (10 requests/day). Retry in ${waitHint}, switch to Free Unlimited voice in the Voice panel, or upgrade your API key tier in Settings > Secrets.`;
    }
    return `Gemini rate limit reached (3 requests/min on Free Tier). Please wait ${waitHint} and try again, or switch to Free Unlimited voice.`;
  }
  if (status === 403) {
    return 'Gemini API permission denied (403). Please verify your API key in Settings > Secrets.';
  }
  if (status === 400) {
    return 'Gemini rejected the request (400). Please check your input or API key in Settings > Secrets.';
  }
  if (status === 404) {
    return 'Requested Gemini model was not found (404).';
  }
  return fallback;
}

function hasServerApiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

// Bounded server-side cache & in-flight deduplication to avoid burning Free Tier TTS quota
const MAX_TTS_CACHE = 80;
interface CachedTtsAudio {
  audioBase64: string;
  mimeType: string;
}
const ttsCache = new Map<string, CachedTtsAudio>();
const ttsInFlight = new Map<string, Promise<CachedTtsAudio>>();

function getTtsCache(key: string): CachedTtsAudio | undefined {
  const hit = ttsCache.get(key);
  if (!hit) return undefined;
  // Refresh LRU order
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  return hit;
}

function setTtsCache(key: string, val: CachedTtsAudio) {
  if (ttsCache.has(key)) ttsCache.delete(key);
  ttsCache.set(key, val);
  if (ttsCache.size > MAX_TTS_CACHE) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));

// Auto-Edit Script endpoint via Gemini Interactions API (gemini-helium)
app.post('/api/gemini/auto-edit', async (req, res) => {
  if (!hasServerApiKey()) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Please add it in Settings > Secrets.',
    });
    return;
  }

  const rawScript = typeof req.body?.script === 'string' ? req.body.script.trim() : '';
  if (!rawScript) {
    res.status(400).json({ error: 'Please provide a script to auto-edit.' });
    return;
  }
  if (rawScript.length > 50000) {
    res.status(400).json({ error: 'Script is too long (maximum 50,000 characters).' });
    return;
  }

  const systemInstruction = `You are a viral 9:16 Webtoon/Storytime video director. Convert the user's script into a dramatic, lively, smoothly animated JSON array of timeline slides — NEVER make scenes boring, flat, or frozen!

Allowed values:
- background: ${BACKGROUND_IDS.join(', ')}
- tableProp: ${PROP_IDS.join(', ')}
- effect (with matching SFX): ${EFFECT_IDS.join(', ')}
- transition (into this slide): ${TRANSITION_IDS.join(', ')}
- emotionOverride: auto, cheerful, dramatic, whisper, sarcastic, emotional, excited
- spoilerBlur: true if teasing a secret reveal / Day 30 glow-up / "sneak peek" / "???"
- fastForward: true if time-lapse / montage / "fast forward" / "days later" / "weeks later"
- characterId: lara, maya, liam, chloe, miller, zoe
- posture: standing, seated (use seated for desks, beds, vanity tables, or cafes when appropriate)
- walkBobEnabled: true when a character is walking, strutting, rushing, or entering a scene
- headTilt: integer from -10 to 10 (slight tilt for attitude, curiosity, sadness, or shock)
- outfit: ${OUTFIT_IDS.join(', ')}
- expression: ${EXPRESSION_IDS.join(', ')}
- skinConditions: array from [${SKIN_CONDITION_IDS.join(', ')}]
- facialOverlay: ${FACIAL_OVERLAY_IDS.join(', ')}
- posePreset: ${POSE_PRESET_IDS.join(', ')}
- prop: ${PROP_IDS.join(', ')}

Directing rules:
1. Keep exact spoken dialogue text after ":" unchanged.
2. IMPORTANT: Preserve EVERY single scene in exact order (for example, if the script contains [Scene 1] through [Scene 8], output ALL 8 slide objects—never skip, merge, or keep only the last scene).
3. Give EVERY character an expressive posePreset matching the emotion (hands_up for shock/excitement, hand_stop for refusal/interrupt, arms_crossed for attitude/suspicion, hands_on_hips for confidence/smirk, thinking for reflection/skincare, waving for greetings/celebration). Avoid leaving everyone stiff in neutral!
4. Pick a punchy screen effect (+ SFX) for every dramatic beat (shake for impacts/spills, zoom_punch for plot twists/reveals, screen_crack for betrayal, heartbeat for tension/nervousness, spotlight for lonely/emotional beats, flashback for memories, question_marks for confusion, exclamation_pop for sudden reactions, sparkle_burst for glow-ups, confetti for wins/graduation).
5. Use smooth transitions between scenes (whip_left, whip_right, zoom_punch, flash_white, fade) so the episode flows like a polished viral short—use cut only when the script explicitly asks for a hard cut.
6. Stage 2 characters when a scene involves a conversation, confrontation, or reaction (speaker highlighted, listener reacting with a fitting expression and pose).
7. Infer fitting props and tableProp from the story context (coffee, skincare, laptop, diploma, phone, etc.) even if not explicitly listed.
8. Add slight headTilt (-8 to +8) and match emotionOverride for lively voice acting.
9. Return ONLY valid JSON matching the schema.`;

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
              tableProp: { type: 'string' },
              effect: { type: 'string' },
              spoilerBlur: { type: 'boolean' },
              fastForward: { type: 'boolean' },
              transition: { type: 'string' },
              emotionOverride: { type: 'string' },
              speakerName: { type: 'string' },
              dialogue: { type: 'string' },
              characters: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    characterId: { type: 'string' },
                    posture: { type: 'string' },
                    walkBobEnabled: { type: 'boolean' },
                    headTilt: { type: 'integer' },
                    outfit: { type: 'string' },
                    expression: { type: 'string' },
                    skinConditions: { type: 'array', items: { type: 'string' } },
                    facialOverlay: { type: 'string' },
                    posePreset: { type: 'string' },
                    leftHandProp: { type: 'string' },
                    rightHandProp: { type: 'string' },
                  },
                  required: ['characterId', 'outfit', 'expression', 'posePreset'],
                },
              },
            },
            required: ['title', 'background', 'dialogue', 'speakerName', 'characters', 'effect', 'transition'],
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

    res.json({ slides: parsed });
  } catch (err) {
    const status = extractHttpStatus(err);
    console.error('[api/gemini/auto-edit] error:', status, err instanceof Error ? err.message : 'Unknown error');
    res.status(status).json({
      error: formatGeminiError(status, 'Gemini auto-edit request failed.'),
    });
  }
});

// Expressive Female AI Voiceover endpoint via Gemini TTS (v1beta Interactions API)
app.post('/api/gemini/voiceover', async (req, res) => {
  if (!hasServerApiKey()) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Please add it in Settings > Secrets.',
    });
    return;
  }

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) {
    res.status(400).json({ error: 'No dialogue text provided for voiceover.' });
    return;
  }
  if (text.length > 6000) {
    res.status(400).json({ error: 'Dialogue text is too long (maximum 6,000 characters).' });
    return;
  }

  const requestedVoice =
    typeof req.body?.voicePreset === 'string' ? req.body.voicePreset.trim() : 'Aoede';
  const voicePreset = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Aoede';

  const actingDirection =
    typeof req.body?.actingDirection === 'string' && req.body.actingDirection.trim()
      ? req.body.actingDirection.trim().slice(0, 900)
      : "Speak in a lively, cheerful, expressive young woman's voice with natural emotion and energy.";

  const cacheKey = `${voicePreset}::${actingDirection}::${text}`;
  const cachedHit = getTtsCache(cacheKey);
  if (cachedHit) {
    res.json({
      audioBase64: cachedHit.audioBase64,
      mimeType: cachedHit.mimeType,
      cached: true,
    });
    return;
  }

  try {
    let pending = ttsInFlight.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const interaction = await audioAi.interactions.create({
          model: 'gemini-3.8-flash-lite-tts',
          input: [
            {
              type: 'text',
              text,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: actingDirection,
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: 'en-US',
                voice: voicePreset,
              },
            ],
          },
          store: false,
        });

        const audio = interaction.output_audio;
        if (!audio?.data) {
          throw Object.assign(new Error('No audio bytes returned by Gemini TTS.'), { status: 502 });
        }

        const result: CachedTtsAudio = {
          audioBase64: audio.data,
          mimeType: audio.mime_type || 'audio/wav',
        };
        setTtsCache(cacheKey, result);
        return result;
      })();

      ttsInFlight.set(cacheKey, pending);
      pending.finally(() => ttsInFlight.delete(cacheKey)).catch(() => {});
    }

    const result = await pending;
    res.json({
      audioBase64: result.audioBase64,
      mimeType: result.mimeType,
      cached: false,
    });
  } catch (err) {
    const status = extractHttpStatus(err);
    const dailyLimit = status === 429 && isDailyQuotaLimit(err);
    const retryAfterSeconds = status === 429 ? extractRetryAfterSeconds(err) : undefined;
    console.warn(
      '[api/gemini/voiceover]',
      status,
      dailyLimit ? 'daily-quota-exceeded' : err instanceof Error ? err.message : 'Unknown error'
    );
    if (status === 429 && retryAfterSeconds) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
    }
    res.status(status).json({
      error: formatGeminiError(
        status,
        'Failed to generate AI voiceover.',
        retryAfterSeconds,
        dailyLimit
      ),
      rateLimited: status === 429,
      dailyLimit,
      retryAfterSeconds,
    });
  }
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Storytime Shorts Studio server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
