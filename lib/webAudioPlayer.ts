let sharedAudioCtx: AudioContext | null = null;
let activeSource: AudioBufferSourceNode | null = null;
let progressTimer: number | null = null;

const getAudioContextCtor = (): typeof AudioContext | undefined => {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
};

/**
 * Returns a singleton AudioContext initialized at the device's native hardware sample rate.
 * Avoids NotSupportedError in embedded WebViews locked to 44.1/48 kHz.
 */
export const getSharedAudioContext = (): AudioContext | null => {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
};

/**
 * Synchronously unlocks/resumes the shared AudioContext inside a user gesture handler
 * before any async await, preserving activation across network TTS requests.
 */
export const unlockWebAudio = (): void => {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  } catch {
    // Non-fatal in environments without Web Audio
  }
};

export const stopWebAudio = (): void => {
  if (progressTimer !== null) {
    window.clearInterval(progressTimer);
    progressTimer = null;
  }
  if (activeSource) {
    try {
      activeSource.onended = null;
      activeSource.stop();
      activeSource.disconnect();
    } catch {
      // Source may already be stopped
    }
    activeSource = null;
  }
};

const base64ToArrayBuffer = (base64: string): ArrayBuffer => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

const decodePcm24kFallback = (ctx: AudioContext, bytes: Uint8Array): AudioBuffer => {
  const alignedLen = bytes.byteLength - (bytes.byteLength % 2);
  const dataInt16 = new Int16Array(bytes.buffer, bytes.byteOffset, alignedLen / 2);
  const buffer = ctx.createBuffer(1, dataInt16.length, 24000);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < dataInt16.length; i++) {
    channel[i] = dataInt16[i] / 32768.0;
  }
  return buffer;
};

export interface WebAudioPlayCallbacks {
  onDuration?: (duration: number) => void;
  onProgress?: (percent: number) => void;
  onEnded?: () => void;
}

/**
 * Plays audio bytes (WAV container or raw 24kHz 16-bit mono PCM) directly through
 * Web Audio API, bypassing HTMLAudioElement blob: demuxer restrictions in WebViews.
 */
export const playWithWebAudio = async (
  source: { rawBase64?: string; url?: string },
  callbacks: WebAudioPlayCallbacks = {}
): Promise<boolean> => {
  const ctx = getSharedAudioContext();
  if (!ctx) return false;

  stopWebAudio();

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    let arrayBuffer: ArrayBuffer | null = null;
    if (source.rawBase64) {
      arrayBuffer = base64ToArrayBuffer(source.rawBase64);
    } else if (source.url) {
      const resp = await fetch(source.url);
      arrayBuffer = await resp.arrayBuffer();
    }
    if (!arrayBuffer || arrayBuffer.byteLength === 0) return false;

    const copyForPcm = new Uint8Array(arrayBuffer.slice(0));
    let audioBuffer: AudioBuffer;
    try {
      audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    } catch {
      audioBuffer = decodePcm24kFallback(ctx, copyForPcm);
    }

    const duration = audioBuffer.duration;
    if (duration && isFinite(duration)) {
      callbacks.onDuration?.(duration);
    }

    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(ctx.destination);
    activeSource = src;

    const startedAt = ctx.currentTime;
    progressTimer = window.setInterval(() => {
      if (!activeSource || !duration || !isFinite(duration)) return;
      const elapsed = Math.max(0, ctx.currentTime - startedAt);
      const pct = Math.min(100, (elapsed / duration) * 100);
      callbacks.onProgress?.(pct);
    }, 100);

    src.onended = () => {
      if (progressTimer !== null) {
        window.clearInterval(progressTimer);
        progressTimer = null;
      }
      if (activeSource === src) {
        activeSource = null;
      }
      callbacks.onProgress?.(0);
      callbacks.onEnded?.();
    };

    src.start(0);
    return true;
  } catch (err) {
    console.warn('Web Audio fallback playback failed:', err);
    stopWebAudio();
    return false;
  }
};
