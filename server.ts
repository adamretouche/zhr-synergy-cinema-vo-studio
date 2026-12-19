/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { spawn } from 'child_process';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '50mb' }));

// Helper to obtain active Gemini API Key
const getResolvedApiKey = (userApiKey?: string): string => {
  let envKey = '';
  try {
    const envPath = path.resolve(__dirname, '.env');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf8');
      const match = envContent.match(/GEMINI_API_KEY=([^\r\n]+)/);
      if (match) envKey = match[1].trim().replace(/^['"]|['"]$/g, '');
    }
  } catch (e) {
    // ignore
  }

  const key = userApiKey || envKey || process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!key) {
    throw new Error('Gemini API Key is not configured on the server. Please provide an API key in Configuration settings or Settings > Secrets.');
  }
  return key;
};

// Helper to obtain server-side Gemini client
const getGeminiClient = (userApiKey?: string) => {
  const key = getResolvedApiKey(userApiKey);
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      apiVersion: 'v1alpha',
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

// Normalize voice name to strictly match Gemini API accepted names
const normalizeVoiceName = (voice: string): string => {
  if (!voice) return 'puck';
  const v = voice.trim().toLowerCase();
  if (v === 'sulafar') return 'sulafat';
  if (v === 'callirhoe') return 'callirrhoe';
  return v;
};

// Resilient Fallback TTS Engine (Pure 24kHz Linear PCM via FFmpeg)
const runFallbackTTS = async (
  text: string,
  voiceName: string,
  speed: number = 1.0,
  pitch: number = 0
): Promise<{ audioData: string; durationSeconds: number; voice: string }> => {
  return new Promise((resolve, reject) => {
    const scriptPath = path.resolve(__dirname, 'scripts', 'generate_tts_fallback.py');
    const child = spawn('python3', [scriptPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (d) => {
      stdout += d.toString();
    });
    child.stderr.on('data', (d) => {
      stderr += d.toString();
    });

    let settled = false;
    const fallbackTimeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { child.kill('SIGKILL'); } catch {}
        reject(new Error('Fallback TTS timed out after 15s.'));
      }
    }, 15000);

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(fallbackTimeout);
      if (code !== 0) {
        return reject(new Error(`Fallback TTS failed (code ${code}): ${stderr || stdout}`));
      }
      try {
        const parsed = JSON.parse(stdout);
        if (parsed.success && parsed.audioData) {
          resolve({
            audioData: parsed.audioData,
            durationSeconds: parsed.durationSeconds || 0,
            voice: parsed.voice || voiceName,
          });
        } else {
          reject(new Error(parsed.error || 'Invalid fallback output format.'));
        }
      } catch (err: any) {
        reject(new Error(`Failed to parse fallback output: ${err.message}`));
      }
    });

    child.stdin.write(JSON.stringify({ text, voiceName, speed, pitch }));
    child.stdin.end();
  });
};

// Studio Precision De-Clicker & Neural EOS Vocoder Glitch Eliminator:
// Gemini TTS neural vocoders systematically emit an unconditioned EOS (End-Of-Sequence) noise burst
// in the final 160ms after the genuine speech has already completed and decayed into silence.
// This function detects when genuine speech dropped into ambient silence (< 300 amplitude) before the EOS burst,
// cleanly cuts away the burst, snaps to the nearest zero-crossing, applies a smooth cosine fade-out,
// and appends a clean digital silence tail (100ms) for 100% glitch-free audio playback.
const trimTrailingVocoderGlitch = (pcm: Buffer, sampleRate: number = 24000): Buffer => {
  const totalSamples = Math.floor(pcm.length / 2);
  const minSamples = Math.round(sampleRate * 0.25);
  if (totalSamples < minSamples) return pcm;

  const maxScan = Math.min(totalSamples, Math.round(sampleRate * 0.45)); // Scan up to 450ms from end
  const scanStart = totalSamples - maxScan;

  // 1. Scan from end backwards to detect if there is a loud vocoder spike (> 5000) in the final 260ms
  const burstWindow = Math.min(totalSamples, Math.round(sampleRate * 0.26));
  let hasBurst = false;
  let burstStart = totalSamples;

  for (let i = totalSamples - 1; i >= totalSamples - burstWindow; i--) {
    const val = Math.abs(pcm.readInt16LE(i * 2));
    if (val > 5000) {
      hasBurst = true;
      burstStart = i;
    }
  }

  if (!hasBurst) {
    return pcm;
  }

  // 2. Scan backwards from burstStart to find where the speech decayed into ambient silence (< 300 amplitude)
  let cutSample = -1;
  const silenceThreshold = 300;
  const minSilenceRun = Math.round(sampleRate * 0.015); // 15ms sustained silence
  let consecutiveSilence = 0;

  for (let i = burstStart; i >= scanStart; i--) {
    const val = Math.abs(pcm.readInt16LE(i * 2));
    if (val < silenceThreshold) {
      consecutiveSilence++;
      if (consecutiveSilence >= minSilenceRun) {
        cutSample = i + Math.round(minSilenceRun / 2);
        break;
      }
    } else {
      consecutiveSilence = 0;
    }
  }

  if (cutSample === -1) {
    cutSample = Math.max(0, burstStart - 20);
  }

  // 3. Snap cut point to nearest zero-crossing for absolute click-free transition
  while (cutSample > 1 && cutSample < totalSamples) {
    const s1 = pcm.readInt16LE((cutSample - 1) * 2);
    const s2 = pcm.readInt16LE(cutSample * 2);
    if ((s1 <= 0 && s2 >= 0) || (s1 >= 0 && s2 <= 0) || Math.abs(s2) < 20) {
      break;
    }
    cutSample--;
  }

  return Buffer.from(pcm.subarray(0, cutSample * 2));
};

const cleanAndSmoothPcmBuffer = (buffer: Buffer, sampleRate: number = 24000): Buffer => {
  if (!buffer || buffer.length === 0) return buffer;

  const evenLen = buffer.length - (buffer.length % 2);
  let pcm = Buffer.from(buffer.subarray(0, evenLen));
  let totalSamples = pcm.length / 2;
  if (totalSamples < 200) return pcm;

  // Eradicate neural vocoder EOS glitch
  pcm = trimTrailingVocoderGlitch(pcm, sampleRate);
  totalSamples = pcm.length / 2;

  // 10ms micro fade-in to eliminate DC-offset pop at start
  const fadeInSamples = Math.min(Math.round(sampleRate * 0.010), Math.floor(totalSamples / 4));
  for (let i = 0; i < fadeInSamples; i++) {
    const factor = 0.5 * (1 - Math.cos((i / fadeInSamples) * Math.PI));
    const val = pcm.readInt16LE(i * 2);
    pcm.writeInt16LE(Math.round(val * factor), i * 2);
  }

  // 30ms smooth raised cosine fade-out right into silence
  const fadeOutSamples = Math.min(Math.round(sampleRate * 0.030), Math.floor(totalSamples / 4));
  const fadeOutStart = totalSamples - fadeOutSamples;
  for (let i = 0; i < fadeOutSamples; i++) {
    const factor = 0.5 * (1 + Math.cos((i / fadeOutSamples) * Math.PI));
    const offset = (fadeOutStart + i) * 2;
    const val = pcm.readInt16LE(offset);
    pcm.writeInt16LE(Math.round(val * factor), offset);
  }

  // 100ms pristine digital silence tail
  const tailSilence = Buffer.alloc(Math.round(sampleRate * 0.100) * 2);
  return Buffer.concat([pcm, tailSilence]);
};

// Studio-Grade Zero-Glitch PCM Chunk Stitching with Organic Breath Gaps & Cross-Fading
const stitchPcmChunksWithCrossfade = (
  chunks: Buffer[],
  sampleRate: number = 24000,
  interChunkGapMs: number = 65
): Buffer => {
  if (!chunks || chunks.length === 0) return Buffer.alloc(0);
  if (chunks.length === 1) {
    return cleanAndSmoothPcmBuffer(chunks[0], sampleRate);
  }

  const prepared: Buffer[] = [];
  for (let c = 0; c < chunks.length; c++) {
    const raw = chunks[c];
    const evenLen = raw.length - (raw.length % 2);
    let pcm = Buffer.from(raw.subarray(0, evenLen));
    if (pcm.length < 400) {
      if (pcm.length > 0) prepared.push(pcm);
      continue;
    }

    pcm = trimTrailingVocoderGlitch(pcm, sampleRate);
    const totalSamples = pcm.length / 2;

    // 10ms micro fade-in for chunk start
    const inSamples = Math.min(Math.round(sampleRate * 0.010), Math.floor(totalSamples / 4));
    for (let i = 0; i < inSamples; i++) {
      const factor = 0.5 * (1 - Math.cos((i / inSamples) * Math.PI));
      const val = pcm.readInt16LE(i * 2);
      pcm.writeInt16LE(Math.round(val * factor), i * 2);
    }

    // 20ms micro fade-out for chunk end
    const outSamples = Math.min(Math.round(sampleRate * 0.020), Math.floor(totalSamples / 4));
    const outStart = totalSamples - outSamples;
    for (let i = 0; i < outSamples; i++) {
      const factor = 0.5 * (1 + Math.cos((i / outSamples) * Math.PI));
      const offset = (outStart + i) * 2;
      const val = pcm.readInt16LE(offset);
      pcm.writeInt16LE(Math.round(val * factor), offset);
    }

    prepared.push(pcm);
  }

  if (prepared.length === 0) return Buffer.alloc(0);

  // Inter-chunk organic breath gap (65ms digital zero silence)
  const gapBytes = Math.round(sampleRate * (interChunkGapMs / 1000.0)) * 2;
  const gapBuffer = Buffer.alloc(gapBytes);

  const combinedParts: Buffer[] = [];
  for (let i = 0; i < prepared.length; i++) {
    combinedParts.push(prepared[i]);
    if (i < prepared.length - 1) {
      combinedParts.push(gapBuffer);
    }
  }

  const stitched = Buffer.concat(combinedParts);
  return cleanAndSmoothPcmBuffer(stitched, sampleRate);
};

// High-Fidelity Time-Stretching & Transparent Audio Processing via FFmpeg (Preserves 100% Neural Human Timbre)
const applyAudioAcousticProcessing = async (
  pcmBuffer: Buffer,
  speed: number = 1.0,
  _pitch: number = 0,
  _isTrailer: boolean = false
): Promise<Buffer> => {
  const clampedSpeed = Math.max(0.5, Math.min(2.5, speed || 1.0));
  // Gemini TTS natively controls natural pacing smoothly through prompting;
  // only invoke FFmpeg when speed deviates drastically (> 25% from 1.0x).
  // Strictly bypass DSP pitch-shifting to guarantee 100% natural human warmth and zero robotic artifacts!
  const hasSpeedChange = Math.abs(clampedSpeed - 1.0) >= 0.25;

  // 100% Direct Pass-Through for Pristine Neural Human Voice
  if (!hasSpeedChange) {
    return pcmBuffer;
  }

  const sampleRate = 24000;
  const filterParts: string[] = [];

  // Tempo Adjustment via atempo
  let remTempo = clampedSpeed;
  while (remTempo > 2.0) {
    filterParts.push('atempo=2.0');
    remTempo /= 2.0;
  }
  while (remTempo < 0.5) {
    filterParts.push('atempo=0.5');
    remTempo /= 0.5;
  }
  if (Math.abs(remTempo - 1.0) >= 0.02) {
    filterParts.push(`atempo=${remTempo.toFixed(3)}`);
  }

  const filterString = filterParts.join(',');
  const ffmpegPath = fs.existsSync('/Users/zhr/.gemini/antigravity/bin/ffmpeg')
    ? '/Users/zhr/.gemini/antigravity/bin/ffmpeg'
    : 'ffmpeg';

  return new Promise((resolve) => {
    const child = spawn(ffmpegPath, [
      '-hide_banner',
      '-loglevel', 'error',
      '-f', 's16le',
      '-ar', String(sampleRate),
      '-ac', '1',
      '-i', 'pipe:0',
      '-af', filterString,
      '-f', 's16le',
      '-ar', String(sampleRate),
      '-ac', '1',
      'pipe:1',
    ], { stdio: ['pipe', 'pipe', 'pipe'] });

    const chunks: Buffer[] = [];
    child.stdout.on('data', (d) => chunks.push(d));
    child.on('close', (code) => {
      if (code === 0 && chunks.length > 0) {
        resolve(Buffer.concat(chunks));
      } else {
        resolve(pcmBuffer);
      }
    });
    child.on('error', () => resolve(pcmBuffer));
    child.stdin.write(pcmBuffer);
    child.stdin.end();
  });
};

