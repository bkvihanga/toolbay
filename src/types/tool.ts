import type { LucideIcon } from 'lucide-react';

export type ToolCategory = 'Image' | 'PDF' | 'Media' | 'Utilities' | 'Developer';
export type CategoryFilter = 'All' | ToolCategory;

export type ToolAccent =
  | 'pink'
  | 'blue'
  | 'violet'
  | 'fuchsia'
  | 'rose'
  | 'sky'
  | 'coral'
  | 'orange'
  | 'red'
  | 'amber'
  | 'crimson'
  | 'cyan'
  | 'emerald'
  | 'teal'
  | 'green'
  | 'indigo';

export interface ToolDefinition {
  id: string;
  name: string;
  description: string;
  category: ToolCategory;
  icon: LucideIcon;
  accent: ToolAccent;
  tags: string[];
  comingSoon?: boolean;
}
