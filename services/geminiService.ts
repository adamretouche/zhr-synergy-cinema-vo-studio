/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { VoiceSettings, EmotionSettings, DramaticDirectionResult } from "../types";

export const getStudioAuthToken = (): string => {
  return localStorage.getItem('synergy_auth_token') || '';
};

export const setStudioAuthToken = (token: string): void => {
  if (token) {
    localStorage.setItem('synergy_auth_token', token);
  } else {
    localStorage.removeItem('synergy_auth_token');
  }
};

const getCommonHeaders = (): Record<string, string> => {
  const token = getStudioAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['x-studio-token'] = token;
  }
  return headers;
};

// Audio Decoding Helper
function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Detect if byte stream already contains a valid RIFF WAVE header
function isWav(data: Uint8Array): boolean {
  return (
    data.length >= 12 &&
    data[0] === 0x52 && data[1] === 0x49 && data[2] === 0x46 && data[3] === 0x46 && // 'RIFF'
    data[8] === 0x57 && data[9] === 0x41 && data[10] === 0x56 && data[11] === 0x45    // 'WAVE'
  );
}

function decodePcm(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1
): AudioBuffer {
  const byteOffset = data.byteOffset;
  const byteLength = data.byteLength - (data.byteLength % 2);
  const dataInt16 = new Int16Array(data.buffer.slice(byteOffset, byteOffset + byteLength));
  const frameCount = Math.floor(dataInt16.length / numChannels);
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1
): Promise<AudioBuffer> {
  if (isWav(data)) {
    try {
      const copy = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
      return await ctx.decodeAudioData(copy);
    } catch (wavErr) {
      console.warn("Native decodeAudioData on WAV failed, falling back to PCM slice:", wavErr);
      const pcmSlice = data.slice(44);
      return decodePcm(pcmSlice, ctx, sampleRate, numChannels);
    }
  }

  return decodePcm(data, ctx, sampleRate, numChannels);
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

export function createWavBlob(samples: Uint8Array, sampleRate: number = 24000): Blob {
  if (isWav(samples)) {
    return new Blob([samples], { type: 'audio/wav' });
  }

  // Ensure strict 16-bit word alignment (even byte count) to prevent decoding glitch/pop
  const evenLength = samples.length - (samples.length % 2);
  const buffer = new ArrayBuffer(44 + evenLength);
  const view = new DataView(buffer);
  
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + evenLength, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, evenLength, true);

  const dataView = new Uint8Array(buffer, 44);
  dataView.set(samples.subarray(0, evenLength));

  return new Blob([buffer], { type: 'audio/wav' });
}

export interface GeneratedAudio {
  buffer: AudioBuffer;
  rawData: Uint8Array;
  tokensUsed?: number;
  costUSD?: number;
  durationSeconds?: number;
  modelUsed?: string;
  fallback?: boolean;
}

/**
 * Generates spoken audio via Google Gemini 3.8 Flash & Gemini 3.8 Flash-Lite TTS.
 * STRICT COMPLIANCE: Reads original script verbatim with zero altered or spoken markup words.
 */
export const generateSpeech = async (
  text: string, 
  voiceName: string,
  styleInstruction?: string,
  apiKey?: string,
  voiceSettings?: VoiceSettings,
  emotionSettings?: EmotionSettings,
  styleId?: string,
  model?: string,
  signal?: AbortSignal
): Promise<GeneratedAudio> => {
  const response = await fetch('/api/gemini/generate-speech', {
    method: 'POST',
    headers: getCommonHeaders(),
    signal,
    body: JSON.stringify({
      text,
      voiceName,
      styleInstruction,
      apiKey,
      voiceSettings,
      emotionSettings,
      styleId,
      model,
    }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || `HTTP ${response.status}: Failed to generate speech.`);
  }

  const data = await response.json();
  const base64Audio = data.audioData;
  if (!base64Audio) {
    throw new Error("No audio data received from speech generation endpoint.");
  }

  const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)();

  try {
    const audioBytes = decode(base64Audio);
    const audioBuffer = await decodeAudioData(audioBytes, outputAudioContext, 24000, 1);
    return {
      buffer: audioBuffer,
      rawData: audioBytes,
      tokensUsed: data.tokensUsed || 0,
      costUSD: data.costUSD || 0,
      durationSeconds: data.durationSeconds ?? (audioBuffer.duration || 0),
      modelUsed: data.modelUsed,
      fallback: !!data.fallback,
    };
  } finally {
    await outputAudioContext.close();
  }
};

