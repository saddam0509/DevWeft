// Home page widgets: tab sets, the four-step explainer, the terminal
// recording and the copy button.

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
      const s = document.createElement('source');
      s.src = v.getAttribute(attr)!;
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

export function initHome() {
  document.querySelectorAll<HTMLElement>('[data-tabs]').forEach((g) => { tabs(g); copy(g); });
  const s = document.querySelector<HTMLElement>('[data-steps]');
  if (s) steps(s);
  const v = document.querySelector<HTMLElement>('[data-video]');
  if (v) video(v);
}
