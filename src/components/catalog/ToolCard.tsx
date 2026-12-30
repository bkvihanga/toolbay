import { ArrowRight, Clock } from 'lucide-react';
import { ACCENT_STYLES } from '../../lib/accents';
import type { ToolDefinition } from '../../types/tool';

interface ToolCardProps {
  tool: ToolDefinition;
  onOpenTool: (toolId: string) => void;
}

export function ToolCard({ tool, onOpenTool }: ToolCardProps) {
  const Icon = tool.icon;
  const accent = ACCENT_STYLES[tool.accent];
  const isComingSoon = Boolean(tool.comingSoon);

  return (
    <button
      type="button"
      onClick={() => onOpenTool(tool.id)}
      className={`tool-card-elevated group flex h-full w-full flex-col rounded-2xl border border-border-subtle bg-surface/95 p-5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/50 sm:p-6 ${
        isComingSoon
          ? 'opacity-85 hover:opacity-100 hover:border-amber-500/40'
          : `hover:-translate-y-1 hover:bg-surface-hover ${accent.hoverBorder}`
      }`}
    >
      {/* Top row: colorful icon badge + optional Coming Soon pill */}
      <div className="flex w-full items-start justify-between gap-3">
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition-transform duration-200 ${
            isComingSoon ? '' : 'group-hover:scale-105'
          } ${accent.badge}`}
        >
          <Icon className="h-6 w-6" strokeWidth={2} />
        </span>

        {isComingSoon && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            <Clock className="h-3 w-3" />
            Coming Soon
          </span>
        )}
      </div>

      {/* Friendly title */}
      <h3 className="mt-4 text-[17px] font-semibold tracking-tight text-fg">
        {tool.name}
      </h3>

      {/* Simple 1-sentence description */}
      <p className="mt-1.5 flex-1 text-sm leading-relaxed text-fg-secondary">
        {tool.description}
      </p>

      {/* Bottom CTA */}
      {isComingSoon ? (
        <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-amber-700 dark:text-amber-300">
          Coming Soon
        </span>
      ) : (
        <span
          className={`mt-5 inline-flex items-center gap-1.5 text-sm font-medium opacity-80 transition-all duration-200 group-hover:opacity-100 ${accent.link}`}
        >
          <span>Open Tool</span>
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
        </span>
      )}
    </button>
  );
}
