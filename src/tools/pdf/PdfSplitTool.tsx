import { useMemo, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { Download, RotateCcw, Scissors } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, formatBytes, stripExtension } from '../../lib/format';

function parsePageRanges(input: string, maxPages: number): { pages: number[]; error: string | null } {
  const cleaned = input.trim();
  if (!cleaned) return { pages: [], error: 'Enter page numbers like 1-3, 5' };

  const selected = new Set<number>();
  const parts = cleaned.split(',');

  for (const part of parts) {
    const token = part.trim();
    if (!token) continue;

    if (token.includes('-')) {
      const [startStr, endStr] = token.split('-').map((s) => s.trim());
      const start = Number(startStr);
      const end = Number(endStr);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < 1) {
        return { pages: [], error: `Invalid range: "${token}"` };
      }
      if (start > maxPages || end > maxPages) {
        return { pages: [], error: `Range "${token}" exceeds ${maxPages} pages.` };
      }
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      for (let i = lo; i <= hi; i++) selected.add(i);
    } else {
      const num = Number(token);
      if (!Number.isInteger(num) || num < 1) {
        return { pages: [], error: `Invalid page number: "${token}"` };
      }
      if (num > maxPages) {
        return { pages: [], error: `Page ${num} exceeds ${maxPages} pages.` };
      }
      selected.add(num);
    }
  }

  return { pages: Array.from(selected).sort((a, b) => a - b), error: null };
}

export function PdfSplitTool() {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<'extract' | 'all'>('extract');
  const [rangeInput, setRangeInput] = useState('1');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (files: File[]) => {
    setError(null);
    const next = files[0];
    if (!next) return;
    try {
      const arr = new Uint8Array(await next.arrayBuffer());
      const doc = await PDFDocument.load(arr);
      const count = doc.getPageCount();
      setFile(next);
      setBytes(arr);
      setPageCount(count);
      setRangeInput(count > 1 ? `1-${Math.min(2, count)}` : '1');
    } catch {
      setError('Could not open this PDF. It may be password-protected or damaged.');
    }
  };

  const parsed = useMemo(
    () => (pageCount > 0 ? parsePageRanges(rangeInput, pageCount) : { pages: [], error: null }),
    [pageCount, rangeInput]
  );

  const handleSplit = async () => {
    if (!bytes || !file) return;
    setWorking(true);
    setError(null);

    try {
      const source = await PDFDocument.load(bytes);
      const baseName = stripExtension(file.name);

      if (mode === 'extract') {
        if (parsed.pages.length === 0) {
          setError(parsed.error ?? 'Select at least one page.');
          setWorking(false);
          return;
        }
        const out = await PDFDocument.create();
        const indices = parsed.pages.map((p) => p - 1);
        const copied = await out.copyPages(source, indices);
        copied.forEach((p) => out.addPage(p));
        const saved = await out.save();
        downloadBlob(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), `${baseName}-extracted.pdf`);
      } else {
        if (pageCount === 1) {
          downloadBlob(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), `${baseName}-page-1.pdf`);
        } else {
          const zip = new JSZip();
          for (let i = 0; i < pageCount; i++) {
            const single = await PDFDocument.create();
            const [page] = await single.copyPages(source, [i]);
            single.addPage(page);
            const saved = await single.save();
            zip.file(`${baseName}-page-${i + 1}.pdf`, saved);
          }
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          downloadBlob(zipBlob, `${baseName}-split-pages.zip`);
        }
      }
    } catch {
      setError('Failed to split this PDF.');
    } finally {
      setWorking(false);
    }
  };

  if (!file) {
    return (
      <div className="space-y-4">
        <DropZone
          accept="application/pdf,.pdf"
          label="Upload a PDF to split or extract pages"
          hint="Pull out specific page ranges or split every single page into its own PDF file."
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
      <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-inset p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-fg">{file.name}</p>
          <p className="text-xs text-fg-secondary">
            {pageCount} {pageCount === 1 ? 'page' : 'pages'} · {formatBytes(file.size)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFile(null);
            setBytes(null);
            setPageCount(0);
          }}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-medium text-fg-secondary hover:text-fg"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Choose Another PDF
        </button>
      </div>

      {/* Mode toggle */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setMode('extract')}
          className={`min-h-[48px] rounded-2xl border p-3 text-left transition-colors ${
            mode === 'extract'
              ? 'border-orange-500/50 bg-orange-500/15 text-orange-800 dark:text-orange-200'
              : 'border-border-subtle bg-inset text-fg-secondary hover:text-fg'
          }`}
        >
          <p className="text-sm font-semibold">Extract Page Range</p>
          <p className="text-xs opacity-80">Save chosen pages as one new PDF</p>
        </button>
        <button
          type="button"
          onClick={() => setMode('all')}
          className={`min-h-[48px] rounded-2xl border p-3 text-left transition-colors ${
            mode === 'all'
              ? 'border-orange-500/50 bg-orange-500/15 text-orange-800 dark:text-orange-200'
              : 'border-border-subtle bg-inset text-fg-secondary hover:text-fg'
          }`}
        >
          <p className="text-sm font-semibold">Split Every Page</p>
          <p className="text-xs opacity-80">Save each page separately inside a ZIP</p>
        </button>
      </div>

      {mode === 'extract' && (
        <div className="space-y-3 rounded-2xl border border-border-subtle bg-inset p-4">
          <label htmlFor="split-range" className="block text-xs font-medium text-fg-secondary">
            Pages to keep (1 to {pageCount})
          </label>
          <input
            id="split-range"
            type="text"
            value={rangeInput}
            onChange={(e) => setRangeInput(e.target.value)}
            placeholder="e.g. 1-3, 5, 8-10"
            className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3.5 font-mono text-sm text-fg focus:border-orange-500/50 focus:outline-none"
          />

          {parsed.error ? (
            <p className="text-xs text-red-600 dark:text-red-400">{parsed.error}</p>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-fg-muted">Selected:</span>
              {parsed.pages.slice(0, 18).map((p) => (
                <span
                  key={p}
                  className="rounded-md border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 font-mono text-xs text-orange-700 dark:text-orange-300"
                >
                  {p}
                </span>
              ))}
              {parsed.pages.length > 18 && (
                <span className="text-xs text-fg-muted">+{parsed.pages.length - 18} more</span>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={working || (mode === 'extract' && Boolean(parsed.error))}
          onClick={handleSplit}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-all hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40 sm:w-auto"
        >
          {mode === 'extract' ? <Scissors className="h-4 w-4" /> : <Download className="h-4 w-4" />}
          {working
            ? 'Working…'
            : mode === 'extract'
              ? `Extract ${parsed.pages.length} ${parsed.pages.length === 1 ? 'Page' : 'Pages'}`
              : `Split All ${pageCount} Pages (ZIP)`}
        </button>
      </div>
    </div>
  );
}
