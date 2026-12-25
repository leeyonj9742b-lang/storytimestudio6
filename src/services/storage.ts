import type { AppSettings, Slide } from '../types/studio';
import { createSampleEpisode, DEFAULT_SETTINGS } from '../data/presets';

const SLIDES_KEY = 'storytime_shorts_slides_v1';
const SETTINGS_KEY = 'storytime_shorts_settings_v1';

export function loadSlides(): Slide[] {
  try {
    const raw = localStorage.getItem(SLIDES_KEY);
    if (!raw) return createSampleEpisode();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as Slide[];
    }
  } catch {
    // ignore storage errors
  }
  return createSampleEpisode();
}

export function saveSlides(slides: Slide[]): void {
  try {
    localStorage.setItem(SLIDES_KEY, JSON.stringify(slides));
  } catch {
    // ignore quota errors
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const merged: AppSettings = {
      voiceEngine:
        parsed.voiceEngine === 'free_browser' || parsed.voiceEngine === 'gemini'
          ? parsed.voiceEngine
          : DEFAULT_SETTINGS.voiceEngine,
      voicePreset:
        parsed.voicePreset === 'Kore' || parsed.voicePreset === 'Aoede'
          ? parsed.voicePreset
          : DEFAULT_SETTINGS.voicePreset,
      freeVoiceName: typeof parsed.freeVoiceName === 'string' ? parsed.freeVoiceName : '',
      autoEditEngine:
        parsed.autoEditEngine === 'local' || parsed.autoEditEngine === 'gemini'
          ? parsed.autoEditEngine
          : DEFAULT_SETTINGS.autoEditEngine,
      defaultCaptionStyle:
        parsed.defaultCaptionStyle === 'terracotta' ||
        parsed.defaultCaptionStyle === 'honey' ||
        parsed.defaultCaptionStyle === 'charcoal'
          ? parsed.defaultCaptionStyle
          : DEFAULT_SETTINGS.defaultCaptionStyle,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
    };
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    const sanitized: AppSettings = {
      voiceEngine: settings.voiceEngine,
      voicePreset: settings.voicePreset,
      freeVoiceName: settings.freeVoiceName || '',
      autoEditEngine: settings.autoEditEngine,
      defaultCaptionStyle: settings.defaultCaptionStyle,
      muted: settings.muted,
    };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(sanitized));
  } catch {
    // ignore storage errors
  }
}
