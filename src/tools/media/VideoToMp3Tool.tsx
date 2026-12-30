import { useEffect, useState } from 'react';
import { Download, Loader2, Music, RefreshCw, RotateCcw } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { FFmpegStatusCard, MobileMediaTip } from '../../components/workspace/FFmpegStatusCard';
import { useFFmpeg } from '../../hooks/useFFmpeg';
import { execOrThrow, getFileExtension, toUint8Array } from '../../lib/ffmpeg';
import { downloadBlob, formatBytes, stripExtension } from '../../lib/format';

const BITRATES = ['128k', '192k', '320k'] as const;

export function VideoToMp3Tool() {
  const { status, loadProgress, error: loadError, ffmpeg, retry } = useFFmpeg();
  const [file, setFile] = useState<File | null>(null);
  const [bitrate, setBitrate] = useState<(typeof BITRATES)[number]>('192k');

  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [outputUrl]);

  const convert = async () => {
    if (!ffmpeg || !file) return;
    setConverting(true);
    setProgress(5);
    setError(null);
    if (outputUrl) {
      URL.revokeObjectURL(outputUrl);
      setOutputUrl(null);
    }
    setOutputBlob(null);

    const ext = getFileExtension(file.name, 'mp4');
    const inName = `input.${ext}`;
    const outName = 'output.mp3';

    const handleProgress = ({ progress: p }: { progress: number }) => {
      setProgress(Math.min(99, Math.max(5, Math.round(p * 100))));
    };

    try {
      ffmpeg.on('progress', handleProgress);
      const inputBytes = new Uint8Array(await file.arrayBuffer());
      await ffmpeg.writeFile(inName, inputBytes);
      await execOrThrow(
        ffmpeg,
        ['-i', inName, '-vn', '-acodec', 'libmp3lame', '-b:a', bitrate, '-y', outName],
        'FFmpeg could not extract MP3 audio from this video'
      );
      const raw = await ffmpeg.readFile(outName);
      const bytes = toUint8Array(raw);
      if (bytes.byteLength === 0) {
        throw new Error('The output MP3 file was empty. Make sure the video has an audio track.');
      }
      const blob = new Blob([bytes], { type: 'audio/mpeg' });
      const url = URL.createObjectURL(blob);
      setOutputBlob(blob);
      setOutputUrl(url);
      setProgress(100);
    } catch {
      setError('Could not extract audio from this video. Make sure the file contains an audio track.');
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
          label="Upload a video to extract MP3 audio"
          hint="Pull clean audio straight out of your video file without uploading anything."
          buttonLabel="Choose Video"
          supportedFormats={['MP4', 'WebM', 'MOV', 'MKV', 'AVI']}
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
          <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-inset p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-fg">{file.name}</p>
              <p className="text-xs text-fg-secondary">{formatBytes(file.size)}</p>
            </div>
            <button
              type="button"
              disabled={converting}
              onClick={() => {
                if (outputUrl) URL.revokeObjectURL(outputUrl);
                setOutputUrl(null);
                setOutputBlob(null);
                setFile(null);
                setError(null);
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-medium text-fg-secondary hover:text-fg disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Video
            </button>
          </div>

          <div className="rounded-2xl border border-border-subtle bg-inset p-4">
            <span className="mb-2 block text-xs font-medium text-fg-secondary">MP3 Quality</span>
            <div className="grid grid-cols-3 gap-2">
              {BITRATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  disabled={converting}
                  onClick={() => setBitrate(rate)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                    bitrate === rate
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                      : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                  }`}
                >
                  {rate.replace('k', ' kbps')}
                </button>
              ))}
            </div>
          </div>

          {converting && (
            <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-4">
              <div className="flex items-center justify-between gap-2 text-sm text-fg">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
                  Extracting MP3 audio…
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums">{progress}%</span>
              </div>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all"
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

          {!outputBlob && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={converting}
                onClick={() => void convert()}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40 sm:w-auto"
              >
                <Music className="h-4 w-4" />
                {converting ? 'Extracting…' : 'Extract MP3'}
              </button>
            </div>
          )}

          {outputBlob && outputUrl && (
            <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                MP3 ready! ({formatBytes(outputBlob.size)})
              </p>
              <audio src={outputUrl} controls className="w-full" />
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => void convert()}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-medium text-fg-secondary hover:text-fg"
                >
                  Re-convert
                </button>
                <button
                  type="button"
                  onClick={() => downloadBlob(outputBlob, `${stripExtension(file.name)}.mp3`)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400"
                >
                  <Download className="h-4 w-4" />
                  Download MP3
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
