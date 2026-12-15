// Area icon table (M9-01 correction 1; R-H16): JSX-free so the
// bottom-bar render test can import it under node --test. Only the
// phone bottom bar and More sheet use icons — the desktop sidebar is
// text-only per the brand guide's Web UI mock.
import {
  BookOpen,
  Bot,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  ListTodo,
  ScrollText,
  Server,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import type { AreaId } from './sections.ts';

export const AREA_ICONS: Record<AreaId, LucideIcon> = {
  overview: LayoutDashboard,
  projects: FolderOpen,
  'tasks-reviews': ListTodo,
  agents: Bot,
  providers: Server,
  knowledge: BookOpen,
  learn: GraduationCap,
  activity: ScrollText,
  settings: Settings,
};
