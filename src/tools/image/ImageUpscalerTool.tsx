import { useEffect, useRef, useState } from 'react';
import { Download, Loader2, MoveHorizontal, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, stripExtension } from '../../lib/format';

type ScaleFactor = 2 | 4;
type OutputFormat = 'image/png' | 'image/jpeg' | 'image/webp';

const FORMAT_EXT: Record<OutputFormat, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

function drawToCanvas(source: HTMLImageElement, maxSide: number): { canvas: HTMLCanvasElement; capped: boolean } {
  const w = source.naturalWidth;
  const h = source.naturalHeight;
  const maxEdge = Math.max(w, h);
  const capped = maxEdge > maxSide;
  const ratio = capped ? maxSide / maxEdge : 1;
  const outW = Math.max(1, Math.round(w * ratio));
  const outH = Math.max(1, Math.round(h * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, outW, outH);
  }
  return { canvas, capped };
}

async function dataUrlToBlob(
  dataUrl: string,
  format: OutputFormat
): Promise<{ blob: Blob; width: number; height: number }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode upscaled output image.'));
    el.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  if (format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to export image blob.'))),
      format,
      format === 'image/png' ? undefined : 0.92
    );
  });

  return { blob, width: canvas.width, height: canvas.height };
}

export function ImageUpscalerTool() {
  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [originalDims, setOriginalDims] = useState<{ w: number; h: number } | null>(null);

  const [scale, setScale] = useState<ScaleFactor>(2);
  const [format, setFormat] = useState<OutputFormat>('image/png');

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [capped, setCapped] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [upscaledBlob, setUpscaledBlob] = useState<Blob | null>(null);
  const [upscaledUrl, setUpscaledUrl] = useState<string | null>(null);
  const [upscaledDims, setUpscaledDims] = useState<{ w: number; h: number } | null>(null);
  const [sliderPct, setSliderPct] = useState(50);

  const compareRef = useRef<HTMLDivElement>(null);
  const runIdRef = useRef(0);

  useEffect(() => {
    if (!file) {
      setOriginalUrl(null);
      setOriginalDims(null);
      setUpscaledBlob(null);
      setUpscaledUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setUpscaledDims(null);
      setError(null);
      setProgress(0);
      return;
    }

    const url = URL.createObjectURL(file);
    setOriginalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    return () => {
      if (upscaledUrl) URL.revokeObjectURL(upscaledUrl);
    };
  }, [upscaledUrl]);

  const runAiUpscale = async (targetFile: File, targetScale: ScaleFactor, targetFormat: OutputFormat) => {
    const runId = ++runIdRef.current;
    setProcessing(true);
    setProgress(4);
    setStage('Loading AI upscaler model…');
    setError(null);
    setUpscaledBlob(null);
    setUpscaledUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });

    let upscaler: InstanceType<(typeof import('upscaler'))['default']> | null = null;
    const tempUrl = URL.createObjectURL(targetFile);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Could not read this image file.'));
        el.src = tempUrl;
      });

      if (runId !== runIdRef.current) return;
      setOriginalDims({ w: img.naturalWidth, h: img.naturalHeight });

      // Cap input size safely for browser/mobile WebGL memory
      const maxInputSide = targetScale === 4 ? 512 : 768;
      const { canvas: inputCanvas, capped: wasCapped } = drawToCanvas(img, maxInputSide);
      setCapped(wasCapped);

      const [{ default: Upscaler }, { default: defaultModel }] = await Promise.all([
        import('upscaler'),
        import('@upscalerjs/default-model'),
        import('@tensorflow/tfjs'),
      ]);

      if (runId !== runIdRef.current) return;
      setStage('Preparing neural network…');
      setProgress(12);

      upscaler = new Upscaler({ model: defaultModel });

      let finalDataUrl: string;
      if (targetScale === 2) {
        setStage('Enhancing image with AI (2×)…');
        finalDataUrl = await upscaler.upscale(inputCanvas, {
          output: 'base64',
          patchSize: 64,
          padding: 4,
          progress: (amount: number) => {
            if (runId !== runIdRef.current) return;
            setProgress(Math.min(96, Math.max(12, Math.round(12 + amount * 84))));
          },
        });
      } else {
        setStage('Enhancing image — Pass 1 of 2 (2×)…');
        const pass1Url = await upscaler.upscale(inputCanvas, {
          output: 'base64',
          patchSize: 64,
          padding: 4,
          progress: (amount: number) => {
            if (runId !== runIdRef.current) return;
            setProgress(Math.min(54, Math.max(12, Math.round(12 + amount * 42))));
          },
        });

        if (runId !== runIdRef.current) return;
        const pass1Img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Failed between upscaling passes.'));
          el.src = pass1Url;
        });

        const pass1Canvas = document.createElement('canvas');
        pass1Canvas.width = pass1Img.naturalWidth;
        pass1Canvas.height = pass1Img.naturalHeight;
        const pCtx = pass1Canvas.getContext('2d');
        if (!pCtx) throw new Error('Canvas unavailable.');
        pCtx.drawImage(pass1Img, 0, 0);

        setStage('Enhancing image — Pass 2 of 2 (4×)…');
        finalDataUrl = await upscaler.upscale(pass1Canvas, {
          output: 'base64',
          patchSize: 64,
          padding: 4,
          progress: (amount: number) => {
            if (runId !== runIdRef.current) return;
            setProgress(Math.min(96, Math.max(54, Math.round(54 + amount * 42))));
          },
        });
      }

      if (runId !== runIdRef.current) return;
      const { blob, width, height } = await dataUrlToBlob(finalDataUrl, targetFormat);
      const nextUrl = URL.createObjectURL(blob);

      setUpscaledBlob(blob);
      setUpscaledUrl(nextUrl);
      setUpscaledDims({ w: width, h: height });
      setProgress(100);
      setStage('Done');
    } catch (err) {
      if (runId !== runIdRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : 'AI upscaling failed on this image. Try a smaller photo or 2x mode and retry.'
      );
    } finally {
      URL.revokeObjectURL(tempUrl);
      if (upscaler) {
        try {
          await upscaler.dispose();
        } catch {
          // Ignore disposal errors
        }
      }
      if (runId === runIdRef.current) {
        setProcessing(false);
      }
    }
  };

  const handleFiles = (files: File[]) => {
    const first = files[0];
    if (!first || !first.type.startsWith('image/')) return;
    setFile(first);
    void runAiUpscale(first, scale, format);
  };

  const updateSliderFromPointer = (clientX: number) => {
    const el = compareRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
    setSliderPct(Math.round(pct));
  };

  if (!file) {
    return (
      <DropZone
        accept="image/*"
        label="Upload a small or blurry image to AI upscale"
        hint="Uses a real neural super-resolution model inside your browser to enlarge photos 2x or 4x."
        buttonLabel="Upload Image"
        supportedFormats={['JPG', 'PNG', 'WebP']}
        onFiles={handleFiles}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border-subtle bg-inset p-4 md:grid-cols-12 md:items-end">
        <div className="md:col-span-4">
          <span className="mb-1.5 block text-xs font-medium text-fg-secondary">AI Scale Factor</span>
          <div className="grid grid-cols-2 gap-2">
            {([2, 4] as ScaleFactor[]).map((f) => (
              <button
                key={f}
                type="button"
                disabled={processing}
                onClick={() => {
                  setScale(f);
                  void runAiUpscale(file, f, format);
                }}
                className={`min-h-[44px] rounded-xl border text-sm font-semibold transition-colors disabled:opacity-50 ${
                  scale === f
                    ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                    : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                }`}
              >
                {f}x AI
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-4">
          <label htmlFor="upscale-format" className="mb-1.5 block text-xs font-medium text-fg-secondary">
            Save As
          </label>
          <select
            id="upscale-format"
            value={format}
            disabled={processing}
            onChange={(e) => {
              const nextFmt = e.target.value as OutputFormat;
              setFormat(nextFmt);
              void runAiUpscale(file, scale, nextFmt);
            }}
            className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm text-fg focus:border-cyan-500/50 focus:outline-none disabled:opacity-50"
          >
            <option value="image/png">PNG (Lossless)</option>
            <option value="image/jpeg">JPG</option>
            <option value="image/webp">WebP</option>
          </select>
        </div>

        <div className="md:col-span-4">
          <button
            type="button"
            disabled={processing}
            onClick={() => void runAiUpscale(file, scale, format)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-200 disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4" />
            Re-run AI Upscale
          </button>
        </div>
      </div>

      {processing && (
        <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-4">
          <div className="flex items-center justify-between gap-2 text-sm text-fg">
            <span className="inline-flex items-center gap-2 font-medium">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
              {stage || 'Enhancing with AI…'}
            </span>
            <span className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
              {progress}%
            </span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-200"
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
            onClick={() => void runAiUpscale(file, scale, format)}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-red-500 px-4 py-2 text-xs font-semibold text-white hover:bg-red-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {capped && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-800 dark:text-amber-200">
          Input was resized to fit safely inside browser GPU memory before running AI {scale}× upscaling.
        </p>
      )}

      {/* Before / After comparison slider */}
      <div className="space-y-3 rounded-2xl border border-border-subtle bg-inset p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-secondary">
          <span>
            {originalDims && upscaledDims
              ? `${originalDims.w}×${originalDims.h} → ${upscaledDims.w}×${upscaledDims.h} px`
              : 'Waiting for AI result…'}
          </span>
          <span className="text-fg-muted">Drag the divider to compare</span>
        </div>

        <div className="flex justify-center">
          <div
            ref={compareRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              updateSliderFromPointer(e.clientX);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1) updateSliderFromPointer(e.clientX);
            }}
            style={{ touchAction: 'none' }}
            className="bg-checkerboard relative inline-block max-h-[26rem] max-w-full cursor-ew-resize select-none overflow-hidden rounded-xl border border-border-subtle"
          >
            {upscaledUrl ? (
              <img
                src={upscaledUrl}
                alt="AI upscaled preview"
                draggable={false}
                className="block max-h-[26rem] max-w-full object-contain"
              />
            ) : (
              originalUrl && (
                <img
                  src={originalUrl}
                  alt="Original image"
                  draggable={false}
                  className="block max-h-[26rem] max-w-full object-contain opacity-60"
                />
              )
            )}

            {upscaledUrl && originalUrl && (
              <img
                src={originalUrl}
                alt="Original preview"
                draggable={false}
                style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
                className="pointer-events-none absolute inset-0 h-full w-full object-contain"
              />
            )}

            <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-md bg-black/65 px-2 py-0.5 text-[11px] font-medium text-white">
              Original
            </span>
            {upscaledUrl && (
              <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-md bg-cyan-600/85 px-2 py-0.5 text-[11px] font-medium text-white">
                AI {scale}x
              </span>
            )}

            {upscaledUrl && (
              <div
                style={{ left: `${sliderPct}%` }}
                className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_8px_rgba(0,0,0,0.6)]"
              >
                <span className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-cyan-500 text-slate-950 shadow-lg">
                  <MoveHorizontal className="h-4 w-4" />
                </span>
              </div>
            )}
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={100}
          value={sliderPct}
          onChange={(e) => setSliderPct(Number(e.target.value))}
          aria-label="Before and after comparison slider"
          className="h-2 w-full cursor-pointer accent-cyan-500"
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          disabled={processing}
          onClick={() => {
            runIdRef.current += 1;
            setFile(null);
            setUpscaledBlob(null);
            setError(null);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-fg-secondary hover:text-fg disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" />
          New Image
        </button>
        <button
          type="button"
          disabled={!upscaledBlob || processing}
          onClick={() => {
            if (!upscaledBlob) return;
            downloadBlob(
              upscaledBlob,
              `${stripExtension(file.name)}-ai-${scale}x.${FORMAT_EXT[format]}`
            );
          }}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          Download Upscaled Image
        </button>
      </div>
    </div>
  );
}
