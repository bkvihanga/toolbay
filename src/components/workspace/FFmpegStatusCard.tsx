import { AlertCircle, Loader2, RefreshCw, Smartphone } from 'lucide-react';
import type { FFmpegStatus } from '../../hooks/useFFmpeg';

interface FFmpegStatusCardProps {
  status: FFmpegStatus;
  progress: number;
  error: string | null;
  onRetry: () => void;
}

export function FFmpegStatusCard({ status, progress, error, onRetry }: FFmpegStatusCardProps) {
  if (status === 'ready') return null;

  if (status === 'error') {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-center sm:p-6">
        <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
        <p className="mt-3 text-sm font-semibold text-red-700 dark:text-red-300">
          Couldn&apos;t load the local media engine
        </p>
        <p className="mx-auto mt-1 max-w-md text-xs text-red-700/80 dark:text-red-200/80">
          {error ?? 'Please check your connection and try again.'}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-red-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-400"
        >
          <RefreshCw className="h-4 w-4" />
          Retry Loading
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-cyan-600 dark:text-cyan-400" />
          <div>
            <p className="text-sm font-semibold text-fg">Loading local media engine…</p>
            <p className="text-xs text-fg-secondary">
              One-time download so your videos stay 100% private on your device.
            </p>
          </div>
        </div>
        <span className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
          {progress}%
        </span>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-surface">
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
          style={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
        />
      </div>
    </div>
  );
}

export function MobileMediaTip() {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-inset px-3.5 py-2.5 text-xs text-fg-secondary">
      <Smartphone className="h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
      <span>Tip: Shorter clips process much faster on mobile devices.</span>
    </div>
  );
}
