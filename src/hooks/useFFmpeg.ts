import { useCallback, useEffect, useState } from 'react';
import type { FFmpeg } from '@ffmpeg/ffmpeg';
import { loadFFmpeg, resetFFmpeg } from '../lib/ffmpeg';

export type FFmpegStatus = 'loading' | 'ready' | 'error';

export function useFFmpeg() {
  const [status, setStatus] = useState<FFmpegStatus>('loading');
  const [loadProgress, setLoadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [ffmpeg, setFfmpeg] = useState<FFmpeg | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setError(null);
    setLoadProgress(5);

    loadFFmpeg((pct) => {
      if (!cancelled) setLoadProgress(pct);
    })
      .then((instance) => {
        if (!cancelled) {
          setFfmpeg(instance);
          setLoadProgress(100);
          setStatus('ready');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setStatus('error');
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load the local media engine. Please check your internet connection and try again.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    resetFFmpeg();
    setAttempt((n) => n + 1);
  }, []);

  return { status, loadProgress, error, ffmpeg, retry };
}
