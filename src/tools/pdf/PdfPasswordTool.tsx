import { useState } from 'react';
import { PDFDocument } from '@cantoo/pdf-lib';
import { Eye, EyeOff, Lock, RotateCcw } from 'lucide-react';
import { DropZone } from '../../components/workspace/DropZone';
import { downloadBlob, formatBytes, stripExtension } from '../../lib/format';

export function PdfPasswordTool() {
  const [file, setFile] = useState<File | null>(null);
  const [userPassword, setUserPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(false);
  const [allowModifying, setAllowModifying] = useState(false);

  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleProtect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    if (!userPassword.trim()) {
      setError('Please enter a password to lock this PDF.');
      return;
    }

    setWorking(true);
    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes);

      doc.encrypt({
        userPassword: userPassword.trim(),
        ownerPassword: ownerPassword.trim() || userPassword.trim(),
        permissions: {
          printing: allowPrinting ? 'highResolution' : false,
          copying: allowCopying,
          modifying: allowModifying,
          annotating: allowModifying,
          fillingForms: allowModifying,
          contentAccessibility: allowCopying,
          documentAssembly: allowModifying,
        },
      });

      const saved = await doc.save();
      downloadBlob(
        new Blob([new Uint8Array(saved)], { type: 'application/pdf' }),
        `${stripExtension(file.name)}-protected.pdf`
      );
    } catch {
      setError('Could not lock this PDF. It may already be encrypted or corrupted.');
    } finally {
      setWorking(false);
    }
  };

  if (!file) {
    return (
      <div className="space-y-4">
        <DropZone
          accept="application/pdf,.pdf"
          label="Upload a PDF to protect with a password"
          hint="Encrypt your PDF locally and choose whether others can print, copy, or edit it."
          buttonLabel="Choose PDF"
          supportedFormats={['PDF']}
          onFiles={(files) => {
            const first = files[0];
            if (first) {
              setError(null);
              setFile(first);
            }
          }}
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
    <form onSubmit={handleProtect} className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-inset p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-fg">{file.name}</p>
          <p className="text-xs text-fg-secondary">{formatBytes(file.size)}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFile(null);
            setUserPassword('');
            setOwnerPassword('');
            setError(null);
          }}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-medium text-fg-secondary hover:text-fg"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Choose Another PDF
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border-subtle bg-inset p-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pdf-open-pw" className="mb-1.5 block text-xs font-medium text-fg-secondary">
            Password to open PDF <span className="text-rose-500">*</span>
          </label>
          <div className="relative flex items-center">
            <input
              id="pdf-open-pw"
              type={showPassword ? 'text' : 'password'}
              value={userPassword}
              onChange={(e) => setUserPassword(e.target.value)}
              placeholder="Enter strong password..."
              className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface pl-3.5 pr-11 text-sm text-fg focus:border-rose-500/50 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-1 inline-flex h-10 w-10 items-center justify-center rounded-lg text-fg-muted hover:text-fg"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="pdf-owner-pw" className="mb-1.5 block text-xs font-medium text-fg-secondary">
            Owner / admin password (optional)
          </label>
          <input
            id="pdf-owner-pw"
            type={showPassword ? 'text' : 'password'}
            value={ownerPassword}
            onChange={(e) => setOwnerPassword(e.target.value)}
            placeholder="Defaults to the same password"
            className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3.5 text-sm text-fg focus:border-rose-500/50 focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-2.5 rounded-2xl border border-border-subtle bg-inset p-4">
        <p className="text-xs font-semibold text-fg">Permissions after unlocking</p>
        <div className="flex flex-wrap gap-2.5">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 text-sm text-fg">
            <input
              type="checkbox"
              checked={allowPrinting}
              onChange={(e) => setAllowPrinting(e.target.checked)}
              className="h-4 w-4 accent-rose-500"
            />
            Allow printing
          </label>
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 text-sm text-fg">
            <input
              type="checkbox"
              checked={allowCopying}
              onChange={(e) => setAllowCopying(e.target.checked)}
              className="h-4 w-4 accent-rose-500"
            />
            Allow copying text
          </label>
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 text-sm text-fg">
            <input
              type="checkbox"
              checked={allowModifying}
              onChange={(e) => setAllowModifying(e.target.checked)}
              className="h-4 w-4 accent-rose-500"
            />
            Allow editing
          </label>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={working || !userPassword.trim()}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40 sm:w-auto"
        >
          <Lock className="h-4 w-4" />
          {working ? 'Locking PDF…' : 'Protect & Download PDF'}
        </button>
      </div>
    </form>
  );
}
