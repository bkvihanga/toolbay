import { useMemo } from 'react';
import { Lock, Search, X } from 'lucide-react';
import { CATEGORY_LIST, getCategoryCounts, TOOLS } from '../../data/tools';
import type { CategoryFilter } from '../../types/tool';
import { ToolCard } from './ToolCard';

interface CatalogViewProps {
  activeCategory: CategoryFilter;
  onSelectCategory: (category: CategoryFilter) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenTool: (toolId: string) => void;
}

const categoryCounts = getCategoryCounts();

export function CatalogView({
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  onOpenTool,
}: CatalogViewProps) {
  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TOOLS.filter((tool) => {
      if (activeCategory !== 'All' && tool.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = [tool.name, tool.description, tool.category, ...tool.tags]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeCategory, searchQuery]);

  return (
    <main className="relative">
      {/* Centered, welcoming hero with soft radial glow */}
      <section className="hero-ambient-glow relative px-4 pt-10 pb-8 sm:px-6 sm:pt-14 sm:pb-10">
        <div className="mx-auto max-w-3xl text-center">
          {/* Compact mobile-only privacy indicator */}
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 sm:hidden">
            <Lock className="h-3 w-3" />
            <span>100% Local · Zero Uploads</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-fg sm:text-5xl">
            All Your Everyday Tools.{' '}
            <span className="bg-gradient-to-r from-cyan-500 via-sky-500 to-emerald-500 bg-clip-text text-transparent">
              Right Here.
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-fg-secondary sm:text-lg">
            Fast, free, and 100% private — everything works inside your browser without uploading files.
          </p>

          {/* Big, clean Search bar right below the headline */}
          <div className="mx-auto mt-7 max-w-xl">
            <div className="tool-card-elevated relative flex min-h-[54px] items-center rounded-2xl border border-border-subtle bg-surface px-4 transition-all focus-within:border-cyan-500/60 focus-within:ring-4 focus-within:ring-cyan-500/15">
              <Search className="h-5 w-5 shrink-0 text-cyan-600 dark:text-cyan-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search any tool (e.g. crop, merge pdf, heic, qr, screen)..."
                aria-label="Search tools"
                className="w-full bg-transparent px-3 py-3 text-sm text-fg placeholder:text-fg-muted focus:outline-none sm:text-[15px]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Clean category filter pills */}
          <nav
            aria-label="Tool categories"
            className="mt-6 flex flex-wrap items-center justify-center gap-2"
          >
            {CATEGORY_LIST.map((category) => {
              const isActive = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onSelectCategory(category)}
                  aria-pressed={isActive}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/50 ${
                    isActive
                      ? 'border-transparent bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 shadow-sm shadow-cyan-500/25'
                      : 'border-border-subtle bg-surface/90 text-fg-secondary hover:border-cyan-500/40 hover:bg-surface-hover hover:text-fg'
                  }`}
                >
                  <span>{category}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                      isActive
                        ? 'bg-slate-950/15 text-slate-950'
                        : 'bg-inset text-fg-muted'
                    }`}
                  >
                    {categoryCounts[category]}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Clean 3 / 2 / 1 column card grid */}
      <section aria-label="Tools" className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        {filteredTools.length === 0 ? (
          <div className="mx-auto max-w-md rounded-2xl border border-border-subtle bg-surface px-6 py-12 text-center">
            <p className="text-base font-semibold text-fg">No tools match &ldquo;{searchQuery}&rdquo;</p>
            <p className="mt-1.5 text-sm text-fg-secondary">
              Try a simpler keyword like &ldquo;pdf&rdquo;, &ldquo;image&rdquo;, &ldquo;password&rdquo;, or &ldquo;video&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onSelectCategory('All');
              }}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-all hover:from-cyan-400 hover:to-emerald-400"
            >
              Show All Tools
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {filteredTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} onOpenTool={onOpenTool} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
