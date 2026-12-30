import { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { ArrowDown, ArrowUp, Download, FileText, Trash2 } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, formatBytes } from '../../lib/format';

interface QueuedPdf {
  id: string;
  file: File;
  pageCount: number;
  bytes: Uint8Array;
}

export function PdfMergerTool() {
  const [items, setItems] = useState<QueuedPdf[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [merging, setMerging] = useState(false);

  const handleFiles = async (files: File[]) => {
    setError(null);
    const pdfFiles = files.filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (pdfFiles.length === 0) {
      setError('Please select valid PDF files.');
      return;
    }

    const loaded: QueuedPdf[] = [];
    for (const file of pdfFiles) {
      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
        loaded.push({
          id: `${file.name}-${file.size}-${crypto.randomUUID()}`,
          file,
          pageCount: doc.getPageCount(),
          bytes,
        });
      } catch {
        setError(`Could not read "${file.name}". It may be password-protected or corrupted.`);
      }
    }

    setItems((prev) => [...prev, ...loaded]);
  };

  const move = (index: number, direction: -1 | 1) => {
    setItems((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const remove = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleMerge = async () => {
    if (items.length < 2) return;
    setMerging(true);
    setError(null);
    try {
      const merged = await PDFDocument.create();
      for (const item of items) {
        const src = await PDFDocument.load(item.bytes);
        const pages = await merged.copyPages(src, src.getPageIndices());
        for (const page of pages) {
          merged.addPage(page);
        }
      }
      const saved = await merged.save();
      downloadBlob(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'toolbay-merged.pdf');
    } catch {
      setError('Failed to merge documents. Ensure all PDFs are unlocked.');
    } finally {
      setMerging(false);
    }
  };

  const totalPages = items.reduce((sum, item) => sum + item.pageCount, 0);

  return (
    <div className="space-y-5">
      <DropZone
        accept="application/pdf,.pdf"
        multiple
        compact={items.length > 0}
        label={items.length > 0 ? 'Add more PDF files' : 'Upload PDF files to combine'}
        hint="Pick two or more PDFs, arrange them in the order you want, and merge them into one file."
        buttonLabel="Choose PDF Files"
        supportedFormats={['PDF']}
        onFiles={handleFiles}
      />

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-fg-secondary">
            <span>
              {items.length} {items.length === 1 ? 'document' : 'documents'} · {totalPages} total pages
            </span>
            <button
              type="button"
              onClick={() => setItems([])}
              className="text-fg-muted transition-colors hover:text-fg"
            >
              Clear list
            </button>
          </div>

          <ul className="space-y-2">
            {items.map((item, idx) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-inset p-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-surface font-mono text-xs text-cyan-600 dark:text-cyan-400">
                    {idx + 1}
                  </span>
                  <FileText className="h-4 w-4 shrink-0 text-fg-muted" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-fg">{item.file.name}</p>
                    <p className="font-mono text-[10px] text-fg-muted">
                      {item.pageCount} {item.pageCount === 1 ? 'page' : 'pages'} · {formatBytes(item.file.size)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    aria-label="Move up"
                    className="rounded-lg border border-border-subtle bg-surface p-1.5 text-fg-secondary transition-colors hover:text-fg disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => move(idx, 1)}
                    aria-label="Move down"
                    className="rounded-lg border border-border-subtle bg-surface p-1.5 text-fg-secondary transition-colors hover:text-fg disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    aria-label="Remove PDF"
                    className="rounded-lg border border-border-subtle bg-surface p-1.5 text-fg-secondary transition-colors hover:border-red-500/40 hover:text-red-600 dark:hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={items.length < 2 || merging}
              onClick={handleMerge}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              {merging ? 'Merging PDFs…' : `Merge ${items.length} PDFs (${totalPages} pages)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
