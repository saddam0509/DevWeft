// Home page widgets: tab sets with a sliding indicator, the four-step
// explainer, the terminal recording, the copy button, in-view diagrams,
// card tilt and screenshot parallax. All motion rests under reduced motion.

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Slide the list's .seg-ink under the selected tab. */
function ink(list: HTMLElement, btn: HTMLElement) {
  const bar = list.querySelector<HTMLElement>('.seg-ink');
  if (!bar) return;
  list.classList.add('has-ink');
  bar.style.setProperty('--ink-x', `${btn.offsetLeft}px`);
  bar.style.setProperty('--ink-w', `${btn.offsetWidth}px`);
  // Keep the chosen tab in view when the row scrolls sideways (phones).
  if (list.scrollWidth > list.clientWidth) {
    list.scrollTo({ left: btn.offsetLeft - (list.clientWidth - btn.offsetWidth) / 2, behavior: reduceMotion() ? 'auto' : 'smooth' });
  }
}

function tabs(group: HTMLElement, onChange?: (i: number) => void) {
  const list = group.querySelector<HTMLElement>('[role="tablist"]')!;
  const btns = [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const select = (i: number, focus = false) => {
    btns.forEach((b, j) => {
      const on = i === j;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(b.getAttribute('aria-controls')!);
      if (panel) panel.hidden = !on;
    });
    if (focus) btns[i].focus();
    ink(list, btns[i]);
    onChange?.(i);
  };
  btns.forEach((b, i) => {
    b.addEventListener('click', () => select(i));
    b.addEventListener('keydown', (e) => {
      const last = btns.length - 1;
      const keys: Record<string, number> = { ArrowRight: i === last ? 0 : i + 1, ArrowDown: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, ArrowUp: i === 0 ? last : i - 1, Home: 0, End: last };
      if (e.key in keys) { e.preventDefault(); select(keys[e.key], true); }
    });
  });
  const current = () => Math.max(0, btns.findIndex((b) => b.getAttribute('aria-selected') === 'true'));
  ink(list, btns[current()]);
  new ResizeObserver(() => ink(list, btns[current()])).observe(list);
  return { select, btns };
}

function steps(root: HTMLElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STEP_MS = 7000;
  let current = 0;
  let timer = 0;
  let auto = !reduce;
  let inView = false;
  const t = tabs(root, (i) => {
    current = i;
    root.style.setProperty('--step-ms', `${STEP_MS}ms`);
    t?.btns.forEach((b, j) => b.classList.toggle('done', j < i));
    restart();
  });
  function restart() {
    clearTimeout(timer);
    root.classList.remove('ticking');
    if (!auto || !inView) return;
    void root.offsetWidth;
    root.classList.add('ticking');
    timer = window.setTimeout(() => {
      if (current < t.btns.length - 1) t.select(current + 1);
      else { auto = false; root.classList.remove('ticking'); }
    }, STEP_MS);
  }
  // Any choice by the reader stops the automatic tour.
  t.btns.forEach((b) => b.addEventListener('pointerdown', () => { auto = false; restart(); }));
  t.btns.forEach((b) => b.addEventListener('keydown', () => { auto = false; restart(); }));
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; restart(); }, { threshold: 0.35 }).observe(root);
  t.select(0);
}

function video(fig: HTMLElement) {
  const v = fig.querySelector('video')!;
  const btn = fig.querySelector<HTMLButtonElement>('[data-video-toggle]')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let loaded = false;
  let userPaused = false;
  const load = () => {
    if (loaded) return;
    loaded = true;
    for (const [attr, type] of [['data-src-webm', 'video/webm'], ['data-src-mp4', 'video/mp4']] as const) {
      const src = v.getAttribute(attr);
      if (!src) continue; // the recording ships as WebM only; the poster covers players without it
      const s = document.createElement('source');
      s.src = src;
      s.type = type;
      v.append(s);
    }
    v.load();
  };
  const sync = () => {
    fig.classList.toggle('playing', !v.paused);
    btn.setAttribute('aria-label', v.paused ? 'Play the recording' : 'Pause the recording');
  };
  v.addEventListener('play', sync);
  v.addEventListener('pause', sync);
  btn.addEventListener('click', () => {
    load();
    if (v.paused) { userPaused = false; v.play().catch(() => {}); }
    else { userPaused = true; v.pause(); }
  });
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !reduce && !userPaused) { load(); v.play().catch(() => {}); }
    else if (!e.isIntersecting && !v.paused) v.pause();
  }, { threshold: 0.4 }).observe(fig);
}

function copy(group: HTMLElement) {
  const btn = group.querySelector<HTMLButtonElement>('[data-copy]');
  const label = group.querySelector<HTMLElement>('[data-copy-label]');
  btn?.addEventListener('click', async () => {
    const panel = [...group.querySelectorAll<HTMLElement>('[role="tabpanel"]')].find((p) => !p.hidden);
    const text = panel?.querySelector('code')?.textContent ?? '';
    try {
      await navigator.clipboard.writeText(text);
      if (label) label.textContent = 'Copied';
    } catch {
      if (label) label.textContent = 'Select and copy';
    }
    setTimeout(() => { if (label) label.textContent = 'Copy'; }, 1800);
  });
}

/** Add .play once an element comes into view (diagrams that animate in CSS). */
function plays() {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('play'); io.unobserve(e.target); }
  }, { threshold: 0.3 });
  document.querySelectorAll('[data-play]').forEach((el) => io.observe(el));
}

/** A small tilt toward the pointer, on fine pointers only. */
function tilt() {
  if (reduceMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--tilt', `${-y} ${x} 0 ${Math.hypot(x, y) * 4}deg`);
    });
    el.addEventListener('pointerleave', () => el.style.removeProperty('--tilt'));
  });
}

/** Screenshot frames drift a little against the scroll (frames, never text). */
function parallax() {
  if (reduceMotion()) return;
  const els = [...document.querySelectorAll<HTMLElement>('[data-parallax]')];
  let queued = false;
  const update = () => {
    queued = false;
    const vh = window.innerHeight;
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      const t = (r.top + r.height / 2 - vh / 2) / vh; // -1..1 around the centre
      el.style.setProperty('--py', `${(t * -18).toFixed(1)}px`);
    }
  };
  window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

export function initHome() {
  plays();
  tilt();
  parallax();
  document.querySelectorAll<HTMLElement>('[data-tabs]').forEach((g) => { tabs(g); copy(g); });
  const s = document.querySelector<HTMLElement>('[data-steps]');
  if (s) steps(s);
  const v = document.querySelector<HTMLElement>('[data-video]');
  if (v) video(v);
  platform();
}

/** Point the hero and install tabs at the visitor's OS; Linux and Windows have binaries, macOS runs from source. */
function platform() {
  const pick = (os: string) => document.querySelector<HTMLButtonElement>(`[role="tab"][data-os="${os}"]`)?.click();
  document.querySelectorAll<HTMLAnchorElement>('[data-os-pick]').forEach((a) => a.addEventListener('click', () => pick(a.dataset.osPick!)));
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const p = (nav.userAgentData?.platform || navigator.platform || navigator.userAgent).toLowerCase();
  const os = /mac|iphone|ipad/.test(p) ? 'mac' : /win/.test(p) ? 'win' : null;
  if (!os) return;
  pick(os);
  const cta = document.querySelector<HTMLAnchorElement>('[data-os-cta]');
  if (cta && os === 'mac') { cta.textContent = 'Install on macOS'; cta.href = '#start'; }
  if (cta && os === 'win') cta.textContent = 'Download for Windows';
}
