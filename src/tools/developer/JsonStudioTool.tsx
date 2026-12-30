import { useMemo, useState } from 'react';
import { Download, Minimize2, Sparkles, SortAsc } from 'lucide-react';
import { CopyButton } from '../../components/workspace/CopyButton';
import { downloadText, formatBytes } from '../../lib/format';

const SAMPLE_JSON = JSON.stringify(
  {
    app: 'ToolBay',
    author: 'B. K. Vihanga Ashinsa',
    lab: 'NexusBKV Labs',
    privacy: { localOnly: true, uploadsBytes: 0 },
    categories: ['Image', 'PDF', 'Utilities', 'Developer'],
    version: '1.0.0',
  },
  null,
  2
);

function sortObjectKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortObjectKeys);
  if (value !== null && typeof value === 'object') {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortObjectKeys((value as Record<string, unknown>)[key]);
        return acc;
      }, {});
  }
  return value;
}

function measureJson(value: unknown, depth = 1): { keys: number; maxDepth: number } {
  if (Array.isArray(value)) {
    let keys = 0;
    let maxDepth = depth;
    for (const item of value) {
      const m = measureJson(item, depth + 1);
      keys += m.keys;
      maxDepth = Math.max(maxDepth, m.maxDepth);
    }
    return { keys, maxDepth };
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    let keys = entries.length;
    let maxDepth = depth;
    for (const [, v] of entries) {
      const m = measureJson(v, depth + 1);
      keys += m.keys;
      maxDepth = Math.max(maxDepth, m.maxDepth);
    }
    return { keys, maxDepth };
  }
  return { keys: 0, maxDepth: depth - 1 };
}

export function JsonStudioTool() {
  const [input, setInput] = useState(SAMPLE_JSON);
  const [indent, setIndent] = useState<2 | 4>(2);
  const [output, setOutput] = useState(SAMPLE_JSON);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const diagnostics = useMemo(() => {
    try {
      const parsed: unknown = JSON.parse(input);
      const stats = measureJson(parsed);
      return {
        valid: true as const,
        parsed,
        bytes: new TextEncoder().encode(input).length,
        keys: stats.keys,
        depth: stats.maxDepth,
      };
    } catch (err) {
      return {
        valid: false as const,
        error: err instanceof Error ? err.message : 'Invalid JSON syntax',
      };
    }
  }, [input]);

  const applyTransform = (mode: 'format' | 'minify' | 'sort') => {
    if (!diagnostics.valid) {
      setStatusMessage(null);
      return;
    }
    let next = '';
    if (mode === 'format') {
      next = JSON.stringify(diagnostics.parsed, null, indent);
      setStatusMessage(`Formatted (${indent} spaces)`);
    } else if (mode === 'minify') {
      next = JSON.stringify(diagnostics.parsed);
      setStatusMessage('Minified');
    } else {
      next = JSON.stringify(sortObjectKeys(diagnostics.parsed), null, indent);
      setStatusMessage('Keys sorted alphabetically');
    }
    setOutput(next);
  };

  return (
    <div className="space-y-4">
      {/* Action bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!diagnostics.valid}
            onClick={() => applyTransform('format')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-40"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Format
          </button>
          <button
            type="button"
            disabled={!diagnostics.valid}
            onClick={() => applyTransform('minify')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-inset px-3 py-1.5 text-xs font-medium text-fg hover:border-cyan-500/45 disabled:opacity-40"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            Minify
          </button>
          <button
            type="button"
            disabled={!diagnostics.valid}
            onClick={() => applyTransform('sort')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-inset px-3 py-1.5 text-xs font-medium text-fg hover:border-cyan-500/45 disabled:opacity-40"
          >
            <SortAsc className="h-3.5 w-3.5" />
            Sort Keys
          </button>
          <select
            aria-label="Indentation size"
            value={indent}
            onChange={(e) => setIndent(Number(e.target.value) as 2 | 4)}
            className="rounded-lg border border-border-subtle bg-inset px-2 py-1.5 font-mono text-xs text-fg focus:outline-none"
          >
            <option value={2}>2 spaces</option>
            <option value={4}>4 spaces</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setInput(SAMPLE_JSON);
              setOutput(SAMPLE_JSON);
              setStatusMessage('Sample loaded');
            }}
            className="rounded-lg border border-border-subtle bg-inset px-2.5 py-1.5 text-xs text-fg-secondary hover:text-fg"
          >
            Load Sample
          </button>
          <CopyButton size="xs" value={output} label="Copy" />
          <button
            type="button"
            onClick={() => downloadText(output, 'toolbay-formatted.json', 'application/json')}
            className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-inset px-2.5 py-1.5 text-xs text-fg hover:border-cyan-500/45"
          >
            <Download className="h-3.5 w-3.5" />
            .json
          </button>
        </div>
      </div>

      {/* Split editor */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-fg-muted">
            <span>Input JSON</span>
            {diagnostics.valid ? (
              <span className="text-emerald-700 dark:text-emerald-400">Valid JSON</span>
            ) : (
              <span className="text-red-700 dark:text-red-400">Syntax Error</span>
            )}
          </div>
          <textarea
            rows={14}
            spellCheck={false}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="w-full rounded-xl border border-border-subtle bg-inset p-3 font-mono text-xs leading-relaxed text-fg focus:border-cyan-500/50 focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-fg-muted">
            <span>Output</span>
            <span className="text-cyan-600 dark:text-cyan-400">{statusMessage ?? 'Ready'}</span>
          </div>
          <pre className="h-[268px] w-full overflow-auto rounded-xl border border-border-subtle bg-inset p-3 font-mono text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
            {diagnostics.valid ? output : `// Error: ${diagnostics.error}`}
          </pre>
        </div>
      </div>

      {/* Stats */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-border-subtle bg-inset px-4 py-2.5 font-mono text-[11px] text-fg-secondary">
        {diagnostics.valid ? (
          <>
            <span>Size: {formatBytes(diagnostics.bytes)}</span>
            <span>Keys: {diagnostics.keys}</span>
            <span>Max Depth: {diagnostics.depth}</span>
          </>
        ) : (
          <span className="text-red-700 dark:text-red-300">{diagnostics.error}</span>
        )}
      </div>
    </div>
  );
}
