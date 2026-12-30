import { useEffect, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, formatBytes, stripExtension } from '../../lib/format';

type OutputFormat = 'image/webp' | 'image/jpeg' | 'image/png';

const FORMAT_LABELS: Record<OutputFormat, { label: string; ext: string }> = {
  'image/webp': { label: 'WebP', ext: 'webp' },
  'image/jpeg': { label: 'JPEG', ext: 'jpg' },
  'image/png': { label: 'PNG', ext: 'png' },
};

export function ImageCompressorTool() {
  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [originalDims, setOriginalDims] = useState<{ w: number; h: number } | null>(null);

  const [format, setFormat] = useState<OutputFormat>('image/webp');
  const [quality, setQuality] = useState(82);
  const [maxWidth, setMaxWidth] = useState(0); // 0 = original

  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null);
  const [compressedUrl, setCompressedUrl] = useState<string | null>(null);
  const [compressedDims, setCompressedDims] = useState<{ w: number; h: number } | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleFiles = (files: File[]) => {
    const next = files[0];
    if (!next || !next.type.startsWith('image/')) return;
    setFile(next);
  };

  useEffect(() => {
    if (!file) {
      setOriginalUrl(null);
      setOriginalDims(null);
      setCompressedBlob(null);
      setCompressedUrl(null);
      setCompressedDims(null);
      return;
    }

    const url = URL.createObjectURL(file);
    setOriginalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!originalUrl) return;
    let cancelled = false;
    let activeOutputUrl: string | null = null;
    setProcessing(true);

    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      setOriginalDims({ w: img.naturalWidth, h: img.naturalHeight });

      const scale =
        maxWidth > 0 && img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
      const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
      const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setProcessing(false);
        return;
      }

      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
      }

      ctx.drawImage(img, 0, 0, targetW, targetH);
      canvas.toBlob(
        (blob) => {
          if (cancelled || !blob) {
            setProcessing(false);
            return;
          }
          activeOutputUrl = URL.createObjectURL(blob);
          setCompressedBlob(blob);
          setCompressedUrl(activeOutputUrl);
          setCompressedDims({ w: targetW, h: targetH });
          setProcessing(false);
        },
        format,
        format === 'image/png' ? undefined : quality / 100
      );
    };
    img.onerror = () => {
      if (!cancelled) setProcessing(false);
    };
    img.src = originalUrl;

    return () => {
      cancelled = true;
      if (activeOutputUrl) URL.revokeObjectURL(activeOutputUrl);
    };
  }, [format, maxWidth, originalUrl, quality]);

  if (!file) {
    return (
      <DropZone
        accept="image/*"
        label="Upload an image to compress or convert"
        hint="Drag and drop your image here, or click the button below to browse your device."
        buttonLabel="Upload Image"
        supportedFormats={['JPG', 'PNG', 'WebP', 'GIF', 'BMP']}
        onFiles={handleFiles}
      />
    );
  }

  const deltaPercent =
    compressedBlob && file.size > 0
      ? Math.round(((compressedBlob.size - file.size) / file.size) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Controls bar */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-border-subtle bg-inset p-4 md:grid-cols-12 md:items-end">
        <div className="md:col-span-4">
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-fg-muted">
            Output Format
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {(Object.keys(FORMAT_LABELS) as OutputFormat[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setFormat(key)}
                className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                  format === key
                    ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
                    : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                }`}
              >
                {FORMAT_LABELS[key].label}
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-4">
          <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-fg-muted">
            <span>Quality</span>
            <span className="text-fg-secondary tabular-nums">
              {format === 'image/png' ? 'Lossless' : `${quality}%`}
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            value={quality}
            disabled={format === 'image/png'}
            onChange={(e) => setQuality(Number(e.target.value))}
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-border-subtle accent-cyan-500 disabled:cursor-not-allowed disabled:opacity-40"
          />
        </div>

        <div className="md:col-span-4">
          <label
            htmlFor="max-width-select"
            className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-fg-muted"
          >
            Max Width
          </label>
          <select
            id="max-width-select"
            value={maxWidth}
            onChange={(e) => setMaxWidth(Number(e.target.value))}
            className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-fg focus:border-cyan-500/50 focus:outline-none"
          >
            <option value={0}>Keep original width</option>
            <option value={2560}>2560 px (QHD)</option>
            <option value={1920}>1920 px (Full HD)</option>
            <option value={1280}>1280 px (HD)</option>
            <option value={800}>800 px (Web)</option>
          </select>
        </div>
      </div>

      {/* Metrics row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border-subtle bg-inset p-3">
          <p className="font-mono text-[10px] uppercase tracking-wider text-fg-muted">Original</p>
          <p className="mt-1 font-mono text-sm font-medium text-fg tabular-nums">
            {formatBytes(file.size)}
          </p>
          {originalDims && (
            <p className="mt-0.5 font-mono text-[10px] text-fg-muted">
              {originalDims.w} × {originalDims.h}
            </p>
          )}
        </div>
        <div className="rounded-xl border border-border-subtle bg-inset p-3">
          <p className="font-mono text-[10px] uppercase tracking-wider text-fg-muted">Output</p>
          <p className="mt-1 font-mono text-sm font-medium text-cyan-600 dark:text-cyan-300 tabular-nums">
            {compressedBlob ? formatBytes(compressedBlob.size) : '—'}
          </p>
          {compressedDims && (
            <p className="mt-0.5 font-mono text-[10px] text-fg-muted">
              {compressedDims.w} × {compressedDims.h}
            </p>
          )}
        </div>
        <div className="rounded-xl border border-border-subtle bg-inset p-3">
          <p className="font-mono text-[10px] uppercase tracking-wider text-fg-muted">Size Change</p>
          <p
            className={`mt-1 font-mono text-sm font-medium tabular-nums ${
              deltaPercent <= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-300'
            }`}
          >
            {processing ? 'Working…' : `${deltaPercent > 0 ? '+' : ''}${deltaPercent}%`}
          </p>
          <p className="mt-0.5 font-mono text-[10px] text-fg-muted">
            {deltaPercent <= 0 ? 'Smaller file' : 'Larger than original'}
          </p>
        </div>
        <div className="flex flex-col justify-between gap-2 rounded-xl border border-border-subtle bg-inset p-3">
          <button
            type="button"
            disabled={!compressedBlob || processing}
            onClick={() => {
              if (!compressedBlob) return;
              downloadBlob(
                compressedBlob,
                `${stripExtension(file.name)}-toolbay.${FORMAT_LABELS[format].ext}`
              );
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Download {FORMAT_LABELS[format].label}
          </button>
          <button
            type="button"
            onClick={() => setFile(null)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl border border-border-subtle bg-surface px-2.5 py-2 text-xs text-fg-secondary transition-colors hover:text-fg"
          >
            <RotateCcw className="h-3 w-3" />
            New image
          </button>
        </div>
      </div>

      {/* Side-by-side preview */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-border-subtle bg-inset">
          <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-fg-muted">
            <span>Original</span>
            <span className="max-w-[12rem] truncate text-fg-secondary">{file.name}</span>
          </div>
          <div className="bg-checkerboard flex h-64 items-center justify-center p-3">
            {originalUrl && (
              <img
                src={originalUrl}
                alt="Original preview"
                className="max-h-full max-w-full rounded object-contain"
              />
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-border-subtle bg-inset">
          <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-fg-muted">
            <span>Compressed Output</span>
            <span className="text-cyan-600 dark:text-cyan-400">{FORMAT_LABELS[format].label}</span>
          </div>
          <div className="bg-checkerboard flex h-64 items-center justify-center p-3">
            {compressedUrl ? (
              <img
                src={compressedUrl}
                alt="Compressed preview"
                className="max-h-full max-w-full rounded object-contain"
              />
            ) : (
              <span className="font-mono text-xs text-fg-muted">Working...</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
