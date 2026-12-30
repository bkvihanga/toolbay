import { useEffect, useRef, useState } from 'react';
import { Download, Mic, Monitor, Pause, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { downloadBlob, formatBytes } from '../../lib/format';

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = (sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function pickSupportedMime(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'video/webm';
}

export function ScreenRecorderTool() {
  const [status, setStatus] = useState<'idle' | 'recording' | 'paused' | 'stopped'>('idle');
  const [includeSystemAudio, setIncludeSystemAudio] = useState(true);
  const [includeMic, setIncludeMic] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamsRef = useRef<MediaStream[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const cleanupStreams = () => {
    streamsRef.current.forEach((stream) => stream.getTracks().forEach((track) => track.stop()));
    streamsRef.current = [];
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupStreams();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    cleanupStreams();
  };

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setError('Screen recording is not supported on this browser or device.');
      return;
    }

    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }
    setRecordedBlob(null);
    setElapsed(0);
    chunksRef.current = [];

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: includeSystemAudio,
      });
      streamsRef.current.push(displayStream);

      let micStream: MediaStream | null = null;
      if (includeMic) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          streamsRef.current.push(micStream);
        } catch {
          setError('Microphone permission denied — recording without microphone audio.');
        }
      }

      // Combine video + optional mixed audio tracks
      const outputTracks: MediaStreamTrack[] = [...displayStream.getVideoTracks()];
      const sysAudioTracks = displayStream.getAudioTracks();
      const micAudioTracks = micStream ? micStream.getAudioTracks() : [];

      if (sysAudioTracks.length > 0 && micAudioTracks.length > 0) {
        const audioCtx = new AudioContext();
        audioCtxRef.current = audioCtx;
        const dest = audioCtx.createMediaStreamDestination();
        audioCtx.createMediaStreamSource(new MediaStream(sysAudioTracks)).connect(dest);
        audioCtx.createMediaStreamSource(new MediaStream(micAudioTracks)).connect(dest);
        outputTracks.push(...dest.stream.getAudioTracks());
      } else if (sysAudioTracks.length > 0) {
        outputTracks.push(...sysAudioTracks);
      } else if (micAudioTracks.length > 0) {
        outputTracks.push(...micAudioTracks);
      }

      const finalStream = new MediaStream(outputTracks);
      const mimeType = pickSupportedMime();
      const recorder = new MediaRecorder(finalStream, { mimeType });
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedUrl(url);
        setStatus('stopped');
        cleanupStreams();
      };

      // Handle user pressing browser's built-in "Stop sharing" button
      const videoTrack = displayStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.addEventListener('ended', () => {
          stopRecording();
        });
      }

      recorder.start(250);
      setStatus('recording');
      timerRef.current = window.setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);
    } catch {
      cleanupStreams();
      setError('Recording cancelled or permission was denied.');
    }
  };

  const togglePause = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setStatus('paused');
    } else if (rec.state === 'paused') {
      rec.resume();
      timerRef.current = window.setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);
      setStatus('recording');
    }
  };

  const reset = () => {
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setElapsed(0);
    setError(null);
    setStatus('idle');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
        <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <p>Your recording stays 100% on your device and saves directly as a WebM video — nothing is ever uploaded.</p>
      </div>

      {status === 'idle' && (
        <div className="space-y-5 rounded-2xl border-2 border-dashed border-border-strong bg-inset p-6 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300">
            <Monitor className="h-7 w-7" />
          </div>

          <div>
            <h2 className="text-lg font-semibold text-fg">Ready to capture your screen</h2>
            <p className="mt-1 text-sm text-fg-secondary">
              Choose a full screen, app window, or browser tab after clicking Start.
            </p>
          </div>

          <div className="mx-auto flex max-w-md flex-col gap-2.5 sm:flex-row sm:justify-center">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm text-fg">
              <input
                type="checkbox"
                checked={includeSystemAudio}
                onChange={(e) => setIncludeSystemAudio(e.target.checked)}
                className="h-4 w-4 accent-cyan-500"
              />
              <Volume2 className="h-4 w-4 text-cyan-500" />
              Tab / System Audio
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm text-fg">
              <input
                type="checkbox"
                checked={includeMic}
                onChange={(e) => setIncludeMic(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
              <Mic className="h-4 w-4 text-emerald-500" />
              Microphone
            </label>
          </div>

          <button
            type="button"
            onClick={startRecording}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-7 py-3 text-sm font-semibold text-slate-950 shadow-sm shadow-cyan-500/25 transition-all hover:from-cyan-400 hover:to-emerald-400"
          >
            <Play className="h-4 w-4 fill-current" />
            Start Recording
          </button>
        </div>
      )}

      {(status === 'recording' || status === 'paused') && (
        <div className="flex flex-col items-center gap-5 rounded-2xl border border-border-subtle bg-inset p-8 text-center">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-red-500/35 bg-red-500/15 px-4 py-1.5 text-sm font-semibold text-red-700 dark:text-red-300">
            <span
              className={`h-2.5 w-2.5 rounded-full bg-red-500 ${
                status === 'recording' ? 'animate-pulse' : 'opacity-40'
              }`}
            />
            {status === 'recording' ? 'Recording' : 'Paused'} ·{' '}
            <span className="font-mono tabular-nums">{formatDuration(elapsed)}</span>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-5 py-2.5 text-sm font-medium text-fg hover:bg-surface-hover"
            >
              {status === 'recording' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {status === 'recording' ? 'Pause' : 'Resume'}
            </button>

            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-red-500 px-6 py-2.5 text-sm font-semibold text-white hover:bg-red-400"
            >
              <Square className="h-4 w-4 fill-current" />
              Stop Recording
            </button>
          </div>
        </div>
      )}

      {status === 'stopped' && recordedUrl && recordedBlob && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-border-subtle bg-black">
            <video src={recordedUrl} controls className="max-h-[26rem] w-full" />
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-inset p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-fg-secondary">
              Duration: <span className="font-mono font-semibold text-fg">{formatDuration(elapsed)}</span>
              {' · '}
              Size: <span className="font-mono font-semibold text-fg">{formatBytes(recordedBlob.size)}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={reset}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-fg-secondary hover:text-fg sm:flex-none"
              >
                <RotateCcw className="h-4 w-4" />
                Record Again
              </button>
              <button
                type="button"
                onClick={() => downloadBlob(recordedBlob, `toolbay-recording-${Date.now()}.webm`)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400 sm:flex-none"
              >
                <Download className="h-4 w-4" />
                Download .webm
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
    </div>
  );
}
