// App shell (M9-01, DW-003/DW-021; ADR-041/019/018; R-H16 brand-guide
// mock): nine-area text sidebar, area tabs, phone bottom bar (four
// areas + a More sheet), a 56 px top bar in the guide's mockbar
// language — "DevWeft / <project>" breadcrumb (the project is the
// switcher), connection status as text, quiet search (⌘K) and theme
// buttons — skeleton loaders and the toast stack. On phones
// the header is compact — logo, project switcher and an overflow
// menu carrying the connection pill, search and theme toggle.
// Same-origin, inert content only; the strict CSP is untouched (no
// inline style/script — motion animates transform and opacity only).
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Command, MoreHorizontal, Moon, Sun, X } from 'lucide-react';
import { AREAS, BOTTOM_BAR_REST, areaOf, type SectionId } from './sections.ts';
import { sectionEyebrow } from './palette.ts';
import { AREA_ICONS } from './section-icons.ts';
import { BottomBar } from './bottom-bar.ts';
import { AreaTabs, Sidebar } from './nav.ts';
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

export { Sidebar };

export type ConnectionState = 'online' | 'unreachable' | 'checking';

export interface ToastItem {
  id: number;
  text: string;
}

let toastSeq = 0;

export function ConnectionPill({ state }: { state: ConnectionState }) {
  // R-H16: plain coloured text ("● Connected"), as in the guide's mockbar.
  const label = state === 'online' ? 'Connected' : state === 'unreachable' ? 'Controller unreachable' : 'Checking connection';
  return (
    <span className="connection-pill" data-state={state} role="status" aria-label={`Connection: ${label}`}>
      <span aria-hidden="true">●</span> {label}
    </span>
  );
}

export function ThemeToggle({
  theme, onToggle,
}: {
  theme: ThemeName;
  onToggle: () => void;
}) {
  const Icon = theme === 'dark' ? Sun : Moon;
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      aria-pressed={theme === 'dark'}
      onClick={onToggle}
    >
      <Icon size={14} aria-hidden="true" /> {theme === 'dark' ? 'Light' : 'Dark'}
    </button>
  );
}

/**
 * Phone header overflow menu (correction 1): the compact header
 * (logo, project switcher, overflow) carries the connection pill,
 * palette trigger and theme toggle here. CSS shows it only ≤720 px;
 * the desktop topbar keeps the inline controls.
 */