// Fast PCM/WAV to MP3 Converter using FFmpeg
const convertPcmToMp3 = async (
  rawAudioBase64: string,
  sampleRate: number = 24000
): Promise<string> => {
  return new Promise((resolve, reject) => {
    let rawBuffer = Buffer.from(rawAudioBase64, 'base64');
    const isWav = rawBuffer.length >= 12 && rawBuffer.toString('ascii', 0, 4) === 'RIFF';

    // If it's raw PCM, smooth it first to ensure no glitch carries over to MP3
    if (!isWav) {
      rawBuffer = cleanAndSmoothPcmBuffer(rawBuffer, sampleRate);
    }

    const args = isWav
      ? ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-b:a', '192k', '-f', 'mp3', 'pipe:1']
      : ['-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', String(sampleRate), '-ac', '1', '-i', 'pipe:0', '-b:a', '192k', '-f', 'mp3', 'pipe:1'];

    const ffmpegPath = fs.existsSync('/Users/zhr/.gemini/antigravity/bin/ffmpeg')
      ? '/Users/zhr/.gemini/antigravity/bin/ffmpeg'
      : 'ffmpeg';
    const child = spawn(ffmpegPath, args, { stdio: ['pipe', 'pipe', 'pipe'] });

    const chunks: Buffer[] = [];
    let stderr = '';

    child.stdout.on('data', (d) => chunks.push(d));
    child.stderr.on('data', (d) => { stderr += d.toString(); });

    let settled = false;
    const fallbackTimeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { child.kill('SIGKILL'); } catch {}
        reject(new Error('Fallback TTS timed out after 15s.'));
      }
    }, 15000);

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(fallbackTimeout);
      if (code !== 0) {
        return reject(new Error(`FFmpeg MP3 conversion failed (code ${code}): ${stderr}`));
      }
      resolve(Buffer.concat(chunks).toString('base64'));
    });

    child.stdin.write(rawBuffer);
    child.stdin.end();
  });
};

// Parse inline quick vocal command tags without altering spoken word verbatim fidelity
const mapTagToDirection = (inner: string): { isPause: boolean; pauseMs: number; direction?: string } => {
  const t = inner.trim();
  if (/^وقفة(?::|$)/i.test(t) || /^(?:نصف\s*ثانية|ثانية|ثانيتين)$/i.test(t)) {
    let pauseMs = 900;
    if (/نصف/i.test(t) || /0\.5/.test(t)) pauseMs = 500;
    else if (/ثانيتين|2\s*ث/i.test(t)) pauseMs = 2000;
    else if (/(\d+(?:\.\d+)?)/.test(t)) {
      const m = t.match(/(\d+(?:\.\d+)?)/);
      if (m) pauseMs = Math.min(5000, Math.max(250, Math.round(parseFloat(m[1]) * 1000)));
    } else if (/ثانية/i.test(t)) {
      pauseMs = 1000;
    }
    return { isPause: true, pauseMs };
  }
  if (/^نبرة ختامية$/i.test(t)) return { isPause: false, pauseMs: 0, direction: 'Concluding final dramatic cadence' };
  if (/^بحماس$/i.test(t)) return { isPause: false, pauseMs: 0, direction: 'Enthusiastic, high-energy, excited delivery' };
  if (/^بهدوء$/i.test(t)) return { isPause: false, pauseMs: 0, direction: 'Calm, soft, gentle vocal cadence' };
  if (/^بجدية(?:\s*ورصانة)?$/i.test(t)) return { isPause: false, pauseMs: 0, direction: 'Authoritative, grounded, and serious tone' };
  if (/^بغموض(?:\s*وتشويق)?$/i.test(t)) return { isPause: false, pauseMs: 0, direction: 'Mysterious, suspenseful, and intriguing delivery' };
  if (/^بهمس$/i.test(t)) return { isPause: false, pauseMs: 0, direction: 'Whispered, hushed, intimate delivery' };
  if (/^توكيد قوي$/i.test(t)) return { isPause: false, pauseMs: 0, direction: 'Emphatic with strong vocal punch and accentuation' };
  if (/^ضحكة خفيفة$/i.test(t)) return { isPause: false, pauseMs: 0, direction: 'Light chuckle, warm smiling delivery' };
  if (/^تنفس عميق$/i.test(t)) return { isPause: false, pauseMs: 0, direction: 'Audible deep breath before/after phrase', isBreath: true } as any;
  if (/^بسرعة$/i.test(t)) return { isPause: false, pauseMs: 0, direction: 'Faster brisk tempo delivery' };
  if (/^ببطء$/i.test(t)) return { isPause: false, pauseMs: 0, direction: 'Slow deliberate dramatic delivery' };
  return { isPause: false, pauseMs: 0, direction: `Vocal delivery direction: ${t}` };
};

interface TaggedSegment {
  text: string;
  cue: string;
  pauseAfterMs: number;
}

const splitTextByVocalTags = (rawText: string): TaggedSegment[] => {
  const tokenRegex = /\[([^\[\]]+)\]/g;
  const segments: TaggedSegment[] = [];
  let lastIndex = 0;
  let pendingCues: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(rawText)) !== null) {
    const before = rawText.slice(lastIndex, match.index).replace(/\s+/g, ' ').trim();
    if (before) {
      segments.push({
        text: before,
        cue: pendingCues.join('; '),
        pauseAfterMs: 0,
      });
      pendingCues = [];
    }

    const mapped = mapTagToDirection(match[1]);
    if (mapped.isPause) {
      if (segments.length > 0) {
        segments[segments.length - 1].pauseAfterMs += mapped.pauseMs;
      }
    } else if (/^تنفس عميق$/i.test(match[1].trim())) {
      // Breath cue applies as a short natural breath pause (350ms) + breath direction on next or prev segment
      if (segments.length > 0 && !before) {
        segments[segments.length - 1].pauseAfterMs += 350;
      } else {
        pendingCues.push(mapped.direction || 'Deep breath');
      }
    } else if (mapped.direction) {
      pendingCues.push(mapped.direction);
    }

    lastIndex = tokenRegex.lastIndex;
  }

  const tail = rawText.slice(lastIndex).replace(/\s+/g, ' ').trim();
  if (tail) {
    segments.push({
      text: tail,
      cue: pendingCues.join('; '),
      pauseAfterMs: 0,
    });
  }

  return segments;
};

const parseScriptTags = (rawText: string) => {
  const cleaned = rawText
    .replace(/\[\s*نبرة ختامية\s*\]/gi, '. ')
    .replace(/\[\s*وقفة(?::\s*[^\]]+)?\s*\]/gi, ' ... ')
    .replace(/\[\s*([^\]]+)\s*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return { cleanedText: cleaned };
};

