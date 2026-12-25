import type { Slide } from '../types/studio';

export interface RankedVoiceOption {
  name: string;
  label: string;
  lang: string;
  score: number;
}

const PREMIUM_FEMALE_HINTS = [
  'aria',
  'ava',
  'jenny',
  'emma',
  'michelle',
  'ana',
  'sonia',
  'libby',
  'natasha',
  'clara',
  'zoe',
  'samantha',
  'allison',
  'susan',
  'victoria',
  'karen',
  'moira',
  'tessa',
  'serena',
  'veena',
  'sara',
  'molly',
  'stephanie',
  'nicky',
  'ivy',
  'joanna',
  'kendra',
  'kimberly',
  'salli',
  'zira',
  'hazel',
  'linda',
  'catherine',
  'female',
  'girl',
  'woman',
];

const MALE_HINTS = [
  'david',
  'mark',
  'guy',
  'christopher',
  'eric',
  'andrew',
  'brian',
  'george',
  'daniel',
  'alex',
  'fred',
  'aaron',
  'arthur',
  'oliver',
  'thomas',
  'ryan',
  'liam',
  'roger',
  'steffan',
  'james',
  'male',
];

let playbackToken = 0;

export function isFreeVoiceSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function scoreVoice(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase();
  let score = 0;

  if (lang.startsWith('en-us')) score += 45;
  else if (lang.startsWith('en-gb') || lang.startsWith('en-au') || lang.startsWith('en-ca')) score += 35;
  else if (lang.startsWith('en')) score += 20;
  else return -999;

  // Strongly prefer modern neural/natural/online voices
  if (/natural|neural|online/.test(name)) score += 60;
  if (/enhanced|premium|google us english|google uk english female/.test(name)) score += 35;

  // Prefer clear female/girl voices
  if (PREMIUM_FEMALE_HINTS.some((h) => name.includes(h))) score += 40;
  if (name.includes('aria') || name.includes('ava') || name.includes('jenny') || name.includes('samantha')) {
    score += 20;
  }

  // Push down obvious male voices
  if (MALE_HINTS.some((h) => name.includes(h)) && !name.includes('female')) {
    score -= 90;
  }

  return score;
}

export function getRankedFemaleVoices(): RankedVoiceOption[] {
  if (!isFreeVoiceSupported()) return [];
  const voices = window.speechSynthesis.getVoices();
  return voices
    .map((v) => ({
      name: v.name,
      lang: v.lang,
      score: scoreVoice(v),
      label: v.name.replace(/^Microsoft\s+/i, '').replace(/\s+-\s+English.*$/i, ''),
    }))
    .filter((v) => v.score > 0)
    .sort((a, b) => b.score - a.score);
}