function HeaderOverflow({
  connection, theme, onToggleTheme, onOpenPalette,
}: {
  connection: ConnectionState;
  theme: ThemeName;
  onToggleTheme: () => void;
  onOpenPalette: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e: PointerEvent): void => {
      const root = rootRef.current;
      if (root && e.target instanceof Node && !root.contains(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="header-overflow" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        aria-label="More header actions"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="header-overflow-menu"
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {open ? (
        <div id="header-overflow-menu" role="menu" aria-label="Header actions" className="dropdown-menu header-overflow-menu br-glass">
          <ConnectionPill state={connection} />
          <button
            type="button"
            role="menuitem"
            className="dropdown-item"
            onClick={() => { setOpen(false); onOpenPalette(); }}
          >
            <Command size={15} aria-hidden="true" /> Search <span className="palette-kbd">⌘K</span>
          </button>
          <ThemeToggle theme={theme} onToggle={() => { onToggleTheme(); setOpen(false); }} />
        </div>
      ) : null}
    </div>
  );
}

export function TopBar({
  projects, currentProject, projectsLoading, onSelectProject, onAddProject, onRegisterProject, registerError, registering, registrationInput, onRegistrationChange, projectRegistrationDisabledReason, showAddProjectForm, onCloseAddProjectForm,
  connection, theme, onToggleTheme, onOpenPalette,
}: {
  projects: readonly ProjectSummary[];
  currentProject: string;
  projectsLoading: boolean;
  onSelectProject: (id: string) => void;
  onAddProject: () => void;
  /** Register through the controller (m12 task 1.1); the shell selects only the confirmed row. */
  onRegisterProject: (input: ProjectRegistrationInput) => void;
  /** Verbatim controller refusal for the open form, if any (m12 task 1.1). */
  registerError: string | null;
  /** True while the registration POST is in flight (single-flight). */
  registering: boolean;
  /** Controlled form values — preserved across refusals (m12 task 1.1). */
  registrationInput: ProjectRegistrationInput;
  onRegistrationChange: (input: ProjectRegistrationInput) => void;
  /** Why the register action is unavailable (scope/locked), if it is (m12 task 1.1). */
  projectRegistrationDisabledReason: string | null;
  showAddProjectForm: boolean;
  onCloseAddProjectForm: () => void;
  connection: ConnectionState;
  theme: ThemeName;
  onToggleTheme: () => void;
  onOpenPalette: () => void;
}) {
  const registrationDisabled = projectRegistrationDisabledReason !== null || registering;
  return (
    <>
    <header className="topbar br-glass-bar">
      <div className="topbar-crumb">
        <h1 className="br-brand-lockup"><BrandIcon size={28} /><Wordmark /></h1>
        <span className="crumb-sep" aria-hidden="true">/</span>
        <ProjectSwitcher
          projects={projects}
          current={currentProject}
          loading={projectsLoading}
          onSelect={onSelectProject}
          onAddProject={onAddProject}
        />
      </div>
      <ConnectionPill state={connection} />
      <div className="topbar-actions">
        <button type="button" className="palette-trigger" onClick={onOpenPalette} aria-label="Search everything (slash) or open command palette (Control K)">
          Search / commands{' '}
          <span className="palette-kbd" aria-hidden="true">⌘K</span>
          <span className="sr-only">Shortcut: slash for global search, or Control or Command plus K for the palette</span>
        </button>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>
      <HeaderOverflow
        connection={connection}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onOpenPalette={onOpenPalette}
      />
    </header>
    {/* Rendered outside <header>: its backdrop-filter creates a containing
        block that would anchor the fixed modal above the viewport. */}
    {showAddProjectForm ? (
      <ModalDialog
        labelledBy="project-register-heading"
        title="Open / register project"
        onClose={onCloseAddProjectForm}
        onSubmit={() => {
          if (!registrationDisabled) onRegisterProject(registrationInput);
        }}
      >
        <ProjectFolderPicker
          disabled={registering}
          onSelectRepo={(picked) => onRegistrationChange(picked)}
        />
        <Field
          id="project-register-id"
          label="Project id"
          value={registrationInput.id}
          placeholder="project id"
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
          {' '}Start a new project here (create the folder and a first commit if needed)
        </label>
        <div className="modal-actions">
          <button type="submit" className="btn btn-primary" disabled={registrationDisabled} aria-busy={registering} aria-describedby={projectRegistrationDisabledReason ? 'project-register-scope-note' : undefined}>
            {registering ? <><span className="br-spinner" aria-hidden="true" /> Registering…</> : 'Register project'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onCloseAddProjectForm}>Cancel</button>
        </div>
        {projectRegistrationDisabledReason ? (
          <p id="project-register-scope-note" role="note">{projectRegistrationDisabledReason}</p>
        ) : null}
        {registerError ? (
          <p id="project-register-error" role="alert">{registerError}</p>
        ) : null}
      </ModalDialog>
    ) : null}
    </>
  );
}

export function SkeletonRows({ count = 3, label }: { count?: number; label: string }) {
  // M11-02: the loading label must sit OUTSIDE the aria-hidden
  // decoration — inside it, assistive tech never reaches the status.
  return (
    <>
      <div aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="skeleton skeleton-row" />
        ))}
      </div>
      <span className="sr-only" role="status">{label}</span>
    </>
  );
}

/** Toast dwell (R-H20; DESIGN §09 panel): 5 s, paused on hover/focus. */
export const TOAST_DWELL_MS = 5000;

