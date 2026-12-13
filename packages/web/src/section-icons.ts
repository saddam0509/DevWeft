// Section icon table (M9-01 correction 1): JSX-free so the
// bottom-bar render test can import it under node --test (`.tsx`
// imports fail there with ERR_UNKNOWN_FILE_EXTENSION — the same
// constraint plugins-view.ts documents). The shell imports and
// re-exports this table; the bottom bar uses it directly.
import {
  Blocks,
  Bot,
  BookOpen,
  ClipboardCheck,
  FolderOpen,
  Info,
  KeyRound,
  LayoutDashboard,
  ListTodo,
  Rocket,
  ScrollText,
  Server,
  Settings,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { SectionId } from './sections.ts';

export const SECTION_ICONS: Record<SectionId, LucideIcon> = {
  dashboard: LayoutDashboard,
  projects: FolderOpen,
  agents: Bot,
  tasks: ListTodo,
  providers: Server,
  setup: Rocket,
  roles: Users,
  vault: KeyRound,
  recipes: BookOpen,
  logs: ScrollText,
  approvals: ClipboardCheck,
  skills: Sparkles,
  plugins: Blocks,
  settings: Settings,
  about: Info,
};
