import { useEffect, useRef, useState } from 'react';
import { Clapperboard, Download, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { FFmpegStatusCard, MobileMediaTip } from '../../components/workspace/FFmpegStatusCard';
import { useFFmpeg } from '../../hooks/useFFmpeg';
import { execOrThrow, formatSeconds, getFileExtension, toUint8Array } from '../../lib/ffmpeg';
import { downloadBlob, formatBytes, stripExtension } from '../../lib/format';

export function VideoTrimmerTool() {
  const { status, loadProgress, error: loadError, ffmpeg, retry } = useFFmpeg();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);

  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(5);
  const [fastCut, setFastCut] = useState(true);

  const [trimming, setTrimming] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);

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

  const trim = async () => {
    if (!ffmpeg || !file) return;
    if (endSec <= startSec) {
      setError('End time must be after start time.');
      return;
    }

    setTrimming(true);
    setProgress(5);
    setError(null);
    if (outUrl) {
      URL.revokeObjectURL(outUrl);
      setOutUrl(null);
    }
    setOutBlob(null);

    const ext = getFileExtension(file.name, 'mp4');
    const inName = `input.${ext}`;
    const outExt = fastCut ? ext : 'mp4';
    const outName = `trimmed.${outExt}`;

    const handleProgress = ({ progress: p }: { progress: number }) => {
      setProgress(Math.min(99, Math.max(5, Math.round(p * 100))));
    };

    try {
      ffmpeg.on('progress', handleProgress);
      await ffmpeg.writeFile(inName, new Uint8Array(await file.arrayBuffer()));

      const args = fastCut
        ? ['-ss', String(startSec), '-to', String(endSec), '-i', inName, '-c', 'copy', '-y', outName]
        : ['-ss', String(startSec), '-to', String(endSec), '-i', inName, '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-y', outName];

      await execOrThrow(
        ffmpeg,
        args,
        fastCut
          ? 'Fast Cut failed on this codec. Try turning off Fast Cut for Exact Cut re-encoding'
          : 'FFmpeg could not trim this video'
      );
      const raw = await ffmpeg.readFile(outName);
      const bytes = toUint8Array(raw);
      if (bytes.byteLength === 0) {
        throw new Error('The trimmed video file was empty. Try turning off Fast Cut and retry.');
      }
      const mime = outExt === 'webm' ? 'video/webm' : 'video/mp4';
      const blob = new Blob([bytes], { type: mime });
      const url = URL.createObjectURL(blob);
      setOutBlob(blob);
      setOutUrl(url);
      setProgress(100);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not trim this video. Try turning off Fast Cut for exact re-encoding.'
      );
    } finally {
      ffmpeg.off('progress', handleProgress);
      try {
        await ffmpeg.deleteFile(inName);
        await ffmpeg.deleteFile(outName);
      } catch {
        // Ignore cleanup errors
      }
      setTrimming(false);
    }
  };

  return (
    <div className="space-y-5">
      <MobileMediaTip />
      <FFmpegStatusCard status={status} progress={loadProgress} error={loadError} onRetry={retry} />

      {status === 'ready' && !file && (
        <DropZone
          accept="video/*"
          label="Upload a video to trim"
          hint="Pick exact start and end times and save just the clip you want."
          buttonLabel="Choose Video"
          supportedFormats={['MP4', 'WebM', 'MOV', 'MKV']}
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
          {previewUrl && (
            <div className="overflow-hidden rounded-2xl border border-border-subtle bg-black">
              <video
                ref={videoRef}
                src={previewUrl}
                controls
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d) && d > 0) {
                    setDuration(d);
                    setStartSec(0);
                    setEndSec(Number(d.toFixed(1)));
                  }
                }}
                className="max-h-72 w-full"
              />
            </div>
          )}

          <div className="space-y-4 rounded-2xl border border-border-subtle bg-inset p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-fg-secondary">
                  <span>Start Time ({formatSeconds(startSec)})</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!videoRef.current) return;
                      const t = Number(videoRef.current.currentTime.toFixed(1));
                      setStartSec(Math.min(t, Math.max(0, endSec - 0.5)));
                    }}
                    className="font-semibold text-sky-600 hover:underline dark:text-sky-400"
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
                  className="h-2 w-full cursor-pointer accent-sky-500"
                />
                <input
                  type="number"
                  min={0}
                  max={Math.max(0, endSec - 0.1)}
                  step={0.1}
                  value={startSec}
                  onChange={(e) => setStartSec(Math.max(0, Number(e.target.value)))}
                  className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3 font-mono text-sm text-fg focus:border-sky-500/50 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-fg-secondary">
                  <span>End Time ({formatSeconds(endSec)})</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!videoRef.current) return;
                      const t = Number(videoRef.current.currentTime.toFixed(1));
                      setEndSec(Math.max(t, startSec + 0.5));
                    }}
                    className="font-semibold text-sky-600 hover:underline dark:text-sky-400"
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
                  className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3 font-mono text-sm text-fg focus:border-sky-500/50 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-xs text-fg-secondary">
                <input
                  type="checkbox"
                  checked={fastCut}
                  onChange={(e) => setFastCut(e.target.checked)}
                  className="h-4 w-4 accent-sky-500"
                />
                Fast Cut (instant stream copy, keeps original quality)
              </label>
              <span className="font-mono text-xs text-fg-muted">
                Clip length: {Math.max(0, endSec - startSec).toFixed(1)}s
              </span>
            </div>
          </div>

          {trimming && (
            <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4">
              <div className="flex items-center justify-between gap-2 text-sm text-fg">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
                  Trimming video…
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums">{progress}%</span>
              </div>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all"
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
                onClick={() => void trim()}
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
              disabled={trimming}
              onClick={() => {
                if (outUrl) URL.revokeObjectURL(outUrl);
                setOutUrl(null);
                setOutBlob(null);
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
              disabled={trimming || endSec <= startSec}
              onClick={() => void trim()}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40"
            >
              <Clapperboard className="h-4 w-4" />
              {trimming ? 'Trimming…' : 'Trim Video'}
            </button>
          </div>

          {outBlob && outUrl && (
            <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                Trimmed video ready! ({formatBytes(outBlob.size)})
              </p>
              <video src={outUrl} controls className="max-h-72 w-full rounded-xl bg-black" />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      outBlob,
                      `${stripExtension(file.name)}-trimmed.${fastCut ? getFileExtension(file.name, 'mp4') : 'mp4'}`
                    )
                  }
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400"
                >
                  <Download className="h-4 w-4" />
                  Download Trimmed Video
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
