import type { ScreenEffectId, Slide, VoiceCacheEntry, VoicePresetId } from '../types/studio';

let sharedAudioCtx: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;

const voiceCache = new Map<string, VoiceCacheEntry>();

export function getSharedAudioContext(): AudioContext {
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedAudioCtx = new AC();
  }
  return sharedAudioCtx;
}

export function resolveSlideVoiceTone(slide: Slide): string {
  return slide.emotionOverride === 'auto'
    ? slide.characters.find((c) => c.isSpeaker)?.expression ||
        slide.characters[0]?.expression ||
        'happy'
    : slide.emotionOverride;
}

export function buildVoiceCacheKey(
  slide: Slide,
  voicePreset: VoicePresetId,
  tone?: string
): string {
  const resolvedTone = tone ?? resolveSlideVoiceTone(slide);
  return `${slide.id}::${voicePreset}::${resolvedTone}::${slide.dialogue.trim()}`;
}

export function getCachedVoice(key: string): VoiceCacheEntry | undefined {
  return voiceCache.get(key);
}

export function getCachedSlideVoice(
  slide: Slide,
  voicePreset: VoicePresetId
): VoiceCacheEntry | undefined {
  const exact = voiceCache.get(buildVoiceCacheKey(slide, voicePreset));
  if (exact) return exact;
  // Secondary match if slide emotion or preset was unchanged for same dialogue/id
  for (const entry of voiceCache.values()) {
    if (entry.key.startsWith(`${slide.id}::`) && entry.key.endsWith(`::${slide.dialogue.trim()}`)) {
      return entry;
    }
  }
  return undefined;
}

export function storeCachedVoice(entry: VoiceCacheEntry): void {
  const prev = voiceCache.get(entry.key);
  if (prev && prev.objectUrl) {
    URL.revokeObjectURL(prev.objectUrl);
  }
  voiceCache.set(entry.key, entry);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function isWavBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x41 && // A
    bytes[10] === 0x56 && // V
    bytes[11] === 0x45 // E
  );
}

/**
 * Wraps raw 24kHz 16-bit mono little-endian PCM bytes inside a standard 44-byte RIFF WAV header.
 */
export function wrapPcmInWav(pcmBytes: Uint8Array, sampleRate = 24000, channels = 1): Uint8Array {
  const bitsPerSample = 16;
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);
  const buffer = new ArrayBuffer(44 + pcmBytes.length);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmBytes.length, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmBytes.length, true);

  const out = new Uint8Array(buffer);
  out.set(pcmBytes, 44);
  return out;
}

/**
 * Automatically decodes either WAV or raw PCM base64 audio returned by Gemini native audio.
 */
export async function decodeGeminiAudioBase64(
  base64: string,
  mimeType = ''
): Promise<{ audioBuffer: AudioBuffer; wavBlob: Blob; objectUrl: string; duration: number }> {
  const rawBytes = base64ToUint8Array(base64);
  let sampleRate = 24000;
  const rateMatch = mimeType.match(/rate=(\d+)/i);
  if (rateMatch) {
    sampleRate = parseInt(rateMatch[1], 10) || 24000;
  }

  const wavBytes = isWavBytes(rawBytes) ? rawBytes : wrapPcmInWav(rawBytes, sampleRate, 1);
  const arrayCopy = wavBytes.buffer.slice(
    wavBytes.byteOffset,
    wavBytes.byteOffset + wavBytes.byteLength
  ) as ArrayBuffer;
  const wavBlob = new Blob([arrayCopy], { type: 'audio/wav' });
  const objectUrl = URL.createObjectURL(wavBlob);

  const ctx = getSharedAudioContext();
  const audioBuffer = await ctx.decodeAudioData(arrayCopy.slice(0));
  return {
    audioBuffer,
    wavBlob,
    objectUrl,
    duration: Math.max(1.2, audioBuffer.duration),
  };
}

export function stopActiveAudio(): void {
  if (currentSource) {
    try {
      currentSource.stop();
    } catch {
      // already stopped
    }
    currentSource = null;
  }
}

export function playAudioBuffer(buffer: AudioBuffer, muted: boolean): void {
  stopActiveAudio();
  if (muted) return;
  try {
    const ctx = getSharedAudioContext();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    currentSource = source;
    source.onended = () => {
      if (currentSource === source) currentSource = null;
    };
  } catch {
    // ignore playback errors
  }
}

