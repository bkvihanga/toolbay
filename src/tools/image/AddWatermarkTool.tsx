import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, stripExtension } from '../../lib/format';

type Placement = 'bottom-right' | 'bottom-left' | 'top-right' | 'center' | 'tiled';

const PLACEMENTS: Array<{ id: Placement; label: string }> = [
  { id: 'bottom-right', label: 'Bottom Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'center', label: 'Center' },
  { id: 'tiled', label: 'Tiled Grid' },
];

const COLOR_SWATCHES = ['#ffffff', '#0f172a', '#22d3ee', '#fbbf24', '#f43f5e'];

export function AddWatermarkTool() {
  const [file, setFile] = useState<File | null>(null);
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [text, setText] = useState('© ToolBay');
  const [fontSize, setFontSize] = useState(42);
  const [opacity, setOpacity] = useState(65);
  const [angle, setAngle] = useState(0);
  const [color, setColor] = useState('#ffffff');
  const [placement, setPlacement] = useState<Placement>('bottom-right');

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!file) {
      setImageEl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setImageEl(img);
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageEl) return;

    canvas.width = imageEl.naturalWidth;
    canvas.height = imageEl.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imageEl, 0, 0);

    const trimmed = text.trim();
    if (!trimmed) return;

    const scaledSize = Math.max(12, Math.round((fontSize / 800) * Math.max(canvas.width, canvas.height)));
    ctx.save();
    ctx.globalAlpha = opacity / 100;
    ctx.fillStyle = color;
    ctx.font = `700 ${scaledSize}px Inter, system-ui, sans-serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = Math.max(2, scaledSize * 0.12);

    const pad = scaledSize * 0.8;
    const rad = (angle * Math.PI) / 180;

    if (placement === 'tiled') {
      const stepX = Math.max(scaledSize * 4, ctx.measureText(trimmed).width + scaledSize * 2);
      const stepY = scaledSize * 3.5;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let y = -canvas.height; y < canvas.height * 2; y += stepY) {
        for (let x = -canvas.width; x < canvas.width * 2; x += stepX) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate((angle === 0 ? -25 : angle) * (Math.PI / 180));
          ctx.fillText(trimmed, 0, 0);
          ctx.restore();
        }
      }
    } else if (placement === 'center') {
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(rad);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(trimmed, 0, 0);
    } else {
      let x = canvas.width - pad;
      let y = canvas.height - pad;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';

      if (placement === 'bottom-left') {
        x = pad;
        ctx.textAlign = 'left';
      } else if (placement === 'top-right') {
        y = pad;
        ctx.textBaseline = 'top';
      }

      ctx.translate(x, y);
      ctx.rotate(rad);
      ctx.fillText(trimmed, 0, 0);
    }

    ctx.restore();
  }, [angle, color, fontSize, imageEl, opacity, placement, text]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas || !file) return;
    canvas.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, `${stripExtension(file.name)}-watermarked.png`);
      }
    }, 'image/png');
  };

  if (!file) {
    return (
      <DropZone
        accept="image/*"
        label="Upload an image to add a watermark"
        hint="Stamp custom text in any corner, across the center, or as a tiled pattern."
        buttonLabel="Upload Image"
        supportedFormats={['JPG', 'PNG', 'WebP']}
        onFiles={(files) => {
          const first = files[0];
          if (first && first.type.startsWith('image/')) setFile(first);
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border-subtle bg-inset p-4 md:grid-cols-12">
        <div className="md:col-span-6">
          <label htmlFor="wm-text" className="mb-1.5 block text-xs font-medium text-fg-secondary">
            Watermark Text
          </label>
          <input
            id="wm-text"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="© Your Name"
            className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3.5 text-sm text-fg focus:border-violet-500/50 focus:outline-none"
          />
        </div>

        <div className="md:col-span-6">
          <span className="mb-1.5 block text-xs font-medium text-fg-secondary">Color</span>
          <div className="flex flex-wrap items-center gap-2">
            {COLOR_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Color ${swatch}`}
                onClick={() => setColor(swatch)}
                style={{ backgroundColor: swatch }}
                className={`h-10 w-10 rounded-xl border-2 transition-transform ${
                  color === swatch ? 'scale-110 border-cyan-400' : 'border-border-strong'
                }`}
              />
            ))}
            <input
              type="color"
              aria-label="Custom watermark color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-10 w-12 cursor-pointer rounded-xl border border-border-subtle bg-surface p-1"
            />
          </div>
        </div>

        <div className="md:col-span-4">
          <div className="mb-1 flex justify-between text-xs text-fg-secondary">
            <span>Text Size</span>
            <span className="font-mono">{fontSize}</span>
          </div>
          <input
            type="range"
            min={16}
            max={120}
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-violet-500"
          />
        </div>

        <div className="md:col-span-4">
          <div className="mb-1 flex justify-between text-xs text-fg-secondary">
            <span>Opacity</span>
            <span className="font-mono">{opacity}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-violet-500"
          />
        </div>

        <div className="md:col-span-4">
          <div className="mb-1 flex justify-between text-xs text-fg-secondary">
            <span>Rotation</span>
            <span className="font-mono">{angle}°</span>
          </div>
          <input
            type="range"
            min={-45}
            max={45}
            value={angle}
            onChange={(e) => setAngle(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-cyan-500"
          />
        </div>

        <div className="md:col-span-12">
          <span className="mb-1.5 block text-xs font-medium text-fg-secondary">Placement</span>
          <div className="flex flex-wrap gap-2">
            {PLACEMENTS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlacement(p.id)}
                className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors sm:min-h-[40px] ${
                  placement === p.id
                    ? 'border-violet-500/50 bg-violet-500/15 text-violet-700 dark:text-violet-200'
                    : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Preview */}
      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-inset">
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-2.5 text-xs text-fg-muted">
          <span>Live Preview</span>
          <span className="truncate max-w-[14rem] text-fg-secondary">{file.name}</span>
        </div>
        <div className="bg-checkerboard flex min-h-[18rem] items-center justify-center p-4">
          <canvas ref={canvasRef} className="max-h-[26rem] max-w-full rounded-lg object-contain" />
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => setFile(null)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-fg-secondary hover:text-fg"
        >
          <RotateCcw className="h-4 w-4" />
          New Image
        </button>
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-all hover:from-cyan-400 hover:to-emerald-400"
        >
          <Download className="h-4 w-4" />
          Download Watermarked Image
        </button>
      </div>
    </div>
  );
}