// Smart Script Chunker to split long paragraphs at natural sentence boundaries
const splitScriptIntoChunks = (text: string, maxLen: number = 500): string[] => {
  if (text.length <= maxLen) return [text];

  const sentences = text.match(/[^.!?؟\n]+[.!?؟\n]+|[^.!?؟\n]+$/g) || [text];
  const chunks: string[] = [];
  let cur = '';

  for (const s of sentences) {
    if ((cur + s).length <= maxLen) {
      cur += s;
    } else {
      if (cur.trim()) chunks.push(cur.trim());
      if (s.length > maxLen) {
        const words = s.split(' ');
        let sub = '';
        for (const w of words) {
          if ((sub + ' ' + w).length <= maxLen) {
            sub += (sub ? ' ' : '') + w;
          } else {
            if (sub) chunks.push(sub);
            sub = w;
          }
        }
        cur = sub;
      } else {
        cur = s;
      }
    }
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks.length > 0 ? chunks : [text];
};

// ==========================================
// 🔐 Studio Gatekeeper & Password Authentication
// ==========================================
const getResolvedStudioPassword = (): string => {
  let envPass = '';
  try {
    const envPath = path.resolve(__dirname, '.env');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf8');
      const match = envContent.match(/STUDIO_PASSWORD=([^\r\n]+)/);
      if (match) envPass = match[1].trim().replace(/^['"]|['"]$/g, '');
    }
  } catch (e) {
    // ignore
  }
  return envPass || process.env.STUDIO_PASSWORD || '';
};

function createSignedToken(secret: string): string {
  const payload = Buffer.from(JSON.stringify({ v: 1, ts: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedToken(token: string, secret: string): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  try {
    const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    if (crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      // Token valid for 30 days
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
      if (Date.now() - data.ts < thirtyDaysMs) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const loginAttemptsMap = new Map<string, { attempts: number; lockedUntil: number }>();

function checkLoginRateLimit(ip: string): { allowed: boolean; remainingMs?: number } {
  const entry = loginAttemptsMap.get(ip);
  if (!entry) return { allowed: true };
  if (Date.now() < entry.lockedUntil) {
    return { allowed: false, remainingMs: entry.lockedUntil - Date.now() };
  }
  if (Date.now() >= entry.lockedUntil && entry.lockedUntil > 0) {
    loginAttemptsMap.delete(ip);
    return { allowed: true };
  }
  return { allowed: true };
}

function recordFailedLogin(ip: string) {
  const entry = loginAttemptsMap.get(ip) || { attempts: 0, lockedUntil: 0 };
  entry.attempts += 1;
  if (entry.attempts >= MAX_FAILED_ATTEMPTS) {
    entry.lockedUntil = Date.now() + LOCKOUT_MS;
  }
  loginAttemptsMap.set(ip, entry);
}

function resetLoginAttempts(ip: string) {
  loginAttemptsMap.delete(ip);
}

const isLoopbackIp = (ip?: string): boolean => {
  if (!ip) return false;
  const cleaned = ip.trim().toLowerCase();
  return cleaned === '127.0.0.1' || cleaned === '::1' || cleaned === '::ffff:127.0.0.1';
};

const isLocalRequest = (req: express.Request): boolean => {
  if (
    req.headers['x-forwarded-host'] ||
    req.headers['cf-connecting-ip'] ||
    req.headers['cf-ray'] ||
    req.headers['forwarded']
  ) {
    return false;
  }

  const xForwardedFor = req.headers['x-forwarded-for'];
  if (xForwardedFor) {
    const firstIp = (Array.isArray(xForwardedFor) ? xForwardedFor[0] : xForwardedFor)
      .split(',')[0]
      ?.trim();
    if (!isLoopbackIp(firstIp)) {
      return false;
    }
  }

  const rawHost = (req.headers.host || '').trim().toLowerCase();
  const hostWithoutPort = rawHost.startsWith('[')
    ? rawHost.slice(0, rawHost.indexOf(']') + 1)
    : rawHost.split(':')[0];
  const isLocalHost =
    hostWithoutPort === 'localhost' ||
    hostWithoutPort === '127.0.0.1' ||
    hostWithoutPort === '[::1]' ||
    hostWithoutPort === '::1';

  if (!isLocalHost) {
    return false;
  }

  return isLoopbackIp(req.socket?.remoteAddress);
};

const requireStudioAuth = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (isLocalRequest(req)) {
    return next(); // Bypass password when accessed locally from the host machine
  }

  const masterPassword = getResolvedStudioPassword();
  if (!masterPassword) {
    return next(); // Open mode if no password configured
  }

  const token = (req.headers['x-studio-token'] as string) || (req.query.token as string) || '';
  if (token && (verifySignedToken(token, masterPassword) || token === masterPassword)) {
    return next();
  }

  return res.status(401).json({
    error: 'Authentication required. الاستوديو محمي بكلمة مرور، يرجى تسجيل الدخول أولاً.',
    authRequired: true,
  });
};

// Global API Protection Middleware (intercepts all /api/* except auth & health)
app.use((req, res, next) => {
  const urlPath = req.path || req.url;
  if (
    urlPath.startsWith('/api/auth') ||
    urlPath === '/api/gemini/health' ||
    urlPath === '/health' ||
    !urlPath.startsWith('/api')
  ) {
    return next();
  }
  return requireStudioAuth(req, res, next);
});

// Auth Endpoints
app.get('/api/auth/status', (req, res) => {
  if (isLocalRequest(req)) {
    return res.json({ authRequired: false, authenticated: true });
  }

  const masterPassword = getResolvedStudioPassword();
  if (!masterPassword) {
    return res.json({ authRequired: false, authenticated: true });
  }

  const token = (req.headers['x-studio-token'] as string) || '';
  const authenticated = Boolean(token && (verifySignedToken(token, masterPassword) || token === masterPassword));
  return res.json({ authRequired: true, authenticated });
});

app.post('/api/auth/login', (req, res) => {
  if (isLocalRequest(req)) {
    return res.json({ success: true, token: 'local_bypass' });
  }

  const masterPassword = getResolvedStudioPassword();
  if (!masterPassword) {
    return res.json({ success: true, token: 'no_password_required' });
  }

  const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || req.socket.remoteAddress || 'unknown';
  const rateCheck = checkLoginRateLimit(ip);
  if (!rateCheck.allowed) {
    const minutesLeft = Math.ceil((rateCheck.remainingMs || 0) / 60000);
    return res.status(429).json({
      error: `تم تجاوز الحد الأقصى للمحاولات الخاطئة. تم قفل المحاولات مؤقتاً لمدة ${minutesLeft} دقيقة لحماية السيرفر.`
    });
  }

  const { password } = req.body;
  if (!password || typeof password !== 'string') {
    return res.status(400).json({ error: 'يرجى كتابة كلمة المرور.' });
  }

  if (password.trim() === masterPassword) {
    resetLoginAttempts(ip);
    const token = createSignedToken(masterPassword);
    return res.json({ success: true, token });
  } else {
    recordFailedLogin(ip);
    const entry = loginAttemptsMap.get(ip);
    const remaining = Math.max(0, MAX_FAILED_ATTEMPTS - (entry?.attempts || 0));
    return res.status(401).json({
      error: remaining > 0
        ? `كلمة المرور غير صحيحة. المحاولات المتبقية قبل القفل: ${remaining}`
        : 'تم قفل المحاولات مؤقتاً لمدة 15 دقيقة لحماية السيرفر.'
    });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  return res.json({ success: true });
});

// 1. Analyze Dramatic Performance Direction (Keeps text 100% verbatim)
app.post('/api/gemini/analyze-dramatic', async (req, res) => {
  try {
    const { text, apiKey, stylePrompt } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text is required for dramatic analysis.' });
    }

    const ai = getGeminiClient(apiKey);
    const prompt = `You are an elite Hollywood cinematic voice director. Analyze the script below in direct accordance with the style instructions.
CRITICAL: DO NOT ALTER SCRIPT TEXT. Output JSON only.
Style Context / Instructions: "${stylePrompt || 'Cinematic movie trailer'}"
Script: "${text}"
JSON Schema:
{"emotion":"string","emotionalStyle":"cinematic"|"dramatic"|"intense"|"natural"|"calm","tone":"deep"|"warm"|"sharp"|"authoritative","intensity":85,"speed":0.95,"directorNotes":"concise notes","analysisSummary":"1 sentence"}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
    });

    const result = JSON.parse(response.text || '{}');
    return res.json({
      emotion: result.emotion || 'Cinematic Gravitas',
      emotionalStyle: result.emotionalStyle || 'cinematic',
      tone: result.tone || 'deep',
      intensity: typeof result.intensity === 'number' ? result.intensity : 85,
      speed: typeof result.speed === 'number' ? result.speed : 0.95,
      directorNotes: result.directorNotes || 'Cinematic dramatic delivery with natural breath pauses and emotional depth.',
      analysisSummary: result.analysisSummary || 'Dramatic vocal delivery with natural breathing.',
    });
  } catch (error: any) {
    console.error('Server analyze-dramatic error:', error);
    return res.json({
      emotion: 'Cinematic Gravitas',
      emotionalStyle: 'cinematic',
      tone: 'deep',
      intensity: 85,
      speed: 0.95,
      directorNotes: 'Cinematic vocal performance with measured dramatic cadence.',
      analysisSummary: 'Dramatic performance profile.',
    });
  }
});

// 2. Analyze Emotion
app.post('/api/gemini/analyze-emotion', async (req, res) => {
  try {
    const { text, apiKey } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text is required for emotion analysis.' });
    }

    const ai = getGeminiClient(apiKey);
    const prompt = `Analyze emotion. Return JSON {"emotion":"string","style":"natural"|"dramatic"|"calm"|"intense"|"cinematic"}. Text: "${text}"`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
    });

    const result = JSON.parse(response.text || '{}');
    return res.json({
      emotion: result.emotion || 'Natural',
      style: result.style || 'natural',
    });
  } catch (error: any) {
    console.error('Server analyze-emotion error:', error);
    return res.json({
      emotion: 'Cinematic',
      style: 'cinematic',
    });
  }
});

// Strip WAV RIFF container header if returned by Gemini 3.8 unary endpoints, returning clean 16-bit aligned PCM
const extractRawPcmFromAudioBuffer = (rawBuffer: Buffer): Buffer => {
  if (!rawBuffer || rawBuffer.length === 0) return Buffer.alloc(0);
  let pcm = rawBuffer;
  if (rawBuffer.length > 44 && rawBuffer.subarray(0, 4).toString('ascii') === 'RIFF' && rawBuffer.subarray(8, 12).toString('ascii') === 'WAVE') {
    let offset = 12;
    let dataStart = 44;
    let dataSize = rawBuffer.length - 44;
    while (offset + 8 <= rawBuffer.length) {
      const chunkId = rawBuffer.subarray(offset, offset + 4).toString('ascii');
      const chunkSize = rawBuffer.readUInt32LE(offset + 4);
      if (chunkId === 'data') {
        dataStart = offset + 8;
        dataSize = Math.min(chunkSize, rawBuffer.length - dataStart);
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    pcm = rawBuffer.subarray(dataStart, dataStart + dataSize);
  }
  const evenLen = pcm.length - (pcm.length % 2);
  return Buffer.from(pcm.subarray(0, evenLen));
};

interface InteractionTtsInputItem {
  type: 'text';
  text: string;
  annotations?: Array<{
    type: 'speech_metadata';
    speaker?: string;
    style?: string;
  }>;
}

interface InteractionSpeechConfigItem {
  voice: string;
  speaker?: string;
  language?: string;
}

const cleanStyleMetadata = (rawStyle: string, maxLen: number = 480): string => {
  return rawStyle
    .replace(/#+\s*/g, '')
    .replace(/Say the following transcript verbatim:?/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
};

// STRICT ISOLATION DIRECTIVE: Uses v1beta Interactions API with speech_metadata annotations
// so transcript text is spoken 100% verbatim and directions are NEVER spoken aloud ("DO NOT speak this direction").
const callInteractionsTts = async ({
  apiKey,
  candidateModels,
  inputItems,
  speechConfig,
  timeoutMs = 45000,
  signal,
}: {
  apiKey: string;
  candidateModels: string[];
  inputItems: InteractionTtsInputItem[];
  speechConfig: InteractionSpeechConfigItem[];
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<{ pcmBuffer: Buffer; tokens: number; cost: number; modelUsed: string }> => {
  let lastModelError: any = null;
  const approxTextLen = inputItems.reduce((acc, item) => acc + item.text.length, 0);

  for (const model of candidateModels) {
    if (signal?.aborted) {
      throw new Error('CLIENT_ABORTED');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error(`Gemini TTS request timed out after ${timeoutMs}ms`)), timeoutMs);
    const onParentAbort = () => controller.abort(new Error('CLIENT_ABORTED'));
    signal?.addEventListener('abort', onParentAbort, { once: true });

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/interactions?key=${encodeURIComponent(apiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'aistudio-build',
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          input: inputItems,
          response_modalities: ['audio'],
          generation_config: {
            speech_config: speechConfig,
          },
          response_format: {
            type: 'audio',
            mime_type: 'audio/l16',
          },
          store: false,
        }),
      });

      const json: any = await resp.json().catch(() => ({}));
      if (!resp.ok || json.error) {
        const errMsg = json.error?.message || `HTTP ${resp.status}: Gemini Interactions TTS failed`;
        const err: any = new Error(errMsg);
        err.status = resp.status;
        throw err;
      }

      const contentItems = [
        ...(Array.isArray(json.outputs) ? json.outputs : []),
        ...(Array.isArray(json.steps) ? json.steps.flatMap((s: any) => (Array.isArray(s?.content) ? s.content : [])) : []),
      ];
      const audioItem = contentItems.find((c: any) => c?.type === 'audio' && c?.data);
      if (!audioItem?.data) {
        throw new Error(`No audio returned from model ${model}`);
      }

      const pcmBuffer = extractRawPcmFromAudioBuffer(Buffer.from(audioItem.data, 'base64'));
      const usage = json.usage || {};
      const promptTokens =
        typeof usage.total_input_tokens === 'number'
          ? usage.total_input_tokens
          : Math.ceil(approxTextLen / 3);
      const audioOutputDetails = Array.isArray(usage.output_tokens_by_modality)
        ? usage.output_tokens_by_modality.find((m: any) => m?.modality === 'audio')?.tokens
        : undefined;
      const candidatesTokens =
        typeof audioOutputDetails === 'number'
          ? audioOutputDetails
          : typeof usage.total_output_tokens === 'number'
          ? usage.total_output_tokens
          : 0;
      const tokens =
        typeof usage.total_tokens === 'number' ? usage.total_tokens : promptTokens + candidatesTokens;

      const isPro = model.includes('pro');
      const inputRate = isPro ? 1.25 : model.includes('3.8-flash-tts') ? 0.15 : 0.075;
      // Google Cloud Gemini TTS Audio Output Tokens are billed at $20.00 / 1M tokens ($40.00 for Pro)
      const audioRate = isPro ? 40.0 : 20.0;
      const cost = Number(
        (((promptTokens / 1_000_000) * inputRate) + ((candidatesTokens / 1_000_000) * audioRate)).toFixed(6)
      );

      return { pcmBuffer, tokens, cost, modelUsed: model };
    } catch (err: any) {
      if (signal?.aborted || err?.message === 'CLIENT_ABORTED') {
        throw new Error('CLIENT_ABORTED');
      }
      lastModelError = err;
      const msg = String(err?.message || err);
      const isQuotaOrAuth =
        err?.status === 429 ||
        err?.status === 401 ||
        err?.status === 403 ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('spending cap') ||
        msg.includes('API key not valid');
      console.warn(`[Model ${model} TTS attempt ${isQuotaOrAuth ? 'quota/auth' : 'failed'}]:`, msg);
      if (isQuotaOrAuth) {
        break; // Fail fast into fallback instead of waiting on another model
      }
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onParentAbort);
    }
  }

  throw lastModelError || new Error('All candidate models failed to generate speech.');
};

// Helper for generating speech for a single text chunk or tagged multi-segment take
const generateChunkSpeech = async (
  apiKey: string,
  inputItems: InteractionTtsInputItem[],
  chosenVoice: string,
  candidateModels: string[],
  signal?: AbortSignal,
  languageCode?: string
): Promise<{ pcmBuffer: Buffer; tokens: number; cost: number; modelUsed: string }> => {
  const normVoice = normalizeVoiceName(chosenVoice);
  return callInteractionsTts({
    apiKey,
    candidateModels,
    inputItems,
    speechConfig: [{ voice: normVoice, ...(languageCode ? { language: languageCode } : {}) }],
    timeoutMs: 45000,
    signal,
  });
};

// 3. Generate Speech via Gemini 3.8 Flash-Lite / Flash TTS (with long-text chunking, tag parsing, and studio fallback)
app.post(['/api/gemini/generate-speech', '/api/gemini/generate-audio'], async (req, res) => {
  const {
    text,
    voiceName,
    styleInstruction,
    apiKey,
    voiceSettings,
    emotionSettings,
    model,
  } = req.body;

  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: 'Text is required for speech generation.' });
  }

  const chosenVoice = voiceName || 'Puck';

  // Clean empty bracket artifacts and parse inline quick vocal tags
  const sanitizedText = text.replace(/\[\s*\]/g, '');
  const { cleanedText } = parseScriptTags(sanitizedText);
  const hasArabic = /[\u0600-\u06FF\u0750-\u077F]/.test(cleanedText);
  const speechLanguage = hasArabic ? 'ar' : undefined;

  // Detect Movie Trailer / Cinematic Deep Profile
  const isTrailer = chosenVoice === 'Algenib' || 
                    chosenVoice === 'Charon' || 
                    (voiceSettings?.tone === 'deep') || 
                    (typeof voiceSettings?.pitch === 'number' && voiceSettings.pitch <= -3) ||
                    (styleInstruction && (styleInstruction.toLowerCase().includes('trailer') || styleInstruction.includes('سينمائي')));

  // 1. Concise vocal direction for speech_metadata (never placed inside spoken transcript)
  const baseDirections: string[] = [];
  if (hasArabic) {
    baseDirections.push('Spoken strictly in fluent, natural Arabic with authentic Arabic diction');
  }
  if (styleInstruction && styleInstruction.trim()) {
    baseDirections.push(cleanStyleMetadata(styleInstruction, 420));
  } else {
    baseDirections.push('Natural warm expressive narrator with clear diction and organic pauses');
  }
  if (isTrailer) {
    baseDirections.push('Engaging cinematic gravitas and authentic human presence without sluggish dragging');
  }

  // 2. Clear, unambiguous descriptive pacing and delivery tags
  const spd = typeof voiceSettings?.speed === 'number' ? voiceSettings.speed : 1.0;
  let paceDescription = 'Normal natural conversational tempo';
  if (spd <= 0.65) {
    paceDescription = 'Extremely slow, measured, deliberate tempo with dramatic pauses';
  } else if (spd <= 0.85) {
    paceDescription = 'Slow deliberate pacing with clear pauses';
  } else if (spd <= 0.95) {
    paceDescription = 'Slightly slow, measured pacing';
  } else if (spd <= 1.05) {
    paceDescription = 'Normal natural conversational tempo';
  } else if (spd <= 1.25) {
    paceDescription = 'Brisk, energetic cadence';
  } else {
    paceDescription = 'Very fast, high-energy delivery';
  }

  // Voice Gender & Timbre Protection: Never force female/light voices into artificial deep vocoder fry
  const femaleVoices = [
    'achernar', 'aoede', 'autonoe', 'callirrhoe', 'despina', 'erinome', 
    'gacrux', 'kore', 'laomedeia', 'leda', 'pulcherrima', 'sulafat', 
    'vindemiatrix', 'zephyr'
  ];
  const isFemale = femaleVoices.includes(chosenVoice.toLowerCase());

  let effectiveTone = voiceSettings?.tone || 'warm';
  if (isFemale && (effectiveTone === 'deep' || effectiveTone === 'gravelly')) {
    effectiveTone = 'warm';
  }

  const leanBaseTags: string[] = [];
  leanBaseTags.push(`Pacing: ${paceDescription}`);
  if (effectiveTone) leanBaseTags.push(`Tone: ${effectiveTone}`);
  if (voiceSettings?.style) leanBaseTags.push(`Style: ${voiceSettings.style}`);
  if (voiceSettings?.intensity) leanBaseTags.push(`Intensity: ${voiceSettings.intensity}%`);
  if (emotionSettings?.emotionalStyle) leanBaseTags.push(`Emotion: ${emotionSettings.emotionalStyle}`);
  if (emotionSettings?.manualEmotion) leanBaseTags.push(`Feeling: ${emotionSettings.manualEmotion}`);

  const baseStyleSummary = cleanStyleMetadata([...baseDirections, ...leanBaseTags].join('; '), 580);

  // Keep scripts <= 1500 chars as a single continuous take via Interactions speech_metadata turns
  // so every vocal tag guides its exact phrase without duplicating or reading instructions aloud.
  const taggedSegments = splitTextByVocalTags(sanitizedText).filter((seg) => seg.text.trim().length > 0);
  const workItems: Array<{ inputItems: InteractionTtsInputItem[]; pauseAfterMs: number }> = [];

  if (cleanedText.length <= 1500) {
    if (taggedSegments.length > 0) {
      const inputItems: InteractionTtsInputItem[] = taggedSegments.map((seg, idx) => {
        const hasNext = idx < taggedSegments.length - 1;
        const pauseTag = seg.pauseAfterMs >= 1400
          ? ' <short pause> <short pause>'
          : seg.pauseAfterMs > 0
          ? ' <short pause>'
          : '';
        const textPart = `${seg.text.trim()}${pauseTag}${hasNext ? ' ' : ''}`;
        const segStyle = cleanStyleMetadata([baseStyleSummary, seg.cue].filter(Boolean).join('; '), 480);
        return {
          type: 'text',
          text: textPart,
          annotations: [{ type: 'speech_metadata', style: segStyle }],
        };
      });
      workItems.push({ inputItems, pauseAfterMs: 0 });
    } else {
      workItems.push({
        inputItems: [
          {
            type: 'text',
            text: cleanedText,
            annotations: [{ type: 'speech_metadata', style: baseStyleSummary }],
          },
        ],
        pauseAfterMs: 0,
      });
    }
  } else if (taggedSegments.length > 1 || (taggedSegments.length === 1 && (taggedSegments[0].cue || taggedSegments[0].pauseAfterMs > 0))) {
    for (const seg of taggedSegments) {
      const subChunks = splitScriptIntoChunks(seg.text, 700);
      subChunks.forEach((sub, idx) => {
        const segStyle = cleanStyleMetadata([baseStyleSummary, seg.cue].filter(Boolean).join('; '), 480);
        workItems.push({
          inputItems: [
            {
              type: 'text',
              text: sub,
              annotations: [{ type: 'speech_metadata', style: segStyle }],
            },
          ],
          pauseAfterMs: idx === subChunks.length - 1 ? seg.pauseAfterMs : 0,
        });
      });
    }
  } else {
    const chunks = splitScriptIntoChunks(cleanedText, 1200);
    for (const ch of chunks) {
      workItems.push({
        inputItems: [
          {
            type: 'text',
            text: ch,
            annotations: [{ type: 'speech_metadata', style: baseStyleSummary }],
          },
        ],
        pauseAfterMs: 0,
      });
    }
  }

  const validModels = [
    'gemini-3.8-flash-lite-tts',
    'gemini-3.8-flash-tts',
  ];
  const preferredModel = (model && typeof model === 'string' && validModels.includes(model.trim()))
    ? model.trim()
    : 'gemini-3.8-flash-lite-tts';

  // Strict 3.8 TTS Hierarchy: NEVER silently fallback to deprecated Gemini 2.5 TTS models
  const candidateModels = [
    preferredModel,
    'gemini-3.8-flash-lite-tts',
    'gemini-3.8-flash-tts',
  ].filter((v, i, a) => a.indexOf(v) === i);

  const reqAbortController = new AbortController();
  let isAborted = false;
  res.on('close', () => {
    if (!res.writableFinished) {
      isAborted = true;
      reqAbortController.abort();
    }
  });

  const pcmBuffers: (Buffer | null)[] = new Array(workItems.length).fill(null);
  let totalTokens = 0;
  let totalCostUSD = 0;
  let modelUsed = preferredModel;
  let hasFailed = false;
  let lastError: any = null;

  try {
    const resolvedKey = getResolvedApiKey(apiKey);

    // Parallel segment processing with concurrency of 4 for fast multi-chunk throughput
    const BATCH_SIZE = 4;
    for (let i = 0; i < workItems.length; i += BATCH_SIZE) {
      if (isAborted) {
        throw new Error('CLIENT_ABORTED');
      }
      const batchIndices: number[] = [];
      for (let j = i; j < Math.min(i + BATCH_SIZE, workItems.length); j++) {
        batchIndices.push(j);
      }

      const results = await Promise.all(
        batchIndices.map((idx) =>
          generateChunkSpeech(
            resolvedKey,
            workItems[idx].inputItems,
            chosenVoice,
            candidateModels,
            reqAbortController.signal,
            speechLanguage
          )
        )
      );

      for (let k = 0; k < batchIndices.length; k++) {
        const idx = batchIndices[k];
        const res = results[k];
        const pauseMs = workItems[idx].pauseAfterMs;
        if (pauseMs > 0) {
          // 24kHz * 16-bit mono = 48 bytes per millisecond (aligned to 2 bytes)
          const silenceBytes = Math.round((24000 * 2 * pauseMs) / 1000) & ~1;
          pcmBuffers[idx] = Buffer.concat([res.pcmBuffer, Buffer.alloc(silenceBytes)]);
        } else {
          pcmBuffers[idx] = res.pcmBuffer;
        }
        totalTokens += res.tokens;
        totalCostUSD += res.cost;
        if (res.modelUsed) modelUsed = res.modelUsed;
      }
    }
  } catch (err: any) {
    if (isAborted || err?.message === 'CLIENT_ABORTED') {
      console.log('[TTS Aborted] User cancelled voice generation request.');
      return;
    }
    hasFailed = true;
    lastError = err;
    console.warn('[Gemini TTS Notice]:', err?.message || err);
  }

  // If Gemini succeeded across all chunks, stitch PCM chunks with seamless de-clicking
  const validPcmBuffers = pcmBuffers.filter((b): b is Buffer => b !== null);
  if (!hasFailed && validPcmBuffers.length === workItems.length) {
    let finalBuffer = stitchPcmChunksWithCrossfade(validPcmBuffers, 24000, 70);

    // Apply acoustic processing only if user explicitly altered pitch or speed
    finalBuffer = await applyAudioAcousticProcessing(finalBuffer, spd, voiceSettings?.pitch || 0, isTrailer);

    const durationSeconds = (finalBuffer.length / 2) / 24000.0;
    return res.json({
      audioData: finalBuffer.toString('base64'),
      durationSeconds: Number(durationSeconds.toFixed(2)),
      tokensUsed: totalTokens,
      costUSD: Number(totalCostUSD.toFixed(6)),
      modelUsed,
      fallback: false,
    });
  }

  // Resilient Fallback: If Gemini quota/spend cap is hit, generate studio-grade 24kHz Linear PCM
  console.log('[TTS Fallback] Activating Studio 24kHz PCM Fallback due to:', lastError?.message || 'Gemini unavailable');
  try {
    const fallbackResult = await runFallbackTTS(
      cleanedText,
      chosenVoice,
      spd,
      voiceSettings?.pitch || 0
    );
    let fallbackBuffer = Buffer.from(fallbackResult.audioData, 'base64');
    fallbackBuffer = cleanAndSmoothPcmBuffer(fallbackBuffer, 24000);

    const durationSeconds = (fallbackBuffer.length / 2) / 24000.0;
    return res.json({
      audioData: fallbackBuffer.toString('base64'),
      durationSeconds: Number(durationSeconds.toFixed(2)),
      tokensUsed: 0,
      costUSD: 0,
      fallback: true,
      notice: 'Switched to Studio 24kHz Fallback (No API cost) due to project spending cap.',
    });
  } catch (fallbackErr: any) {
    console.error('[TTS Fallback Failed]:', fallbackErr);
    return res.status(500).json({
      error: `Speech generation failed: ${lastError?.message || fallbackErr?.message}`,
    });
  }
});

// 4. Convert PCM/WAV to High Quality MP3 (192kbps)
app.post('/api/gemini/to-mp3', async (req, res) => {
  try {
    const { audioBase64, sampleRate } = req.body;
    if (!audioBase64) {
      return res.status(400).json({ error: 'audioBase64 is required.' });
    }
    const mp3Base64 = await convertPcmToMp3(audioBase64, sampleRate || 24000);
    return res.json({ success: true, mp3Data: mp3Base64 });
  } catch (error: any) {
    console.error('MP3 conversion error:', error);
    return res.status(500).json({ error: error.message || 'Failed to convert to MP3.' });
  }
});

// 4.1. Generate Multi-Speaker Continuous Podcast / Dialogue Audio
app.post('/api/gemini/generate-multispeaker', async (req, res) => {
  try {
    const {
      dialogueText,
      speakers,
      overallStyle,
      speed = 1.0,
      pitch = 0,
      isTrailer = false,
      apiKey,
    } = req.body;

    if (!dialogueText || typeof dialogueText !== 'string') {
      return res.status(400).json({ error: 'dialogueText is required.' });
    }
    if (!Array.isArray(speakers) || speakers.length < 2) {
      return res.status(400).json({ error: 'At least 2 speakers are required for multi-speaker.' });
    }

    const activeKey = getResolvedApiKey(apiKey);

    // Initial speaker setup from request
    const spk1 = speakers[0];
    const spk2 = speakers[1];

    // Split dialogue into lines
    const rawLines = dialogueText.split(/\r?\n/).map((l: string) => l.trim()).filter(Boolean);

    // Scan lines to detect actual speaker prefixes used in the script
    const detectedPrefixes: string[] = [];
    for (const rawLine of rawLines) {
      const pMatch = rawLine.match(/^(\*{0,2}\[?[\p{L}\p{N}_\s]{1,30}\]?\*{0,2})\s*[:：\-—]\s*(.*)$/u);
      if (pMatch) {
        const pName = pMatch[1].replace(/[*\[\]]/g, '').trim();
        if (pName && !detectedPrefixes.includes(pName)) {
          detectedPrefixes.push(pName);
        }
      }
    }

    // Determine effective speaker names matching the actual dialogue prefixes
    let effectiveSpk1Name = spk1.name;
    let effectiveSpk2Name = spk2.name;

    if (detectedPrefixes.length >= 2) {
      // Find if spk1 or spk2 matches
      const match1 = detectedPrefixes.find(p => p.toLowerCase() === spk1.name.toLowerCase() || p.includes(spk1.name));
      if (match1) {
        effectiveSpk1Name = match1;
        const remaining = detectedPrefixes.filter(p => p !== match1);
        effectiveSpk2Name = remaining[0];
      } else {
        effectiveSpk1Name = detectedPrefixes[0];
        effectiveSpk2Name = detectedPrefixes[1];
      }
    } else if (detectedPrefixes.length === 1) {
      if (detectedPrefixes[0].toLowerCase() === spk2.name.toLowerCase()) {
        effectiveSpk2Name = detectedPrefixes[0];
      } else {
        effectiveSpk1Name = detectedPrefixes[0];
      }
    }

    // Build speaker voice configs using effective names for Interactions speech_config
    const speechConfig: InteractionSpeechConfigItem[] = [
      {
        speaker: effectiveSpk1Name,
        voice: normalizeVoiceName(spk1.voice),
      },
      {
        speaker: effectiveSpk2Name,
        voice: normalizeVoiceName(spk2.voice),
      },
    ];

    // Parse dialogue into alternating turns with speech_metadata annotations
    const inputItems: InteractionTtsInputItem[] = [];

    for (let i = 0; i < rawLines.length; i++) {
      let line = rawLines[i];
      let matchedSpeaker: string = (i % 2 === 0) ? effectiveSpk1Name : effectiveSpk2Name;
      let matchedPersonality: string | undefined = (i % 2 === 0) ? spk1.personality : spk2.personality;

      // Extract and strip ANY speaker prefix at start of line
      const prefixMatch = line.match(/^(\*{0,2}\[?[\p{L}\p{N}_\s]{1,30}\]?\*{0,2})\s*[:：\-—]\s*(.*)$/u);
      if (prefixMatch) {
        const foundPrefix = prefixMatch[1].replace(/[*\[\]]/g, '').trim();
        line = prefixMatch[2].trim(); // STRICTLY STRIP THE SPEAKER PREFIX

        if (foundPrefix.toLowerCase() === effectiveSpk1Name.toLowerCase() || 
            foundPrefix.toLowerCase() === spk1.name.toLowerCase() ||
            /^(speaker\s*1|متحدث\s*1|شخصية\s*1)$/i.test(foundPrefix)) {
          matchedSpeaker = effectiveSpk1Name;
          matchedPersonality = spk1.personality;
        } else if (foundPrefix.toLowerCase() === effectiveSpk2Name.toLowerCase() || 
                   foundPrefix.toLowerCase() === spk2.name.toLowerCase() ||
                   /^(speaker\s*2|متحدث\s*2|شخصية\s*2)$/i.test(foundPrefix)) {
          matchedSpeaker = effectiveSpk2Name;
          matchedPersonality = spk2.personality;
        }
      }

      // Safeguard: In case any lingering speaker name or colon prefix remains, strip it!
      line = line.replace(/^[\p{L}\p{N}_\s]{1,25}\s*[:：]\s*/u, '').trim();

      // Process vocal delivery tags per segment so each tag applies strictly to its own phrase
      const lineSegments = splitTextByVocalTags(line);

      for (const seg of lineSegments) {
        const pureText = seg.text.replace(/^["'«“]|["'»”]$/g, '').trim();
        if (!pureText) continue;

        const textWithPause = seg.pauseAfterMs >= 1400
          ? `${pureText} <short pause> <short pause>`
          : seg.pauseAfterMs > 0
          ? `${pureText} <short pause>`
          : pureText;

        const combinedStyles = cleanStyleMetadata(
          [matchedPersonality, seg.cue, overallStyle].filter(Boolean).join('; '),
          360
        );

        inputItems.push({
          type: 'text',
          text: textWithPause,
          annotations: [
            {
              type: 'speech_metadata',
              speaker: matchedSpeaker,
              ...(combinedStyles ? { style: combinedStyles } : {}),
            },
          ],
        });
      }
    }

    if (inputItems.length === 0) {
      inputItems.push({
        type: 'text',
        text: dialogueText,
        annotations: [{ type: 'speech_metadata', speaker: effectiveSpk1Name }],
      });
    }

    const candidateModels = [
      (req.body.model && typeof req.body.model === 'string' && req.body.model.trim()) || 'gemini-3.8-flash-lite-tts',
      'gemini-3.8-flash-lite-tts',
      'gemini-3.8-flash-tts',
    ].filter((v, i, a) => a.indexOf(v) === i);

    const reqAbortController = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) {
        reqAbortController.abort();
      }
    });

    const ttsRes = await callInteractionsTts({
      apiKey: activeKey,
      candidateModels,
      inputItems,
      speechConfig,
      timeoutMs: 60000,
      signal: reqAbortController.signal,
    });

    let pcmBuffer = ttsRes.pcmBuffer;
    pcmBuffer = await applyAudioAcousticProcessing(pcmBuffer, speed, pitch, isTrailer);
    pcmBuffer = cleanAndSmoothPcmBuffer(pcmBuffer, 24000);

    const durationSeconds = Number(((pcmBuffer.length / 2) / 24000.0).toFixed(2));

    return res.json({
      audioData: pcmBuffer.toString('base64'),
      durationSeconds,
      tokensUsed: ttsRes.tokens,
      costUSD: ttsRes.cost,
      modelUsed: ttsRes.modelUsed,
      fallback: false,
    });
  } catch (error: any) {
    if (error?.message === 'CLIENT_ABORTED' || res.writableEnded || res.destroyed) {
      console.log('[MultiSpeaker Aborted] Client cancelled request.');
      return;
    }
    console.error('Multi-speaker generation error:', error);
    return res.status(500).json({ error: error.message || 'Multi-speaker generation failed.' });
  }
});

// Shared creative originality rules to prevent generic / overused VO tropes
const ANTI_CLICHE_RULES = `
ANTI-CLICHÉ & ORIGINALITY RULES (MANDATORY):
- STRICTLY FORBIDDEN overused openings & phrases:
  Arabic: "في عالم يتسارع فيه الزمن", "حين تسكن المدينة", "ليس مجرد ... بل ...", "رحلة عبر الزمن", "كل لحظة تروي حكاية", "تخيل معي", "في قلب الظلام", "على مر العصور", "سر النجاح", "بداية جديدة", "افتح أبواب المستقبل", "أكثر من مجرد", "تجربة استثنائية", "فخامة لا تضاهى", "عالم من الخيال", "لا حدود للإبداع".
  English: "In a world where", "It's not just X, it's Y", "Embark on a journey", "Timeless elegance", "Unleash your potential", "Every moment tells a story", "Step into the future", "Redefining luxury", "Beyond imagination".
- Never reuse tired AI metaphors (shadow/light clichés, "magic is born", "whisper of fate", generic "unlock the power").
- Ground each script in a SPECIFIC, fresh, unexpected angle: concrete sensory detail, real human tension, surprising contrast, sharp observation, or an unconventional hook that sounds written by an award-winning human copywriter.`;

// 4.2. Generate Engaging Dialogue Script via Gemini Text
app.post('/api/gemini/generate-dialogue', async (req, res) => {
  try {
    const { topic, style, speaker1Name, speaker2Name, count = 1, apiKey } = req.body;
    const safeCount = Math.max(1, Math.min(5, Math.floor(Number(count) || 1)));
    const ai = getGeminiClient(apiKey);
    const s1 = speaker1Name || 'سارة';
    const s2 = speaker2Name || 'طارق';
    const topicText = topic || 'مستقبل الذكاء الاصطناعي والإبداع';

    const baseRules = `Write a captivating, fresh, human-sounding dialogue in Arabic (or English if the topic is English) between two characters: "${s1}" and "${s2}".
Topic, Recommendations & User Notes (READ EVERY LINE CAREFULLY — treat any notes, constraints, dialect, tone, target audience, duration, mandatory words, or forbidden phrases as strict requirements):
"""
${topicText}
"""
Style format: "${style || 'podcast'}" (e.g. podcast banter, cinematic trailer, intense debate, comedy show, documentary inquiry).
Length: 6 to 10 alternating lines total per dialogue.
IMPORTANT RULES:
1. Format each line with the exact speaker name followed by a colon, e.g.:
${s1}: [نص الحوار مباشرة]
${s2}: [نص الرد مباشرة]
2. The dialogue spoken text must begin immediately with the sentence without repeating the speaker name as an internal label.
3. You may optionally include subtle natural vocal tags glued directly to the next word (NO space after closing bracket), like [بحماس]كلمة، [بهدوء]كلمة، [وقفة]كلمة، [بهمس]كلمة.
4. Give the two speakers genuinely different viewpoints, rhythm, and personality — natural phrasing, zero stiff textbook tone.
${ANTI_CLICHE_RULES}`;

    if (safeCount === 1) {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: `You are an elite scriptwriter for podcasts, cinematic trailers, and debates.\n${baseRules}\nOutput ONLY the dialogue lines.`,
        config: {
          temperature: 1.05,
          thinkingConfig: { thinkingBudget: 0 },
        },
      });
      const dialogue = response.text?.trim().replace(/^```[\w-]*\n?|```$/g, '').trim() || '';
      return res.json({ dialogue, dialogues: dialogue ? [dialogue] : [] });
    }

    const multiPrompt = `You are an elite scriptwriter for podcasts, cinematic trailers, and debates.
${baseRules}

Generate EXACTLY ${safeCount} COMPLETELY DIFFERENT dialogues on the same topic. Each dialogue MUST take a distinct creative angle, hook, conflict, or tone (e.g. witty banter, sharp counter-intuitive debate, intimate storytelling, fast-paced investigative inquiry, unexpected analogy).
Return ONLY a valid JSON array of ${safeCount} strings (no markdown fences, no extra text). Each string is one full dialogue with "\\n" between lines.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: multiPrompt,
      config: {
        temperature: 1.05,
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    let dialogues: string[] = [];
    try {
      const parsed = JSON.parse(response.text?.trim() || '[]');
      if (Array.isArray(parsed)) {
        dialogues = parsed.map((d) => String(d || '').trim()).filter(Boolean).slice(0, safeCount);
      }
    } catch {
      const fallback = response.text?.trim() || '';
      if (fallback) dialogues = [fallback];
    }

    if (dialogues.length === 0) {
      throw new Error('لم يرد النموذج بحوارات صالحة.');
    }

    return res.json({ dialogue: dialogues[0], dialogues });
  } catch (error: any) {
    console.error('Dialogue generation error:', error);
    return res.status(500).json({ error: error.message || 'Failed to generate dialogue.' });
  }
});

// 4.2b. AI Director: Generate N Directorial Proposals (default 1, max 5)
app.post('/api/gemini/generate-director-proposals', async (req, res) => {
  try {
    const { idea, count = 1, apiKey } = req.body;
    if (!idea || typeof idea !== 'string' || !idea.trim()) {
      return res.status(400).json({ error: 'Director idea is required.' });
    }
    const safeCount = Math.max(1, Math.min(5, Math.floor(Number(count) || 1)));
    const ai = getGeminiClient(apiKey);
    const prompt = `You are a world-class Cinema, Commercial, and Documentary Voice-Over Director.
The user wrote this directing idea, recommendations, and notes (READ EVERY LINE CAREFULLY — honor every tone, dialect, constraint, or reference mentioned):
"""
${idea.trim()}
"""

Generate EXACTLY ${safeCount} distinct, ORIGINAL, professional directorial proposal${safeCount > 1 ? 's' : ''} inspired by world-class directors (cinema, ads, documentaries, etc.) tailored to this idea.
Return ONLY a valid JSON array of ${safeCount} object${safeCount > 1 ? 's' : ''} (no markdown fences, no extra text) with these exact keys:
- "title": short Arabic title for the proposal (e.g. "أسلوب وثائقي فخم — نبرة عميقة")
- "characterName": Arabic character/narrator name
- "voice": one lowercase voice name from ["charon", "algieba", "algenib", "fenrir", "puck", "leda", "sulafat", "kore", "zephyr", "aoede"]
- "sceneTitle": Arabic scene title
- "sceneDescription": vivid Arabic Scene description (المكان والأجواء)
- "vocalSmile": boolean
- "chestResonance": boolean
- "style": Arabic Director's Notes (أسلوب الأداء وتوجيهات المخرج)
- "dynamics": Arabic Dynamics (الديناميكية الصوتية)
- "pace": Arabic Cadence / Pace (الإيقاع والسرعة)
- "accent": Arabic Accent / Dialect (اللهجة ومخارج الحروف)
- "transcript": short, compelling, ORIGINAL Arabic voice-over script (2-4 lines) matching this direction — NO clichés or overused AI intros.
${ANTI_CLICHE_RULES}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        temperature: 1.05,
        responseMimeType: 'application/json',
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
    });

    const raw = response.text?.trim() || '[]';
    const proposals = JSON.parse(raw);
    return res.json({ proposals: Array.isArray(proposals) ? proposals.slice(0, 3) : [] });
  } catch (error: any) {
    console.error('Director proposals generation error:', error);
    return res.status(500).json({ error: error.message || 'Failed to generate director proposals.' });
  }
});

// 4.3. Accurate Arabic Diacritization (Tashkeel)
app.post('/api/gemini/tashkeel', async (req, res) => {
  try {
    const { text, apiKey } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text is required.' });
    }
    const ai = getGeminiClient(apiKey);
    const prompt = `You are a master Arabic linguistic expert and vocal coach for high-end cinematic voiceover and broadcast.
Add precise, accurate Arabic diacritics (تشكيل كامل ودقيق) to the following text so that a text-to-speech engine pronounces every word, case ending (إعراب), and nunation with absolute perfection.
CRITICAL RULES:
1. Do NOT alter or add words. Output ONLY the diacritized Arabic text, with no preamble, explanations, or quotes.
2. PRESERVE any bracketed tags (e.g. [وقفة: ثانية], [بحماس], [المقدم: سعد]) EXACTLY as they are; do NOT diacritize inside square brackets.

Text to diacritize:
${text}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
    });

    const diacritized = response.text?.trim().replace(/^["']|["']$/g, '') || text;
    return res.json({ diacritized });
  } catch (error: any) {
    console.error('Tashkeel error:', error);
    return res.status(500).json({ error: error.message || 'Tashkeel failed.' });
  }
});

// 4.4. Auto-Tag Script with Delivery & Pause Tags
app.post('/api/gemini/auto-tag', async (req, res) => {
  try {
    const { text, apiKey } = req.body;
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Text is required.' });
    }
    const ai = getGeminiClient(apiKey);
    const prompt = `You are a master Arabic cinematic voice-over director.
Analyze the following Arabic script's emotion, pacing, dramatic beats, and transitions, then insert appropriate Arabic speech delivery and pause tags directly into the text.

AVAILABLE TAGS (prefer these exact tags):
- Delivery/Emotion tags: [بهدوء], [بحماس], [بغموض وتشويق], [بجدية ورصانة], [بهمس], [توكيد قوي], [نبرة ختامية], [ضحكة خفيفة]
- Pause tags: [وقفة: نصف ثانية], [وقفة: ثانية]

CRITICAL RULES:
1. Preserve 100% of the original words and punctuation verbatim — NEVER delete, rephrase, or add spoken words.
2. Attach every delivery tag directly to the word that follows it with NO space after the closing bracket (e.g., [بهدوء]هل زرت).
3. Place pause tags [وقفة: نصف ثانية] or [وقفة: ثانية] naturally at dramatic beats or sentence breaks where a breath/pause improves delivery.
4. Do NOT over-tag every single word; place tags thoughtfully at key emotional shifts, openings, emphasis points, and endings.
5. If the text already has some tags, refine or keep them cleanly without duplicating tags on the same word.
6. Output ONLY the tagged Arabic text, with no preamble, markdown, explanations, or quotes.

TEXT:
${text}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
    });

    const taggedText = response.text?.trim().replace(/^["']|["']$/g, '') || text;
    return res.json({ text: taggedText });
  } catch (error: any) {
    console.error('Auto-Tag error:', error);
    return res.status(500).json({ error: error.message || 'Auto-Tag failed.' });
  }
});

// 4.5. Auto-Improve System Instructions for Custom Voice Styles
app.post('/api/gemini/auto-instructions', async (req, res) => {
  try {
    const { rawInstructions = '', voiceName = 'Puck', sampleScript = '', apiKey } = req.body;
    const rawTrimmed = typeof rawInstructions === 'string' ? rawInstructions.trim() : '';
    const scriptTrimmed = typeof sampleScript === 'string' ? sampleScript.trim() : '';
    const isDefaultPlaceholder = rawTrimmed === 'Configure your own custom introducer.';

    const effectiveIntent = isDefaultPlaceholder ? '' : rawTrimmed;
    if (!effectiveIntent && !scriptTrimmed) {
      return res.status(400).json({
        error: 'يرجى كتابة وصف أو فكرة توجيهات الأداء في المربع أولاً (أو كتابة نص في المحرر الرئيسي) ليتمكن النظام من تحسينها.',
      });
    }

    const ai = getGeminiClient(apiKey);
    const hasArabic = /[\u0600-\u06FF]/.test(effectiveIntent + ' ' + scriptTrimmed);

    const prompt = `You are a world-class Voice-Over Director & Prompt Architect for Synergy Cinema Voice-Over Studio (powered by Gemini 3.8 TTS).
The user is configuring a custom voice style in the "System Instructions" editor and wrote rough ideas or notes about how they want the voice to sound.
Your mission is to analyze the user's intent and rewrite/upgrade it into crisp, professional, studio-grade System Instructions tailored to work seamlessly with Synergy's speech_metadata TTS pipeline.

CONTEXT:
- Selected Voice Persona: ${voiceName}
- User's Raw Input / Desired Style: ${effectiveIntent || '(Not specified — infer ideal direction from the voice persona and sample script below)'}
- Current Script in Main Editor (for context only, do NOT copy it into output): ${scriptTrimmed ? scriptTrimmed.slice(0, 400) : '(None)'}

STRICT REQUIREMENTS:
1. Language of Output: ${hasArabic ? 'Write the System Instructions in clear, expressive, professional Arabic (matching Synergy Studio style).' : 'Write the System Instructions in clear, concise professional English.'}
2. Format cleanly and concisely (around 220–450 characters total so it stays focused and works cleanly as speech_metadata without truncation):
   - Line 1: Title header starting with "# الأداء الصوتي: [عنوان احترافي موجز]" (or "# AUDIO PROFILE: [Concise Title]" if English).
   - 1–2 concise sentences summarizing the overall vocal character and scene/atmosphere.
   - 3–4 short focused bullet points covering: النبرة والشخصية (Tone & Character)، الإيقاع والوقفات (Pacing & Pauses)، مخارج الحروف والتنفس (Diction & Breathing)، والهدف الإخراجي (Delivery Purpose).
3. If the user's raw text mentions Arabic dialect, gender/warmth, product type (perfume, trailer, documentary, ad, podcast, kids, etc.), or pace/emotion, preserve and elevate ALL of those requirements faithfully.
4. Do NOT include any spoken script lines, markdown code fences (\`\`\`), preamble, or meta-commentary. Output ONLY the finished System Instructions text.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
    });

    const improved = response.text?.trim().replace(/^```[\w-]*\n?|```$/g, '').trim();
    if (!improved) {
      throw new Error('لم يرد النموذج بنص تعليمات محسن.');
    }

    return res.json({ instructions: improved });
  } catch (error: any) {
    console.error('Auto-Instructions error:', error);
    return res.status(500).json({ error: error.message || 'Auto-Instructions failed.' });
  }
});

// 4c. AI Scriptwriter for Solo Voice-Over & Director Profile Studios
app.post('/api/gemini/generate-script', async (req, res) => {
  try {
    const {
      idea = '',
      styleHint = '',
      dialectHint = '',
      mode = 'solo',
      count = 1,
      apiKey,
    } = req.body;

    const ideaTrimmed = typeof idea === 'string' ? idea.trim() : '';
    if (!ideaTrimmed) {
      return res.status(400).json({
        error: 'يرجى كتابة فكرة السيناريو في مربع كاتب السيناريو أولاً.',
      });
    }

    const safeCount = Math.max(1, Math.min(5, Math.floor(Number(count) || 1)));
    const ai = getGeminiClient(apiKey);
    const hasArabic = /[\u0600-\u06FF]/.test(ideaTrimmed);
    const modeLabel = mode === 'director'
      ? 'Studio Director Profile single-voice cinematic narration'
      : 'Single-Speaker cinematic voice-over narration';

    const commonInstructions = `You are a master Arabic & English Voice-Over Scriptwriter for Synergy Cinema Voice-Over Studio (powered by Gemini 3.8 TTS).
The user wrote a rough idea or prompt for a ${modeLabel}.
Analyze what the user wants, elevate the storytelling, hook, rhythm, and emotional arc, and write polished, genuinely ORIGINAL voice-over copy directly matching their idea.

USER IDEA, RECOMMENDATIONS & NOTES (READ EVERY LINE CAREFULLY — treat any notes, constraints, dialect, tone, target audience, duration, mandatory phrases/brand names, or forbidden elements as STRICT requirements):
"""
${ideaTrimmed}
"""

OPTIONAL CONTEXT:
- Style / Preset Direction: ${styleHint ? String(styleHint).slice(0, 300) : '(Infer the most compelling, unconventional cinematic style from the idea)'}
- Dialect / Language Hint: ${dialectHint || (hasArabic ? 'Arabic (match the user idea tone/dialect; default to crisp, modern Arabic if unspecified)' : 'English')}

STRICT REQUIREMENTS:
1. Language: ${hasArabic ? 'Write the spoken script strictly in natural, evocative, broadcast-ready Arabic.' : 'Write the spoken script strictly in natural, evocative, broadcast-ready English.'}
2. Keep each script concise and punchy for voice-over (~35 to 100 words, roughly 15–35 seconds spoken).
3. You may weave in at most 2–4 subtle Synergy delivery bracket tags glued directly to the next word (NO space after the closing bracket), e.g., ${hasArabic ? '[بهدوء]كلمة، [وقفة]كلمة، [بحماس]كلمة، [بهمس]كلمة' : '[calmly]Word, [pause]Word'}. Do NOT overuse tags.
4. Do NOT include speaker names, stage headers, markdown code fences (\`\`\`), bullet lists, explanations, or meta-commentary.
${ANTI_CLICHE_RULES}`;

    if (safeCount === 1) {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: `${commonInstructions}\n\nOutput ONLY the single finished voice-over script ready to be spoken verbatim.`,
        config: {
          temperature: 1.05,
          thinkingConfig: { thinkingBudget: 0 },
        },
      });

      const script = response.text?.trim().replace(/^```[\w-]*\n?|```$/g, '').trim();
      if (!script) {
        throw new Error('لم يرد النموذج بسيناريو صالح.');
      }

      return res.json({ script, scripts: [script] });
    }

    const multiPrompt = `${commonInstructions}

Generate EXACTLY ${safeCount} COMPLETELY DIFFERENT, ORIGINAL voice-over scripts for this idea.
Each script MUST use a genuinely distinct creative angle, opening hook, sensory focus, and pacing (e.g., an intimate micro-moment, a bold unexpected question, a sharp contrast/twist, a minimalist rhythmic cut, or a candid documentary observation). Never repeat the same structure or opening line across scripts.
Return ONLY a valid JSON array of ${safeCount} strings (no markdown fences, no extra text).`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: multiPrompt,
      config: {
        temperature: 1.05,
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    let scripts: string[] = [];
    try {
      const parsed = JSON.parse(response.text?.trim() || '[]');
      if (Array.isArray(parsed)) {
        scripts = parsed.map((s) => String(s || '').trim()).filter(Boolean).slice(0, safeCount);
      }
    } catch {
      const fallback = response.text?.trim().replace(/^```[\w-]*\n?|```$/g, '').trim();
      if (fallback) scripts = [fallback];
    }

    if (scripts.length === 0) {
      throw new Error('لم يرد النموذج بسيناريوهات صالحة.');
    }

    return res.json({ script: scripts[0], scripts });
  } catch (error: any) {
    console.error('Solo scriptwriter error:', error);
    return res.status(500).json({ error: error.message || 'فشل توليد السيناريو.' });
  }
});

// 5. Test API Key Connection
app.post('/api/gemini/test-connection', async (req, res) => {
  try {
    const { apiKey } = req.body;
    const ai = getGeminiClient(apiKey);
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: 'Test connection',
    });
    return res.json({ success: true, text: response.text || 'Connected' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || String(error) });
  }
});

// 6. Live Health & Connection Status
app.all('/api/gemini/health', async (req, res) => {
  const userKey = (req.method === 'POST' ? req.body?.apiKey : req.query?.apiKey) as string | undefined;
  try {
    const ai = getGeminiClient(userKey);
    await ai.models.get({
      model: 'gemini-3.8-flash',
    });
    return res.json({
      connected: true,
      status: 'CONNECTED',
      model: 'gemini-3.8-flash-lite-tts',
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    const message = err.message || String(err);
    const isSpendCap = message.includes('spending cap') || message.includes('spend cap');
    const isQuota = err.status === 429 || message.includes('429') || message.includes('RESOURCE_EXHAUSTED') || isSpendCap;
    return res.json({
      connected: false,
      status: 'DISCONNECTED',
      isQuota,
      isSpendCap,
      error: message,
      timestamp: new Date().toISOString(),
    });
  }
});

// 7. Direct API Key Setup & Persistence
app.post('/api/gemini/set-key', async (req, res) => {
  try {
    const { apiKey } = req.body;
    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length < 10) {
      return res.status(400).json({ error: 'مفتاح API غير صالح. يرجى إدخال مفتاح Gemini صحيح.' });
    }

    const cleanKey = apiKey.trim();

    // Verify key with Gemini API
    const ai = new GoogleGenAI({
      apiKey: cleanKey,
      httpOptions: {
        apiVersion: 'v1alpha',
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: 'Ping',
    });

    // Update in-memory environment
    process.env.GEMINI_API_KEY = cleanKey;

    // Persist to .env file
    const envPath = path.resolve(__dirname, '.env');
    fs.writeFileSync(envPath, `GEMINI_API_KEY=${cleanKey}\n`, 'utf8');

    console.log('[API Key Update] New API key verified and saved to .env');

    return res.json({
      success: true,
      message: 'تم التحقق من مفتاح API بنجاح وتفعيله وحفظه.',
    });
  } catch (error: any) {
    console.error('Failed to set API key:', error);
    const message = error.message || String(error);
    return res.status(400).json({
      error: `فشل التحقق من المفتاح: ${message}`,
    });
  }
});

// 8. Export Full Project ZIP for Google AI Studio / Project IDX / Cloud Run
app.get('/api/export/aistudio-zip', async (_req, res) => {
  try {
    const projectDir = __dirname;
    const zipPath = path.resolve('/tmp', 'Synergy-AIStudio-App.zip');

    if (fs.existsSync(zipPath)) {
      try { fs.unlinkSync(zipPath); } catch {}
    }

    const zipArgs = [
      '-r',
      zipPath,
      '.',
      '-x', 'node_modules/*',
      '-x', 'dist/*',
      '-x', '.git/*',
      '-x', '.DS_Store',
      '-x', '*.log',
      '-x', 'bun.lock',
      '-x', '.env',
    ];

    const zipProcess = spawn('/usr/bin/zip', zipArgs, { cwd: projectDir });

    zipProcess.on('close', (code) => {
      if (code === 0 && fs.existsSync(zipPath)) {
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="Synergy-AIStudio-App.zip"');
        return res.sendFile(zipPath);
      } else {
        return res.status(500).json({ error: `فشل إنشاء ملف الأرشيف ZIP. كود الخروج: ${code}` });
      }
    });

    zipProcess.on('error', (err) => {
      console.error('[Zip Error]:', err);
      return res.status(500).json({ error: `خطأ في محرك الأرشفة: ${err.message}` });
    });
  } catch (err: any) {
    console.error('AI Studio ZIP export error:', err);
    return res.status(500).json({ error: err.message || 'Failed to export AI Studio package.' });
  }
});

// 9. Export AI Studio System Instructions & Prompts JSON
app.get('/api/export/aistudio-prompts', async (_req, res) => {
  try {
    const promptsConfig = {
      name: 'Synergy Cinema VO Studio Prompts & Presets',
      version: '3.8.0',
      description: 'Standard Google AI Studio Prompts and Voice Configurations for Synergy Speech Studio',
      recommendedModel: 'gemini-3.8-flash-lite-tts',
      audioConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: 'Algenib',
            },
          },
        },
      },
      presets: [
        {
          id: 'movie-trailer',
          name: 'Movie Trailer (إعلان سينمائي)',
          voice: 'Algenib',
          systemInstruction: 'You are a professional cinematic voice narrator. Deliver each sentence with dramatic authority, natural breath pauses, and immaculate diction. IMPORTANT VOCAL TIMBRE DIRECTIVE: Use your deepest, lowest chest-resonant register. Speak with thunderous gravitas, measured deliberate cadence, and heavy cinematic weight like a classic blockbuster movie trailer narrator.',
          styleDirective: '[Pacing: Slow and deliberate pacing; Tone: deep; Style: cinematic; Emotion: dramatic]',
        },
        {
          id: 'radio-dj',
          name: 'Radio DJ (إذاعي محترف)',
          voice: 'Puck',
          systemInstruction: 'You are an energetic, charismatic FM radio DJ broadcasting live during morning prime-time. Deliver with warmth, snappy momentum, and sparkling enthusiasm.',
          styleDirective: '[Pacing: Brisk, energetic, fast-paced cadence; Tone: warm; Style: dynamic; Emotion: energetic]',
        },
        {
          id: 'beauty-influencer',
          name: 'Beauty Influencer (مؤثرة رقمية)',
          voice: 'Aoede',
          systemInstruction: 'You are a friendly, polished, and authentic lifestyle and beauty influencer talking intimately to your followers. Your delivery is personal, airy, conversational, and uplifting.',
          styleDirective: '[Pacing: Normal natural conversational tempo; Tone: gentle; Style: conversational; Emotion: joyful]',
        },
        {
          id: 'podcaster',
          name: 'Podcaster (مقدم بودكاست)',
          voice: 'Charon',
          systemInstruction: 'You are an articulate, thoughtful long-form podcast host. Deliver with reflective pacing, deep curiosity, and natural conversational cadence.',
          styleDirective: '[Pacing: Normal natural conversational tempo; Tone: balanced; Style: natural; Emotion: thoughtful]',
        },
        {
          id: 'asmr-pro',
          name: 'ASMR Pro (همس هادئ ومريح)',
          voice: 'Kore',
          systemInstruction: 'You are an ASMR artist. Deliver every single word in an ultra-soft, close-mic whisper. Speak with gentle breathiness, soothing intimacy, and calm serenity.',
          styleDirective: '[Pacing: Extremely slow, measured, and deliberate tempo; Tone: soft; Style: whispering; Emotion: calm]',
        },
        {
          id: 'ceo-santa',
          name: 'CEO Santa (خطاب قيادي دافئ)',
          voice: 'Fenrir',
          systemInstruction: 'You are a warm, commanding, yet deeply benevolent executive leader addressing the entire global company. Radiate confidence, fatherly warmth, and inspirational gravitas.',
          styleDirective: '[Pacing: Slow and deliberate pacing; Tone: authoritative; Style: inspiring; Emotion: confident]',
        },
      ],
      exportedAt: new Date().toISOString(),
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="synergy-aistudio-prompts.json"');
    return res.json(promptsConfig);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to export prompts.' });
  }
});

// 9.5. Custom Presets Cloud & Server Persistence API (Permanent Online Storage)
const DATA_DIR = path.resolve(__dirname, 'data');
const PRESETS_FILE = path.join(DATA_DIR, 'custom_presets.json');

const ensurePresetsFile = () => {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(PRESETS_FILE)) {
    fs.writeFileSync(PRESETS_FILE, '[]', 'utf8');
  }
};

const getStoredPresets = (): any[] => {
  ensurePresetsFile();
  try {
    const raw = fs.readFileSync(PRESETS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('[Presets Storage] Error reading presets file:', e);
    return [];
  }
};

const saveStoredPresets = (presets: any[]): boolean => {
  ensurePresetsFile();
  try {
    fs.writeFileSync(PRESETS_FILE, JSON.stringify(presets, null, 2), 'utf8');
    return true;
  } catch (e) {
    console.error('[Presets Storage] Error writing presets file:', e);
    return false;
  }
};

// GET all stored custom presets
app.get('/api/presets', (_req, res) => {
  try {
    const presets = getStoredPresets();
    res.json({ success: true, count: presets.length, presets });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to retrieve presets' });
  }
});

// POST save or update a single custom preset
app.post('/api/presets', (req, res) => {
  try {
    const { preset, mode = 'create' } = req.body;
    if (!preset || !preset.name) {
      return res.status(400).json({ success: false, error: 'بيانات البريسيت غير صالحة' });
    }

    const current = getStoredPresets();
    let updated: any[];

    if (mode === 'update') {
      const idx = current.findIndex((p: any) => p.id === preset.id);
      if (idx !== -1) {
        current[idx] = { ...preset, isCustom: true };
        updated = current;
      } else {
        updated = [{ ...preset, isCustom: true }, ...current];
      }
    } else {
      const newPreset = {
        ...preset,
        id: preset.id || `preset_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        isCustom: true,
      };
      const existingIdx = current.findIndex((p: any) => p.id === newPreset.id);
      if (existingIdx !== -1) {
        current[existingIdx] = newPreset;
        updated = current;
      } else {
        updated = [newPreset, ...current];
      }
    }

    const saved = saveStoredPresets(updated);
    if (!saved) throw new Error('فشل حفظ البريسيت على القرص');

    res.json({ success: true, count: updated.length, presets: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to save preset' });
  }
});

// POST bulk sync presets (merges imported or local presets to cloud)
app.post('/api/presets/bulk', (req, res) => {
  try {
    const { presets } = req.body;
    if (!Array.isArray(presets)) {
      return res.status(400).json({ success: false, error: 'يجب إرسال مصفوفة صالحة من البريسيتات' });
    }

    const current = getStoredPresets();
    const existingIds = new Set(current.map((p: any) => p.id));
    const merged = [...current];

    for (const p of presets) {
      if (p && p.name) {
        if (p.id && existingIds.has(p.id)) {
          const idx = merged.findIndex((item) => item.id === p.id);
          if (idx !== -1) merged[idx] = { ...p, isCustom: true };
        } else {
          const id = p.id || `preset_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
          merged.unshift({ ...p, id, isCustom: true });
          existingIds.add(id);
        }
      }
    }

    saveStoredPresets(merged);
    res.json({ success: true, count: merged.length, presets: merged });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to bulk save presets' });
  }
});

// DELETE a custom preset by ID
app.delete('/api/presets/:id', (req, res) => {
  try {
    const { id } = req.params;
    if (!id) return res.status(400).json({ success: false, error: 'Preset ID is required' });

    const current = getStoredPresets();
    const updated = current.filter((p: any) => p.id !== id);
    saveStoredPresets(updated);

    res.json({ success: true, count: updated.length, presets: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to delete preset' });
  }
});

// 9.6. Workspace Layout Presets Persistence API (data/workspaces.json)
const WORKSPACES_FILE = path.join(DATA_DIR, 'workspaces.json');

const ensureWorkspacesFile = () => {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(WORKSPACES_FILE)) {
    fs.writeFileSync(WORKSPACES_FILE, '[]', 'utf8');
  }
};

const getStoredWorkspaces = (): any[] => {
  ensureWorkspacesFile();
  try {
    const raw = fs.readFileSync(WORKSPACES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('[Workspaces Storage] Error reading workspaces file:', e);
    return [];
  }
};

const saveStoredWorkspaces = (workspaces: any[]): boolean => {
  ensureWorkspacesFile();
  try {
    fs.writeFileSync(WORKSPACES_FILE, JSON.stringify(workspaces, null, 2), 'utf8');
    return true;
  } catch (e) {
    console.error('[Workspaces Storage] Error writing workspaces file:', e);
    return false;
  }
};

app.get('/api/workspaces', (_req, res) => {
  try {
    const workspaces = getStoredWorkspaces();
    res.json({ success: true, workspaces });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to load workspaces' });
  }
});

app.post('/api/workspaces', (req, res) => {
  try {
    const { workspace } = req.body;
    if (!workspace || !workspace.name || !workspace.layout) {
      return res.status(400).json({ success: false, error: 'بيانات مساحة العمل غير صالحة' });
    }
    const current = getStoredWorkspaces();
    const saved = {
      ...workspace,
      id: workspace.id || `ws_${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    const filtered = current.filter((w: any) => w.id !== saved.id);
    const updated = [saved, ...filtered];
    saveStoredWorkspaces(updated);
    res.json({ success: true, workspace: saved, workspaces: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to save workspace' });
  }
});

app.delete('/api/workspaces/:id', (req, res) => {
  try {
    const { id } = req.params;
    const current = getStoredWorkspaces();
    const filtered = current.filter((w: any) => w.id !== id);
    saveStoredWorkspaces(filtered);
    res.json({ success: true, workspaces: filtered });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to delete workspace' });
  }
});

// 10. Trigger Google Drive Cloud Backup
app.post('/api/backup/trigger-gdrive', async (_req, res) => {
  try {
    const scriptPath = path.resolve(__dirname, 'scripts', 'sync_to_gdrive.sh');
    const syncProcess = spawn('bash', [scriptPath], { cwd: __dirname });

    let stdout = '';
    let stderr = '';

    syncProcess.stdout.on('data', (d) => { stdout += d.toString(); });
    syncProcess.stderr.on('data', (d) => { stderr += d.toString(); });

    syncProcess.on('close', (code) => {
      if (code === 0) {
        return res.json({
          success: true,
          message: 'تمت المزامنة والنسخ الاحتياطي إلى Google Drive بنجاح!',
          output: stdout,
        });
      } else {
        return res.status(500).json({
          success: false,
          error: `فشل النسخ إلى Google Drive: كود ${code}`,
          details: stderr || stdout,
        });
      }
    });

    syncProcess.on('error', (err) => {
      return res.status(500).json({ success: false, error: err.message });
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 11. Instant Voice Preview / Audition Endpoint (Local Disk Caching for Zero-Token Replays)
app.get('/api/voices/preview/:voiceName', async (req, res) => {
  const { voiceName } = req.params;
  if (!voiceName) return res.status(400).json({ error: 'voiceName is required' });

  const normVoice = normalizeVoiceName(voiceName);
  const previewsDir = path.resolve(__dirname, 'public', 'previews');
  if (!fs.existsSync(previewsDir)) {
    fs.mkdirSync(previewsDir, { recursive: true });
  }

  const previewFilePath = path.join(previewsDir, `${normVoice}.mp3`);

  // Return cached MP3 if exists (sendFile sets Content-Length & Accept-Ranges for WebView playback)
  if (fs.existsSync(previewFilePath)) {
    res.setHeader('Content-Type', 'audio/mpeg');
    return res.sendFile(previewFilePath);
  }

  try {
    const activeKey = getResolvedApiKey();
    const sampleText = 'مرحباً، أهلاً بكم في استوديو سينيرجي الصوتي.';
    const ttsRes = await callInteractionsTts({
      apiKey: activeKey,
      candidateModels: ['gemini-3.8-flash-lite-tts'],
      inputItems: [
        {
          type: 'text',
          text: sampleText,
          annotations: [{ type: 'speech_metadata', style: 'Natural, warm, friendly Arabic greeting' }],
        },
      ],
      speechConfig: [{ voice: normVoice }],
      timeoutMs: 30000,
    });

    const mp3Base64 = await convertPcmToMp3(ttsRes.pcmBuffer.toString('base64'), 24000);
    const mp3Buffer = Buffer.from(mp3Base64, 'base64');

    fs.writeFileSync(previewFilePath, mp3Buffer);
    res.setHeader('Content-Type', 'audio/mpeg');
    return res.send(mp3Buffer);
  } catch (err: any) {
    console.warn(`[Preview Generation Notice for ${normVoice}]:`, err?.message || err);
    // If Gemini fails or quota, return a lightweight fallback
    return res.status(500).json({ error: 'Preview currently unavailable' });
  }
});

// 12. Whisper SRT Subtitle & Word-Level Timestamp Generator
app.post('/api/audio/transcribe-srt', async (req, res) => {
  try {
    const { audioData, language = 'ar' } = req.body;
    if (!audioData || typeof audioData !== 'string') {
      return res.status(400).json({ error: 'audioData base64 string is required.' });
    }

    const tmpDir = path.resolve(__dirname, 'dist', 'tmp_transcribe');
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }

    const tempAudioPath = path.join(tmpDir, `speech_${Date.now()}_${Math.random().toString(36).substring(7)}.wav`);
    
    let rawBuffer = Buffer.from(audioData, 'base64');
    const isWav = rawBuffer.length >= 12 && rawBuffer.toString('ascii', 0, 4) === 'RIFF';

    if (!isWav) {
      // Build 44-byte RIFF header for raw 24kHz Mono 16-bit PCM
      const wavHeader = Buffer.alloc(44);
      const totalDataLen = rawBuffer.length;
      const totalFileLen = totalDataLen + 36;
      wavHeader.write('RIFF', 0);
      wavHeader.writeUInt32LE(totalFileLen, 4);
      wavHeader.write('WAVE', 8);
      wavHeader.write('fmt ', 12);
      wavHeader.writeUInt32LE(16, 16);
      wavHeader.writeUInt16LE(1, 20); // PCM format
      wavHeader.writeUInt16LE(1, 22); // Mono
      wavHeader.writeUInt32LE(24000, 24); // Sample rate
      wavHeader.writeUInt32LE(48000, 28); // Byte rate (24000 * 1 * 2)
      wavHeader.writeUInt16LE(2, 32); // Block align
      wavHeader.writeUInt16LE(16, 34); // Bits per sample
      wavHeader.write('data', 36);
      wavHeader.writeUInt32LE(totalDataLen, 40);
      rawBuffer = Buffer.concat([wavHeader, rawBuffer]);
    }

    fs.writeFileSync(tempAudioPath, rawBuffer);

    const scriptPath = path.resolve(__dirname, 'scripts', 'transcribe_srt.py');
    const child = spawn('python3', [scriptPath, tempAudioPath, 'base', language]);

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });

    child.on('close', (code) => {
      try { if (fs.existsSync(tempAudioPath)) fs.unlinkSync(tempAudioPath); } catch {}

      if (code !== 0) {
        return res.status(500).json({ error: `Whisper transcription failed: ${stderr || stdout}` });
      }

      try {
        const result = JSON.parse(stdout.trim());
        return res.json(result);
      } catch (parseErr) {
        return res.status(500).json({ error: 'Failed to parse Whisper response', raw: stdout });
      }
    });

    child.on('error', (err) => {
      try { if (fs.existsSync(tempAudioPath)) fs.unlinkSync(tempAudioPath); } catch {}
      return res.status(500).json({ error: err.message });
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Transcription failed' });
  }
});

// Serve frontend in dev (via Vite middleware) or prod (via static dist / cloud container)
const startServer = async () => {
  const isProduction = process.env.NODE_ENV === 'production' || 
    (fs.existsSync(path.resolve(__dirname, 'dist', 'index.html')) && !process.argv.includes('--dev'));

  if (isProduction) {
    console.log('[Synergy Studio] Running in Production / Cloud Mode, serving static assets from dist/');
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.use((_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    console.log('[Synergy Studio] Running in Development Mode via Vite middleware');
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: { port: 24690 }
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT} (Production: ${isProduction})`);
  });
};

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
