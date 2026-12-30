import { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Pipette, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, stripExtension } from '../../lib/format';

type RemovalMode = 'ai' | 'solid';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function rgbToHex({ r, g, b }: RgbColor): string {
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function formatStageLabel(key: string): string {
  const lower = key.toLowerCase();
  if (lower.includes('fetch')) return 'Downloading AI model…';
  if (lower.includes('compute') || lower.includes('infer')) return 'Removing background…';
  return 'Processing image…';
}

export function BackgroundRemoverTool() {
  const [mode, setMode] = useState<RemovalMode>('ai');
  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);

  // AI Auto state (@imgly/background-removal)
  const [aiProcessing, setAiProcessing] = useState(false);
  const [aiProgress, setAiProgress] = useState(0);
  const [aiStage, setAiStage] = useState('');
  const [aiBlob, setAiBlob] = useState<Blob | null>(null);
  const [aiResultUrl, setAiResultUrl] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const aiRunIdRef = useRef(0);

  // Solid Color fallback state (fast chroma key for flat backgrounds/logos)
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [keyColor, setKeyColor] = useState<RgbColor>({ r: 255, g: 255, b: 255 });
  const [tolerance, setTolerance] = useState(42);
  const [feather, setFeather] = useState(20);
  const [picking, setPicking] = useState(false);
  const solidCanvasRef = useRef<HTMLCanvasElement>(null);

  // Load original object URL & Image element when file changes
  useEffect(() => {
    if (!file) {
      setOriginalUrl(null);
      setImageEl(null);
      setAiBlob(null);
      setAiResultUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setAiError(null);
      setAiProgress(0);
      setShowOriginal(false);
      return;
    }

    const url = URL.createObjectURL(file);
    setOriginalUrl(url);

    const img = new Image();
    img.onload = () => {
      const sample = document.createElement('canvas');
      sample.width = img.naturalWidth;
      sample.height = img.naturalHeight;
      const sCtx = sample.getContext('2d');
      if (sCtx) {
        sCtx.drawImage(img, 0, 0);
        const corners = [
          [0, 0],
          [Math.max(0, img.naturalWidth - 1), 0],
          [0, Math.max(0, img.naturalHeight - 1)],
          [Math.max(0, img.naturalWidth - 1), Math.max(0, img.naturalHeight - 1)],
        ];
        let r = 0;
        let g = 0;
        let b = 0;
        for (const [cx, cy] of corners) {
          const px = sCtx.getImageData(cx, cy, 1, 1).data;
          r += px[0];
          g += px[1];
          b += px[2];
        }
        setKeyColor({ r: Math.round(r / 4), g: Math.round(g / 4), b: Math.round(b / 4) });
      }
      setImageEl(img);
    };
    img.src = url;

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  // Revoke AI result URL on unmount
  useEffect(() => {
    return () => {
      if (aiResultUrl) URL.revokeObjectURL(aiResultUrl);
    };
  }, [aiResultUrl]);

  const runAiRemoval = async (targetFile: File) => {
    const runId = ++aiRunIdRef.current;
    setAiProcessing(true);
    setAiProgress(4);
    setAiStage('Loading AI model…');
    setAiError(null);
    setShowOriginal(false);
    setAiBlob(null);
    setAiResultUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });

    try {
      const { removeBackground } = await import('@imgly/background-removal');
      const resultBlob = await removeBackground(targetFile, {
        model: 'isnet_fp16',
        output: { format: 'image/png', quality: 1 },
        progress: (key, current, total) => {
          if (runId !== aiRunIdRef.current) return;
          setAiStage(formatStageLabel(key));
          if (total > 0) {
            setAiProgress(Math.min(99, Math.max(5, Math.round((current / total) * 100))));
          }
        },
      });

      if (runId !== aiRunIdRef.current) return;
      if (!resultBlob || resultBlob.size === 0) {
        throw new Error('The AI engine returned an empty image.');
      }

      const nextUrl = URL.createObjectURL(resultBlob);
      setAiBlob(resultBlob);
      setAiResultUrl(nextUrl);
      setAiProgress(100);
      setAiStage('Done');
    } catch (err) {
      if (runId !== aiRunIdRef.current) return;
      setAiError(
        err instanceof Error
          ? err.message
          : 'AI background removal failed. Check your connection for the first-time model download and retry.'
      );
    } finally {
      if (runId === aiRunIdRef.current) {
        setAiProcessing(false);
      }
    }
  };

  // Auto-run AI removal when a file is uploaded in AI Auto mode
  useEffect(() => {
    if (file && mode === 'ai' && !aiBlob && !aiProcessing && !aiError) {
      void runAiRemoval(file);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, mode]);

  // Solid color canvas keying effect
  useEffect(() => {
    if (mode !== 'solid') return;
    const canvas = solidCanvasRef.current;
    if (!canvas || !imageEl) return;

    canvas.width = imageEl.naturalWidth;
    canvas.height = imageEl.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(imageEl, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    const maxDist = Math.max(1, tolerance * 2.4);
    const featherRange = Math.max(1, feather * 1.8);

    for (let i = 0; i < data.length; i += 4) {
      const dr = data[i] - keyColor.r;
      const dg = data[i + 1] - keyColor.g;
      const db = data[i + 2] - keyColor.b;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);

      if (dist <= maxDist) {
        data[i + 3] = 0;
      } else if (dist < maxDist + featherRange) {
        const factor = (dist - maxDist) / featherRange;
        data[i + 3] = Math.round(data[i + 3] * factor);
      }
    }

    ctx.putImageData(imageData, 0, 0);
  }, [feather, imageEl, keyColor, mode, tolerance]);

  const handleSolidCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!picking || !imageEl || !solidCanvasRef.current) return;
    const rect = solidCanvasRef.current.getBoundingClientRect();
    const x = Math.min(
      imageEl.naturalWidth - 1,
      Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * imageEl.naturalWidth))
    );
    const y = Math.min(
      imageEl.naturalHeight - 1,
      Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * imageEl.naturalHeight))
    );

    const sample = document.createElement('canvas');
    sample.width = imageEl.naturalWidth;
    sample.height = imageEl.naturalHeight;
    const sCtx = sample.getContext('2d');
    if (!sCtx) return;
    sCtx.drawImage(imageEl, 0, 0);
    const px = sCtx.getImageData(x, y, 1, 1).data;
    setKeyColor({ r: px[0], g: px[1], b: px[2] });
    setPicking(false);
  };

  const handleSolidDownload = () => {
    const canvas = solidCanvasRef.current;
    if (!canvas || !file) return;
    canvas.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, `${stripExtension(file.name)}-cutout.png`);
      }
    }, 'image/png');
  };

  const resetAll = () => {
    aiRunIdRef.current += 1;
    setFile(null);
    setAiBlob(null);
    setAiError(null);
    setAiProcessing(false);
    setAiProgress(0);
  };

  return (
    <div className="space-y-5">
      {/* Mode tabs: AI Auto (default) vs Solid Color */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-border-subtle bg-inset p-1">
          <button
            type="button"
            onClick={() => setMode('ai')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors ${
              mode === 'ai'
                ? 'bg-rose-500/15 text-rose-700 ring-1 ring-inset ring-rose-500/40 dark:text-rose-200'
                : 'text-fg-secondary hover:text-fg'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Auto
          </button>
          <button
            type="button"
            onClick={() => setMode('solid')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors ${
              mode === 'solid'
                ? 'bg-cyan-500/15 text-cyan-800 ring-1 ring-inset ring-cyan-500/40 dark:text-cyan-200'
                : 'text-fg-secondary hover:text-fg'
            }`}
          >
            <Pipette className="h-3.5 w-3.5" />
            Solid Color
          </button>
        </div>

        <p className="text-xs text-fg-secondary">
          {mode === 'ai'
            ? 'Smart AI subject detection — works on people, products, and busy photos.'
            : 'Quick color eraser — best for logos and flat studio backdrops.'}
        </p>
      </div>

      {!file ? (
        <DropZone
          accept="image/*"
          label={
            mode === 'ai'
              ? 'Upload a photo to remove its background with AI'
              : 'Upload an image with a solid-color background'
          }
          hint={
            mode === 'ai'
              ? 'Runs locally in your browser with zero uploads. First run downloads the AI model once.'
              : 'Auto-samples corner colors — click the image to pick a custom backdrop color.'
          }
          buttonLabel="Upload Image"
          supportedFormats={['JPG', 'PNG', 'WebP']}
          onFiles={(files) => {
            const first = files[0];
            if (first && first.type.startsWith('image/')) {
              setAiBlob(null);
              setAiError(null);
              setFile(first);
            }
          }}
        />
      ) : mode === 'ai' ? (
        <div className="space-y-5">
          {aiProcessing && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4">
              <div className="flex items-center justify-between gap-2 text-sm text-fg">
                <span className="inline-flex items-center gap-2 font-medium">
                  <Loader2 className="h-4 w-4 animate-spin text-rose-500" />
                  {aiStage || 'Removing background…'}
                </span>
                <span className="font-mono text-xs font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
                  {aiProgress}%
                </span>
              </div>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 to-cyan-500 transition-all duration-200"
                  style={{ width: `${Math.max(4, aiProgress)}%` }}
                />
              </div>
            </div>
          )}

          {aiError && (
            <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300 sm:flex-row sm:items-center">
              <span>{aiError}</span>
              <button
                type="button"
                disabled={aiProcessing}
                onClick={() => void runAiRemoval(file)}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-red-500 px-4 py-2 text-xs font-semibold text-white hover:bg-red-400"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry AI Removal
              </button>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-border-subtle bg-inset">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-4 py-2.5">
              <span className="text-xs font-medium text-fg-secondary">
                {showOriginal ? 'Original Image' : 'AI Cutout Preview (Transparent PNG)'}
              </span>
              {aiResultUrl && (
                <div className="inline-flex rounded-lg border border-border-subtle bg-surface p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setShowOriginal(false)}
                    className={`rounded-md px-3 py-1 font-medium transition-colors ${
                      !showOriginal ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-200' : 'text-fg-secondary'
                    }`}
                  >
                    Result
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowOriginal(true)}
                    className={`rounded-md px-3 py-1 font-medium transition-colors ${
                      showOriginal ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-200' : 'text-fg-secondary'
                    }`}
                  >
                    Original
                  </button>
                </div>
              )}
            </div>
            <div className="bg-checkerboard flex min-h-[20rem] items-center justify-center p-4">
              {showOriginal || !aiResultUrl ? (
                originalUrl && (
                  <img
                    src={originalUrl}
                    alt="Original preview"
                    className="max-h-[26rem] max-w-full rounded-lg object-contain"
                  />
                )
              ) : (
                <img
                  src={aiResultUrl}
                  alt="AI background removed preview"
                  className="max-h-[26rem] max-w-full rounded-lg object-contain"
                />
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={aiProcessing}
              onClick={resetAll}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-fg-secondary hover:text-fg disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" />
              New Image
            </button>
            <button
              type="button"
              disabled={aiProcessing}
              onClick={() => void runAiRemoval(file)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-500/20 dark:text-rose-200 disabled:opacity-40"
            >
              <Sparkles className="h-4 w-4" />
              Re-run AI
            </button>
            <button
              type="button"
              disabled={!aiBlob || aiProcessing}
              onClick={() => {
                if (aiBlob) {
                  downloadBlob(aiBlob, `${stripExtension(file.name)}-no-bg.png`);
                }
              }}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              Download Transparent PNG
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border-subtle bg-inset p-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-3">
              <label className="mb-1.5 block text-xs font-medium text-fg-secondary">
                Background Color
              </label>
              <div className="flex items-center gap-2">
                <span
                  className="h-10 w-10 shrink-0 rounded-xl border border-border-strong"
                  style={{ backgroundColor: rgbToHex(keyColor) }}
                />
                <button
                  type="button"
                  onClick={() => setPicking((prev) => !prev)}
                  className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                    picking
                      ? 'border-cyan-500 bg-cyan-500/20 text-cyan-800 dark:text-cyan-200'
                      : 'border-border-subtle bg-surface text-fg-secondary hover:border-cyan-500/45 hover:text-fg'
                  }`}
                >
                  <Pipette className="h-3.5 w-3.5" />
                  {picking ? 'Click image' : 'Pick color'}
                </button>
              </div>
            </div>

            <div className="md:col-span-3">
              <div className="mb-1.5 flex items-center justify-between text-xs text-fg-secondary">
                <span>Sensitivity</span>
                <span className="font-mono">{tolerance}</span>
              </div>
              <input
                type="range"
                min={5}
                max={120}
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-cyan-500"
              />
            </div>

            <div className="md:col-span-3">
              <div className="mb-1.5 flex items-center justify-between text-xs text-fg-secondary">
                <span>Soft Edges</span>
                <span className="font-mono">{feather}</span>
              </div>
              <input
                type="range"
                min={0}
                max={80}
                value={feather}
                onChange={(e) => setFeather(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-emerald-500"
              />
            </div>

            <div className="flex gap-2 md:col-span-3">
              <button
                type="button"
                onClick={handleSolidDownload}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
              >
                <Download className="h-4 w-4" />
                PNG
              </button>
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border-subtle bg-surface text-fg-secondary hover:text-fg"
                aria-label="Choose new image"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border-subtle bg-inset">
            <div className="flex items-center justify-between border-b border-border-subtle px-4 py-2.5 text-xs text-fg-muted">
              <span>Cutout Preview (Transparent Grid)</span>
              <span className="font-mono text-fg-secondary">Target {rgbToHex(keyColor)}</span>
            </div>
            <div className="bg-checkerboard flex min-h-[20rem] items-center justify-center p-4">
              <canvas
                ref={solidCanvasRef}
                onClick={handleSolidCanvasClick}
                className={`max-h-[26rem] max-w-full rounded object-contain ${
                  picking ? 'cursor-crosshair ring-2 ring-cyan-500' : ''
                }`}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
