import { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Download, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, formatBytes, stripExtension } from '../../lib/format';
import { pdfjsLib } from '../../lib/pdfjs';

type CompressionLevel = 'light' | 'balanced' | 'maximum';

const LEVELS: Array<{
  id: CompressionLevel;
  label: string;
  desc: string;
  scale: number;
  quality: number;
}> = [
  { id: 'light', label: 'Light', desc: 'Best quality', scale: 1.5, quality: 0.85 },
  { id: 'balanced', label: 'Balanced', desc: 'Recommended', scale: 1.25, quality: 0.68 },
  { id: 'maximum', label: 'Maximum', desc: 'Smallest size', scale: 1.0, quality: 0.48 },
];

export function PdfCompressorTool() {
  const [file, setFile] = useState<File | null>(null);
  const [level, setLevel] = useState<CompressionLevel>('balanced');
  const [compressing, setCompressing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);

  const compressPdf = async (targetFile: File, chosenLevel: CompressionLevel) => {
    setCompressing(true);
    setResultBlob(null);
    setError(null);
    setProgress({ done: 0, total: 0 });

    const preset = LEVELS.find((l) => l.id === chosenLevel) ?? LEVELS[1];

    try {
      const sourceBytes = new Uint8Array(await targetFile.arrayBuffer());

      // Candidate 1: lossless object-stream re-save
      let bestBytes: Uint8Array<ArrayBuffer> = new Uint8Array(sourceBytes);
      try {
        const cleanDoc = await PDFDocument.load(sourceBytes);
        const reSaved = await cleanDoc.save({ useObjectStreams: true });
        if (reSaved.byteLength < bestBytes.byteLength) {
          bestBytes = new Uint8Array(reSaved);
        }
      } catch {
        // Ignore if lossless re-save isn't smaller
      }

      // Candidate 2: page rasterize + JPEG re-encode
      const renderedDoc = await pdfjsLib.getDocument({ data: sourceBytes.slice() }).promise;
      const total = renderedDoc.numPages;
      setProgress({ done: 0, total });

      const compressedDoc = await PDFDocument.create();
      for (let i = 1; i <= total; i++) {
        const page = await renderedDoc.getPage(i);
        const baseViewport = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: preset.scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;

        const jpgBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Compression failed'))),
            'image/jpeg',
            preset.quality
          );
        });
        const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
        const embedded = await compressedDoc.embedJpg(jpgBytes);
        const outPage = compressedDoc.addPage([baseViewport.width, baseViewport.height]);
        outPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: baseViewport.width,
          height: baseViewport.height,
        });

        setProgress({ done: i, total });
      }

      const rasterSaved = await compressedDoc.save({ useObjectStreams: true });
      if (rasterSaved.byteLength < bestBytes.byteLength) {
        bestBytes = new Uint8Array(rasterSaved);
      }

      setResultBlob(new Blob([bestBytes], { type: 'application/pdf' }));
    } catch {
      setError('Could not compress this PDF. It may be password-protected or damaged.');
    } finally {
      setCompressing(false);
    }
  };

  const handleFiles = (files: File[]) => {
    const first = files[0];
    if (!first) return;
    setFile(first);
    void compressPdf(first, level);
  };

  if (!file) {
    return (
      <div className="space-y-4">
        <DropZone
          accept="application/pdf,.pdf"
          label="Upload a PDF to shrink its file size"
          hint="Pick a quality level to balance crisp readability with a smaller file size."
          buttonLabel="Choose PDF"
          supportedFormats={['PDF']}
          onFiles={handleFiles}
        />
        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
      </div>
    );
  }

  const savedBytes = resultBlob ? Math.max(0, file.size - resultBlob.size) : 0;
  const savedPct =
    resultBlob && file.size > 0
      ? Math.round(((file.size - resultBlob.size) / file.size) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Compression level selector */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {LEVELS.map((l) => (
          <button
            key={l.id}
            type="button"
            disabled={compressing}
            onClick={() => {
              setLevel(l.id);
              void compressPdf(file, l.id);
            }}
            className={`min-h-[56px] rounded-2xl border p-3.5 text-left transition-colors disabled:opacity-50 ${
              level === l.id
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                : 'border-border-subtle bg-inset text-fg-secondary hover:text-fg'
            }`}
          >
            <p className="text-sm font-semibold">{l.label}</p>
            <p className="text-xs opacity-80">{l.desc}</p>
          </button>
        ))}
      </div>

      {compressing && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
          <div className="flex items-center justify-between gap-2 text-sm text-fg">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-amber-500" />
              Compressing page {progress.done} of {progress.total || '…'}
            </span>
            {progress.total > 0 && (
              <span className="font-mono text-xs font-semibold tabular-nums">
                {Math.round((progress.done / progress.total) * 100)}%
              </span>
            )}
          </div>
          {progress.total > 0 && (
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all"
                style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300 sm:flex-row sm:items-center">
          <span>{error}</span>
          <button
            type="button"
            disabled={compressing}
            onClick={() => void compressPdf(file, level)}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-red-500 px-4 py-2 text-xs font-semibold text-white hover:bg-red-400 disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Before / After summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border-subtle bg-inset p-4">
          <p className="text-xs text-fg-muted">Original Size</p>
          <p className="mt-1 font-mono text-lg font-bold text-fg">{formatBytes(file.size)}</p>
          <p className="mt-0.5 truncate text-xs text-fg-secondary">{file.name}</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-inset p-4">
          <p className="text-xs text-fg-muted">Compressed Size</p>
          <p className="mt-1 font-mono text-lg font-bold text-cyan-600 dark:text-cyan-300">
            {resultBlob ? formatBytes(resultBlob.size) : '—'}
          </p>
          <p className="mt-0.5 text-xs text-fg-secondary">
            {resultBlob ? `Saved ${formatBytes(savedBytes)}` : 'Processing…'}
          </p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-inset p-4">
          <p className="text-xs text-fg-muted">Space Saved</p>
          <p
            className={`mt-1 font-mono text-lg font-bold ${
              savedPct > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-fg-secondary'
            }`}
          >
            {resultBlob ? (savedPct > 0 ? `${savedPct}% smaller` : 'Already optimized') : '—'}
          </p>
          <p className="mt-0.5 text-xs text-fg-secondary">
            {savedPct > 0 ? 'Ready to download' : 'Original kept so size stays minimal'}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          disabled={compressing}
          onClick={() => {
            setFile(null);
            setResultBlob(null);
            setError(null);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-fg-secondary hover:text-fg disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" />
          New PDF
        </button>
        <button
          type="button"
          disabled={!resultBlob || compressing}
          onClick={() => {
            if (!resultBlob) return;
            downloadBlob(resultBlob, `${stripExtension(file.name)}-compressed.pdf`);
          }}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          Download Compressed PDF
        </button>
      </div>
    </div>
  );
}
