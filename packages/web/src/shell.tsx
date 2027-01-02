// App shell (web-premium-shell; WEB-UX-REVIEW §3–4; ADR-041/019/018):
// a 48 px sticky glass top bar (logo, project switcher, palette search
// field, live connection status, theme, help), a 232 px collapsible
// sidebar in three groups with live counts, the page header rule
// (breadcrumb → title → underline tabs → content), the phone bottom
// bar with its More sheet, skeleton loaders and the toast stack.
// Same-origin, inert content only; the strict CSP is untouched (no
// inline <style>; positions use CSSOM through React style props).
import { AUTO_HELP, AUTO_LABEL } from './auto-integrate.ts';
import { keepAutoChoice } from './projects.ts';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CircleHelp, Command, Moon, RotateCw, Search, Sun, X } from 'lucide-react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { AREAS, BOTTOM_BAR_REST, areaOf, type SectionId } from './sections.ts';
import { sectionEyebrow } from './palette.ts';
import { AREA_ICONS } from './section-icons.ts';
import { BottomBar } from './bottom-bar.ts';
import { AreaTabs, Sidebar, type SidebarCounts } from './nav.ts';
import { ProjectSwitcher } from './project-switcher.ts';
import { registerProject } from './api.ts';
import { ProjectFolderPicker } from './project-open-modal.tsx';
import {
  loadProjects,
  readStoredProject,
  resolveProjectSelection,
  type ProjectRegistrationInput,
  type ProjectSummary,
} from './projects.ts';
import { initialTheme, nextTheme, storeTheme, type ThemeName } from './theme.ts';
import { BrandIcon, Wordmark } from './brand.ts';
import { focusViewHeading } from './focus-return.ts';
import { ModalDialog, Field } from './primitives-view.ts';
import { connectionCopy, type ConnectionState } from './connection.ts';

export { Sidebar };
export type { ConnectionState };

/** Platform-aware palette shortcut label (WUX-35). */
export function shortcutLabel(platform: string = typeof navigator === 'undefined' ? '' : navigator.platform): string {
  return /mac|iphone|ipad/i.test(platform) ? '⌘K' : 'Ctrl K';
}

