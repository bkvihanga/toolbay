import { useCallback, useEffect, useState } from 'react';
import { Navigate, Outlet, Route, Routes, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { CatalogView } from './components/catalog/CatalogView';
import { ComingSoonModal } from './components/catalog/ComingSoonModal';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { CommandPalette } from './components/palette/CommandPalette';
import { WorkspaceShell } from './components/workspace/WorkspaceShell';
import { TOOL_MAP } from './data/tools';
import { useCommandPalette } from './hooks/useCommandPalette';
import { useRecentTools } from './hooks/useRecentTools';
import { useScrollLock } from './hooks/useScrollLock';
import { useTheme } from './hooks/useTheme';
import { isEditableElement } from './lib/format';
import type { CategoryFilter, ToolDefinition } from './types/tool';

interface ShellContext {
  paletteOpen: boolean;
  recordToolOpen: (toolId: string) => void;
  closeWorkspace: () => void;
}

function AppShell() {
  const { toolId } = useParams<{ toolId?: string }>();
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [comingSoonTool, setComingSoonTool] = useState<ToolDefinition | null>(null);
  const { recordToolOpen } = useRecentTools();
  const { theme, toggleTheme } = useTheme();

  const rawTool = toolId ? TOOL_MAP[toolId] : undefined;
  const activeTool = rawTool && !rawTool.comingSoon ? rawTool : undefined;
  const isWorkspaceOpen = Boolean(activeTool);

  useScrollLock(isWorkspaceOpen || Boolean(comingSoonTool));

  const togglePalette = useCallback(() => setPaletteOpen((prev) => !prev), []);
  const closePalette = useCallback(() => setPaletteOpen(false), []);
  useCommandPalette(togglePalette, closePalette, paletteOpen);

  const openTool = useCallback(
    (id: string) => {
      const target = TOOL_MAP[id];
      if (!target) return;
      if (target.comingSoon) {
        setComingSoonTool(target);
        return;
      }
      recordToolOpen(id);
      navigate(`/tool/${id}`);
    },
    [navigate, recordToolOpen]
  );

  const closeWorkspace = useCallback(() => {
    navigate('/');
  }, [navigate]);

  useEffect(() => {
    if (!isWorkspaceOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || paletteOpen || comingSoonTool) return;
      if (isEditableElement(event.target)) return;
      event.preventDefault();
      closeWorkspace();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [closeWorkspace, comingSoonTool, isWorkspaceOpen, paletteOpen]);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-canvas text-fg transition-colors duration-150">
      <Navbar
        activeTool={activeTool}
        theme={theme}
        onToggleTheme={toggleTheme}
        onGoHome={closeWorkspace}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      {/* Persistent catalog stays mounted so window.scrollY, search & activeCategory never reset */}
      <div className="flex-1" aria-hidden={isWorkspaceOpen}>
        <CatalogView
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenTool={openTool}
        />
        <Footer />
      </div>

      {/* Routed workspace overlay mounts right below the sticky Navbar */}
      <Outlet context={{ paletteOpen, recordToolOpen, closeWorkspace } satisfies ShellContext} />

      <CommandPalette
        isOpen={paletteOpen}
        onClose={closePalette}
        onSelectTool={openTool}
      />

      <ComingSoonModal
        tool={comingSoonTool}
        onClose={() => setComingSoonTool(null)}
      />
    </div>
  );
}

function WorkspaceRoute() {
  const { toolId } = useParams<{ toolId: string }>();
  const { recordToolOpen, closeWorkspace } = useOutletContext<ShellContext>();
  const tool = toolId ? TOOL_MAP[toolId] : undefined;

  useEffect(() => {
    if (tool && !tool.comingSoon) {
      recordToolOpen(tool.id);
    }
  }, [recordToolOpen, tool]);

  if (!tool || tool.comingSoon) {
    return <Navigate to="/" replace />;
  }

  return <WorkspaceShell tool={tool} onClose={closeWorkspace} />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<AppShell />}>
        <Route index element={null} />
        <Route path="tool/:toolId" element={<WorkspaceRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
