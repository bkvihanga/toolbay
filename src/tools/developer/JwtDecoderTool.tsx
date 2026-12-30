import { useMemo, useState } from 'react';
import { Clock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { CopyButton } from '../../components/workspace/CopyButton';

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfMDFOWEJLVjkiLCJuYW1lIjoiQi4gSy4gVmloYW5nYSBBc2hpbnNhIiwibGFiIjoiTmV4dXNCS1YgTGFicyIsInJvbGUiOiJidWlsZGVyIiwiaWF0IjoxNzMwMDAwMDAwLCJleHAiOjE5MDAwMDAwMDB9.dGVzdF9zaWduYXR1cmVfZm9yX2xvY2FsX3ByZXZpZXc';

function decodeBase64Url(segment: string): string {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function formatEpoch(value: unknown): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return new Date(value * 1000).toLocaleString();
}

export function JwtDecoderTool() {
  const [token, setToken] = useState(SAMPLE_JWT);

  const decoded = useMemo(() => {
    const trimmed = token.trim();
    if (!trimmed) return { ok: false as const, error: 'Paste a JWT token to read it offline.' };

    const parts = trimmed.split('.');
    if (parts.length !== 3) {
      return {
        ok: false as const,
        error: `Expected 3 dot-separated parts (header.payload.signature), got ${parts.length}.`,
      };
    }

    try {
      const headerJson = decodeBase64Url(parts[0]);
      const payloadJson = decodeBase64Url(parts[1]);
      const header = JSON.parse(headerJson) as Record<string, unknown>;
      const payload = JSON.parse(payloadJson) as Record<string, unknown>;
      return {
        ok: true as const,
        header,
        payload,
        headerPretty: JSON.stringify(header, null, 2),
        payloadPretty: JSON.stringify(payload, null, 2),
        signature: parts[2],
      };
    } catch {
      return { ok: false as const, error: 'Could not decode this token. Check that it is valid.' };
    }
  }, [token]);

  const nowSec = Math.floor(Date.now() / 1000);
  const exp = decoded.ok && typeof decoded.payload.exp === 'number' ? decoded.payload.exp : null;
  const isExpired = exp !== null && exp < nowSec;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <p>
          Tokens are decoded right in your browser and never sent over the internet. Signatures are
          shown for inspection only.
        </p>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label
            htmlFor="jwt-input"
            className="font-mono text-[10px] uppercase tracking-wider text-fg-muted"
          >
            Encoded JWT
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setToken(SAMPLE_JWT)}
              className="font-mono text-[10px] text-cyan-600 hover:underline dark:text-cyan-400"
            >
              Load Sample JWT
            </button>
            <button
              type="button"
              onClick={() => setToken('')}
              className="font-mono text-[10px] text-fg-muted hover:text-fg"
            >
              Clear
            </button>
          </div>
        </div>
        <textarea
          id="jwt-input"
          rows={4}
          spellCheck={false}
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
          className="w-full rounded-xl border border-border-subtle bg-inset p-3 font-mono text-xs break-all text-fg placeholder:text-fg-muted focus:border-cyan-500/50 focus:outline-none"
        />
      </div>

      {!decoded.ok ? (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{decoded.error}</span>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Claims summary bar */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border-subtle bg-inset px-4 py-3 font-mono text-xs">
            <span className="text-fg-secondary">
              alg:{' '}
              <span className="text-cyan-700 dark:text-cyan-300">
                {String(decoded.header.alg ?? 'unknown')}
              </span>
            </span>
            {exp !== null && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] ${
                  isExpired
                    ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                <Clock className="h-3 w-3" />
                {isExpired ? 'Expired' : 'Active (expires later)'}
              </span>
            )}
            {formatEpoch(decoded.payload.iat) && (
              <span className="text-fg-muted">issued: {formatEpoch(decoded.payload.iat)}</span>
            )}
            {formatEpoch(decoded.payload.exp) && (
              <span className="text-fg-muted">expires: {formatEpoch(decoded.payload.exp)}</span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-border-subtle bg-inset p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                  Header
                </span>
                <CopyButton size="xs" value={decoded.headerPretty} />
              </div>
              <pre className="overflow-auto font-mono text-xs leading-relaxed text-fg">
                {decoded.headerPretty}
              </pre>
            </div>

            <div className="rounded-xl border border-border-subtle bg-inset p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Payload Claims
                </span>
                <CopyButton size="xs" value={decoded.payloadPretty} />
              </div>
              <pre className="overflow-auto font-mono text-xs leading-relaxed text-fg">
                {decoded.payloadPretty}
              </pre>
            </div>
          </div>

          <div className="rounded-xl border border-border-subtle bg-inset p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-fg-muted">
                Signature Part
              </span>
              <CopyButton size="xs" value={decoded.signature} />
            </div>
            <code className="block break-all font-mono text-xs text-fg-secondary">
              {decoded.signature}
            </code>
          </div>
        </div>
      )}
    </div>
  );
}
