import { useEffect, useState } from 'react';
import { Download, Film, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { FFmpegStatusCard, MobileMediaTip } from '../../components/workspace/FFmpegStatusCard';
import { useFFmpeg } from '../../hooks/useFFmpeg';
import { execOrThrow, formatSeconds, getFileExtension, toUint8Array } from '../../lib/ffmpeg';
import { downloadBlob, formatBytes, stripExtension } from '../../lib/format';

const FPS_OPTIONS = [8, 10, 12, 15, 20];
const WIDTH_OPTIONS = [320, 480, 640, 720];

export function VideoToGifTool() {
  const { status, loadProgress, error: loadError, ffmpeg, retry } = useFFmpeg();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);

  const [startSec, setStartSec] = useState(0);
  const [clipLen, setClipLen] = useState(5);
  const [fps, setFps] = useState(10);
  const [width, setWidth] = useState(480);

  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [gifBlob, setGifBlob] = useState<Blob | null>(null);
  const [gifUrl, setGifUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    return () => {
      if (gifUrl) URL.revokeObjectURL(gifUrl);
    };
  }, [gifUrl]);

  const convert = async () => {
    if (!ffmpeg || !file) return;
    setConverting(true);
    setProgress(5);
    setError(null);
    if (gifUrl) {
      URL.revokeObjectURL(gifUrl);
      setGifUrl(null);
    }
    setGifBlob(null);

    const ext = getFileExtension(file.name, 'mp4');
    const inName = `input.${ext}`;
    const outName = 'output.gif';

    const handleProgress = ({ progress: p }: { progress: number }) => {
      setProgress(Math.min(99, Math.max(5, Math.round(p * 100))));
    };

    try {
      ffmpeg.on('progress', handleProgress);
      await ffmpeg.writeFile(inName, new Uint8Array(await file.arrayBuffer()));

      const safeLen = duration > 0 ? Math.min(clipLen, Math.max(0.5, duration - startSec)) : clipLen;
      const vf = `fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`;

      await execOrThrow(
        ffmpeg,
        [
          '-ss',
          String(startSec),
          '-t',
          String(safeLen),
          '-i',
          inName,
          '-vf',
          vf,
          '-loop',
          '0',
          '-y',
          outName,
        ],
        'FFmpeg could not encode the animated GIF'
      );

      const raw = await ffmpeg.readFile(outName);
      const bytes = toUint8Array(raw);
      if (bytes.byteLength === 0) {
        throw new Error('The generated GIF file was empty. Try a shorter clip or smaller width.');
      }
      const blob = new Blob([bytes], { type: 'image/gif' });
      const url = URL.createObjectURL(blob);
      setGifBlob(blob);
      setGifUrl(url);
      setProgress(100);
    } catch {
      setError('Could not create GIF from this clip. Try a shorter duration or smaller width.');
    } finally {
      ffmpeg.off('progress', handleProgress);
      try {
        await ffmpeg.deleteFile(inName);
        await ffmpeg.deleteFile(outName);
      } catch {
        // Ignore cleanup errors
      }
      setConverting(false);
    }
  };

  return (
    <div className="space-y-5">
      <MobileMediaTip />
      <FFmpegStatusCard status={status} progress={loadProgress} error={loadError} onRetry={retry} />

      {status === 'ready' && !file && (
        <DropZone
          accept="video/*"
          label="Upload a short video to make an animated GIF"
          hint="Adjust FPS, width, and clip length to balance smooth motion and small file size."
          buttonLabel="Choose Video"
          supportedFormats={['MP4', 'WebM', 'MOV']}
          onFiles={(files) => {
            const first = files[0];
            if (first) {
              setError(null);
              setFile(first);
              setStartSec(0);
              setClipLen(5);
            }
          }}
        />
      )}

      {status === 'ready' && file && (
        <div className="space-y-5">
          {previewUrl && (
            <div className="overflow-hidden rounded-2xl border border-border-subtle bg-black">
              <video
                src={previewUrl}
                controls
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d) && d > 0) {
                    setDuration(d);
                    setClipLen(Math.min(5, Math.max(1, Math.round(d))));
                  }
                }}
                className="max-h-72 w-full"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border-subtle bg-inset p-4 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex justify-between text-xs text-fg-secondary">
                <span>Start Time</span>
                <span className="font-mono">{formatSeconds(startSec)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, Math.floor(duration - 0.5))}
                step={0.5}
                value={startSec}
                onChange={(e) => setStartSec(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-pink-500"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs text-fg-secondary">
                <span>Clip Length (max 20s)</span>
                <span className="font-mono">{clipLen}s</span>
              </div>
              <input
                type="range"
                min={1}
                max={Math.min(20, Math.max(1, Math.ceil(duration || 20)))}
                step={1}
                value={clipLen}
                onChange={(e) => setClipLen(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-pink-500"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-fg-secondary">Frame Rate (FPS)</span>
              <div className="flex flex-wrap gap-1.5">
                {FPS_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setFps(opt)}
                    className={`min-h-[42px] flex-1 rounded-xl border px-2 text-xs font-semibold ${
                      fps === opt
                        ? 'border-pink-500/50 bg-pink-500/15 text-pink-700 dark:text-pink-200'
                        : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-fg-secondary">GIF Width</span>
              <div className="flex flex-wrap gap-1.5">
                {WIDTH_OPTIONS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWidth(w)}
                    className={`min-h-[42px] flex-1 rounded-xl border px-2 text-xs font-semibold ${
                      width === w
                        ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                        : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                    }`}
                  >
                    {w}px
                  </button>
                ))}
              </div>
            </div>
          </div>

          {converting && (
            <div className="rounded-2xl border border-pink-500/30 bg-pink-500/10 p-4">
              <div className="flex items-center justify-between gap-2 text-sm text-fg">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-pink-500" />
                  Building animated GIF…
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums">{progress}%</span>
              </div>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-pink-500 to-cyan-500 transition-all"
                  style={{ width: `${Math.max(4, progress)}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300 sm:flex-row sm:items-center">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void convert()}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-red-500 px-4 py-2 text-xs font-semibold text-white hover:bg-red-400"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={converting}
              onClick={() => {
                if (gifUrl) URL.revokeObjectURL(gifUrl);
                setGifUrl(null);
                setGifBlob(null);
                setFile(null);
                setError(null);
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-fg-secondary hover:text-fg disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" />
              New Video
            </button>
            <button
              type="button"
              disabled={converting}
              onClick={() => void convert()}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40"
            >
              <Film className="h-4 w-4" />
              {converting ? 'Converting…' : 'Create GIF'}
            </button>
          </div>

          {gifBlob && gifUrl && (
            <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                GIF ready! ({formatBytes(gifBlob.size)})
              </p>
              <img
                src={gifUrl}
                alt="Generated GIF preview"
                className="mx-auto max-h-72 max-w-full rounded-xl border border-border-subtle"
              />
              <button
                type="button"
                onClick={() => downloadBlob(gifBlob, `${stripExtension(file.name)}.gif`)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400"
              >
                <Download className="h-4 w-4" />
                Download GIF
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
