import type { FFmpeg } from '@ffmpeg/ffmpeg';

// Matches @ffmpeg/ffmpeg@0.13.0 (CORE_VERSION = "0.13.0")
const CORE_BASES = [
  'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.13.0/dist/esm',
  'https://unpkg.com/@ffmpeg/core@0.13.0/dist/esm',
];

let cachedInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

export function resetFFmpeg() {
  try {
    cachedInstance?.terminate();
  } catch {
    // Ignore terminate errors
  }
  cachedInstance = null;
  loadPromise = null;
}

export async function loadFFmpeg(onProgress?: (pct: number) => void): Promise<FFmpeg> {
  if (cachedInstance && cachedInstance.loaded) {
    onProgress?.(100);
    return cachedInstance;
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    onProgress?.(10);
    const [{ FFmpeg: FFmpegClass }, { toBlobURL }] = await Promise.all([
      import('@ffmpeg/ffmpeg'),
      import('@ffmpeg/util'),
    ]);
    onProgress?.(25);

    let lastError: unknown = null;

    for (const baseURL of CORE_BASES) {
      try {
        const instance = new FFmpegClass();
        const coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript');
        onProgress?.(55);
        const wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm');
        onProgress?.(85);
        await instance.load({ coreURL, wasmURL });
        cachedInstance = instance;
        onProgress?.(100);
        return instance;
      } catch (err) {
        lastError = err;
      }
    }

    loadPromise = null;
    throw lastError instanceof Error
      ? lastError
      : new Error('Unable to download the local media engine. Check your connection and retry.');
  })();

  return loadPromise;
}

export async function execOrThrow(
  ffmpeg: FFmpeg,
  args: string[],
  errorMessage: string
): Promise<void> {
  const exitCode = await ffmpeg.exec(args);
  if (exitCode !== 0) {
    throw new Error(`${errorMessage} (exit code ${exitCode}).`);
  }
}

export function getFileExtension(filename: string, fallback: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx <= 0 || idx === filename.length - 1) return fallback;
  return filename.slice(idx + 1).toLowerCase().replace(/[^a-z0-9]/g, '') || fallback;
}

export function toUint8Array(data: unknown): Uint8Array<ArrayBuffer> {
  if (data instanceof Uint8Array) {
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    return copy;
  }
  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data.slice(0));
  }
  return new TextEncoder().encode(String(data)) as Uint8Array<ArrayBuffer>;
}

export function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60).toString().padStart(2, '0');
  const s = (safe % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}
