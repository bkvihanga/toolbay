import { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { RotateCcw, ShieldCheck } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, formatBytes, stripExtension } from '../../lib/format';

interface PdfMetaSummary {
  fileName: string;
  fileSize: number;
  pageCount: number;
  firstPageSize: string;
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
  bytes: Uint8Array;
}

export function PdfInspectorTool() {
  const [meta, setMeta] = useState<PdfMetaSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sanitizing, setSanitizing] = useState(false);

  const handleFiles = async (files: File[]) => {
    setError(null);
    const file = files[0];
    if (!file) return;

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      const firstPage = doc.getPages()[0];
      const size = firstPage ? firstPage.getSize() : { width: 0, height: 0 };

      setMeta({
        fileName: file.name,
        fileSize: file.size,
        pageCount: doc.getPageCount(),
        firstPageSize: `${Math.round(size.width)} × ${Math.round(size.height)} pt`,
        title: doc.getTitle() ?? '',
        author: doc.getAuthor() ?? '',
        subject: doc.getSubject() ?? '',
        keywords: doc.getKeywords() ?? '',
        creator: doc.getCreator() ?? '',
        producer: doc.getProducer() ?? '',
        creationDate: doc.getCreationDate()?.toISOString() ?? '',
        modificationDate: doc.getModificationDate()?.toISOString() ?? '',
        bytes,
      });
    } catch {
      setError('Unable to read this PDF. It may be password-protected or damaged.');
    }
  };

  const handleSanitize = async () => {
    if (!meta) return;
    setSanitizing(true);
    try {
      const doc = await PDFDocument.load(meta.bytes);
      doc.setTitle('');
      doc.setAuthor('');
      doc.setSubject('');
      doc.setKeywords([]);
      doc.setCreator('');
      doc.setProducer('');
      const epoch = new Date(0);
      doc.setCreationDate(epoch);
      doc.setModificationDate(epoch);

      const saved = await doc.save();
      downloadBlob(
        new Blob([new Uint8Array(saved)], { type: 'application/pdf' }),
        `${stripExtension(meta.fileName)}-clean.pdf`
      );
    } catch {
      setError('Could not remove details from this document.');
    } finally {
      setSanitizing(false);
    }
  };

  if (!meta) {
    return (
      <div className="space-y-4">
        <DropZone
          accept="application/pdf,.pdf"
          label="Upload a PDF to view & clean hidden details"
          hint="See author, software, keywords, and dates saved inside your file — and wipe them with one click."
          buttonLabel="Choose PDF"
          supportedFormats={['PDF']}
          onFiles={handleFiles}
        />
        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
      </div>
    );
  }

  const fields: Array<[string, string]> = [
    ['Title', meta.title],
    ['Author', meta.author],
    ['Subject', meta.subject],
    ['Keywords', meta.keywords],
    ['Creator', meta.creator],
    ['Producer', meta.producer],
    ['Created', meta.creationDate],
    ['Modified', meta.modificationDate],
  ];

  const populatedCount = fields.filter(([, value]) => value.trim().length > 0).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-inset p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-fg">{meta.fileName}</p>
          <p className="mt-0.5 font-mono text-xs text-fg-muted">
            {meta.pageCount} {meta.pageCount === 1 ? 'page' : 'pages'} · {meta.firstPageSize} ·{' '}
            {formatBytes(meta.fileSize)} ·{' '}
            <span
              className={
                populatedCount > 0
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-400'
              }
            >
              {populatedCount} hidden {populatedCount === 1 ? 'detail' : 'details'} found
            </span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={sanitizing}
            onClick={handleSanitize}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-40"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {sanitizing ? 'Cleaning…' : 'Wipe All Details & Download'}
          </button>
          <button
            type="button"
            onClick={() => setMeta(null)}
            className="inline-flex items-center justify-center rounded-lg border border-border-subtle bg-surface p-2 text-fg-secondary hover:text-fg"
            aria-label="Inspect another PDF"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border-subtle bg-inset">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border-subtle font-mono text-[10px] uppercase tracking-wider text-fg-muted">
              <th className="px-4 py-2.5">Detail</th>
              <th className="px-4 py-2.5">Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {fields.map(([label, value]) => (
              <tr key={label}>
                <td className="w-36 px-4 py-2.5 font-mono text-fg-secondary">{label}</td>
                <td className="px-4 py-2.5 font-mono">
                  {value ? (
                    <span className="break-all text-fg">{value}</span>
                  ) : (
                    <span className="text-fg-muted">— empty —</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
