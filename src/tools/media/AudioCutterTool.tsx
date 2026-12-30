import { useEffect, useRef, useState } from 'react';
import { AudioWaveform, Download, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { FFmpegStatusCard, MobileMediaTip } from '../../components/workspace/FFmpegStatusCard';
import { useFFmpeg } from '../../hooks/useFFmpeg';
import { execOrThrow, formatSeconds, getFileExtension, toUint8Array } from '../../lib/ffmpeg';
import { downloadBlob, formatBytes, stripExtension } from '../../lib/format';

export function AudioCutterTool() {
  const { status, loadProgress, error: loadError, ffmpeg, retry } = useFFmpeg();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);

  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(15);
  const [outFormat, setOutFormat] = useState<'mp3' | 'wav'>('mp3');
  const [fadeEffect, setFadeEffect] = useState(true);

  const [cutting, setCutting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);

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
      if (outUrl) URL.revokeObjectURL(outUrl);
    };
  }, [outUrl]);

  const cut = async () => {
    if (!ffmpeg || !file) return;
    const clipLen = endSec - startSec;
    if (clipLen <= 0.2) {
      setError('End time must be after start time.');
      return;
    }

    setCutting(true);
    setProgress(5);
    setError(null);
    if (outUrl) {
      URL.revokeObjectURL(outUrl);
      setOutUrl(null);
    }
    setOutBlob(null);

    const ext = getFileExtension(file.name, 'mp3');
    const inName = `input.${ext}`;
    const outName = `clip.${outFormat}`;

    const handleProgress = ({ progress: p }: { progress: number }) => {
      setProgress(Math.min(99, Math.max(5, Math.round(p * 100))));
    };

    try {
      ffmpeg.on('progress', handleProgress);
      await ffmpeg.writeFile(inName, new Uint8Array(await file.arrayBuffer()));

      const args: string[] = ['-ss', String(startSec), '-t', String(clipLen), '-i', inName];
      if (fadeEffect && clipLen >= 1) {
        const fadeDur = Math.min(1, clipLen / 4);
        const fadeOutStart = Math.max(0, clipLen - fadeDur);
        args.push('-af', `afade=t=in:st=0:d=${fadeDur},afade=t=out:st=${fadeOutStart}:d=${fadeDur}`);
      }
      if (outFormat === 'mp3') {
        args.push('-acodec', 'libmp3lame', '-b:a', '192k');
      }
      args.push('-y', outName);

      await execOrThrow(ffmpeg, args, 'FFmpeg could not trim this audio file');
      const raw = await ffmpeg.readFile(outName);
      const bytes = toUint8Array(raw);
      if (bytes.byteLength === 0) {
        throw new Error('The output audio clip was empty. Check the start and end times.');
      }
      const mime = outFormat === 'wav' ? 'audio/wav' : 'audio/mpeg';
      const blob = new Blob([bytes], { type: mime });
      const url = URL.createObjectURL(blob);
      setOutBlob(blob);
      setOutUrl(url);
      setProgress(100);
    } catch {
      setError('Could not trim this audio file. Please try another format.');
    } finally {
      ffmpeg.off('progress', handleProgress);
      try {
        await ffmpeg.deleteFile(inName);
        await ffmpeg.deleteFile(outName);
      } catch {
        // Ignore cleanup errors
      }
      setCutting(false);
    }
  };

  return (
    <div className="space-y-5">
      <MobileMediaTip />
      <FFmpegStatusCard status={status} progress={loadProgress} error={loadError} onRetry={retry} />

      {status === 'ready' && !file && (
        <DropZone
          accept="audio/*"
          label="Upload an audio file to cut or make a ringtone"
          hint="Trim MP3, WAV, M4A, or OGG clips with optional smooth fade-in and fade-out."
          buttonLabel="Choose Audio File"
          supportedFormats={['MP3', 'WAV', 'M4A', 'OGG']}
          onFiles={(files) => {
            const first = files[0];
            if (first) {
              setError(null);
              setFile(first);
            }
          }}
        />
      )}

      {status === 'ready' && file && (
        <div className="space-y-5">
          <div className="space-y-3 rounded-2xl border border-border-subtle bg-inset p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-fg">{file.name}</p>
                <p className="text-xs text-fg-secondary">
                  {formatBytes(file.size)} {duration > 0 ? `· ${formatSeconds(duration)}` : ''}
                </p>
              </div>
              <button
                type="button"
                disabled={cutting}
                onClick={() => {
                  if (outUrl) URL.revokeObjectURL(outUrl);
                  setOutUrl(null);
                  setOutBlob(null);
                  setFile(null);
                  setError(null);
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-medium text-fg-secondary hover:text-fg disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                New Audio
              </button>
            </div>
            {previewUrl && (
              <audio
                ref={audioRef}
                src={previewUrl}
                controls
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d) && d > 0) {
                    setDuration(d);
                    setStartSec(0);
                    setEndSec(Number(Math.min(d, 30).toFixed(1)));
                  }
                }}
                className="w-full"
              />
            )}
          </div>

          <div className="space-y-4 rounded-2xl border border-border-subtle bg-inset p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-fg-secondary">
                  <span>Start ({formatSeconds(startSec)})</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!audioRef.current) return;
                      const t = Number(audioRef.current.currentTime.toFixed(1));
                      setStartSec(Math.min(t, Math.max(0, endSec - 0.5)));
                    }}
                    className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    Use Current Time
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.5, duration)}
                  step={0.1}
                  value={startSec}
                  onChange={(e) => setStartSec(Math.min(Number(e.target.value), Math.max(0, endSec - 0.5)))}
                  className="h-2 w-full cursor-pointer accent-emerald-500"
                />
                <input
                  type="number"
                  min={0}
                  max={Math.max(0, endSec - 0.1)}
                  step={0.1}
                  value={startSec}
                  onChange={(e) => setStartSec(Math.max(0, Number(e.target.value)))}
                  className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3 font-mono text-sm text-fg focus:border-emerald-500/50 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-fg-secondary">
                  <span>End ({formatSeconds(endSec)})</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!audioRef.current) return;
                      const t = Number(audioRef.current.currentTime.toFixed(1));
                      setEndSec(Math.max(t, startSec + 0.5));
                    }}
                    className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    Use Current Time
                  </button>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={Math.max(0.5, duration)}
                  step={0.1}
                  value={endSec}
                  onChange={(e) => setEndSec(Math.max(Number(e.target.value), startSec + 0.5))}
                  className="h-2 w-full cursor-pointer accent-cyan-500"
                />
                <input
                  type="number"
                  min={startSec + 0.1}
                  max={duration || 3600}
                  step={0.1}
                  value={endSec}
                  onChange={(e) => setEndSec(Math.max(startSec + 0.1, Number(e.target.value)))}
                  className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3 font-mono text-sm text-fg focus:border-emerald-500/50 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {(['mp3', 'wav'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setOutFormat(fmt)}
                    className={`min-h-[42px] rounded-xl border px-4 text-xs font-semibold uppercase ${
                      outFormat === fmt
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200'
                        : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>

              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-xs text-fg-secondary">
                <input
                  type="checkbox"
                  checked={fadeEffect}
                  onChange={(e) => setFadeEffect(e.target.checked)}
                  className="h-4 w-4 accent-emerald-500"
                />
                Smooth fade in / out
              </label>
            </div>
          </div>

          {cutting && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <div className="flex items-center justify-between gap-2 text-sm text-fg">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
                  Cutting audio clip…
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums">{progress}%</span>
              </div>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all"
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
                onClick={() => void cut()}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-red-500 px-4 py-2 text-xs font-semibold text-white hover:bg-red-400"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={cutting || endSec <= startSec}
              onClick={() => void cut()}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40 sm:w-auto"
            >
              <AudioWaveform className="h-4 w-4" />
              {cutting ? 'Cutting…' : `Cut Clip (${Math.max(0, endSec - startSec).toFixed(1)}s)`}
            </button>
          </div>

          {outBlob && outUrl && (
            <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                Audio clip ready! ({formatBytes(outBlob.size)})
              </p>
              <audio src={outUrl} controls className="w-full" />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(outBlob, `${stripExtension(file.name)}-clip.${outFormat}`)
                  }
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400"
                >
                  <Download className="h-4 w-4" />
                  Download {outFormat.toUpperCase()} Clip
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
