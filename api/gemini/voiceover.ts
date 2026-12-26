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

// Dedicated v1beta client for Gemini TTS models (keeps GEMINI_API_KEY strictly server-side)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_VOICES = new Set(['Aoede', 'Kore']);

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
      return `Gemini daily Free Tier limit reached (10 requests/day). Retry in ${waitHint}, switch to Free Unlimited voice in the Voice panel, or upgrade your API key tier.`;
    }
    return `Gemini rate limit reached (3 requests/min on Free Tier). Please wait ${waitHint} and try again, or switch to Free Unlimited voice.`;
  }
  if (status === 403) {
    return 'Gemini API permission denied (403). Please verify GEMINI_API_KEY in your server environment variables.';
  }
  if (status === 400) {
    return 'Gemini rejected the request (400). Please check your input or GEMINI_API_KEY.';
  }
  if (status === 404) {
    return 'Requested Gemini TTS model was not found (404).';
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
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) {
    res.status(400).json({ error: 'No dialogue text provided for voiceover.' });
    return;
  }
  if (text.length > 6000) {
    res.status(400).json({ error: 'Dialogue text is too long (maximum 6,000 characters).' });
    return;
  }

  const requestedVoice = typeof body.voicePreset === 'string' ? body.voicePreset.trim() : 'Aoede';
  const voicePreset = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Aoede';

  const actingDirection =
    typeof body.actingDirection === 'string' && body.actingDirection.trim()
      ? body.actingDirection.trim().slice(0, 900)
      : "Speak in a lively, cheerful, expressive young woman's voice with natural emotion and energy.";

  const cacheKey = `${voicePreset}::${actingDirection}::${text}`;
  const cachedHit = getTtsCache(cacheKey);
  if (cachedHit) {
    res.status(200).json({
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
    res.status(200).json({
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
}
