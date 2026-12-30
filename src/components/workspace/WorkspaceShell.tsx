import { useEffect, useRef } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { ACCENT_STYLES } from '../../lib/accents';
import type { ToolDefinition } from '../../types/tool';
import { ToolRenderer } from '../../tools/ToolRenderer';

interface WorkspaceShellProps {
  tool: ToolDefinition;
  onClose: () => void;
}

export function WorkspaceShell({ tool, onClose }: WorkspaceShellProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const Icon = tool.icon;
  const accent = ACCENT_STYLES[tool.accent];

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [tool.id]);

  return (
    <div
      ref={scrollContainerRef}
      role="region"
      aria-label={`${tool.name} workspace`}
      className="animate-workspace-in fixed inset-x-0 top-16 bottom-0 z-30 overflow-y-auto overflow-x-clip bg-canvas transition-colors duration-150"
    >
      <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-8">
        {/* Clean workspace header */}
        <div className="mb-6 flex flex-col gap-4 border-b border-border-subtle pb-5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="group inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-fg-secondary transition-colors hover:border-cyan-500/45 hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/50"
            >
              <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
              Back to Tools
            </button>

            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 sm:inline-flex">
              <Lock className="h-3.5 w-3.5" />
              Runs privately in your browser
            </span>
          </div>

          <div className="flex items-start gap-4">
            <span
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${accent.badge}`}
            >
              <Icon className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-fg sm:text-2xl">
                {tool.name}
              </h1>
              <p className="mt-0.5 text-sm leading-relaxed text-fg-secondary">
                {tool.description}
              </p>
            </div>
          </div>
        </div>

        {/* Studio surface */}
        <div className="tool-card-elevated rounded-2xl border border-border-subtle bg-surface p-4 sm:p-6">
          <ToolRenderer toolId={tool.id} />
        </div>
      </div>
    </div>
  );
}
