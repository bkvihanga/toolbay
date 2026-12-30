import { useEffect, useState } from 'react';
import { Download, Loader2, RefreshCw, RotateCcw, ScanText } from 'lucide-react';
import { CopyButton } from '../../components/workspace/CopyButton';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadText, stripExtension } from '../../lib/format';

const LANGUAGES = [
  { code: 'eng', label: 'English' },
  { code: 'spa', label: 'Spanish' },
  { code: 'fra', label: 'French' },
  { code: 'deu', label: 'German' },
  { code: 'por', label: 'Portuguese' },
  { code: 'ita', label: 'Italian' },
];

export function LocalOcrTool() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [language, setLanguage] = useState('eng');

  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const runOcr = async (targetFile: File, lang: string) => {
    setScanning(true);
    setProgress(5);
    setStatusLabel('Starting OCR engine…');
    setError(null);
    setText('');

    let worker: Awaited<ReturnType<(typeof import('tesseract.js'))['createWorker']>> | null = null;
    try {
      const { createWorker } = await import('tesseract.js');
      worker = await createWorker(lang, 1, {
        logger: (msg) => {
          if (msg.status === 'recognizing text') {
            setStatusLabel('Reading text from image…');
            setProgress(Math.max(15, Math.min(99, Math.round((msg.progress ?? 0) * 100))));
          } else if (msg.status.includes('loading')) {
            setStatusLabel('Loading language pack…');
            setProgress(Math.max(8, Math.min(50, Math.round((msg.progress ?? 0) * 50))));
          } else if (msg.status) {
            setStatusLabel('Preparing image…');
          }
        },
      });

      const result = await worker.recognize(targetFile);
      setText(result.data.text.trim());
      setProgress(100);
      setStatusLabel('Done');
    } catch {
      setError('Could not extract text from this image. Please check your connection and try again.');
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch {
          // Ignore terminate failure
        }
      }
      setScanning(false);
    }
  };

  const handleFiles = (files: File[]) => {
    const first = files[0];
    if (!first || !first.type.startsWith('image/')) return;
    setFile(first);
    void runOcr(first, language);
  };

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-5">
      {/* Language picker */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-inset p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="ocr-lang" className="text-xs font-medium text-fg-secondary">
            Language:
          </label>
          <select
            id="ocr-lang"
            value={language}
            disabled={scanning}
            onChange={(e) => setLanguage(e.target.value)}
            className="min-h-[44px] rounded-xl border border-border-subtle bg-surface px-3 text-sm text-fg focus:border-indigo-500/50 focus:outline-none disabled:opacity-50"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        {file && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={scanning}
              onClick={() => void runOcr(file, language)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-400 disabled:opacity-40"
            >
              <ScanText className="h-4 w-4" />
              Re-scan Image
            </button>
            <button
              type="button"
              disabled={scanning}
              onClick={() => {
                setFile(null);
                setText('');
                setProgress(0);
                setError(null);
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-medium text-fg-secondary hover:text-fg disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Image
            </button>
          </div>
        )}
      </div>

      {!file ? (
        <DropZone
          accept="image/*"
          label="Upload an image or screenshot to extract text"
          hint="Reads printed text from photos, receipts, notes, and screenshots privately in your browser."
          buttonLabel="Upload Image"
          supportedFormats={['JPG', 'PNG', 'WebP', 'BMP']}
          onFiles={handleFiles}
        />
      ) : (
        <div className="space-y-5">
          {scanning && (
            <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-fg">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                  {statusLabel}
                </span>
                <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-300 tabular-nums">
                  {progress}%
                </span>
              </div>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500 transition-all duration-200"
                  style={{ width: `${Math.max(4, progress)}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300 sm:flex-row sm:items-center">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void runOcr(file, language)}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-red-500 px-4 py-2 text-xs font-semibold text-white hover:bg-red-400"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="overflow-hidden rounded-2xl border border-border-subtle bg-inset lg:col-span-5">
              <div className="border-b border-border-subtle px-3.5 py-2.5 text-xs text-fg-muted">
                <span className="block truncate font-medium text-fg-secondary">{file.name}</span>
              </div>
              <div className="bg-checkerboard flex max-h-[22rem] min-h-[14rem] items-center justify-center p-3">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="OCR source"
                    className="max-h-[20rem] max-w-full rounded-lg object-contain"
                  />
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-inset p-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-fg">
                  Extracted Text{' '}
                  <span className="font-normal text-fg-muted">
                    ({wordCount} words · {text.length} chars)
                  </span>
                </span>
                <div className="flex gap-2">
                  <CopyButton value={text} label="Copy Text" size="xs" />
                  <button
                    type="button"
                    disabled={!text}
                    onClick={() => downloadText(text, `${stripExtension(file.name)}-ocr.txt`)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-fg-secondary hover:border-cyan-500/45 hover:text-fg disabled:opacity-40 sm:min-h-0"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .txt
                  </button>
                </div>
              </div>

              <textarea
                rows={10}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={scanning ? 'Extracting text…' : 'Extracted text will appear here.'}
                className="w-full flex-1 rounded-xl border border-border-subtle bg-surface p-3 text-sm leading-relaxed text-fg placeholder:text-fg-muted focus:border-indigo-500/50 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
