import type { ExportResult, Slide, VoicePresetId } from '../types/studio';
import { renderSlideScene, renderSlideWithTransition } from '../engine/sceneRenderer';
import {
  getSharedAudioContext,
  scheduleEpisodeAudioToDestination,
} from './audioEngine';

export interface ExportOptions {
  slides: Slide[];
  withAudio: boolean;
  voicePreset: VoicePresetId;
  onProgress: (pct: number, statusLabel: string) => void;
  signal: AbortSignal;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function selectMimeType(hasAudio: boolean): string | null {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
    return null;
  }
  // Prioritize native MP4 (H.264) for direct CapCut & mobile gallery compatibility
  const candidates = hasAudio
    ? [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ]
    : [
        'video/mp4;codecs=avc1.42E01E',
        'video/mp4;codecs=avc1',
        'video/mp4',
        'video/webm;codecs=vp9',
        'video/webm',
      ];

  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // continue checking
    }
  }
  return null;
}

/**
 * Full HD 1080×1920 @ 30fps, 8 Mbps video exporter.
 * Directly routes BOTH generated Gemini AI voiceover AudioBuffers AND Web Audio SFX
 * into a shared AudioContext.createMediaStreamDestination() combined with canvas.captureStream(30).
 */
export async function exportEpisodeVideo(opts: ExportOptions): Promise<ExportResult> {
  const { slides, withAudio, voicePreset, onProgress, signal } = opts;

  if (slides.length === 0) {
    throw new Error('No slides to export.');
  }

  const width = 1080;
  const height = 1920;
  const fps = 30;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  const totalDuration = Math.max(
    0.5,
    slides.reduce((acc, s) => acc + Math.max(0.5, s.duration), 0)
  );

  // Cumulative slide start timestamps
  const slideStarts: number[] = [];
  let cursor = 0;
  for (const s of slides) {
    slideStarts.push(cursor);
    cursor += Math.max(0.5, s.duration);
  }

  // Render crisp initial frame before recording begins
  renderSlideScene(ctx, {
    slide: slides[0],
    slideTime: 0,
    isPlaying: true,
    targetWidth: width,
    targetHeight: height,
  });

  onProgress(3, withAudio ? 'Connecting AI voice & SFX mixer…' : 'Starting Full HD encoder…');

  const combinedStream = new MediaStream();
  const videoStream = canvas.captureStream(fps);
  videoStream.getVideoTracks().forEach((t) => combinedStream.addTrack(t));

  let audioCtx: AudioContext | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  let scheduledNodes: AudioBufferSourceNode[] = [];
  let mixedVoiceCount = 0;
  let hasAudioTrack = false;

  if (withAudio) {
    try {
      audioCtx = getSharedAudioContext();
      if (audioCtx.state === 'suspended') {
        await Promise.race([
          audioCtx.resume(),
          new Promise<void>((resolve) => setTimeout(resolve, 1000)),
        ]);
      }
      audioDest = audioCtx.createMediaStreamDestination();
      const tracks = audioDest.stream.getAudioTracks();
      if (tracks.length > 0) {
        combinedStream.addTrack(tracks[0]);
        hasAudioTrack = true;
      }
    } catch {
      audioCtx = null;
      audioDest = null;
      hasAudioTrack = false;
    }
  }

  if (signal.aborted) throw new Error('Export cancelled');

  const chosenMime = selectMimeType(hasAudioTrack);
  let recorder: MediaRecorder;
  try {
    const recOpts: MediaRecorderOptions = {
      videoBitsPerSecond: 8_000_000,
      ...(hasAudioTrack ? { audioBitsPerSecond: 192_000 } : {}),
      ...(chosenMime ? { mimeType: chosenMime } : {}),
    };
    recorder = new MediaRecorder(combinedStream, recOpts);
  } catch {
    try {
      recorder = chosenMime
        ? new MediaRecorder(combinedStream, { mimeType: chosenMime })
        : new MediaRecorder(combinedStream);
    } catch {
      recorder = new MediaRecorder(combinedStream);
    }
  }

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return await new Promise<ExportResult>((resolve, reject) => {
    let rafId = 0;
    let watchdogId = 0;
    let settled = false;
    const startWall = performance.now();

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      clearInterval(watchdogId);
      scheduledNodes.forEach((node) => {
        try {
          node.stop();
        } catch {
          // already finished
        }
      });
      scheduledNodes = [];
    };

    const abortHandler = () => {
      if (settled) return;
      settled = true;
      cleanup();
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // ignore
      }
      reject(new Error('Export cancelled'));
    };

    signal.addEventListener('abort', abortHandler, { once: true });

    recorder.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      signal.removeEventListener('abort', abortHandler);
      reject(new Error('Video encoder encountered an error.'));
    };

    recorder.onstop = () => {
      cleanup();
      signal.removeEventListener('abort', abortHandler);
      if (settled) return;
      settled = true;

      const finalMime = recorder.mimeType || chosenMime || 'video/mp4';
      const ext: 'mp4' | 'webm' = finalMime.toLowerCase().includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: finalMime });
      const objectUrl = URL.createObjectURL(blob);

      try {
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = `lara-episode.${ext}`;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          try {
            document.body.removeChild(a);
          } catch {
            // ignore
          }
        }, 400);
      } catch {
        // user can click manual Save Video File Now button
      }

      onProgress(100, 'Video ready!');
      resolve({
        blob,
        objectUrl,
        extension: ext,
        mimeType: finalMime,
        sizeBytes: blob.size,
        withAudio: hasAudioTrack,
        duration: totalDuration,
      });
    };

    const tick = () => {
      if (settled) return;
      const elapsed = (performance.now() - startWall) / 1000;
      const clamped = Math.min(totalDuration, elapsed);

      let sIdx = slides.length - 1;
      for (let i = 0; i < slides.length; i++) {
        const start = slideStarts[i];
        const dur = Math.max(0.5, slides[i].duration);
        if (clamped >= start && clamped < start + dur) {
          sIdx = i;
          break;
        }
      }

      const slide = slides[sIdx];
      const prevSlide = sIdx > 0 ? slides[sIdx - 1] : null;
      const localTime = Math.max(0, clamped - slideStarts[sIdx]);

      renderSlideWithTransition(ctx, {
        slide,
        prevSlide,
        slideTime: localTime,
        isPlaying: true,
        targetWidth: width,
        targetHeight: height,
      });

      const pct = Math.min(99, Math.max(5, Math.round((clamped / totalDuration) * 100)));
      const audioTag = hasAudioTrack
        ? ` (${mixedVoiceCount} AI voice${mixedVoiceCount === 1 ? '' : 's'} + SFX)`
        : '';
      onProgress(pct, `Rendering Full HD slide ${sIdx + 1}/${slides.length}${audioTag}…`);

      if (elapsed >= totalDuration) {
        try {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        } catch {
          // ignore
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    recorder.start(250);

    // Schedule BOTH Gemini AI voiceover buffers AND Web Audio SFX directly into shared MediaStreamDestination
    if (withAudio && audioCtx && audioDest) {
      const audioStart = audioCtx.currentTime + 0.04;
      const result = scheduleEpisodeAudioToDestination(
        audioCtx,
        audioDest,
        slides,
        voicePreset,
        audioStart
      );
      scheduledNodes = result.scheduledNodes;
      mixedVoiceCount = result.voiceCount;
    }

    rafId = requestAnimationFrame(tick);
    watchdogId = window.setInterval(tick, 100);
  });
}
