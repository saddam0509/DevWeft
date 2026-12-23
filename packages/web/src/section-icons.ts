// Area icon table (M9-01 correction 1; R-H16): JSX-free so the
// bottom-bar render test can import it under node --test. Sidebar,
// bottom bar and More sheet share it (WUX-39).
import {
  BookOpen,
  Bot,
  FolderGit2,
  GitPullRequest,
  GraduationCap,
  LayoutDashboard,
  ListTodo,
  MessageSquareText,
  Activity,
  PlugZap,
  Rocket,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import type { AreaId } from './sections.ts';

export const AREA_ICONS: Record<AreaId, LucideIcon> = {
  overview: LayoutDashboard,
  tasks: ListTodo,
  reviews: GitPullRequest,
  chat: MessageSquareText,
  activity: Activity,
  agents: Bot,
  connections: PlugZap,
  knowledge: BookOpen,
  learn: GraduationCap,
  projects: FolderGit2,
  settings: Settings,
  setup: Rocket,
};
