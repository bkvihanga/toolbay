import { Lock, Moon, Search, Sun } from 'lucide-react';
import type { Theme } from '../../hooks/useTheme';
import type { ToolDefinition } from '../../types/tool';

interface NavbarProps {
  activeTool?: ToolDefinition;
  theme: Theme;
  onToggleTheme: () => void;
  onGoHome: () => void;
  onOpenPalette: () => void;
}

export function Navbar({
  activeTool,
  theme,
  onToggleTheme,
  onGoHome,
  onOpenPalette,
}: NavbarProps) {
  const isDark = theme === 'dark';

  return (
    <header
      style={{ backgroundColor: 'var(--nav-bg)' }}
      className="sticky top-0 z-40 h-16 border-b border-border-subtle backdrop-blur-xl transition-colors duration-150"
    >
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
        {/* Left: Brand + optional breadcrumb */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onGoHome}
            className="group flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl pr-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/50"
            aria-label="ToolBay home"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 via-sky-500 to-emerald-500 text-white shadow-sm shadow-cyan-500/25 transition-transform duration-150 group-hover:scale-105">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M5 7H19M12 7V18"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M7.5 18H16.5"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeOpacity="0.9"
                />
              </svg>
            </span>
            <span className="text-[17px] font-bold tracking-tight text-fg">
              Tool<span className="bg-gradient-to-r from-cyan-500 to-emerald-500 bg-clip-text text-transparent">Bay</span>
            </span>
          </button>

          {activeTool && (
            <div className="hidden min-w-0 items-center gap-2 lg:flex">
              <span className="text-border-strong">/</span>
              <span className="truncate text-xs font-medium text-fg-secondary">
                {activeTool.category}
              </span>
              <span className="text-border-strong">/</span>
              <span className="truncate text-xs font-semibold text-fg">
                {activeTool.name}
              </span>
            </div>
          )}
        </div>

        {/* Right: Quick search, Privacy badge, Theme toggle */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenPalette}
            className="inline-flex h-11 w-11 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface text-sm text-fg-secondary transition-colors hover:border-cyan-500/45 hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/50 md:h-10 md:w-auto md:px-3.5"
            aria-label="Quick search tools (Ctrl+K)"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="hidden text-xs font-medium md:inline">Quick find</span>
            <kbd className="hidden items-center gap-0.5 font-mono text-[10px] text-fg-muted md:flex">
              <span className="rounded border border-border-subtle bg-inset px-1.5 py-0.5 text-fg-secondary">
                Ctrl K
              </span>
            </kbd>
          </button>

          <div
            className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 sm:inline-flex"
            title="All files stay inside your browser. Nothing is ever uploaded."
          >
            <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="whitespace-nowrap">100% Local · Zero Uploads</span>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border-subtle bg-surface text-fg-secondary transition-colors hover:border-cyan-500/45 hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/50 md:h-10 md:w-10"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
