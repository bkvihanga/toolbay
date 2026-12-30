import { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { ArrowDown, ArrowUp, Download, Trash2 } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, formatBytes } from '../../lib/format';

type PageSizeOption = 'a4' | 'letter' | 'fit';
type MarginOption = 0 | 24 | 48;

interface QueuedImage {
  id: string;
  file: File;
  previewUrl: string;
}

const PAGE_DIMS: Record<'a4' | 'letter', [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

async function imageFileToPngBytes(file: File): Promise<Uint8Array> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png');
    });
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ImagesToPdfTool() {
  const [images, setImages] = useState<QueuedImage[]>([]);
  const [pageSize, setPageSize] = useState<PageSizeOption>('a4');
  const [margin, setMargin] = useState<MarginOption>(24);
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    const currentUrls = urlsRef.current;
    return () => {
      currentUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const handleFiles = (files: File[]) => {
    setError(null);
    const valid = files.filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) {
      setError('Select PNG, JPEG, or WebP images.');
      return;
    }

    const next = valid.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      urlsRef.current.push(previewUrl);
      return { id: crypto.randomUUID(), file, previewUrl };
    });
    setImages((prev) => [...prev, ...next]);
  };

  const move = (index: number, dir: -1 | 1) => {
    setImages((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const remove = (id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleExport = async () => {
    if (images.length === 0) return;
    setBuilding(true);
    setError(null);
    try {
      const doc = await PDFDocument.create();
      for (const item of images) {
        const embedded =
          item.file.type === 'image/jpeg'
            ? await doc.embedJpg(new Uint8Array(await item.file.arrayBuffer()))
            : item.file.type === 'image/png'
              ? await doc.embedPng(new Uint8Array(await item.file.arrayBuffer()))
              : await doc.embedPng(await imageFileToPngBytes(item.file));

        if (pageSize === 'fit') {
          const pad = margin * 2;
          const page = doc.addPage([embedded.width + pad, embedded.height + pad]);
          page.drawImage(embedded, {
            x: margin,
            y: margin,
            width: embedded.width,
            height: embedded.height,
          });
        } else {
          const [pw, ph] = PAGE_DIMS[pageSize];
          const availW = pw - margin * 2;
          const availH = ph - margin * 2;
          const scale = Math.min(availW / embedded.width, availH / embedded.height);
          const drawW = embedded.width * scale;
          const drawH = embedded.height * scale;
          const page = doc.addPage([pw, ph]);
          page.drawImage(embedded, {
            x: (pw - drawW) / 2,
            y: (ph - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        }
      }
      const saved = await doc.save();
      downloadBlob(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'toolbay-images.pdf');
    } catch {
      setError('Could not build PDF. Check that all images are valid.');
    } finally {
      setBuilding(false);
    }
  };

  return (
    <div className="space-y-5">
      <DropZone
        accept="image/png,image/jpeg,image/webp"
        multiple
        compact={images.length > 0}
        label={images.length > 0 ? 'Add more images' : 'Upload images to make a PDF'}
        hint="Pick one or more photos or screenshots, reorder pages, and choose your page size."
        buttonLabel="Upload Images"
        supportedFormats={['JPG', 'PNG', 'WebP']}
        onFiles={handleFiles}
      />

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {images.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-border-subtle bg-inset p-4 sm:grid-cols-3 sm:items-end">
            <div>
              <label
                htmlFor="pdf-page-size"
                className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-fg-muted"
              >
                Page Size
              </label>
              <select
                id="pdf-page-size"
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value as PageSizeOption)}
                className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-fg focus:border-cyan-500/50 focus:outline-none"
              >
                <option value="a4">A4 (210 × 297 mm)</option>
                <option value="letter">US Letter (8.5 × 11 in)</option>
                <option value="fit">Fit to Image</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pdf-margin"
                className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-fg-muted"
              >
                Page Margin
              </label>
              <select
                id="pdf-margin"
                value={margin}
                onChange={(e) => setMargin(Number(e.target.value) as MarginOption)}
                className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-fg focus:border-cyan-500/50 focus:outline-none"
              >
                <option value={0}>None (0 pt)</option>
                <option value={24}>Compact (24 pt)</option>
                <option value={48}>Standard (48 pt)</option>
              </select>
            </div>

            <button
              type="button"
              disabled={building}
              onClick={handleExport}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-4 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              {building ? 'Generating…' : `Export PDF (${images.length})`}
            </button>
          </div>

          <ul className="space-y-2">
            {images.map((item, idx) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-inset p-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="h-11 w-11 shrink-0 rounded-lg border border-border-subtle object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-fg">{item.file.name}</p>
                    <p className="font-mono text-[10px] text-fg-muted">
                      Page {idx + 1} · {formatBytes(item.file.size)}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    aria-label="Move up"
                    className="rounded-lg border border-border-subtle bg-surface p-1.5 text-fg-secondary hover:text-fg disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === images.length - 1}
                    onClick={() => move(idx, 1)}
                    aria-label="Move down"
                    className="rounded-lg border border-border-subtle bg-surface p-1.5 text-fg-secondary hover:text-fg disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    aria-label="Remove image"
                    className="rounded-lg border border-border-subtle bg-surface p-1.5 text-fg-secondary hover:border-red-500/40 hover:text-red-600 dark:hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