export function ToastStack({
  toasts, onPause, onResume,
}: {
  toasts: readonly ToastItem[];
  /** Hover/focus pauses the auto-dismiss timers (R-H20). */
  onPause?: (id: number) => void;
  onResume?: (id: number) => void;
}) {
  if (toasts.length === 0) return null;
  // M11-02: toasts carry save/load notices, so they must announce —
  // a polite live region that never moves focus (no focusable
  // content inside). Previously aria-hidden: visual-only feedback.
  return (
    <div className="toast-stack" role="status" aria-live="polite" aria-label="Notifications">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="toast br-glass"
          tabIndex={0}
          aria-label={t.text}
          onMouseEnter={() => onPause?.(t.id)}
          onMouseLeave={() => onResume?.(t.id)}
          onFocus={() => onPause?.(t.id)}
          onBlur={() => onResume?.(t.id)}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const dismiss = useCallback((id: number) => {
    timers.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const arm = useCallback((id: number) => {
    const existing = timers.current.get(id);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => dismiss(id), TOAST_DWELL_MS);
    timers.current.set(id, timer);
  }, [dismiss]);
  const push = useCallback((text: string) => {
    const id = ++toastSeq;
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    arm(id);
  }, [arm]);
  /** Pause auto-dismiss while the pointer rests on the toast (R-H20). */
  const pause = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) { clearTimeout(timer); timers.current.delete(id); }
  }, []);
  /** Resume with a fresh dwell window (R-H20). */
  const resume = useCallback((id: number) => { arm(id); }, [arm]);
  useEffect(() => {
    const map = timers.current;
    return () => { for (const t of map.values()) clearTimeout(t); };
  }, []);
  return { toasts, push, pause, resume };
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

export interface AppShellProps {
  section: SectionId;
  onSelectSection: (id: SectionId) => void;
  /** Loaded project id (the Tasks/Approvals views read this project). */
  projectId: string;
  onSelectProject: (id: string) => void;
  /**
   * Why project registration is unavailable in this session (no local
   * scope, m12 task 1.1), or null when registration may be offered.
   * Presentation only — the controller still authorises every POST.
   */
  projectRegistrationDisabledReason?: string | null;
  /**
   * R-N03: incrementing nonce — the Projects page "Register project"
   * button bumps it and the switcher registration form opens (the one
   * existing form; no duplicate implementation on the page).
   */
  registrationRequest?: number;
  /**
   * Called after a project is successfully registered, so views that
   * keep their own project list (e.g. the Projects page) can reload
   * instead of showing a stale "No projects yet" state.
   */
  onProjectRegistered?: () => void;
  connection: ConnectionState;
  onOpenPalette: () => void;
  /** Theme state lifted to App so the palette's toggle shares one path. */
  theme?: ThemeName;
  onToggleTheme?: () => void;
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
      // M11-02: aria-modal="true" must hold focus — trap Tab inside
      // the sheet exactly like the palette and the task sheet do,
      // instead of tabbing into the page behind the overlay.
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
      <div className="sheet-content br-glass" role="dialog" aria-modal="true" aria-labelledby="more-sheet-heading">
        <div className="sheet-head">
          <h2 id="more-sheet-heading">More</h2>
          <button type="button" className="sheet-close" aria-label="Close more menu" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <ul className="more-sheet-list">
          {/* R-H16: the areas the bottom bar does not show, in order. */}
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
              <Command size={18} aria-hidden="true" /> Search <span className="palette-kbd">⌘K</span>
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}