function pickBestVoice(preferredName?: string): SpeechSynthesisVoice | null {
  if (!isFreeVoiceSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  if (preferredName) {
    const exact = voices.find((v) => v.name === preferredName);
    if (exact) return exact;
  }

  const ranked = [...voices]
    .map((v) => ({ v, score: scoreVoice(v) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return ranked[0]?.v || voices.find((v) => v.lang.toLowerCase().startsWith('en')) || voices[0] || null;
}

interface ExpressivePhrase {
  text: string;
  pitch: number;
  rate: number;
  volume: number;
}

/**
 * Splits dialogue into expressive phrase beats and adapts pitch, rate, and volume
 * dynamically based on emotion tone and active storytime keywords.
 */
function buildExpressivePhrases(slide: Slide): ExpressivePhrase[] {
  const raw = slide.dialogue.trim();
  if (!raw) return [];

  const mainExpr =
    slide.characters.find((c) => c.isSpeaker)?.expression ||
    slide.characters[0]?.expression ||
    'happy';
  const baseTone = slide.emotionOverride !== 'auto' ? slide.emotionOverride : mainExpr;

  // Split on sentence boundaries while keeping punctuation attached
  const chunks = raw
    .split(/(?<=[.!?…—])\s+|\s*(?=\.\.\.)/g)
    .map((s) => s.trim())
    .filter(Boolean);

  const pieces = chunks.length > 0 ? chunks : [raw];

  return pieces.map((text, idx) => {
    const lower = text.toLowerCase();

    // Lively young girl baseline (bright, active, never flat monotone)
    let pitch = 1.15;
    let rate = 1.05;
    let volume = 1.0;

    // Base emotion tuning
    if (baseTone === 'excited' || baseTone === 'cheerful') {
      pitch = 1.22;
      rate = 1.11;
    } else if (baseTone === 'dramatic' || baseTone === 'shocked') {
      pitch = 1.24;
      rate = 1.08;
    } else if (baseTone === 'whisper') {
      pitch = 1.07;
      rate = 0.9;
      volume = 0.8;
    } else if (baseTone === 'sarcastic' || baseTone === 'smirk') {
      pitch = 1.17;
      rate = 0.99;
    } else if (baseTone === 'emotional' || baseTone === 'sad') {
      pitch = 1.04;
      rate = 0.9;
      volume = 0.92;
    } else if (baseTone === 'annoyed') {
      pitch = 1.12;
      rate = 1.07;
    } else if (baseTone === 'thinking' || baseTone === 'suspicious') {
      pitch = 1.09;
      rate = 0.97;
    }

    // Active keyword reactivity per phrase!
    if (/\b(omg|yay|finally|best|glow|glowing|100%|grad|graduation|diploma|won|slay|literally|amazing|perfect)\b/.test(lower)) {
      pitch += 0.06;
      rate += 0.05;
    }
    if (/\b(wait|stop|no way|caught|reveal|twist|suddenly|oh no|spilled|boom)\b/.test(lower) || text.includes('?!')) {
      pitch += 0.07;
      rate += 0.04;
    }
    if (/\b(oops|obviously|funny how|good thing|cute|sure)\b/.test(lower)) {
      pitch += 0.04;
      rate -= 0.03;
    }
    if (/\b(secret|shh|whisper|quietly|nobody)\b/.test(lower) || text.includes('...')) {
      pitch -= 0.06;
      rate -= 0.1;
      volume = Math.min(volume, 0.82);
    }
    if (/\b(cry|crying|alone|lonely|hurt|heartbreak|sorry|tears|tired)\b/.test(lower)) {
      pitch -= 0.09;
      rate -= 0.1;
      volume = Math.min(volume, 0.9);
    }

    // Punctuation punch
    if (text.endsWith('!')) {
      pitch += 0.03;
      rate += 0.02;
    } else if (text.endsWith('?')) {
      pitch += 0.05;
    }

    // Subtle lift on opening hook line
    if (idx === 0) pitch += 0.02;

    return {
      text,
      pitch: Math.max(0.85, Math.min(1.42, pitch)),
      rate: Math.max(0.8, Math.min(1.28, rate)),
      volume: Math.max(0.55, Math.min(1.0, volume)),
    };
  });
}

export function stopFreeVoice(): void {
  playbackToken += 1;
  if (isFreeVoiceSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore cancel errors
    }
  }
}

export function estimateFreeVoiceDuration(slide: Slide): number {
  const words = slide.dialogue.trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) return slide.duration;
  const baseTone =
    slide.emotionOverride !== 'auto'
      ? slide.emotionOverride
      : slide.characters.find((c) => c.isSpeaker)?.expression || 'happy';
  const secPerWord =
    baseTone === 'whisper' || baseTone === 'sad' || baseTone === 'emotional'
      ? 0.42
      : baseTone === 'excited' || baseTone === 'cheerful'
      ? 0.31
      : 0.35;
  return Math.max(2.0, Math.min(12.0, Math.round((words * secPerWord + 0.9) * 10) / 10));
}

export function speakFreeVoice(slide: Slide, preferredVoiceName?: string): boolean {
  if (!isFreeVoiceSupported()) return false;
  const phrases = buildExpressivePhrases(slide);
  if (phrases.length === 0) return false;

  stopFreeVoice();
  const myToken = playbackToken;
  const voice = pickBestVoice(preferredVoiceName);

  const speakIndex = (idx: number) => {
    if (myToken !== playbackToken || idx >= phrases.length) return;
    const p = phrases[idx];
    const utt = new SpeechSynthesisUtterance(p.text);
    if (voice) {
      utt.voice = voice;
      utt.lang = voice.lang || 'en-US';
    } else {
      utt.lang = 'en-US';
    }
    utt.pitch = p.pitch;
    utt.rate = p.rate;
    utt.volume = p.volume;

    utt.onend = () => {
      if (myToken !== playbackToken || idx + 1 >= phrases.length) return;
      const pauseMs = p.text.endsWith('...') ? 210 : p.text.endsWith('!') || p.text.endsWith('?') ? 115 : 85;
      window.setTimeout(() => speakIndex(idx + 1), pauseMs);
    };
    utt.onerror = () => {
      // Stop silently on cancel/interrupt
    };

    try {
      window.speechSynthesis.speak(utt);
    } catch {
      // ignore synthesis errors
    }
  };

  speakIndex(0);
  return true;
}

export function getFreeVoiceDisplayName(preferredVoiceName?: string): string {
  const best = pickBestVoice(preferredVoiceName);
  if (!best) return 'Browser Default Girl Voice';
  return best.name.replace(/^Microsoft\s+/i, '').replace(/\s+-\s+English.*$/i, '');
}
