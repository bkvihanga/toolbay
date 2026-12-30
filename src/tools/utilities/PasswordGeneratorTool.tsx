import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { CopyButton } from '../../components/workspace/CopyButton';

type GeneratorMode = 'password' | 'passphrase' | 'apikey';

const WORDLIST = [
  'anchor', 'aurora', 'beacon', 'breeze', 'canyon', 'carbon', 'cedar', 'cipher',
  'citadel', 'cobalt', 'comet', 'compass', 'copper', 'coral', 'crest', 'crystal',
  'delta', 'drift', 'ember', 'falcon', 'fjord', 'flint', 'forest', 'forge',
  'fossil', 'frost', 'galaxy', 'glacier', 'granite', 'harbor', 'horizon', 'index',
  'island', 'jasper', 'kernel', 'lantern', 'ledger', 'linen', 'lumen', 'magnet',
  'maple', 'marble', 'meadow', 'meridian', 'mesa', 'meteor', 'mint', 'module',
  'monarch', 'mosaic', 'nebula', 'nectar', 'nickel', 'nomad', 'nova', 'oasis',
  'obsidian', 'ocean', 'octave', 'onyx', 'orbit', 'origin', 'osprey', 'ozone',
  'packet', 'paddle', 'pebble', 'photon', 'pillar', 'planet', 'plasma', 'polar',
  'portal', 'prism', 'pulse', 'quartz', 'radar', 'raven', 'reactor', 'reef',
  'relay', 'ridge', 'ripple', 'rocket', 'router', 'saffron', 'saturn', 'scalar',
  'sector', 'sensor', 'shadow', 'signal', 'silver', 'slate', 'socket', 'solar',
  'sonar', 'spark', 'sphere', 'spire', 'sprint', 'spruce', 'static', 'strata',
  'stream', 'summit', 'switch', 'symbol', 'syntax', 'talent', 'tensor', 'thistle',
  'timber', 'token', 'topaz', 'torrent', 'tower', 'trace', 'tundra', 'turbine',
  'uplink', 'valley', 'vector', 'velvet', 'vertex', 'vessel', 'vista', 'vortex',
  'warden', 'window', 'winter', 'wizard', 'zenith', 'zephyr',
];

