import { useRef, useState } from 'react';
import { Lock, Upload, UploadCloud } from 'lucide-react';

interface DropZoneProps {
  accept: string;
  multiple?: boolean;
  label: string;
  hint: string;
  buttonLabel?: string;
  supportedFormats?: string[];
  onFiles: (files: File[]) => void;
  compact?: boolean;
}

export function DropZone({
  accept,
  multiple = false,
  label,
  hint,
  buttonLabel = 'Choose File',
  supportedFormats,
  onFiles,
  compact = false,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const openFilePicker = () => {
    inputRef.current?.click();
  };

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    onFiles(Array.from(fileList));
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={openFilePicker}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openFilePicker();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/50 ${
        compact ? 'px-4 py-6' : 'px-6 py-10 sm:py-12'
      } ${
        dragging
          ? 'border-cyan-500 bg-cyan-500/10'
          : 'border-border-strong bg-inset hover:border-cyan-500/60 hover:bg-surface-hover'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      <span
        className={`flex items-center justify-center rounded-2xl border transition-colors ${
          compact ? 'h-10 w-10' : 'h-14 w-14'
        } ${
          dragging
            ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
            : 'border-border-subtle bg-surface text-cyan-600 dark:text-cyan-400'
        }`}
      >
        <UploadCloud className={compact ? 'h-5 w-5' : 'h-7 w-7'} />
      </span>

      <p className={`font-semibold text-fg ${compact ? 'mt-3 text-sm' : 'mt-4 text-base'}`}>
        {label}
      </p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-fg-secondary sm:text-sm">{hint}</p>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          openFilePicker();
        }}
        className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 shadow-sm shadow-cyan-500/20 transition-all hover:from-cyan-400 hover:to-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/60"
      >
        <Upload className="h-4 w-4" />
        {buttonLabel}
      </button>

      {supportedFormats && supportedFormats.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
          <span className="text-[11px] font-medium text-fg-muted">Supports:</span>
          {supportedFormats.map((fmt) => (
            <span
              key={fmt}
              className="rounded-md border border-border-subtle bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-fg-secondary"
            >
              {fmt}
            </span>
          ))}
        </div>
      )}

      <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
        <Lock className="h-3 w-3" />
        Stays on your device · never uploaded
      </span>
    </div>
  );
}
