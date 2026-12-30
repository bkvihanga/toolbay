import { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { Download, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, stripExtension } from '../../lib/format';
import { pdfjsLib } from '../../lib/pdfjs';

interface RenderedPage {
  pageNumber: number;
  blob: Blob;
  url: string;
  width: number;
  height: number;
}

export function PdfToJpgTool() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [scale, setScale] = useState(2);
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const clearPages = () => {
    pages.forEach((p) => URL.revokeObjectURL(p.url));
    urlsRef.current = [];
    setPages([]);
  };

  const renderPdf = async (targetFile: File, targetFormat: 'image/jpeg' | 'image/png', targetScale: number) => {
    clearPages();
    setError(null);
    setRendering(true);

    try {
      const data = new Uint8Array(await targetFile.arrayBuffer());
      const doc = await pdfjsLib.getDocument({ data }).promise;
      setProgress({ done: 0, total: doc.numPages });

      const results: RenderedPage[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const viewport = page.getViewport({ scale: targetScale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');

        if (targetFormat === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        await page.render({ canvasContext: ctx, viewport, canvas }).promise;

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Image export failed'))),
            targetFormat,
            targetFormat === 'image/jpeg' ? 0.92 : undefined
          );
        });
        const url = URL.createObjectURL(blob);
        urlsRef.current.push(url);

        results.push({
          pageNumber: i,
          blob,
          url,
          width: canvas.width,
          height: canvas.height,
        });
        setProgress({ done: i, total: doc.numPages });
      }

      setPages(results);
    } catch {
      setError('Could not render this PDF. It may be password-protected or corrupted.');
    } finally {
      setRendering(false);
    }
  };

  const handleFiles = (files: File[]) => {
    const next = files[0];
    if (!next) return;
    setFile(next);
    void renderPdf(next, format, scale);
  };

  const ext = format === 'image/jpeg' ? 'jpg' : 'png';

  const downloadAllZip = async () => {
    if (!file || pages.length === 0) return;
    const base = stripExtension(file.name);
    const zip = new JSZip();
    pages.forEach((p) => {
      zip.file(`${base}-page-${p.pageNumber}.${ext}`, p.blob);
    });
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(zipBlob, `${base}-images.zip`);
  };

  if (!file) {
    return (
      <div className="space-y-4">
        <DropZone
          accept="application/pdf,.pdf"
          label="Upload a PDF to turn pages into images"
          hint="Converts every page into sharp JPG or PNG pictures right inside your browser."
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

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border-subtle bg-inset p-4 md:grid-cols-12 md:items-end">
        <div className="md:col-span-4">
          <span className="mb-1.5 block text-xs font-medium text-fg-secondary">Image Format</span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['image/jpeg', 'JPG'],
                ['image/png', 'PNG'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setFormat(val);
                  void renderPdf(file, val, scale);
                }}
                className={`min-h-[44px] rounded-xl border text-xs font-medium transition-colors ${
                  format === val
                    ? 'border-red-500/50 bg-red-500/15 text-red-700 dark:text-red-200'
                    : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-4">
          <span className="mb-1.5 block text-xs font-medium text-fg-secondary">Quality / Size</span>
          <div className="grid grid-cols-3 gap-2">
            {[
              [1.5, 'Standard'],
              [2, 'High'],
              [3, 'Ultra'],
            ].map(([val, label]) => (
              <button
                key={String(val)}
                type="button"
                onClick={() => {
                  const num = Number(val);
                  setScale(num);
                  void renderPdf(file, format, num);
                }}
                className={`min-h-[44px] rounded-xl border text-xs font-medium transition-colors ${
                  scale === val
                    ? 'border-red-500/50 bg-red-500/15 text-red-700 dark:text-red-200'
                    : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 md:col-span-4 md:justify-end">
          <button
            type="button"
            disabled={rendering || pages.length === 0}
            onClick={downloadAllZip}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            All (ZIP)
          </button>
          <button
            type="button"
            onClick={() => {
              clearPages();
              setFile(null);
            }}
            aria-label="Choose another PDF"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border-subtle bg-surface text-fg-secondary hover:text-fg"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {rendering && (
        <div className="space-y-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4 text-sm text-cyan-800 dark:text-cyan-200">
          <div className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>
              Converting page {progress.done} of {progress.total || '…'}
            </span>
          </div>
          {progress.total > 0 && (
            <div className="h-2 overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all"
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
            disabled={rendering}
            onClick={() => void renderPdf(file, format, scale)}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-red-500 px-4 py-2 text-xs font-semibold text-white hover:bg-red-400 disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {pages.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pages.map((p) => (
            <div
              key={p.pageNumber}
              className="overflow-hidden rounded-2xl border border-border-subtle bg-inset"
            >
              <div className="flex h-52 items-center justify-center bg-white p-2">
                <img
                  src={p.url}
                  alt={`Page ${p.pageNumber}`}
                  className="max-h-full max-w-full rounded object-contain shadow-sm"
                />
              </div>
              <div className="flex items-center justify-between gap-2 p-3">
                <div>
                  <p className="text-sm font-semibold text-fg">Page {p.pageNumber}</p>
                  <p className="font-mono text-[10px] text-fg-muted">
                    {p.width} × {p.height} px
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(p.blob, `${stripExtension(file.name)}-page-${p.pageNumber}.${ext}`)
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-500/25 dark:text-red-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  {ext.toUpperCase()}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