export function AppShell({
  section, onSelectSection, projectId, onSelectProject, projectRegistrationDisabledReason, registrationRequest = 0,
  onProjectRegistered,
  connection, onOpenPalette, theme: themeProp, onToggleTheme: onToggleThemeProp,
  children,
}: AppShellProps) {
  const internal = useTheme();
  const theme = themeProp ?? internal.theme;
  const toggleTheme = onToggleThemeProp ?? internal.toggle;
  const [moreOpen, setMoreOpen] = useState(false);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [showAddProjectForm, setShowAddProjectForm] = useState(false);
  // m12 task 1.1: controlled registration form. Values survive a
  // refusal so the user edits and retries; only a controller-confirmed
  // row (exactly validated in projects.ts) is ever selected.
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
    // Failure keeps the current project selectable via Add — never a
    // fabricated registry. The connection pill already says unreachable.
  }, []);

  useEffect(() => { void reloadProjects(); }, [reloadProjects]);

  // Correction 3: keep the selection inside the registry whenever the
  // list (re)loads — remembered-valid stays, stale falls back to the
  // first project, empty registry clears to '' ("No projects yet").
  // Never selects an id that isn't registered; re-checks on every
  // registry change, not only at first load.
  useEffect(() => {
    if (projectsLoading) return;
    const resolved = resolveProjectSelection(
      projectId && projectId !== '' ? projectId : readStoredProject(),
      projects,
    );
    if (resolved !== projectId) onSelectProject(resolved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, projectsLoading]);

  const currentProject = projectId;
  // WD-18: when a view switch unmounts the focused control, move focus
  // to the new view's heading instead of dropping it on <body> (WCAG
  // 2.4.3). Skips the first mount and in-place switches (e.g. tabs
  // inside the same view, where focus stays usable).
  const prevSectionRef = useRef(section);
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const prev = prevSectionRef.current;
    prevSectionRef.current = section;
    if (prev === section) return;
    // Two frames: the new view often mounts its real heading after a
    // skeleton commit; focusing in the first frame lands on a node the
    // next commit replaces, dropping focus again. Double rAF + a final
    // body check keeps focus on the settled heading (WD-18).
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

  // R-N03: the Projects page Register button opens this same form.
  const lastRegistrationRequest = useRef(registrationRequest);
  useEffect(() => {
    if (lastRegistrationRequest.current === registrationRequest) return;
    lastRegistrationRequest.current = registrationRequest;
    setRegisterError(null);
    setShowAddProjectForm(true);
  }, [registrationRequest]);

  const closeAddProjectForm = useCallback((): void => {
    setShowAddProjectForm(false);
    setRegisterError(null);
  }, []);

  const handleRegistrationChange = useCallback((input: ProjectRegistrationInput): void => {
    setRegistrationInput(input);
    setRegisterError(null);
  }, []);

  const register = useCallback(async (input: ProjectRegistrationInput): Promise<void> => {
    // Single-flight (m12 task 1.1): a second submit while the POST is
    // pending sends nothing — the form's button is also disabled.
    if (registeringRef.current) return;
    registeringRef.current = true;
    setRegistering(true);
    setRegisterError(null);
    try {
      const result = await registerProject(input);
      if (!result.ok) {
        // Refusal (scope, duplicate, malformed input, network): show
        // the verbatim controller message, keep every field, and
        // select nothing — entered ids are never trusted locally.
        setRegisterError(result.serverMessage ?? result.failure.message);
        return;
      }
      const confirmed = result.value;
      // Merge the canonical row into the registry (dedup by id), then
      // select exactly the returned id. The reconciliation effect
      // above sees the id in the registry and keeps it; a reload that
      // fails afterwards cannot un-confirm this registration.
      setProjects((prev) => [...prev.filter((p) => p.id !== confirmed.id), confirmed]);
      setShowAddProjectForm(false);
      setRegisterError(null);
      setRegistrationInput({ id: '', repositoryPath: '', targetBranch: '', create: false });
      onSelectProject(confirmed.id);
      onProjectRegistered?.();
    } finally {
      registeringRef.current = false;
      setRegistering(false);
    }
  }, [onSelectProject, onProjectRegistered]);

  return (
    <>
      {/* R-H20 ambient brand layer: static electric/violet/cyan
          gradients behind the glass chrome (.br-ambient in styles.css). */}
      <div className="br-ambient" aria-hidden="true" />
    <div className="app-shell">
      {/* M12-01 skip link (WCAG 2.2 Bypass Blocks): first tab stop,
          visually hidden until focused, moves focus to <main>. */}
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <TopBar
        projects={projects}
        currentProject={currentProject}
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
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenPalette={onOpenPalette}
      />
      <Sidebar current={section} onSelect={onSelectSection} />
      <main id="main-content" ref={mainRef} className="shell-main br-main br-view-enter" tabIndex={-1} key={section}>
        {/* R-H12/R-H16: one shared AREA / PAGE eyebrow and the area's
            tabs; Overview renders its own heading. */}
        {/* Tabs first, so the eyebrow sits directly above the page title as in the guide. */}
        <AreaTabs current={section} onSelect={onSelectSection} />
        {section === 'dashboard' ? null : <p className="page-eyebrow">{sectionEyebrow(section)}</p>}
        {children}
      </main>
      <BottomBar current={section} onSelect={onSelectSection} onMore={() => setMoreOpen(true)} moreOpen={moreOpen} />
      {moreOpen ? (
        <MoreSheet
          current={section}
          onSelect={onSelectSection}
          onClose={() => setMoreOpen(false)}
          onOpenPalette={onOpenPalette}
        />
      ) : null}
    </div>
    </>
  );
}