/**
 * Plays synthesized Web Audio SFX matching each screen effect.
 */
export function playEffectSfx(effect: ScreenEffectId, muted: boolean): void {
  if (muted || effect === 'none') return;
  try {
    const ctx = getSharedAudioContext();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    scheduleEffectSfxOnContext(ctx, ctx.destination, effect, ctx.currentTime);
  } catch {
    // ignore
  }
}

export function scheduleEffectSfxOnContext(
  ctx: BaseAudioContext,
  destination: AudioNode,
  effect: ScreenEffectId,
  startTime: number
): void {
  if (effect === 'none') return;

  if (effect === 'shake') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.35);
    gain.gain.setValueAtTime(0.18, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.38);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(startTime);
    osc.stop(startTime + 0.4);
  } else if (effect === 'zoom_punch') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, startTime);
    osc.frequency.exponentialRampToValueAtTime(62, startTime + 0.24);
    gain.gain.setValueAtTime(0.24, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.28);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(startTime);
    osc.stop(startTime + 0.3);
  } else if (effect === 'screen_crack') {
    const len = Math.floor(ctx.sampleRate * 0.18);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.exp(-i / (ctx.sampleRate * 0.04));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.18);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    noise.start(startTime);
  } else if (effect === 'sparkle_burst') {
    const notes = [880, 1174.66, 1318.5, 1760];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = startTime + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  } else if (effect === 'confetti') {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = startTime + i * 0.04;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  } else if (effect === 'heartbeat') {
    // Classic lub-dub low thump
    [0, 0.22].forEach((delay, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = startTime + delay;
      osc.frequency.setValueAtTime(idx === 0 ? 92 : 76, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.14);
      gain.gain.setValueAtTime(idx === 0 ? 0.26 : 0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  } else if (effect === 'flashback') {
    // Soft dreamy shimmer chord sweep
    [392, 523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = startTime + i * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.04, t + 0.5);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.06, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  } else if (effect === 'spotlight') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, startTime);
    osc.frequency.exponentialRampToValueAtTime(55, startTime + 0.45);
    gain.gain.setValueAtTime(0.16, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.5);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(startTime);
    osc.stop(startTime + 0.52);
  } else if (effect === 'question_marks') {
    // Rising curious pop tone
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, startTime);
    osc.frequency.exponentialRampToValueAtTime(640, startTime + 0.19);
    gain.gain.setValueAtTime(0.11, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.24);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(startTime);
    osc.stop(startTime + 0.26);
  } else if (effect === 'exclamation_pop') {
    // Punchy alert ding pop
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(580, startTime);
    osc.frequency.exponentialRampToValueAtTime(980, startTime + 0.08);
    gain.gain.setValueAtTime(0.18, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.22);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(startTime);
    osc.stop(startTime + 0.24);
  }
}

/**
 * Schedules all cached Gemini AI voiceover buffers AND Web Audio SFX directly onto a shared
 * live AudioContext destination node (e.g., MediaStreamAudioDestinationNode) for rock-solid sync.
 */
export function scheduleEpisodeAudioToDestination(
  ctx: AudioContext,
  destination: AudioNode,
  slides: Slide[],
  voicePreset: VoicePresetId,
  baseStartTime: number
): { scheduledNodes: AudioBufferSourceNode[]; voiceCount: number; sfxCount: number } {
  const scheduledNodes: AudioBufferSourceNode[] = [];
  let voiceCount = 0;
  let sfxCount = 0;
  let offset = 0;

  for (const slide of slides) {
    const t = baseStartTime + offset;
    const cached = getCachedSlideVoice(slide, voicePreset);
    if (cached?.audioBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = cached.audioBuffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(1.0, t);
      src.connect(gain);
      gain.connect(destination);
      src.start(t);
      scheduledNodes.push(src);
      voiceCount++;
    }
    if (slide.effect !== 'none') {
      scheduleEffectSfxOnContext(ctx, destination, slide.effect, t);
      sfxCount++;
    }
    offset += Math.max(0.5, slide.duration);
  }

  return { scheduledNodes, voiceCount, sfxCount };
}
