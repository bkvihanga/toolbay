import { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { ChevronLeft, ChevronRight, Download, Eraser, PenTool, RotateCcw, Type } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, stripExtension } from '../../lib/format';
import { pdfjsLib } from '../../lib/pdfjs';

type SignMode = 'draw' | 'type';

const INK_COLORS = [
  { id: '#0f172a', label: 'Black' },
  { id: '#1e3a8a', label: 'Navy' },
  { id: '#1d4ed8', label: 'Royal Blue' },
];

const TYPE_STYLES = [
  { id: 'italic', label: 'Classic', font: 'italic 600 58px Georgia, serif' },
  { id: 'script', label: 'Cursive', font: 'italic 500 62px "Brush Script MT", "Segoe Script", cursive' },
  { id: 'clean', label: 'Clean', font: '600 50px Inter, system-ui, sans-serif' },
];

export function SignPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pagePreviewUrl, setPagePreviewUrl] = useState<string | null>(null);

  const [signMode, setSignMode] = useState<SignMode>('draw');
  const [inkColor, setInkColor] = useState('#0f172a');
  const [typedName, setTypedName] = useState('Vihanga Ashinsa');
  const [typeStyle, setTypeStyle] = useState(TYPE_STYLES[1].id);
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null);

  // Normalized placement (0..100% center point on page)
  const [posX, setPosX] = useState(72);
  const [posY, setPosY] = useState(82);
  const [sigWidthPct, setSigWidthPct] = useState(28);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  // Render current PDF page preview
  useEffect(() => {
    if (!pdfBytes) {
      setPagePreviewUrl(null);
      return;
    }
    let cancelled = false;
    let url = '';

    const renderPage = async () => {
      try {
        const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise;
        const page = await doc.getPage(currentPage);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (!blob || cancelled) return;
        url = URL.createObjectURL(blob);
        setPagePreviewUrl(url);
      } catch {
        if (!cancelled) setError('Could not render PDF page preview.');
      }
    };

    void renderPage();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [currentPage, pdfBytes]);

  // Render typed signature whenever name/color/style changes
  useEffect(() => {
    if (signMode !== 'type') return;
    const trimmed = typedName.trim();
    if (!trimmed) {
      setSigDataUrl(null);
      return;
    }
    const style = TYPE_STYLES.find((s) => s.id === typeStyle) ?? TYPE_STYLES[0];
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 180;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = inkColor;
    ctx.font = style.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(trimmed, canvas.width / 2, canvas.height / 2);
    setSigDataUrl(canvas.toDataURL('image/png'));
  }, [inkColor, signMode, typeStyle, typedName]);

  const handleFiles = async (files: File[]) => {
    setError(null);
    const next = files[0];
    if (!next) return;
    try {
      const arr = new Uint8Array(await next.arrayBuffer());
      const doc = await PDFDocument.load(arr);
      setFile(next);
      setPdfBytes(arr);
      setPageCount(doc.getPageCount());
      setCurrentPage(1);
    } catch {
      setError('Could not read this PDF. It may be password-protected.');
    }
  };

  // Drawing handlers
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleDrawStart = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPointRef.current = getCanvasPoint(e);
  };

  const handleDrawMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !drawCanvasRef.current || !lastPointRef.current) return;
    const ctx = drawCanvasRef.current.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const handleDrawEnd = () => {
    if (!isDrawingRef.current || !drawCanvasRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    setSigDataUrl(drawCanvasRef.current.toDataURL('image/png'));
  };

  const clearDrawing = () => {
    const canvas = drawCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSigDataUrl(null);
  };

  const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!previewContainerRef.current) return;
    const rect = previewContainerRef.current.getBoundingClientRect();
    const xPct = Math.min(92, Math.max(8, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.min(95, Math.max(5, ((e.clientY - rect.top) / rect.height) * 100));
    setPosX(Math.round(xPct));
    setPosY(Math.round(yPct));
  };

  const handleDownloadSigned = async () => {
    if (!pdfBytes || !file || !sigDataUrl) return;
    setSaving(true);
    setError(null);
    try {
      const doc = await PDFDocument.load(pdfBytes);
      const pngBytes = await (await fetch(sigDataUrl)).arrayBuffer();
      const sigImage = await doc.embedPng(pngBytes);
      const page = doc.getPage(currentPage - 1);
      const { width: pw, height: ph } = page.getSize();

      const drawW = (sigWidthPct / 100) * pw;
      const drawH = (sigImage.height / sigImage.width) * drawW;
      const x = Math.min(pw - drawW, Math.max(0, (posX / 100) * pw - drawW / 2));
      // PDF y-axis starts at bottom
      const y = Math.min(ph - drawH, Math.max(0, ph - (posY / 100) * ph - drawH / 2));

      page.drawImage(sigImage, { x, y, width: drawW, height: drawH });

      const saved = await doc.save();
      downloadBlob(
        new Blob([new Uint8Array(saved)], { type: 'application/pdf' }),
        `${stripExtension(file.name)}-signed.pdf`
      );
    } catch {
      setError('Failed to embed signature onto this PDF.');
    } finally {
      setSaving(false);
    }
  };

  if (!file) {
    return (
      <div className="space-y-4">
        <DropZone
          accept="application/pdf,.pdf"
          label="Upload a PDF to add your signature"
          hint="Draw with your mouse or finger, or type your name, then click anywhere on the page to place it."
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
      {/* Signature Creator */}
      <div className="space-y-4 rounded-2xl border border-border-subtle bg-inset p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-border-subtle bg-surface p-1">
            <button
              type="button"
              onClick={() => {
                setSignMode('draw');
                setSigDataUrl(null);
              }}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors ${
                signMode === 'draw'
                  ? 'bg-red-500/15 text-red-700 dark:text-red-200'
                  : 'text-fg-secondary hover:text-fg'
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              Draw
            </button>
            <button
              type="button"
              onClick={() => setSignMode('type')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors ${
                signMode === 'type'
                  ? 'bg-red-500/15 text-red-700 dark:text-red-200'
                  : 'text-fg-secondary hover:text-fg'
              }`}
            >
              <Type className="h-3.5 w-3.5" />
              Type
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-fg-secondary">Ink:</span>
            {INK_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-label={c.label}
                onClick={() => setInkColor(c.id)}
                style={{ backgroundColor: c.id }}
                className={`h-8 w-8 rounded-full border-2 transition-transform ${
                  inkColor === c.id ? 'scale-110 border-cyan-400' : 'border-white/50'
                }`}
              />
            ))}
          </div>
        </div>

        {signMode === 'draw' ? (
          <div className="space-y-2">
            <div className="overflow-hidden rounded-xl border border-border-subtle bg-white">
              <canvas
                ref={drawCanvasRef}
                width={600}
                height={180}
                onPointerDown={handleDrawStart}
                onPointerMove={handleDrawMove}
                onPointerUp={handleDrawEnd}
                onPointerCancel={handleDrawEnd}
                style={{ touchAction: 'none' }}
                className="h-36 w-full cursor-crosshair"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-fg-muted">Draw inside the white box with mouse or touch.</span>
              <button
                type="button"
                onClick={clearDrawing}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-medium text-fg-secondary hover:text-fg"
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <input
              type="text"
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              placeholder="Type your full name..."
              className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3.5 text-sm text-fg focus:border-red-500/50 focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              {TYPE_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setTypeStyle(st.id)}
                  className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-medium ${
                    typeStyle === st.id
                      ? 'border-red-500/50 bg-red-500/15 text-red-700 dark:text-red-200'
                      : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Placement Preview */}
      <div className="space-y-3 rounded-2xl border border-border-subtle bg-inset p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border-subtle bg-surface text-fg disabled:opacity-30"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium text-fg">
              Page {currentPage} of {pageCount}
            </span>
            <button
              type="button"
              disabled={currentPage >= pageCount}
              onClick={() => setCurrentPage((p) => Math.min(pageCount, p + 1))}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border-subtle bg-surface text-fg disabled:opacity-30"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPosX(28);
                setPosY(82);
              }}
              className="min-h-[38px] rounded-lg border border-border-subtle bg-surface px-2.5 text-xs text-fg-secondary hover:text-fg"
            >
              Bottom Left
            </button>
            <button
              type="button"
              onClick={() => {
                setPosX(50);
                setPosY(50);
              }}
              className="min-h-[38px] rounded-lg border border-border-subtle bg-surface px-2.5 text-xs text-fg-secondary hover:text-fg"
            >
              Center
            </button>
            <button
              type="button"
              onClick={() => {
                setPosX(72);
                setPosY(82);
              }}
              className="min-h-[38px] rounded-lg border border-border-subtle bg-surface px-2.5 text-xs text-fg-secondary hover:text-fg"
            >
              Bottom Right
            </button>
          </div>
        </div>

        <div className="flex justify-center overflow-auto rounded-xl bg-surface/60 p-3">
          <div
            ref={previewContainerRef}
            onClick={handlePreviewClick}
            className="relative inline-block cursor-pointer select-none overflow-hidden rounded-lg border border-border-subtle bg-white shadow-md"
          >
            {pagePreviewUrl && (
              <img
                src={pagePreviewUrl}
                alt={`PDF Page ${currentPage}`}
                draggable={false}
                className="block max-h-[28rem] w-auto max-w-full"
              />
            )}
            {sigDataUrl && (
              <img
                src={sigDataUrl}
                alt="Signature placement"
                style={{
                  left: `${posX}%`,
                  top: `${posY}%`,
                  width: `${sigWidthPct}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="pointer-events-none absolute rounded border border-dashed border-cyan-500/80 bg-cyan-500/5"
              />
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-3">
            <span className="shrink-0 text-xs text-fg-secondary">Signature size:</span>
            <input
              type="range"
              min={12}
              max={55}
              value={sigWidthPct}
              onChange={(e) => setSigWidthPct(Number(e.target.value))}
              className="h-2 w-full max-w-[12rem] cursor-pointer accent-cyan-500"
            />
            <span className="font-mono text-xs text-fg-muted">{sigWidthPct}%</span>
          </div>
          <span className="text-xs text-fg-muted">Tap anywhere on the page to move signature</span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => {
            setFile(null);
            setPdfBytes(null);
            setPageCount(0);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-fg-secondary hover:text-fg"
        >
          <RotateCcw className="h-4 w-4" />
          New PDF
        </button>
        <button
          type="button"
          disabled={!sigDataUrl || saving}
          onClick={handleDownloadSigned}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          {saving ? 'Signing PDF…' : 'Download Signed PDF'}
        </button>
      </div>
    </div>
  );
}
