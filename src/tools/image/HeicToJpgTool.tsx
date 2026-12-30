import { useEffect, useRef, useState } from 'react';
import heic2any from 'heic2any';
import JSZip from 'jszip';
import { Download, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, formatBytes, stripExtension } from '../../lib/format';

interface ConvertedItem {
  id: string;
  originalName: string;
  originalSize: number;
  blob: Blob;
  previewUrl: string;
  ext: 'jpg' | 'png';
}

export function HeicToJpgTool() {
  const [format, setFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [quality, setQuality] = useState(90);
  const [items, setItems] = useState<ConvertedItem[]>([]);
  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [failedFiles, setFailedFiles] = useState<File[]>([]);
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const handleFiles = async (files: File[]) => {
    setError(null);
    const valid = files.filter((f) => {
      const lower = f.name.toLowerCase();
      return lower.endsWith('.heic') || lower.endsWith('.heif') || f.type === 'image/heic' || f.type === 'image/heif';
    });
    if (valid.length === 0) {
      setError('Please pick one or more .HEIC or .HEIF photos.');
      return;
    }

    setConverting(true);
    setFailedFiles([]);
    setProgress({ done: 0, total: valid.length });
    const ext = format === 'image/jpeg' ? 'jpg' : 'png';
    const failures: File[] = [];

    for (let i = 0; i < valid.length; i++) {
      const file = valid[i];
      try {
        const result = await heic2any({
          blob: file,
          toType: format,
          quality: format === 'image/jpeg' ? quality / 100 : 1,
        });
        const blob = Array.isArray(result) ? result[0] : result;
        if (!blob || blob.size === 0) {
          throw new Error('Empty output');
        }
        const previewUrl = URL.createObjectURL(blob);
        urlsRef.current.push(previewUrl);

        setItems((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            originalName: file.name,
            originalSize: file.size,
            blob,
            previewUrl,
            ext,
          },
        ]);
      } catch {
        failures.push(file);
        setError(`Could not convert "${file.name}". It may already be a JPG or corrupted.`);
      }
      setProgress({ done: i + 1, total: valid.length });
    }

    setFailedFiles(failures);
    setConverting(false);
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const found = prev.find((item) => item.id === id);
      if (found) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const downloadAllZip = async () => {
    if (items.length === 0) return;
    const zip = new JSZip();
    for (const item of items) {
      zip.file(`${stripExtension(item.originalName)}.${item.ext}`, item.blob);
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(zipBlob, 'toolbay-converted-photos.zip');
  };

  return (
    <div className="space-y-5">
      {/* Output options */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border-subtle bg-inset p-4 sm:grid-cols-2">
        <div>
          <span className="mb-1.5 block text-xs font-medium text-fg-secondary">Convert To</span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['image/jpeg', 'JPG (Smaller)'],
                ['image/png', 'PNG (Lossless)'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFormat(val)}
                className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition-colors ${
                  format === val
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-200'
                    : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs text-fg-secondary">
            <span>JPG Quality</span>
            <span className="font-mono">{format === 'image/png' ? 'Lossless' : `${quality}%`}</span>
          </div>
          <input
            type="range"
            min={60}
            max={100}
            value={quality}
            disabled={format === 'image/png'}
            onChange={(e) => setQuality(Number(e.target.value))}
            className="mt-2 h-2 w-full cursor-pointer accent-sky-500 disabled:opacity-40"
          />
        </div>
      </div>

      <DropZone
        accept=".heic,.heif,image/heic,image/heif"
        multiple
        compact={items.length > 0}
        label={items.length > 0 ? 'Convert more iPhone photos' : 'Upload HEIC photos to convert'}
        hint="Works with single or multiple photos from iPhone or iPad — saved privately on your device."
        buttonLabel="Upload HEIC Photos"
        supportedFormats={['HEIC', 'HEIF']}
        onFiles={handleFiles}
      />

      {converting && (
        <div className="flex items-center gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-700 dark:text-sky-200">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>
            Converting {progress.done} of {progress.total} photos…
          </span>
        </div>
      )}

      {error && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300 sm:flex-row sm:items-center">
          <span>{error}</span>
          {failedFiles.length > 0 && (
            <button
              type="button"
              disabled={converting}
              onClick={() => void handleFiles(failedFiles)}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-red-500 px-4 py-2 text-xs font-semibold text-white hover:bg-red-400 disabled:opacity-40"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          )}
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-fg">
              {items.length} converted {items.length === 1 ? 'photo' : 'photos'}
            </p>
            <div className="flex flex-wrap gap-2">
              {items.length >= 2 && (
                <button
                  type="button"
                  onClick={downloadAllZip}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400"
                >
                  <Download className="h-4 w-4" />
                  Download All (ZIP)
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  items.forEach((i) => URL.revokeObjectURL(i.previewUrl));
                  setItems([]);
                }}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-medium text-fg-secondary hover:text-fg"
              >
                Clear All
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded-2xl border border-border-subtle bg-inset"
              >
                <div className="bg-checkerboard flex h-40 items-center justify-center p-2">
                  <img
                    src={item.previewUrl}
                    alt={item.originalName}
                    className="max-h-full max-w-full rounded-lg object-contain"
                  />
                </div>
                <div className="space-y-2.5 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-fg">
                      {stripExtension(item.originalName)}.{item.ext}
                    </p>
                    <p className="font-mono text-xs text-fg-muted">
                      {formatBytes(item.originalSize)} → {formatBytes(item.blob.size)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadBlob(item.blob, `${stripExtension(item.originalName)}.${item.ext}`)
                      }
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Remove photo"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border-subtle bg-surface text-fg-secondary hover:border-red-500/40 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
