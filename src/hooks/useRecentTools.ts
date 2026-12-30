import { useCallback, useState } from 'react';

const STORAGE_KEY = 'toolbay.recent';
const MAX_RECENT = 4;

function readRecentIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string').slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

export function useRecentTools() {
  const [recentIds, setRecentIds] = useState<string[]>(() => readRecentIds());

  const recordToolOpen = useCallback((toolId: string) => {
    setRecentIds((prev) => {
      const next = [toolId, ...prev.filter((id) => id !== toolId)].slice(0, MAX_RECENT);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota or private-mode restrictions
      }
      return next;
    });
  }, []);

  return { recentIds, recordToolOpen };
}