/**
 * Analyzes script text via the server-side Gemini endpoint.
 * Derives emotional arc, pauses, breath cues, and pacing without changing a single word.
 */
export const analyzeDramaticDirection = async (
  text: string, 
  stylePrompt?: string,
  apiKey?: string
): Promise<DramaticDirectionResult> => {
  const response = await fetch('/api/gemini/analyze-dramatic', {
    method: 'POST',
    headers: getCommonHeaders(),
    body: JSON.stringify({ text, stylePrompt, apiKey }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || `HTTP ${response.status}: Failed to analyze dramatic direction.`);
  }

  return await response.json();
};

/**
 * Analyzes emotion via server-side Gemini endpoint.
 */
export const analyzeEmotion = async (text: string, apiKey?: string): Promise<{ emotion: string; style: string }> => {
  const response = await fetch('/api/gemini/analyze-emotion', {
    method: 'POST',
    headers: getCommonHeaders(),
    body: JSON.stringify({ text, apiKey }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || `HTTP ${response.status}: Failed to analyze emotion.`);
  }

  return await response.json();
};

/**
 * Converts PCM or WAV audio buffer (base64) to high-quality 192kbps MP3 via server FFmpeg.
 */
export const convertAudioToMp3 = async (
  rawAudioBase64: string,
  sampleRate: number = 24000
): Promise<Blob> => {
  const response = await fetch('/api/gemini/to-mp3', {
    method: 'POST',
    headers: getCommonHeaders(),
    body: JSON.stringify({ audioBase64: rawAudioBase64, sampleRate }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || 'فشل تحويل الصوت إلى صيغة MP3');
  }

  const data = await response.json();
  const mp3Bytes = decode(data.mp3Data);
  return new Blob([mp3Bytes], { type: 'audio/mp3' });
};

/**
 * Generates continuous multi-speaker podcast or dialogue audio via Gemini 3.8 Multi-Speaker TTS.
 */
export const generateMultiSpeakerSpeech = async (
  dialogueText: string,
  speakers: { name: string; voice: string; personality?: string }[],
  overallStyle?: string,
  speed?: number,
  pitch?: number,
  apiKey?: string,
  model?: string,
  signal?: AbortSignal
): Promise<GeneratedAudio> => {
  const response = await fetch('/api/gemini/generate-multispeaker', {
    method: 'POST',
    headers: getCommonHeaders(),
    signal,
    body: JSON.stringify({
      dialogueText,
      speakers,
      overallStyle,
      speed,
      pitch,
      apiKey,
      model,
    }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || `HTTP ${response.status}: Failed to generate multi-speaker speech.`);
  }

  const data = await response.json();
  const base64Audio = data.audioData;
  if (!base64Audio) {
    throw new Error('No audio data received from multi-speaker endpoint.');
  }

  const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)();

  try {
    const audioBytes = decode(base64Audio);
    const audioBuffer = await decodeAudioData(audioBytes, outputAudioContext, 24000, 1);
    return {
      buffer: audioBuffer,
      rawData: audioBytes,
      tokensUsed: data.tokensUsed || 0,
      costUSD: data.costUSD || 0,
      durationSeconds: data.durationSeconds ?? (audioBuffer.duration || 0),
      modelUsed: data.modelUsed,
      fallback: !!data.fallback,
    };
  } finally {
    await outputAudioContext.close();
  }
};

/**
 * Generates an engaging 2-character dialogue script on any topic using Gemini.
 */
export const generateDialogueScript = async (
  topic: string,
  style: string = 'podcast',
  speaker1Name: string = 'سارة',
  speaker2Name: string = 'خالد',
  apiKey?: string,
  count: number = 1
): Promise<{ dialogue: string; dialogues: string[] }> => {
  const response = await fetch('/api/gemini/generate-dialogue', {
    method: 'POST',
    headers: getCommonHeaders(),
    body: JSON.stringify({ topic, style, speaker1Name, speaker2Name, count, apiKey }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || 'Failed to generate dialogue script.');
  }

  const data = await response.json();
  const list: string[] = Array.isArray(data.dialogues) && data.dialogues.length > 0
    ? data.dialogues
    : (data.dialogue ? [data.dialogue] : []);
  return { dialogue: list[0] || '', dialogues: list };
};

export const generateSoloScript = async (
  idea: string,
  options?: {
    styleHint?: string;
    dialectHint?: string;
    mode?: 'solo' | 'director';
    count?: number;
    apiKey?: string;
  }
): Promise<{ script: string; scripts: string[] }> => {
  const response = await fetch('/api/gemini/generate-script', {
    method: 'POST',
    headers: getCommonHeaders(),
    body: JSON.stringify({
      idea,
      styleHint: options?.styleHint || '',
      dialectHint: options?.dialectHint || '',
      mode: options?.mode || 'solo',
      count: options?.count ?? 1,
      apiKey: options?.apiKey,
    }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || 'فشل توليد السيناريو.');
  }

  const data = await response.json();
  const list: string[] = Array.isArray(data.scripts) && data.scripts.length > 0
    ? data.scripts
    : (data.script ? [data.script] : []);
  return { script: list[0] || '', scripts: list };
};

export interface DirectorProposal {
  title: string;
  characterName: string;
  voice: string;
  sceneTitle: string;
  sceneDescription: string;
  vocalSmile: boolean;
  chestResonance: boolean;
  style: string;
  dynamics: string;
  pace: string;
  accent: string;
  transcript: string;
}

export const generateDirectorProposals = async (
  idea: string,
  apiKey?: string,
  count: number = 1
): Promise<DirectorProposal[]> => {
  const response = await fetch('/api/gemini/generate-director-proposals', {
    method: 'POST',
    headers: getCommonHeaders(),
    body: JSON.stringify({ idea, apiKey, count }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || 'Failed to generate director proposals.');
  }

  const data = await response.json();
  return data.proposals || [];
};

/**
 * Adds precise Arabic diacritics (تَشْكِيل) to ensure flawless phonetic delivery.
 */
export const tashkeelArabicScript = async (
  text: string,
  apiKey?: string
): Promise<string> => {
  const response = await fetch('/api/gemini/tashkeel', {
    method: 'POST',
    headers: getCommonHeaders(),
    body: JSON.stringify({ text, apiKey }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || 'Failed to diacritize Arabic script.');
  }

  const data = await response.json();
  return data.diacritized || text;
};

export const autoTagScript = async (
  text: string,
  apiKey?: string
): Promise<string> => {
  const response = await fetch('/api/gemini/auto-tag', {
    method: 'POST',
    headers: getCommonHeaders(),
    body: JSON.stringify({ text, apiKey }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || 'Failed to auto-tag script.');
  }

  const data = await response.json();
  return data.text || text;
};

export const autoImproveInstructions = async (
  rawInstructions: string,
  voiceName?: string,
  sampleScript?: string,
  apiKey?: string
): Promise<string> => {
  const response = await fetch('/api/gemini/auto-instructions', {
    method: 'POST',
    headers: getCommonHeaders(),
    body: JSON.stringify({ rawInstructions, voiceName, sampleScript, apiKey }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || 'Failed to improve system instructions.');
  }

  const data = await response.json();
  return data.instructions || rawInstructions;
};

export interface TranscribeResult {
  success: boolean;
  text: string;
  srt: string;
  words: { word: string; start: number; end: number; probability: number }[];
  error?: string;
}

/**
 * Transcribes audio via Whisper to generate word-level timestamps and SRT subtitles.
 */
export const transcribeAudioToSrt = async (
  audioBase64: string,
  language: string = 'ar'
): Promise<TranscribeResult> => {
  const response = await fetch('/api/audio/transcribe-srt', {
    method: 'POST',
    headers: getCommonHeaders(),
    body: JSON.stringify({ audioData: audioBase64, language }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || 'Failed to transcribe audio to SRT.');
  }

  return await response.json();
};
