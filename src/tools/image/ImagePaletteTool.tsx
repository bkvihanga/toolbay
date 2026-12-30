import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { CopyButton } from '../../components/workspace/CopyButton';
import { DropZone } from '../../components/workspace/DropZone';
import { formatBytes } from '../../lib/format';

interface Swatch {
  hex: string;
  rgb: string;
  share: number;
  contrastWhite: number;
  contrastBlack: number;
}

function toHex(n: number): string {
  return n.toString(16).padStart(2, '0').toUpperCase();
}

function luminance(r: number, g: number, b: number): number {
  const channel = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(l1: number, l2: number): number {
  const [bright, dark] = l1 > l2 ? [l1, l2] : [l2, l1];
  return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
}

export function ImagePaletteTool() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [swatches, setSwatches] = useState<Swatch[]>([]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      setDims(null);
      setSwatches([]);
      return;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    const img = new Image();
    img.onload = () => {
      setDims({ w: img.naturalWidth, h: img.naturalHeight });
      const sampleSize = 128;
      const ratio = Math.min(1, sampleSize / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * ratio));
      const h = Math.max(1, Math.round(img.naturalHeight * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);

      // Quantize RGB channels to 24-unit buckets for clean dominant clustering
      const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
      let total = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        const r = Math.min(255, Math.round(data[i] / 24) * 24);
        const g = Math.min(255, Math.round(data[i + 1] / 24) * 24);
        const b = Math.min(255, Math.round(data[i + 2] / 24) * 24);
        const key = `${r},${g},${b}`;
        const existing = buckets.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          buckets.set(key, { r, g, b, count: 1 });
        }
        total += 1;
      }

      const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
      const picked: typeof sorted = [];
      for (const candidate of sorted) {
        if (picked.length >= 8) break;
        const tooClose = picked.some((p) => {
          const dist = Math.hypot(candidate.r - p.r, candidate.g - p.g, candidate.b - p.b);
          return dist < 42;
        });
        if (!tooClose) picked.push(candidate);
      }

      // Fill remaining slots if image is nearly monochrome
      for (const candidate of sorted) {
        if (picked.length >= 8) break;
        if (!picked.includes(candidate)) picked.push(candidate);
      }

      const nextSwatches: Swatch[] = picked.map((item) => {
        const lum = luminance(item.r, item.g, item.b);
        return {
          hex: `#${toHex(item.r)}${toHex(item.g)}${toHex(item.b)}`,
          rgb: `rgb(${item.r}, ${item.g}, ${item.b})`,
          share: total > 0 ? Math.round((item.count / total) * 1000) / 10 : 0,
          contrastWhite: contrastRatio(lum, 1),
          contrastBlack: contrastRatio(lum, 0),
        };
      });

      setSwatches(nextSwatches);
    };
    img.src = url;

    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!file) {
    return (
      <DropZone
        accept="image/*"
        label="Upload an image to pull its main colors"
        hint="Pick any photo or graphic to extract 8 color swatches with HEX, RGB, and contrast scores."
        buttonLabel="Upload Image"
        supportedFormats={['JPG', 'PNG', 'WebP', 'GIF']}
        onFiles={(files) => {
          const first = files[0];
          if (first && first.type.startsWith('image/')) setFile(first);
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-border-subtle bg-inset md:col-span-5">
          <div className="bg-checkerboard flex h-60 items-center justify-center p-3">
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Inspected image"
                className="max-h-full max-w-full rounded object-contain"
              />
            )}
          </div>
          <div className="flex items-center justify-between border-t border-border-subtle px-3 py-2.5 text-xs">
            <div className="min-w-0">
              <p className="truncate font-medium text-fg">{file.name}</p>
              <p className="font-mono text-[10px] text-fg-muted">
                {dims ? `${dims.w} × ${dims.h} · ` : ''}
                {formatBytes(file.size)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFile(null)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-[11px] text-fg-secondary hover:text-fg"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-border-subtle bg-inset p-4 md:col-span-7">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-fg-muted">
                Main Colors
              </span>
              <CopyButton
                size="xs"
                value={swatches.map((s) => s.hex).join(', ')}
                label="Copy all HEX"
              />
            </div>
            <div className="flex h-12 overflow-hidden rounded-lg border border-border-subtle">
              {swatches.map((swatch) => (
                <div
                  key={swatch.hex}
                  style={{ backgroundColor: swatch.hex, flexGrow: Math.max(1, swatch.share) }}
                  title={`${swatch.hex} (${swatch.share}%)`}
                />
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {swatches.map((swatch) => (
              <div
                key={swatch.hex}
                className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface p-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-9 w-9 shrink-0 rounded-md border border-border-subtle"
                    style={{ backgroundColor: swatch.hex }}
                  />
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-medium text-fg">{swatch.hex}</p>
                    <p className="truncate font-mono text-[10px] text-fg-muted">{swatch.rgb}</p>
                    <p className="font-mono text-[9px] text-fg-secondary">
                      W {swatch.contrastWhite}:1 · B {swatch.contrastBlack}:1
                    </p>
                  </div>
                </div>
                <CopyButton size="xs" value={swatch.hex} label="HEX" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