/** Small Radix tooltip wrapper: hover/focus label for icon buttons. */
export function Tip({ label, children, side = 'bottom' }: { label: string; children: ReactNode; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  return (
    <Tooltip.Root delayDuration={350}>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="tooltip" side={side} sideOffset={6}>{label}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export interface ToastItem {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'danger';
}

let toastSeq = 0;

/**
 * Live connection status (WUX-05): dot + label driven by the event
 * stream. Not online → the control retries (re-probe + reopen stream).
 */
export function ConnectionPill({ state, onRetry }: { state: ConnectionState; onRetry?: (() => void) | undefined }) {
  const copy = connectionCopy(state);
  const body = (
    <>
      <span className="status-dot" aria-hidden="true" />
      <span className="connection-label">{copy.label}</span>
      {state === 'unreachable' && onRetry ? <RotateCw size={12} aria-hidden="true" /> : null}
    </>
  );
  if (state !== 'online' && onRetry) {
    return (
      <Tip label={copy.detail}>
        <button type="button" className="connection-pill" data-state={state} onClick={onRetry} aria-label={`Connection: ${copy.label}. Retry`}>
          {body}
        </button>
      </Tip>
    );
  }
  return (
    <Tip label={copy.detail}>
      <span className="connection-pill" data-state={state} role="status" aria-label={`Connection: ${copy.label}`} tabIndex={0}>
        {body}
      </span>
    </Tip>
  );
}

export function ThemeToggle({ theme, onToggle }: { theme: ThemeName; onToggle: () => void }) {
  const Icon = theme === 'dark' ? Sun : Moon;
  const label = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  return (
    <Tip label={label}>
      <button type="button" className="btn btn-ghost btn-icon theme-toggle" aria-label={label} onClick={onToggle}>
        <Icon size={16} aria-hidden="true" />
      </button>
    </Tip>
  );
}

export function TopBar({
  projects, currentProject, projectsLoading, onSelectProject, onAddProject, onRegisterProject, registerError, registering, registrationInput, onRegistrationChange, projectRegistrationDisabledReason, showAddProjectForm, onCloseAddProjectForm,
  connection, onRetryConnection, theme, onToggleTheme, onOpenPalette, onOpenHelp, onHome,
}: {
  projects: readonly ProjectSummary[];
  currentProject: string;
  projectsLoading: boolean;
  onSelectProject: (id: string) => void;
  onAddProject: () => void;
  /** Register through the controller (m12 task 1.1); the shell selects only the confirmed row. */
  onRegisterProject: (input: ProjectRegistrationInput) => void;
  registerError: string | null;
  registering: boolean;
  registrationInput: ProjectRegistrationInput;
  onRegistrationChange: (input: ProjectRegistrationInput) => void;
  projectRegistrationDisabledReason: string | null;
  showAddProjectForm: boolean;
  onCloseAddProjectForm: () => void;
  connection: ConnectionState;
  onRetryConnection?: (() => void) | undefined;
  theme: ThemeName;
  onToggleTheme: () => void;
  onOpenPalette: () => void;
  onOpenHelp?: () => void;
  onHome?: () => void;
}) {
  const registrationDisabled = projectRegistrationDisabledReason !== null || registering;
  const kbd = shortcutLabel();
  return (
    <>
      <header className="topbar br-glass-bar">
        <div className="topbar-left">
          <a className="br-brand-lockup" href="#/" aria-label="DevWeft home" onClick={(e) => { if (onHome) { e.preventDefault(); onHome(); } }}>
            <BrandIcon size={22} /><Wordmark />
          </a>
          <span className="crumb-sep" aria-hidden="true">/</span>
          <ProjectSwitcher
            projects={projects}
            current={currentProject}
            loading={projectsLoading}
            onSelect={onSelectProject}
            onAddProject={onAddProject}
          />
        </div>
        <button type="button" className="palette-trigger" onClick={onOpenPalette} aria-label={`Search or run a command (${kbd})`}>
          <Search size={14} aria-hidden="true" />
          <span className="palette-trigger-text">Search tasks, pages, actions…</span>
          <kbd className="palette-kbd" aria-hidden="true">{kbd}</kbd>
        </button>
        <div className="topbar-actions">
          <ConnectionPill state={connection} onRetry={onRetryConnection} />
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          {onOpenHelp ? (
            <Tip label="Help and guides">
              <button type="button" className="btn btn-ghost btn-icon topbar-help" aria-label="Help and guides" onClick={onOpenHelp}>
                <CircleHelp size={16} aria-hidden="true" />
              </button>
            </Tip>
          ) : null}
        </div>
      </header>
      {/* Rendered outside <header>: its backdrop-filter creates a containing
          block that would anchor the fixed modal above the viewport. */}
      {showAddProjectForm ? (
        <ModalDialog
          labelledBy="project-register-heading"
          title="Open or register a project"
          onClose={onCloseAddProjectForm}
          onSubmit={() => {
            if (!registrationDisabled) onRegisterProject(registrationInput);
          }}
        >
          <div className="modal-body">
            <ProjectFolderPicker
              disabled={registering}
              onSelectRepo={(picked) => onRegistrationChange(keepAutoChoice(picked, registrationInput))}
            />
            <Field
              id="project-register-id"
              label="Project id"
              value={registrationInput.id}
              placeholder="my-project"
              disabled={registering}
              onChange={(value) => onRegistrationChange({ ...registrationInput, id: value })}
            />
            <Field
              id="project-register-path"
              label="Repository path"
              value={registrationInput.repositoryPath}
              placeholder="/absolute/path/to/repo"
              disabled={registering}
              onChange={(value) => onRegistrationChange({ ...registrationInput, repositoryPath: value })}
            />
            <Field
              id="project-register-branch"
              label="Target branch"
              value={registrationInput.targetBranch}
              placeholder="main"
              disabled={registering}
              onChange={(value) => onRegistrationChange({ ...registrationInput, targetBranch: value })}
            />
            <label className="field-check" htmlFor="project-register-create">
              <input
                id="project-register-create"
                type="checkbox"
                checked={registrationInput.create === true}
                disabled={registering}
                onChange={(e) => onRegistrationChange({ ...registrationInput, create: e.target.checked })}
              />
              <span>Start a new project here (create the folder and a first commit if needed)</span>
            </label>
            <label className="field-check" htmlFor="project-register-auto">
              <input
                id="project-register-auto"
                type="checkbox"
                aria-describedby="project-register-auto-help"
                checked={registrationInput.autoIntegrate === true}
                disabled={registering}
                onChange={(e) => onRegistrationChange({ ...registrationInput, autoIntegrate: e.target.checked })}
              />
              <span>{AUTO_LABEL}</span>
            </label>
            <p id="project-register-auto-help" className="field-hint">{AUTO_HELP}</p>
            {projectRegistrationDisabledReason ? (
              <p id="project-register-scope-note" className="field-hint" role="note">{projectRegistrationDisabledReason}</p>
            ) : null}
            {registerError ? (
              <p id="project-register-error" className="field-error" role="alert">{registerError}</p>
            ) : null}
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onCloseAddProjectForm}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={registrationDisabled} aria-busy={registering} aria-describedby={projectRegistrationDisabledReason ? 'project-register-scope-note' : undefined}>
              {registering ? <><span className="br-spinner" aria-hidden="true" /> Registering…</> : 'Register project'}
            </button>
          </div>
        </ModalDialog>
      ) : null}
    </>
  );
}

/** Toast dwell (R-H20; review §2): 5 s, paused on hover/focus; errors stay. */
export const TOAST_DWELL_MS = 5000;

function toneOf(text: string): ToastItem['tone'] {
  return /fail|error|refus|could not|cannot|unreachable|denied/i.test(text) ? 'danger'
    : /saved|created|added|approved|registered|done|copied|applied|removed|updated/i.test(text) ? 'success' : 'info';
}

export function ToastStack({
  toasts, onPause, onResume, onDismiss,
}: {
  toasts: readonly ToastItem[];
  onPause?: (id: number) => void;
  onResume?: (id: number) => void;
  onDismiss?: (id: number) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="toast-stack" role="status" aria-live="polite" aria-label="Notifications">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="toast"
          data-tone={t.tone}
          tabIndex={0}
          onMouseEnter={() => onPause?.(t.id)}
          onMouseLeave={() => onResume?.(t.id)}
          onFocus={() => onPause?.(t.id)}
          onBlur={() => onResume?.(t.id)}
        >
          <span className="toast-text">{t.text}</span>
          {onDismiss ? (
            <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Dismiss notification" onClick={() => onDismiss(t.id)}>
              <X size={14} />
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const dismiss = useCallback((id: number) => {
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    timers.current.delete(id);
    setToasts((prev) => prev.filter((x) => x.id !== id));
  }, []);
  const arm = useCallback((id: number, tone: ToastItem['tone']) => {
    const existing = timers.current.get(id);
    if (existing) clearTimeout(existing);
    if (tone === 'danger') return; // errors stay until dismissed (review §2)
    timers.current.set(id, setTimeout(() => dismiss(id), TOAST_DWELL_MS));
  }, [dismiss]);
  const push = useCallback((text: string) => {
    const id = ++toastSeq;
    const tone = toneOf(text);
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    arm(id, tone);
  }, [arm]);
  const pause = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) { clearTimeout(timer); timers.current.delete(id); }
  }, []);
  const toastsRef = useRef(toasts);
  toastsRef.current = toasts;
  const resume = useCallback((id: number) => {
    const t = toastsRef.current.find((x) => x.id === id);
    if (t) arm(id, t.tone);
  }, [arm]);
  useEffect(() => {
    const map = timers.current;
    return () => { for (const t of map.values()) clearTimeout(t); };
  }, []);
  return { toasts, push, pause, resume, dismiss };
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeName>(() => initialTheme());
  const toggle = useCallback(() => {
    setTheme((prev) => {
      const next = nextTheme(prev);
      storeTheme(next);
      return next;
    });
  }, []);
  return { theme, toggle, setTheme };
}

const SIDEBAR_KEY = 'devweft-sidebar-collapsed';

export interface AppShellProps {
  section: SectionId;
  /** Bumped when the event stream reports a project added or removed elsewhere (TUI, CLI). */
  projectsTick?: number;
  onSelectSection: (id: SectionId) => void;
  /** Hash for a section (sidebar links stay real links). */
  hrefFor?: (id: SectionId) => string;
  projectId: string;
  onSelectProject: (id: string) => void;
  projectRegistrationDisabledReason?: string | null;
  /** Incrementing nonce: a page's Register button opens the one registration form. */
  registrationRequest?: number;
  /** Open the form with "Start a new project here" ticked (Start from an idea, no project yet). */
  registrationCreate?: boolean;
  onProjectRegistered?: (projectId: string) => void;
  connection: ConnectionState;
  onRetryConnection?: () => void;
  onOpenPalette: () => void;
  theme?: ThemeName;
  onToggleTheme?: () => void;
  counts?: SidebarCounts;
  /** Task page renders its own header (no crumb/tabs). */
  bareHeader?: boolean;
  /** Full-screen route (Setup): no sidebar or bottom bar. */
  fullscreen?: boolean;
  children: ReactNode;
}

const SHEET_FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Right-side sheet listing the areas the bottom bar does not show. */
export function MoreSheet({
  current, onSelect, onClose, onOpenPalette,
}: {
  current: SectionId;
  onSelect: (id: SectionId) => void;
  onClose: () => void;
  onOpenPalette: () => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const returnFocusRef = useRef<Element | null>(null);

  useEffect(() => {
    returnFocusRef.current = document.activeElement;
    const root = rootRef.current;
    root?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      // M11-02: aria-modal="true" must hold focus.
      if (e.key !== 'Tab' || !root) return;
      const els = Array.from(root.querySelectorAll<HTMLElement>(SHEET_FOCUSABLE))
        .filter((el) => !el.hasAttribute('disabled'));
      if (els.length === 0) return;
      const head = els[0]!;
      const tail = els[els.length - 1]!;
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const target = returnFocusRef.current;
      if (target instanceof HTMLElement) target.focus();
      returnFocusRef.current = null;
    };
  }, [onClose]);

  return (
    <div ref={rootRef}>
      <div className="sheet-overlay" aria-hidden="true" onClick={onClose} />
      <div className="sheet-content more-sheet" role="dialog" aria-modal="true" aria-labelledby="more-sheet-heading">
        <div className="sheet-head">
          <h2 id="more-sheet-heading">More</h2>
          <button type="button" className="btn btn-ghost btn-icon sheet-close" aria-label="Close more menu" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <ul className="more-sheet-list">
          {AREAS.filter((a) => BOTTOM_BAR_REST.includes(a.id)).map((area) => {
            const Icon = AREA_ICONS[area.id];
            return (
              <li key={area.id}>
                <button
                  type="button"
                  aria-current={areaOf(current).id === area.id ? 'page' : undefined}
                  onClick={() => { onSelect(area.sections[0]!); onClose(); }}
                >
                  <Icon size={18} aria-hidden="true" /> {area.label}
                </button>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => { onClose(); onOpenPalette(); }}>
              <Command size={18} aria-hidden="true" /> Search
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}

/** Breadcrumb → title → tabs for multi-section areas (WUX-18). */
function PageHead({ section, onSelect }: { section: SectionId; onSelect: (id: SectionId) => void }) {
  const area = areaOf(section);
  if (area.sections.length < 2) {
    return <p className="page-eyebrow">{sectionEyebrow(section)}</p>;
  }
  return (
    <div className="page-head">
      <p className="page-eyebrow">{sectionEyebrow(section)}</p>
      <h1 className="page-title area-title">{area.label}</h1>
      <AreaTabs current={section} onSelect={onSelect} />
    </div>
  );
}

export function AppShell({
  section, onSelectSection, hrefFor, projectId, onSelectProject, projectRegistrationDisabledReason, registrationRequest = 0,
  registrationCreate = false, onProjectRegistered,
  connection, onRetryConnection, onOpenPalette, theme: themeProp, onToggleTheme: onToggleThemeProp,
  counts, bareHeader = false, fullscreen = false, projectsTick = 0,
  children,
}: AppShellProps) {
  const internal = useTheme();
  const theme = themeProp ?? internal.theme;
  const toggleTheme = onToggleThemeProp ?? internal.toggle;
  const [moreOpen, setMoreOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(SIDEBAR_KEY) === '1'; } catch { return false; }
  });
  const toggleCollapsed = useCallback(() => {
    setCollapsed((v) => {
      try { localStorage.setItem(SIDEBAR_KEY, v ? '0' : '1'); } catch { /* storage off: session only */ }
      return !v;
    });
  }, []);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [showAddProjectForm, setShowAddProjectForm] = useState(false);
  // m12 task 1.1: controlled registration form; values survive a refusal.
  const [registrationInput, setRegistrationInput] = useState<ProjectRegistrationInput>({
    id: '',
    repositoryPath: '',
    targetBranch: '',
  });
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const registeringRef = useRef(false);

  const reloadProjects = useCallback(async (): Promise<void> => {
    setProjectsLoading(true);
    const result = await loadProjects();
    setProjectsLoading(false);
    if (result.ok) setProjects(result.projects);
  }, []);

  useEffect(() => { void reloadProjects(); }, [reloadProjects, projectsTick]);

  // Correction 3: keep the selection inside the registry whenever the
  // list (re)loads — remembered-valid stays, stale falls back to the
  // first project, empty registry clears to ''.
  useEffect(() => {
    if (projectsLoading) return;
    const resolved = resolveProjectSelection(
      projectId && projectId !== '' ? projectId : readStoredProject(),
      projects,
    );
    if (resolved !== projectId) onSelectProject(resolved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, projectsLoading]);

  // WD-18: when a view switch unmounts the focused control, move focus
  // to the new view's heading instead of dropping it on <body>.
  const prevSectionRef = useRef(section);
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const prev = prevSectionRef.current;
    prevSectionRef.current = section;
    if (prev === section) return;
    let raf = 0;
    const place = (): void => {
      const active = document.activeElement;
      if (active && active !== document.body && mainRef.current?.contains(active)) return;
      if (mainRef.current) focusViewHeading(mainRef.current);
    };
    raf = requestAnimationFrame(() => { raf = requestAnimationFrame(place); });
    return () => cancelAnimationFrame(raf);
  }, [section]);
  const addProject = useCallback((): void => {
    setRegisterError(null);
    setShowAddProjectForm((v) => !v);
  }, []);

  const lastRegistrationRequest = useRef(registrationRequest);
  useEffect(() => {
    if (lastRegistrationRequest.current === registrationRequest) return;
    lastRegistrationRequest.current = registrationRequest;
    setRegisterError(null);
    if (registrationCreate) setRegistrationInput((i) => ({ ...i, create: true }));
    setShowAddProjectForm(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registrationRequest]);

  const closeAddProjectForm = useCallback((): void => {
    setShowAddProjectForm(false);
    setRegisterError(null);
    setRegistrationInput((i) => ({ ...i, autoIntegrate: false }));
  }, []);

  const handleRegistrationChange = useCallback((input: ProjectRegistrationInput): void => {
    setRegistrationInput(input);
    setRegisterError(null);
  }, []);

  const register = useCallback(async (input: ProjectRegistrationInput): Promise<void> => {
    // Single-flight (m12 task 1.1).
    if (registeringRef.current) return;
    registeringRef.current = true;
    setRegistering(true);
    setRegisterError(null);
    try {
      const result = await registerProject(input);
      if (!result.ok) {
        // Verbatim controller refusal; keep every field; select nothing.
        setRegisterError(result.serverMessage ?? result.failure.message);
        return;
      }
      const confirmed = result.value;
      setProjects((prev) => [...prev.filter((p) => p.id !== confirmed.id), confirmed]);
      setShowAddProjectForm(false);
      setRegisterError(null);
      setRegistrationInput({ id: '', repositoryPath: '', targetBranch: '', create: false });
      onSelectProject(confirmed.id);
      onProjectRegistered?.(confirmed.id);
    } finally {
      registeringRef.current = false;
      setRegistering(false);
    }
  }, [onSelectProject, onProjectRegistered]);

  return (
    <Tooltip.Provider delayDuration={350} skipDelayDuration={150}>
      <div className={`app-shell${collapsed ? ' sidebar-collapsed' : ''}${fullscreen ? ' app-fullscreen' : ''}`}>
        {/* M12-01 skip link (WCAG 2.2 Bypass Blocks). */}
        <a className="skip-link" href="#main-content" onClick={(e) => { e.preventDefault(); mainRef.current?.focus(); }}>Skip to main content</a>
        <TopBar
          projects={projects}
          currentProject={projectId}
          projectsLoading={projectsLoading}
          onSelectProject={(id) => { onSelectProject(id); closeAddProjectForm(); }}
          onAddProject={addProject}
          onRegisterProject={(input) => void register(input)}
          registerError={registerError}
          registering={registering}
          registrationInput={registrationInput}
          onRegistrationChange={handleRegistrationChange}
          projectRegistrationDisabledReason={projectRegistrationDisabledReason ?? null}
          showAddProjectForm={showAddProjectForm}
          onCloseAddProjectForm={closeAddProjectForm}
          connection={connection}
          onRetryConnection={onRetryConnection}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenPalette={onOpenPalette}
          onOpenHelp={() => onSelectSection('learn')}
          onHome={() => onSelectSection('dashboard')}
        />
        {fullscreen ? null : (
          <Sidebar
            current={section}
            onSelect={onSelectSection}
            counts={counts}
            collapsed={collapsed}
            onToggleCollapsed={toggleCollapsed}
            hrefFor={hrefFor}
          />
        )}
        <main id="main-content" ref={mainRef} className={`shell-main section-${section}`} tabIndex={-1}>
          <div className="page">
            {bareHeader || fullscreen ? null : <PageHead section={section} onSelect={onSelectSection} />}
            {children}
          </div>
        </main>
        {fullscreen ? null : (
          <BottomBar current={section} onSelect={onSelectSection} onMore={() => setMoreOpen(true)} moreOpen={moreOpen} />
        )}
        {moreOpen ? (
          <MoreSheet
            current={section}
            onSelect={onSelectSection}
            onClose={() => setMoreOpen(false)}
            onOpenPalette={onOpenPalette}
          />
        ) : null}
      </div>
    </Tooltip.Provider>
  );
}
