import { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import { CATEGORY_LIST, TOOLS } from '../../data/tools';
import { ACCENT_STYLES } from '../../lib/accents';
import type { CategoryFilter } from '../../types/tool';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTool: (toolId: string) => void;
}

export function CommandPalette({ isOpen, onClose, onSelectTool }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<CategoryFilter>('All');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setFilterCategory('All');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOLS.filter((tool) => {
      if (filterCategory !== 'All' && tool.category !== filterCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = [tool.name, tool.description, tool.category, ...tool.tags]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [filterCategory, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, filterCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const activeItem = listRef.current?.querySelector<HTMLElement>(
      `[data-palette-index="${selectedIndex}"]`
    );
    activeItem?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, selectedIndex]);

  if (!isOpen) return null;

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (filteredTools.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % filteredTools.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (filteredTools.length > 0) {
        setSelectedIndex((prev) => (prev - 1 + filteredTools.length) % filteredTools.length);
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = filteredTools[selectedIndex];
      if (target) {
        onSelectTool(target.id);
        onClose();
      }
    }
  };

  return (
    <div
      style={{ backgroundColor: 'var(--backdrop-bg)' }}
      className="animate-backdrop-in fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] backdrop-blur-sm sm:pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick search tools"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{ boxShadow: 'var(--shadow-palette)' }}
        className="animate-palette-in flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface"
        onKeyDown={handleKeyDown}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-border-subtle px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to any tool (e.g. crop, heic, pdf, sign, screen)..."
            className="w-full bg-transparent text-sm text-fg placeholder:text-fg-muted focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-lg p-1.5 text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border-subtle bg-inset px-2 py-1 font-mono text-[10px] text-fg-secondary transition-colors hover:text-fg"
          >
            Esc
          </button>
        </div>

        {/* Category Filter Pills */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-border-subtle bg-inset px-4 py-2">
          {CATEGORY_LIST.map((category) => {
            const active = filterCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setFilterCategory(category)}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
                    : 'border-border-subtle bg-transparent text-fg-secondary hover:border-border-strong hover:text-fg'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-[55vh] overflow-y-auto p-2">
          {filteredTools.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-fg">No matching tools found</p>
              <p className="mt-1 text-xs text-fg-secondary">
                Try searching for &ldquo;pdf&rdquo;, &ldquo;heic&rdquo;, &ldquo;watermark&rdquo;, or &ldquo;password&rdquo;.
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {filteredTools.map((tool, idx) => {
                const Icon = tool.icon;
                const accent = ACCENT_STYLES[tool.accent];
                const isSelected = idx === selectedIndex;
                return (
                  <li key={tool.id}>
                    <button
                      type="button"
                      data-palette-index={idx}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => {
                        onSelectTool(tool.id);
                        onClose();
                      }}
                      className={`flex min-h-[54px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isSelected ? 'bg-surface-hover ring-1 ring-inset ring-cyan-500/35' : 'hover:bg-surface-hover'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${accent.badge}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-fg">
                            {tool.name}
                          </span>
                          <span className="hidden rounded-full bg-inset px-2 py-0.5 text-[10px] font-medium text-fg-muted sm:inline">
                            {tool.category}
                          </span>
                          {tool.comingSoon && (
                            <span className="rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                              Coming Soon
                            </span>
                          )}
                        </div>
                        <p className="line-clamp-1 text-xs text-fg-secondary">{tool.description}</p>
                      </div>
                      <CornerDownLeft
                        className={`h-4 w-4 shrink-0 ${
                          isSelected ? 'text-cyan-600 dark:text-cyan-400' : 'text-transparent'
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer hints */}
        <div className="flex items-center justify-between border-t border-border-subtle bg-inset px-4 py-2 text-[11px] text-fg-muted">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
          <span className="font-medium text-emerald-700 dark:text-emerald-400">100% Local</span>
        </div>
      </div>
    </div>
  );
}
