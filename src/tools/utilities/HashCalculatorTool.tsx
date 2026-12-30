import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { CopyButton } from '../../components/workspace/CopyButton';
import { DropZone } from '../../components/workspace/DropZone';
import { formatBytes } from '../../lib/format';

type HashAlgo = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';
const ALGOS: HashAlgo[] = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];

function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function HashCalculatorTool() {
  const [mode, setMode] = useState<'text' | 'file'>('text');
  const [text, setText] = useState('ToolBay — private file and text checksums');
  const [file, setFile] = useState<File | null>(null);
  const [hashes, setHashes] = useState<Record<HashAlgo, string>>({
    'SHA-1': '',
    'SHA-256': '',
    'SHA-384': '',
    'SHA-512': '',
  });
  const [expected, setExpected] = useState('');
  const [computing, setComputing] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const compute = async () => {
      let bytes: ArrayBuffer;
      if (mode === 'text') {
        bytes = new TextEncoder().encode(text).buffer as ArrayBuffer;
      } else {
        if (!file) {
          setHashes({ 'SHA-1': '', 'SHA-256': '', 'SHA-384': '', 'SHA-512': '' });
          return;
        }
        setComputing(true);
        bytes = await file.arrayBuffer();
      }

      const entries = await Promise.all(
        ALGOS.map(async (algo) => {
          const digest = await crypto.subtle.digest(algo, bytes);
          return [algo, bufferToHex(digest)] as const;
        })
      );

      if (!cancelled) {
        setHashes(Object.fromEntries(entries) as Record<HashAlgo, string>);
        setComputing(false);
      }
    };

    void compute();
    return () => {
      cancelled = true;
    };
  }, [file, mode, text]);

  const normalizedExpected = expected.trim().toLowerCase();
  const matchedAlgo = normalizedExpected
    ? ALGOS.find((algo) => hashes[algo] && hashes[algo].toLowerCase() === normalizedExpected)
    : undefined;

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl border border-border-subtle bg-inset p-1">
        {(
          [
            ['text', 'Text Input'],
            ['file', 'Local File'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === id
                ? 'bg-cyan-500/15 text-cyan-800 ring-1 ring-inset ring-cyan-500/40 dark:text-cyan-200'
                : 'text-fg-secondary hover:text-fg'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'text' ? (
        <div>
          <label
            htmlFor="hash-text-input"
            className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-fg-muted"
          >
            Input Text
          </label>
          <textarea
            id="hash-text-input"
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste or type text to hash..."
            className="w-full rounded-xl border border-border-subtle bg-inset p-3 font-mono text-xs leading-relaxed text-fg placeholder:text-fg-muted focus:border-cyan-500/50 focus:outline-none"
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          <DropZone
            accept="*/*"
            compact
            label={file ? `Selected: ${file.name} (${formatBytes(file.size)})` : 'Upload any file to calculate its checksums'}
            hint="Get SHA-1, SHA-256, SHA-384, and SHA-512 fingerprints right in your browser."
            buttonLabel="Choose File"
            supportedFormats={['Any file']}
            onFiles={(files) => {
              if (files[0]) setFile(files[0]);
            }}
          />
          {computing && (
            <p className="font-mono text-xs text-cyan-600 dark:text-cyan-400">Calculating checksums…</p>
          )}
        </div>
      )}

      {/* Verify input */}
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="expected-checksum"
            className="font-mono text-[10px] uppercase tracking-wider text-fg-muted"
          >
            Compare With Expected Checksum (Optional)
          </label>
          {normalizedExpected &&
            (matchedAlgo ? (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Exact match ({matchedAlgo})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-red-700 dark:text-red-400">
                <XCircle className="h-3.5 w-3.5" />
                No match
              </span>
            ))}
        </div>
        <input
          id="expected-checksum"
          type="text"
          value={expected}
          onChange={(e) => setExpected(e.target.value)}
          placeholder="Paste expected SHA-1 / SHA-256 / SHA-384 / SHA-512 checksum..."
          className={`w-full rounded-xl border bg-inset px-3 py-2.5 font-mono text-xs text-fg placeholder:text-fg-muted focus:outline-none ${
            !normalizedExpected
              ? 'border-border-subtle focus:border-cyan-500/50'
              : matchedAlgo
                ? 'border-emerald-500/50 bg-emerald-500/10'
                : 'border-red-500/45 bg-red-500/10'
          }`}
        />
      </div>

      {/* Results list */}
      <div className="space-y-2.5">
        {ALGOS.map((algo) => {
          const isMatch = matchedAlgo === algo;
          return (
            <div
              key={algo}
              className={`rounded-xl border p-3 transition-colors ${
                isMatch
                  ? 'border-emerald-500/45 bg-emerald-500/10'
                  : 'border-border-subtle bg-inset'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-cyan-600 dark:text-cyan-400">
                  {algo}
                </span>
                {hashes[algo] && <CopyButton size="xs" value={hashes[algo]} label="Copy" />}
              </div>
              <code className="block break-all font-mono text-xs text-fg">
                {hashes[algo] || '—'}
              </code>
            </div>
          );
        })}
      </div>
    </div>
  );
}
