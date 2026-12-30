import { useEffect, useRef, useState } from 'react';
import { Download, FlipHorizontal, FlipVertical, RotateCcw, RotateCw } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, stripExtension } from '../../lib/format';

type OutputFormat = 'image/png' | 'image/jpeg' | 'image/webp';
type AspectPreset = 'free' | '1:1' | '16:9' | '4:3' | '9:16';

const ASPECT_OPTIONS: Array<{ id: AspectPreset; label: string; ratio: number | null }> = [
  { id: 'free', label: 'Free', ratio: null },
  { id: '1:1', label: '1:1 Square', ratio: 1 },
  { id: '16:9', label: '16:9 Wide', ratio: 16 / 9 },
  { id: '4:3', label: '4:3 Classic', ratio: 4 / 3 },
  { id: '9:16', label: '9:16 Story', ratio: 9 / 16 },
];

const FORMAT_EXT: Record<OutputFormat, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

interface CropRect {
  x: number; // % 0..100
  y: number;
  w: number;
  h: number;
}

export function ImageCropperTool() {
  const [file, setFile] = useState<File | null>(null);
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [transformedUrl, setTransformedUrl] = useState<string | null>(null);
  const [transformedSize, setTransformedSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const [rotation, setRotation] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [aspect, setAspect] = useState<AspectPreset>('free');
  const [crop, setCrop] = useState<CropRect>({ x: 10, y: 10, w: 80, h: 80 });
  const [format, setFormat] = useState<OutputFormat>('image/png');

  const containerRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    if (!file) {
      setImageEl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImageEl(img);
      setRotation(0);
      setFlipX(false);
      setFlipY(false);
      setAspect('free');
      setCrop({ x: 10, y: 10, w: 80, h: 80 });
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Build transformed preview canvas URL when rotate/flip changes
  useEffect(() => {
    if (!imageEl) {
      setTransformedUrl(null);
      return;
    }
    const swap = rotation % 180 !== 0;
    const w = swap ? imageEl.naturalHeight : imageEl.naturalWidth;
    const h = swap ? imageEl.naturalWidth : imageEl.naturalHeight;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.translate(w / 2, h / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    ctx.drawImage(imageEl, -imageEl.naturalWidth / 2, -imageEl.naturalHeight / 2);

    setTransformedSize({ w, h });
    let createdUrl = '';
    canvas.toBlob((blob) => {
      if (!blob) return;
      createdUrl = URL.createObjectURL(blob);
      setTransformedUrl(createdUrl);
    }, 'image/png');

    return () => {
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [flipX, flipY, imageEl, rotation]);

  const applyAspectPreset = (preset: AspectPreset) => {
    setAspect(preset);
    const option = ASPECT_OPTIONS.find((o) => o.id === preset);
    if (!option?.ratio || !transformedSize.w || !transformedSize.h) return;

    const imgRatio = transformedSize.w / transformedSize.h;
    const targetRatio = option.ratio;

    let wPct = 80;
    let hPct = 80;
    if (targetRatio > imgRatio) {
      hPct = (wPct * imgRatio) / targetRatio;
    } else {
      wPct = (hPct * targetRatio) / imgRatio;
    }
    wPct = Math.min(100, Math.max(10, wPct));
    hPct = Math.min(100, Math.max(10, hPct));

    setCrop({
      x: Math.round((100 - wPct) / 2),
      y: Math.round((100 - hPct) / 2),
      w: Math.round(wPct),
      h: Math.round(hPct),
    });
  };

  const handleBoxPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: crop.x,
      origY: crop.y,
    };
  };

  const handleBoxPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dxPct = ((e.clientX - dragStateRef.current.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragStateRef.current.startY) / rect.height) * 100;
    setCrop((prev) => ({
      ...prev,
      x: Math.round(Math.min(100 - prev.w, Math.max(0, dragStateRef.current!.origX + dxPct))),
      y: Math.round(Math.min(100 - prev.h, Math.max(0, dragStateRef.current!.origY + dyPct))),
    }));
  };

  const handleBoxPointerUp = () => {
    dragStateRef.current = null;
  };

  const handleDownload = async () => {
    if (!imageEl || !file) return;
    const swap = rotation % 180 !== 0;
    const fullW = swap ? imageEl.naturalHeight : imageEl.naturalWidth;
    const fullH = swap ? imageEl.naturalWidth : imageEl.naturalHeight;

    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = fullW;
    fullCanvas.height = fullH;
    const fCtx = fullCanvas.getContext('2d');
    if (!fCtx) return;

    fCtx.translate(fullW / 2, fullH / 2);
    fCtx.rotate((rotation * Math.PI) / 180);
    fCtx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    fCtx.drawImage(imageEl, -imageEl.naturalWidth / 2, -imageEl.naturalHeight / 2);

    const sx = Math.round((crop.x / 100) * fullW);
    const sy = Math.round((crop.y / 100) * fullH);
    const sw = Math.max(1, Math.round((crop.w / 100) * fullW));
    const sh = Math.max(1, Math.round((crop.h / 100) * fullH));

    const outCanvas = document.createElement('canvas');
    outCanvas.width = sw;
    outCanvas.height = sh;
    const oCtx = outCanvas.getContext('2d');
    if (!oCtx) return;

    if (format === 'image/jpeg') {
      oCtx.fillStyle = '#ffffff';
      oCtx.fillRect(0, 0, sw, sh);
    }
    oCtx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

    outCanvas.toBlob(
      (blob) => {
        if (blob) {
          downloadBlob(blob, `${stripExtension(file.name)}-cropped.${FORMAT_EXT[format]}`);
        }
      },
      format,
      format === 'image/png' ? undefined : 0.92
    );
  };

  if (!file) {
    return (
      <DropZone
        accept="image/*"
        label="Upload an image to crop or rotate"
        hint="Drag the crop frame or use the sliders to frame your photo perfectly."
        buttonLabel="Upload Image"
        supportedFormats={['JPG', 'PNG', 'WebP']}
        onFiles={(files) => {
          const first = files[0];
          if (first && first.type.startsWith('image/')) setFile(first);
        }}
      />
    );
  }

  const outW = Math.max(1, Math.round((crop.w / 100) * transformedSize.w));
  const outH = Math.max(1, Math.round((crop.h / 100) * transformedSize.h));

  return (
    <div className="space-y-5">
      {/* Aspect & transform controls */}
      <div className="space-y-3 rounded-2xl border border-border-subtle bg-inset p-4">
        <div className="flex flex-wrap items-center gap-2">
          {ASPECT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => applyAspectPreset(opt.id)}
              className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors sm:min-h-[40px] ${
                aspect === opt.id
                  ? 'border-pink-500/50 bg-pink-500/15 text-pink-700 dark:text-pink-200'
                  : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 270) % 360)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-medium text-fg-secondary hover:text-fg sm:min-h-[40px]"
          >
            <RotateCcw className="h-4 w-4" />
            Rotate Left
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-medium text-fg-secondary hover:text-fg sm:min-h-[40px]"
          >
            <RotateCw className="h-4 w-4" />
            Rotate Right
          </button>
          <button
            type="button"
            onClick={() => setFlipX((v) => !v)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors sm:min-h-[40px] ${
              flipX
                ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
            }`}
          >
            <FlipHorizontal className="h-4 w-4" />
            Flip H
          </button>
          <button
            type="button"
            onClick={() => setFlipY((v) => !v)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors sm:min-h-[40px] ${
              flipY
                ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
            }`}
          >
            <FlipVertical className="h-4 w-4" />
            Flip V
          </button>
        </div>
      </div>

      {/* Interactive preview */}
      <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-inset p-4">
        <div
          ref={containerRef}
          className="relative inline-block max-w-full select-none overflow-hidden rounded-xl"
        >
          {transformedUrl && (
            <img
              src={transformedUrl}
              alt="Crop preview"
              draggable={false}
              className="block max-h-[24rem] max-w-full object-contain"
            />
          )}

          {/* Dimmed crop overlay */}
          <div
            onPointerDown={handleBoxPointerDown}
            onPointerMove={handleBoxPointerMove}
            onPointerUp={handleBoxPointerUp}
            onPointerCancel={handleBoxPointerUp}
            style={{
              left: `${crop.x}%`,
              top: `${crop.y}%`,
              width: `${crop.w}%`,
              height: `${crop.h}%`,
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)',
              touchAction: 'none',
            }}
            className="absolute cursor-move border-2 border-cyan-400"
          >
            <div className="pointer-events-none grid h-full w-full grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="border border-white/25" />
              ))}
            </div>
          </div>
        </div>
        <p className="mt-3 font-mono text-xs text-fg-secondary">
          Drag the box to move · Output size: <span className="font-semibold text-fg">{outW} × {outH} px</span>
        </p>
      </div>

      {/* Fine crop sliders (super handy on mobile) */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border-subtle bg-inset p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="mb-1 flex justify-between text-xs text-fg-secondary">
            <span>Left</span>
            <span className="font-mono">{crop.x}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, 100 - crop.w)}
            value={crop.x}
            onChange={(e) => setCrop((p) => ({ ...p, x: Number(e.target.value) }))}
            className="h-2 w-full cursor-pointer accent-pink-500"
          />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-fg-secondary">
            <span>Top</span>
            <span className="font-mono">{crop.y}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, 100 - crop.h)}
            value={crop.y}
            onChange={(e) => setCrop((p) => ({ ...p, y: Number(e.target.value) }))}
            className="h-2 w-full cursor-pointer accent-pink-500"
          />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-fg-secondary">
            <span>Width</span>
            <span className="font-mono">{crop.w}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={100 - crop.x}
            value={crop.w}
            onChange={(e) => {
              const nextW = Number(e.target.value);
              setAspect('free');
              setCrop((p) => ({ ...p, w: Math.min(100 - p.x, nextW) }));
            }}
            className="h-2 w-full cursor-pointer accent-cyan-500"
          />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-fg-secondary">
            <span>Height</span>
            <span className="font-mono">{crop.h}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={100 - crop.y}
            value={crop.h}
            onChange={(e) => {
              const nextH = Number(e.target.value);
              setAspect('free');
              setCrop((p) => ({ ...p, h: Math.min(100 - p.y, nextH) }));
            }}
            className="h-2 w-full cursor-pointer accent-cyan-500"
          />
        </div>
      </div>

      {/* Download row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <label htmlFor="crop-format" className="text-xs font-medium text-fg-secondary">
            Save as:
          </label>
          <select
            id="crop-format"
            value={format}
            onChange={(e) => setFormat(e.target.value as OutputFormat)}
            className="min-h-[44px] rounded-xl border border-border-subtle bg-inset px-3 text-sm text-fg focus:border-cyan-500/50 focus:outline-none"
          >
            <option value="image/png">PNG (Lossless)</option>
            <option value="image/jpeg">JPG</option>
            <option value="image/webp">WebP</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFile(null)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-fg-secondary hover:text-fg sm:flex-none"
          >
            New Image
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-all hover:from-cyan-400 hover:to-emerald-400 sm:flex-none"
          >
            <Download className="h-4 w-4" />
            Download Cropped Image
          </button>
        </div>
      </div>
    </div>
  );
}