function randomInt(max: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

function generatePassword(
  length: number,
  opts: { upper: boolean; lower: boolean; digits: boolean; symbols: boolean }
): { value: string; entropy: number } {
  let pool = '';
  if (opts.upper) pool += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (opts.lower) pool += 'abcdefghijklmnopqrstuvwxyz';
  if (opts.digits) pool += '0123456789';
  if (opts.symbols) pool += '!@#$%^&*()-_=+[]{}';
  if (!pool) pool = 'abcdefghijklmnopqrstuvwxyz0123456789';

  let out = '';
  for (let i = 0; i < length; i++) {
    out += pool[randomInt(pool.length)];
  }
  const entropy = Math.round(length * Math.log2(pool.length));
  return { value: out, entropy };
}

function generatePassphrase(words: number, separator: string): { value: string; entropy: number } {
  const picked: string[] = [];
  for (let i = 0; i < words; i++) {
    picked.push(WORDLIST[randomInt(WORDLIST.length)]);
  }
  const entropy = Math.round(words * Math.log2(WORDLIST.length));
  return { value: picked.join(separator), entropy };
}

function generateApiKey(
  byteCount: number,
  encoding: 'hex' | 'base64url'
): { value: string; entropy: number } {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  let value: string;
  if (encoding === 'hex') {
    value = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } else {
    let bin = '';
    bytes.forEach((b) => {
      bin += String.fromCharCode(b);
    });
    value = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return { value, entropy: byteCount * 8 };
}

function strengthLabel(entropy: number): { label: string; color: string; pct: number } {
  if (entropy >= 100) return { label: 'Very Strong', color: 'bg-emerald-500', pct: 100 };
  if (entropy >= 75) return { label: 'Strong', color: 'bg-cyan-500', pct: 78 };
  if (entropy >= 50) return { label: 'Moderate', color: 'bg-amber-500', pct: 55 };
  return { label: 'Weak', color: 'bg-red-500', pct: 30 };
}

export function PasswordGeneratorTool() {
  const [mode, setMode] = useState<GeneratorMode>('password');
  const [length, setLength] = useState(20);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [digits, setDigits] = useState(true);
  const [symbols, setSymbols] = useState(true);

  const [wordCount, setWordCount] = useState(5);
  const [separator, setSeparator] = useState('-');

  const [keyBytes, setKeyBytes] = useState(32);
  const [keyEncoding, setKeyEncoding] = useState<'hex' | 'base64url'>('base64url');

  const [batchMode, setBatchMode] = useState(false);
  const [results, setResults] = useState<Array<{ value: string; entropy: number }>>([]);

  const regenerate = useCallback(() => {
    const count = batchMode ? 5 : 1;
    const next: Array<{ value: string; entropy: number }> = [];
    for (let i = 0; i < count; i++) {
      if (mode === 'password') {
        next.push(generatePassword(length, { upper, lower, digits, symbols }));
      } else if (mode === 'passphrase') {
        next.push(generatePassphrase(wordCount, separator));
      } else {
        next.push(generateApiKey(keyBytes, keyEncoding));
      }
    }
    setResults(next);
  }, [batchMode, digits, keyBytes, keyEncoding, length, lower, mode, separator, symbols, upper, wordCount]);

  useEffect(() => {
    regenerate();
  }, [regenerate]);

  const primary = results[0] ?? { value: '', entropy: 0 };
  const strength = strengthLabel(primary.entropy);

  return (
    <div className="space-y-5">
      {/* Mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-border-subtle bg-inset p-1">
          {(
            [
              ['password', 'Password'],
              ['passphrase', 'Passphrase'],
              ['apikey', 'API Key'],
            ] as Array<[GeneratorMode, string]>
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

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-fg-secondary">
          <input
            type="checkbox"
            checked={batchMode}
            onChange={(e) => setBatchMode(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-cyan-500"
          />
          Generate 5 at once
        </label>
      </div>

      {/* Output box */}
      <div className="rounded-xl border border-border-subtle bg-inset p-4">
        <div className="space-y-2.5">
          {results.map((item, idx) => (
            <div
              key={`${idx}-${item.value}`}
              className="flex flex-col gap-2 rounded-lg border border-border-subtle bg-surface p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <code className="break-all font-mono text-sm text-fg sm:text-[15px]">
                {item.value}
              </code>
              <CopyButton value={item.value} size="xs" className="shrink-0 self-end sm:self-center" />
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-3">
            <div className="h-1.5 w-full max-w-[10rem] overflow-hidden rounded-full bg-border-subtle">
              <div
                className={`h-full rounded-full transition-all duration-200 ${strength.color}`}
                style={{ width: `${strength.pct}%` }}
              />
            </div>
            <span className="font-mono text-xs text-fg">{strength.label}</span>
            <span className="font-mono text-[11px] text-fg-muted tabular-nums">
              ~{primary.entropy} bits
            </span>
          </div>

          <button
            type="button"
            onClick={regenerate}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Regenerate
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-border-subtle bg-inset p-4">
        {mode === 'password' && (
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-fg-secondary">
                <span>Length</span>
                <span className="text-fg tabular-nums">{length} characters</span>
              </div>
              <input
                type="range"
                min={8}
                max={64}
                value={length}
                onChange={(e) => setLength(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-border-subtle accent-cyan-500"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                ['Uppercase (A-Z)', upper, setUpper],
                ['Lowercase (a-z)', lower, setLower],
                ['Numbers (0-9)', digits, setDigits],
                ['Symbols (!@#)', symbols, setSymbols],
              ].map(([label, checked, setter]) => (
                <label
                  key={label as string}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-fg-secondary hover:text-fg"
                >
                  <input
                    type="checkbox"
                    checked={checked as boolean}
                    onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                    className="h-3.5 w-3.5 accent-cyan-500"
                  />
                  {label as string}
                </label>
              ))}
            </div>
          </div>
        )}

        {mode === 'passphrase' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-fg-secondary">
                <span>Word Count</span>
                <span className="text-fg tabular-nums">{wordCount} words</span>
              </div>
              <input
                type="range"
                min={3}
                max={9}
                value={wordCount}
                onChange={(e) => setWordCount(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-border-subtle accent-cyan-500"
              />
            </div>
            <div>
              <span className="mb-1.5 block font-mono text-[11px] text-fg-secondary">Separator</span>
              <div className="flex gap-2">
                {['-', '_', '.', ' '].map((sep) => (
                  <button
                    key={sep}
                    type="button"
                    onClick={() => setSeparator(sep)}
                    className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
                      separator === sep
                        ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
                        : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                    }`}
                  >
                    {sep === ' ' ? 'space' : sep}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {mode === 'apikey' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-fg-secondary">
                <span>Key Strength</span>
                <span className="text-fg tabular-nums">{keyBytes} bytes ({keyBytes * 8} bits)</span>
              </div>
              <input
                type="range"
                min={16}
                max={64}
                step={8}
                value={keyBytes}
                onChange={(e) => setKeyBytes(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-border-subtle accent-cyan-500"
              />
            </div>
            <div>
              <span className="mb-1.5 block font-mono text-[11px] text-fg-secondary">Format</span>
              <div className="flex gap-2">
                {(['base64url', 'hex'] as const).map((enc) => (
                  <button
                    key={enc}
                    type="button"
                    onClick={() => setKeyEncoding(enc)}
                    className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
                      keyEncoding === enc
                        ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
                        : 'border-border-subtle bg-surface text-fg-secondary hover:text-fg'
                    }`}
                  >
                    {enc}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
