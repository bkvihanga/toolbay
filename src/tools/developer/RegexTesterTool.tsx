import { useMemo, useState } from 'react';

interface MatchEntry {
  index: number;
  value: string;
  groups: string[];
}

const PRESETS = [
  { label: 'Email', pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}', flags: 'g' },
  { label: 'URL', pattern: 'https?:\\/\\/[^\\s]+', flags: 'gi' },
  {
    label: 'UUID',
    pattern: '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}',
    flags: 'gi',
  },
  { label: 'ISO Date', pattern: '(\\d{4})-(\\d{2})-(\\d{2})', flags: 'g' },
  { label: 'SemVer', pattern: '\\bv?(\\d+)\\.(\\d+)\\.(\\d+)(?:-[\\w.]+)?\\b', flags: 'g' },
];

const ALL_FLAGS = ['g', 'i', 'm', 's', 'u'] as const;
const MAX_MATCHES = 500;

export function RegexTesterTool() {
  const [pattern, setPattern] = useState('([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})');
  const [flags, setFlags] = useState('g');
  const [sample, setSample] = useState(
    'Reach NexusBKV Labs at hello@nexusbkv.dev or support@toolbay.local.\nRelease v1.0.0 shipped on 2026-12-30 with zero uploads.'
  );

  const toggleFlag = (flag: string) => {
    setFlags((prev) => (prev.includes(flag) ? prev.replace(flag, '') : prev + flag));
  };

  const result = useMemo(() => {
    if (!pattern) {
      return { valid: true as const, matches: [] as MatchEntry[], segments: [{ text: sample, match: false }] };
    }

    try {
      const regex = new RegExp(pattern, flags);
      const matches: MatchEntry[] = [];
      const segments: Array<{ text: string; match: boolean }> = [];
      let lastEnd = 0;

      if (flags.includes('g')) {
        let m: RegExpExecArray | null;
        while ((m = regex.exec(sample)) !== null && matches.length < MAX_MATCHES) {
          if (m.index > lastEnd) {
            segments.push({ text: sample.slice(lastEnd, m.index), match: false });
          }
          if (m[0].length > 0) {
            segments.push({ text: m[0], match: true });
          }
          lastEnd = m.index + m[0].length;
          matches.push({
            index: m.index,
            value: m[0],
            groups: m.slice(1).map((g) => g ?? 'undefined'),
          });
          // Guard against zero-length match infinite loops
          if (m[0].length === 0) {
            regex.lastIndex += 1;
          }
        }
      } else {
        const m = regex.exec(sample);
        if (m) {
          if (m.index > 0) segments.push({ text: sample.slice(0, m.index), match: false });
          if (m[0].length > 0) segments.push({ text: m[0], match: true });
          lastEnd = m.index + m[0].length;
          matches.push({
            index: m.index,
            value: m[0],
            groups: m.slice(1).map((g) => g ?? 'undefined'),
          });
        }
      }

      if (lastEnd < sample.length) {
        segments.push({ text: sample.slice(lastEnd), match: false });
      }

      return { valid: true as const, matches, segments };
    } catch (err) {
      return {
        valid: false as const,
        error: err instanceof Error ? err.message : 'Invalid regular expression',
      };
    }
  }, [flags, pattern, sample]);

  return (
    <div className="space-y-4">
      {/* Presets */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="pr-1 font-mono text-[10px] uppercase tracking-wider text-fg-muted">
          Presets
        </span>
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setPattern(preset.pattern);
              setFlags(preset.flags);
            }}
            className="rounded-full border border-border-subtle bg-inset px-2.5 py-0.5 text-[11px] text-fg-secondary transition-colors hover:border-cyan-500/45 hover:text-cyan-700 dark:hover:text-cyan-200"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Pattern + flags */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center rounded-xl border border-border-subtle bg-inset px-3 py-2 focus-within:border-cyan-500/50">
          <span className="font-mono text-sm text-fg-muted">/</span>
          <input
            type="text"
            spellCheck={false}
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="Enter search pattern..."
            aria-label="Regex pattern"
            className="w-full bg-transparent px-1.5 font-mono text-xs text-fg placeholder:text-fg-muted focus:outline-none"
          />
          <span className="font-mono text-sm text-fg-muted">/{flags}</span>
        </div>

        <div className="flex items-center gap-1">
          {ALL_FLAGS.map((f) => {
            const active = flags.includes(f);
            return (
              <button
                key={f}
                type="button"
                onClick={() => toggleFlag(f)}
                className={`h-9 w-9 rounded-lg border font-mono text-xs transition-colors ${
                  active
                    ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
                    : 'border-border-subtle bg-inset text-fg-muted hover:text-fg'
                }`}
                title={`Toggle /${f} flag`}
              >
                {f}
              </button>
            );
          })}
        </div>
      </div>

      {!result.valid && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 font-mono text-xs text-red-700 dark:text-red-300">
          {result.error}
        </div>
      )}

      {/* Text input & live highlight */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <label
            htmlFor="regex-sample"
            className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-fg-muted"
          >
            Sample Text
          </label>
          <textarea
            id="regex-sample"
            rows={6}
            spellCheck={false}
            value={sample}
            onChange={(e) => setSample(e.target.value)}
            className="w-full rounded-xl border border-border-subtle bg-inset p-3 font-mono text-xs leading-relaxed text-fg focus:border-cyan-500/50 focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-fg-muted">
            <span>Highlighted Matches</span>
            <span className="text-emerald-700 dark:text-emerald-400 tabular-nums">
              {result.valid ? `${result.matches.length} matches` : '—'}
            </span>
          </div>
          <div className="h-[146px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border-subtle bg-inset p-3 font-mono text-xs leading-relaxed text-fg-secondary">
            {result.valid
              ? result.segments.map((seg, idx) =>
                  seg.match ? (
                    <mark
                      key={idx}
                      className="rounded bg-cyan-500/20 px-0.5 text-cyan-900 ring-1 ring-cyan-500/40 dark:bg-cyan-500/25 dark:text-cyan-200 dark:ring-cyan-400/40"
                    >
                      {seg.text}
                    </mark>
                  ) : (
                    <span key={idx}>{seg.text}</span>
                  )
                )
              : sample}
          </div>
        </div>
      </div>

      {/* Capture groups table */}
      {result.valid && result.matches.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-border-subtle bg-inset">
          <div className="border-b border-border-subtle px-4 py-2 font-mono text-[10px] uppercase tracking-wider text-fg-muted">
            Matches &amp; Captured Groups
          </div>
          <div className="max-h-56 overflow-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border-subtle text-[10px] text-fg-muted">
                  <th className="px-4 py-2">#</th>
                  <th className="px-4 py-2">Position</th>
                  <th className="px-4 py-2">Full Match</th>
                  <th className="px-4 py-2">Groups</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {result.matches.map((m, idx) => (
                  <tr key={`${idx}-${m.index}`}>
                    <td className="px-4 py-2 text-fg-muted">{idx + 1}</td>
                    <td className="px-4 py-2 text-fg-secondary tabular-nums">{m.index}</td>
                    <td className="break-all px-4 py-2 text-cyan-700 dark:text-cyan-300">
                      {m.value || '(empty)'}
                    </td>
                    <td className="px-4 py-2 text-emerald-700 dark:text-emerald-300">
                      {m.groups.length > 0 ? m.groups.map((g, gi) => `$${gi + 1}: ${g}`).join('  |  ') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
