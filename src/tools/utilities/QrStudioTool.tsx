import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Wifi } from 'lucide-react';
import { downloadBlob, downloadText } from '../../lib/format';

type ErrorLevel = 'L' | 'M' | 'Q' | 'H';

export function QrStudioTool() {
  const [content, setContent] = useState('https://nexusbkv.vercel.app');
  const [level, setLevel] = useState<ErrorLevel>('M');
  const [fgColor, setFgColor] = useState('#111317');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [size, setSize] = useState(512);
  const [svgString, setSvgString] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const payload = content.trim() || ' ';

    QRCode.toString(payload, {
      type: 'svg',
      errorCorrectionLevel: level,
      margin: 2,
      color: { dark: fgColor, light: bgColor },
    })
      .then((svg) => {
        if (!cancelled) {
          setSvgString(svg);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Text is too long for this error correction level.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bgColor, content, fgColor, level]);

  const handleDownloadPng = async () => {
    try {
      const dataUrl = await QRCode.toDataURL(content.trim() || ' ', {
        width: size,
        margin: 2,
        errorCorrectionLevel: level,
        color: { dark: fgColor, light: bgColor },
      });
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      downloadBlob(blob, 'toolbay-qr.png');
    } catch {
      setError('Failed to create PNG image.');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
      <div className="space-y-4 md:col-span-7">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="qr-payload"
              className="font-mono text-[10px] uppercase tracking-wider text-fg-muted"
            >
              Link, Text, or Wi-Fi Details
            </label>
            <button
              type="button"
              onClick={() => setContent('WIFI:T:WPA;S:MyNetwork;P:SecretPass123;;')}
              className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-inset px-2 py-0.5 font-mono text-[10px] text-cyan-600 hover:border-cyan-500/45 dark:text-cyan-400"
            >
              <Wifi className="h-3 w-3" />
              Wi-Fi Preset
            </button>
          </div>
          <textarea
            id="qr-payload"
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="https://example.com or plain text..."
            className="w-full rounded-xl border border-border-subtle bg-inset p-3 font-mono text-xs text-fg placeholder:text-fg-muted focus:border-cyan-500/50 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="col-span-2 sm:col-span-2">
            <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-fg-muted">
              Error Recovery
            </span>
            <div className="grid grid-cols-4 gap-1">
              {(['L', 'M', 'Q', 'H'] as ErrorLevel[]).map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setLevel(lv)}
                  className={`rounded-lg border py-1.5 font-mono text-xs transition-colors ${
                    level === lv
                      ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
                      : 'border-border-subtle bg-inset text-fg-secondary hover:text-fg'
                  }`}
                >
                  {lv}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="qr-fg"
              className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-fg-muted"
            >
              Code Color
            </label>
            <input
              id="qr-fg"
              type="color"
              value={fgColor}
              onChange={(e) => setFgColor(e.target.value)}
              className="h-[34px] w-full cursor-pointer rounded-lg border border-border-subtle bg-inset p-1"
            />
          </div>

          <div>
            <label
              htmlFor="qr-bg"
              className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-fg-muted"
            >
              Background
            </label>
            <input
              id="qr-bg"
              type="color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="h-[34px] w-full cursor-pointer rounded-lg border border-border-subtle bg-inset p-1"
            />
          </div>
        </div>

        <div>
          <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-fg-muted">
            PNG Export Size
          </span>
          <div className="flex gap-2">
            {[256, 512, 1024].map((px) => (
              <button
                key={px}
                type="button"
                onClick={() => setSize(px)}
                className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
                  size === px
                    ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
                    : 'border-border-subtle bg-inset text-fg-secondary hover:text-fg'
                }`}
              >
                {px}px
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
      </div>

      <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-border-subtle bg-inset p-5 md:col-span-5">
        <div
          className="flex h-56 w-56 items-center justify-center overflow-hidden rounded-xl border border-border-subtle p-2 [&>svg]:h-full [&>svg]:w-full"
          style={{ backgroundColor: bgColor }}
          dangerouslySetInnerHTML={{ __html: svgString }}
        />

        <div className="grid w-full grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!svgString}
            onClick={() => downloadText(svgString, 'toolbay-qr.svg', 'image/svg+xml')}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-fg transition-colors hover:border-cyan-500/45 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            SVG
          </button>
          <button
            type="button"
            disabled={!svgString}
            onClick={handleDownloadPng}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            PNG ({size}px)
          </button>
        </div>
      </div>
    </div>
  );
}
