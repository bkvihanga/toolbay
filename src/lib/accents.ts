import type { ToolAccent } from '../types/tool';

interface AccentStyle {
  badge: string;
  hoverBorder: string;
  link: string;
}

export const ACCENT_STYLES: Record<ToolAccent, AccentStyle> = {
  blue: {
    badge: 'bg-blue-500/15 text-blue-600 border-blue-500/25 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-400/30',
    hoverBorder: 'hover:border-blue-500/50 dark:hover:border-blue-400/50',
    link: 'text-blue-600 dark:text-blue-300',
  },
  pink: {
    badge: 'bg-pink-500/15 text-pink-600 border-pink-500/25 dark:bg-pink-500/20 dark:text-pink-300 dark:border-pink-400/30',
    hoverBorder: 'hover:border-pink-500/50 dark:hover:border-pink-400/50',
    link: 'text-pink-600 dark:text-pink-300',
  },
  violet: {
    badge: 'bg-violet-500/15 text-violet-600 border-violet-500/25 dark:bg-violet-500/20 dark:text-violet-300 dark:border-violet-400/30',
    hoverBorder: 'hover:border-violet-500/50 dark:hover:border-violet-400/50',
    link: 'text-violet-600 dark:text-violet-300',
  },
  fuchsia: {
    badge: 'bg-fuchsia-500/15 text-fuchsia-600 border-fuchsia-500/25 dark:bg-fuchsia-500/20 dark:text-fuchsia-300 dark:border-fuchsia-400/30',
    hoverBorder: 'hover:border-fuchsia-500/50 dark:hover:border-fuchsia-400/50',
    link: 'text-fuchsia-600 dark:text-fuchsia-300',
  },
  rose: {
    badge: 'bg-rose-500/15 text-rose-600 border-rose-500/25 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-400/30',
    hoverBorder: 'hover:border-rose-500/50 dark:hover:border-rose-400/50',
    link: 'text-rose-600 dark:text-rose-300',
  },
  sky: {
    badge: 'bg-sky-500/15 text-sky-600 border-sky-500/25 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-400/30',
    hoverBorder: 'hover:border-sky-500/50 dark:hover:border-sky-400/50',
    link: 'text-sky-600 dark:text-sky-300',
  },
  coral: {
    badge: 'bg-rose-500/15 text-rose-600 border-rose-500/25 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-400/30',
    hoverBorder: 'hover:border-rose-500/50 dark:hover:border-rose-400/50',
    link: 'text-rose-600 dark:text-rose-300',
  },
  orange: {
    badge: 'bg-orange-500/15 text-orange-600 border-orange-500/25 dark:bg-orange-500/20 dark:text-orange-300 dark:border-orange-400/30',
    hoverBorder: 'hover:border-orange-500/50 dark:hover:border-orange-400/50',
    link: 'text-orange-600 dark:text-orange-300',
  },
  red: {
    badge: 'bg-red-500/15 text-red-600 border-red-500/25 dark:bg-red-500/20 dark:text-red-300 dark:border-red-400/30',
    hoverBorder: 'hover:border-red-500/50 dark:hover:border-red-400/50',
    link: 'text-red-600 dark:text-red-300',
  },
  amber: {
    badge: 'bg-amber-500/15 text-amber-700 border-amber-500/25 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-400/30',
    hoverBorder: 'hover:border-amber-500/50 dark:hover:border-amber-400/50',
    link: 'text-amber-700 dark:text-amber-300',
  },
  crimson: {
    badge: 'bg-red-600/15 text-red-700 border-red-500/25 dark:bg-red-500/20 dark:text-red-300 dark:border-red-400/30',
    hoverBorder: 'hover:border-red-500/50 dark:hover:border-red-400/50',
    link: 'text-red-700 dark:text-red-300',
  },
  cyan: {
    badge: 'bg-cyan-500/15 text-cyan-700 border-cyan-500/25 dark:bg-cyan-500/20 dark:text-cyan-300 dark:border-cyan-400/30',
    hoverBorder: 'hover:border-cyan-500/50 dark:hover:border-cyan-400/50',
    link: 'text-cyan-700 dark:text-cyan-300',
  },
  emerald: {
    badge: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/25 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400/30',
    hoverBorder: 'hover:border-emerald-500/50 dark:hover:border-emerald-400/50',
    link: 'text-emerald-700 dark:text-emerald-300',
  },
  teal: {
    badge: 'bg-teal-500/15 text-teal-700 border-teal-500/25 dark:bg-teal-500/20 dark:text-teal-300 dark:border-teal-400/30',
    hoverBorder: 'hover:border-teal-500/50 dark:hover:border-teal-400/50',
    link: 'text-teal-700 dark:text-teal-300',
  },
  green: {
    badge: 'bg-green-500/15 text-green-700 border-green-500/25 dark:bg-green-500/20 dark:text-green-300 dark:border-green-400/30',
    hoverBorder: 'hover:border-green-500/50 dark:hover:border-green-400/50',
    link: 'text-green-700 dark:text-green-300',
  },
  indigo: {
    badge: 'bg-indigo-500/15 text-indigo-600 border-indigo-500/25 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-400/30',
    hoverBorder: 'hover:border-indigo-500/50 dark:hover:border-indigo-400/50',
    link: 'text-indigo-600 dark:text-indigo-300',
  },
};
