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

export function clearSlideVoiceCache(slide: Slide): void {
  const prefix = `${slide.id}::`;
  for (const [k, entry] of voiceCache.entries()) {
    if (k.startsWith(prefix)) {
      if (entry.objectUrl) URL.revokeObjectURL(entry.objectUrl);
      voiceCache.delete(k);
    }
  }
}

export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const numChannels = buffer.numberOfChannels;
  const pcmBytes = new Uint8Array(numFrames * 2);
  const view = new DataView(pcmBytes.buffer);

  for (let i = 0; i < numFrames; i++) {
    let sample = 0;
    for (let ch = 0; ch < numChannels; ch++) {
      sample += buffer.getChannelData(ch)[i];
    }
    sample /= Math.max(1, numChannels);
    const clamped = Math.max(-1, Math.min(1, sample));
    const int16 = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    view.setInt16(i * 2, Math.round(int16), true);
  }

  const wavBytes = wrapPcmInWav(pcmBytes, sampleRate, 1);
  const copy = wavBytes.buffer.slice(
    wavBytes.byteOffset,
    wavBytes.byteOffset + wavBytes.byteLength
  ) as ArrayBuffer;
  return new Blob([copy], { type: 'audio/wav' });
}

/**
 * Slices a single full-episode AudioBuffer into N per-slide AudioBuffers using
 * adaptive RMS silence-gap detection aligned around word-weighted expected boundaries.
 */
export function sliceAudioBufferIntoSegments(
  fullBuffer: AudioBuffer,
  weights: number[]
): AudioBuffer[] {
  const n = weights.length;
  if (n <= 0) return [];
  if (n === 1) return [fullBuffer];

  const sr = fullBuffer.sampleRate;
  const totalSamples = fullBuffer.length;
  const totalWeight = weights.reduce((acc, w) => acc + Math.max(1, w), 0);

  // Mix to mono energy envelope in 20ms frames
  const frameLen = Math.max(128, Math.floor(sr * 0.02));
  const frameCount = Math.max(1, Math.floor(totalSamples / frameLen));
  const rms = new Float32Array(frameCount);
  const ch0 = fullBuffer.getChannelData(0);
  const ch1 = fullBuffer.numberOfChannels > 1 ? fullBuffer.getChannelData(1) : null;

  let peakRms = 0;
  for (let f = 0; f < frameCount; f++) {
    const start = f * frameLen;
    const end = Math.min(totalSamples, start + frameLen);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      const s = ch1 ? (ch0[i] + ch1[i]) * 0.5 : ch0[i];
      sumSq += s * s;
    }
    const val = Math.sqrt(sumSq / Math.max(1, end - start));
    rms[f] = val;
    if (val > peakRms) peakRms = val;
  }

  // Adaptive quiet threshold to locate inter-scene pauses
  const silenceThreshold = Math.max(0.008, peakRms * 0.085);
  interface Gap {
    midFrame: number;
    lengthFrames: number;
  }
  const gaps: Gap[] = [];
  let runStart = -1;
  for (let f = 0; f < frameCount; f++) {
    if (rms[f] <= silenceThreshold) {
      if (runStart === -1) runStart = f;
    } else if (runStart !== -1) {
      const len = f - runStart;
      if (len >= 5) {
        // >= 100ms quiet valley
        gaps.push({ midFrame: Math.floor((runStart + f) / 2), lengthFrames: len });
      }
      runStart = -1;
    }
  }

  const splitFrames: number[] = [0];
  let cumWeight = 0;
  const minFramesPerSlide = Math.max(25, Math.floor(0.55 / 0.02));

  for (let b = 0; b < n - 1; b++) {
    cumWeight += Math.max(1, weights[b]);
    const estFrame = Math.floor((cumWeight / totalWeight) * frameCount);
    const prevFrame = splitFrames[splitFrames.length - 1];
    const remainingSlides = n - 1 - b;
    const minAllowed = prevFrame + minFramesPerSlide;
    const maxAllowed = Math.max(minAllowed, frameCount - remainingSlides * minFramesPerSlide);

    const windowRadius = Math.max(30, Math.floor(frameCount * 0.16));
    const winStart = Math.max(minAllowed, estFrame - windowRadius);
    const winEnd = Math.min(maxAllowed, estFrame + windowRadius);

    // Pick best quiet gap inside search window (balances pause length & closeness to estFrame)
    let bestFrame = -1;
    let bestScore = -Infinity;
    for (const g of gaps) {
      if (g.midFrame < winStart || g.midFrame > winEnd) continue;
      const distPenalty = Math.abs(g.midFrame - estFrame) / Math.max(1, windowRadius);
      const lengthBonus = Math.min(1.6, g.lengthFrames / 22);
      const score = lengthBonus - distPenalty * 0.95;
      if (score > bestScore) {
        bestScore = score;
        bestFrame = g.midFrame;
      }
    }

    // Fallback: lowest-energy 60ms window near estFrame so we never cut a loud syllable
    if (bestFrame === -1) {
      let lowestEnergy = Infinity;
      let lowestFrame = Math.max(minAllowed, Math.min(maxAllowed, estFrame));
      for (let f = winStart; f <= winEnd; f++) {
        const e =
          rms[Math.max(0, f - 1)] +
          rms[f] +
          rms[Math.min(frameCount - 1, f + 1)];
        if (e < lowestEnergy) {
          lowestEnergy = e;
          lowestFrame = f;
        }
      }
      bestFrame = lowestFrame;
    }

    splitFrames.push(bestFrame);
  }
  splitFrames.push(frameCount);

  const ctx = getSharedAudioContext();
  const fadeSamples = Math.min(Math.floor(sr * 0.012), 512);
  const segments: AudioBuffer[] = [];

  for (let i = 0; i < n; i++) {
    const startSample = splitFrames[i] * frameLen;
    const endSample =
      i === n - 1 ? totalSamples : Math.min(totalSamples, splitFrames[i + 1] * frameLen);
    const len = Math.max(1, endSample - startSample);
    const seg = ctx.createBuffer(fullBuffer.numberOfChannels, len, sr);
    for (let ch = 0; ch < fullBuffer.numberOfChannels; ch++) {
      const src = fullBuffer.getChannelData(ch);
      const dst = seg.getChannelData(ch);
      for (let k = 0; k < len; k++) {
        let gain = 1;
        if (k < fadeSamples) gain = k / fadeSamples;
        else if (k > len - fadeSamples) gain = (len - k) / fadeSamples;
        dst[k] = src[startSample + k] * gain;
      }
    }
    segments.push(seg);
  }

  return segments;
}

/**
 * Imports any user-uploaded audio file (MP3/WAV/M4A/WebM) or mic recording blob into the
 * slide's voice cache so it plays live and bakes directly into MP4 exports.
 */
export async function importAudioBlobForSlide(
  slide: Slide,
  voicePreset: VoicePresetId,
  blob: Blob
): Promise<{ duration: number }> {
  const arrayBuf = await blob.arrayBuffer();
  const ctx = getSharedAudioContext();
  const audioBuffer = await ctx.decodeAudioData(arrayBuf.slice(0));
  const wavBlob = audioBufferToWavBlob(audioBuffer);
  const objectUrl = URL.createObjectURL(wavBlob);
  const key = buildVoiceCacheKey(slide, voicePreset, resolveSlideVoiceTone(slide));
  clearSlideVoiceCache(slide);
  storeCachedVoice({
    key,
    audioBuffer,
    wavBlob,
    objectUrl,
    duration: Math.max(0.8, audioBuffer.duration),
    source: 'browser',
  });
  return { duration: Math.max(0.8, audioBuffer.duration) };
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
