import { useEffect } from 'react';
import { Clock, Cpu, X } from 'lucide-react';
import { ACCENT_STYLES } from '../../lib/accents';
import type { ToolDefinition } from '../../types/tool';

interface ComingSoonModalProps {
  tool: ToolDefinition | null;
  onClose: () => void;
}

export function ComingSoonModal({ tool, onClose }: ComingSoonModalProps) {
  useEffect(() => {
    if (!tool) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose, tool]);

  if (!tool) return null;

  const Icon = tool.icon;
  const accent = ACCENT_STYLES[tool.accent];

  return (
    <div
      style={{ backgroundColor: 'var(--backdrop-bg)' }}
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center px-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="coming-soon-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{ boxShadow: 'var(--shadow-palette)' }}
        className="animate-palette-in w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <span
            className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${accent.badge}`}
          >
            <Icon className="h-6 w-6" />
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
          <Clock className="h-3.5 w-3.5" />
          Coming Soon
        </div>

        <h2 id="coming-soon-title" className="mt-3 text-xl font-bold tracking-tight text-fg">
          {tool.name}
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
          <strong>Coming Soon — requires heavy AI processing.</strong> Full studio-quality vocal and
          music separation currently needs more memory than most browsers and mobile devices can
          smoothly handle locally.
        </p>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-border-subtle bg-inset px-3.5 py-2.5 text-xs text-fg-secondary">
          <Cpu className="h-4 w-4 shrink-0 text-violet-500" />
          <span>We&apos;re keeping ToolBay 100% private — no cloud uploads required.</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-all hover:from-cyan-400 hover:to-emerald-400"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
