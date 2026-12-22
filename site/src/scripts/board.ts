// Plays the hero illustration (TeamBoard.astro): plan, parallel work, a
// worker limit and fallback, an architect hand-over and hand-back, review.
// Without JS, or with reduced motion, the board keeps its finished state.

type Step = [number, () => void];

const ST: Record<string, [string, string]> = {
  ready: ['+ Ready', 'st-ready'],
  run: ['> Running', 'st-run'],
  wait: ['! Waiting', 'st-wait'],
  after: ['- After t1', 'st-idle'],
  review: ['? Review', 'st-review'],
  ok: ['v Verified', 'st-ok'],
};
const TITLES: Record<string, string> = { t1: 'Search index', t2: 'Search API', t3: 'Search box', t4: 'Tests' };
const LOOP_MS = 17000;
const MAX_LOOPS = 3;

export function initBoard(root: HTMLElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const toggle = root.querySelector<HTMLButtonElement>('[data-board-toggle]');
  if (reduce || !toggle) return;

  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const archState = $('[data-arch-state]');
  const arch = $('.arch');
  const planItems = new Map<string, HTMLElement>();
  root.querySelectorAll<HTMLElement>('[data-plan] li').forEach((li) => planItems.set(li.dataset.t!, li));
  const lanes = new Map<string, HTMLElement>();
  root.querySelectorAll<HTMLElement>('[data-lane]').forEach((l) => lanes.set(l.dataset.lane!, l));
  const review = $('[data-review]');
  const verified = $('[data-verified]');
  const tally = $('[data-tally]');
  const log = $('[data-log]');
  let done = 0;

  const say = (text: string) => {
    log.classList.remove('flash');
    void log.offsetWidth;
    log.textContent = text;
    log.classList.add('flash');
  };
  const plan = (id: string, key: keyof typeof ST) => {
    const li = planItems.get(id)!;
    const st = li.querySelector<HTMLElement>('[data-st]')!;
    const [text, cls] = ST[key];
    st.textContent = text;
    st.className = `st ${cls}`;
    li.classList.remove('is-hidden');
    li.classList.toggle('is-done', key === 'ok');
  };
  const lane = (id: string, text: string, state: 'idle' | 'busy' | 'paused') => {
    const l = lanes.get(id)!;
    l.querySelector<HTMLElement>('[data-lane-st]')!.textContent = text;
    l.classList.toggle('is-busy', state === 'busy');
    l.classList.toggle('is-paused', state === 'paused');
  };
  const fill = (bar: HTMLElement, from: number, to: number, ms: number) => {
    bar.style.animation = 'none';
    bar.style.setProperty('--from', `${from}%`);
    bar.style.setProperty('--to', `${to}%`);
    void bar.offsetWidth;
    bar.style.animation = `bar-fill ${ms}ms linear forwards`;
  };
  const chip = (id: string) => root.querySelector<HTMLElement>(`[data-chip="${id}"]`);
  const start = (laneId: string, id: string, ms: number, to = 100) => {
    const c = document.createElement('div');
    c.className = 'chip in';
    c.dataset.chip = id;
    c.innerHTML = `<span class="tid mono">${id}</span><span class="pt">${TITLES[id]}</span><span class="bar"><i></i></span>`;
    lanes.get(laneId)!.querySelector('[data-slot]')!.append(c);
    fill(c.querySelector('i')!, 0, to, ms);
    lane(laneId, '> Running', 'busy');
    plan(id, 'run');
  };
  const move = (id: string, toLane: string, ms: number) => {
    const c = chip(id)!;
    const before = c.getBoundingClientRect();
    lanes.get(toLane)!.querySelector('[data-slot]')!.append(c);
    const after = c.getBoundingClientRect();
    c.animate(
      [{ transform: `translate(${before.left - after.left}px, ${before.top - after.top}px)` }, { transform: 'none' }],
      { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
    c.classList.add('moved');
    fill(c.querySelector('i')!, 0, 100, ms);
    lane(toLane, '> Running', 'busy');
    plan(id, 'run');
  };
  const finish = (laneId: string, id: string) => {
    const c = chip(id);
    if (c) {
      c.classList.add('out');
      setTimeout(() => c.remove(), 260);
    }
    lane(laneId, '- Idle', 'idle');
    plan(id, 'review');
    const li = document.createElement('li');
    li.className = 'rv is-wait in';
    li.dataset.rv = id;
    li.innerHTML = `<span class="tid mono">${id}</span><span class="pt">${TITLES[id]}</span><span class="rv-act" data-rv-act>Approve</span>`;
    review.append(li);
  };
  const approve = (id: string) => {
    const li = review.querySelector<HTMLElement>(`[data-rv="${id}"]`)!;
    const act = li.querySelector<HTMLElement>('[data-rv-act]')!;
    act.classList.add('press');
    setTimeout(() => {
      act.classList.remove('press');
      act.textContent = 'v Approved';
      li.classList.remove('is-wait');
      li.classList.add('is-ok');
    }, 220);
    plan(id, 'ok');
    done += 1;
    verified.textContent = String(done);
    tally.style.width = `${done * 25}%`;
  };

  const archName = $('[data-arch-name]');
  const archRole = $('[data-arch-role]');
  const logDot = $('[data-log-dot]');
  const tone = (t: '' | 'warn' | 'ok') => { logDot.dataset.tone = t; };
  const architect = (backup: boolean) => {
    archName.textContent = backup ? 'Codex' : 'Claude Code';
    archRole.textContent = backup ? 'Backup architect · Claude Code paused' : 'Architect · backup: Codex';
    arch.classList.toggle('on-backup', backup);
  };

  const reset = () => {
    done = 0;
    verified.textContent = '0';
    tally.style.width = '0%';
    review.innerHTML = '';
    root.querySelectorAll('[data-chip]').forEach((c) => c.remove());
    planItems.forEach((li) => {
      li.classList.add('is-hidden');
      li.classList.remove('is-done');
    });
    lanes.forEach((_, id) => lane(id, '- Idle', 'idle'));
    architect(false);
    archState.textContent = 'Reading your goal';
    arch.classList.add('thinking');
    tone('');
    say('You asked: add search to the notes app');
  };

  const steps: Step[] = [
    [0, reset],
    [700, () => { archState.textContent = 'Writing the spec'; }],
    [1100, () => plan('t1', 'ready')],
    [1350, () => plan('t2', 'ready')],
    [1600, () => plan('t3', 'ready')],
    [1850, () => plan('t4', 'after')],
    [2100, () => {
      archState.textContent = 'Spec and 4 small tasks, each with a check';
      arch.classList.remove('thinking');
      say('Claude Code planned 4 tasks. t4 waits until t1 is done');
    }],
    [2800, () => {
      start('route', 't1', 4200);
      start('tier', 't2', 2200, 55);
      start('local', 't3', 3000);
      say('3 OpenCode workers start at once, each in its own Git clone');
    }],
    [5000, () => {
      lane('tier', '! Limit reached', 'paused');
      plan('t2', 'wait');
      chip('t2')?.classList.add('stalled');
      tone('warn');
      say('The free tier hit its limit. DevWeft pauses it until the reset');
    }],
    [5800, () => { finish('local', 't3'); tone(''); say('t3 is done and waits for review'); }],
    [6400, () => {
      chip('t2')?.classList.remove('stalled');
      move('t2', 'local', 3000);
      say('t2 moves to the next model in the coder chain. No retry used');
    }],
    [7000, () => { finish('route', 't1'); plan('t4', 'ready'); say('t1 is done, so t4 can start'); }],
    [7500, () => start('route', 't4', 3000)],
    [8100, () => {
      architect(true);
      archState.textContent = 'Codex leads until the reset';
      tone('warn');
      say('Claude Code hit its session limit. Codex, the backup, takes over');
    }],
    [8900, () => { approve('t3'); tone(''); say('You approved t3'); }],
    [9600, () => { approve('t1'); say('You approved t1'); }],
    [10300, () => finish('local', 't2')],
    [10900, () => { lane('tier', '- Idle', 'idle'); tone('ok'); say('The free tier reset. It is back in the chain'); }],
    [11500, () => { finish('route', 't4'); tone(''); say('All work is done. 2 tasks wait for your review'); }],
    [12200, () => { approve('t2'); say('You approved t2'); }],
    [12900, () => {
      architect(false);
      archState.textContent = 'Back on the primary';
      tone('ok');
      say('Claude Code is back after its reset and takes the role back');
    }],
    [13700, () => {
      approve('t4');
      archState.textContent = '4 tasks verified';
      tone('ok');
      say('All 4 tasks verified after your review');
    }],
  ];

  let pos = 0; // ms into the current loop
  let next = 0; // index of the next step
  let timer = 0;
  let startedAt = 0;
  let playing = false;
  let loops = 0;
  let userPaused = false;
  let inView = false;

  const schedule = () => {
    clearTimeout(timer);
    if (next >= steps.length) {
      timer = window.setTimeout(() => {
        loops += 1;
        if (loops >= MAX_LOOPS) { stop(true); return; }
        pos = 0; next = 0; startedAt = performance.now(); schedule();
      }, Math.max(0, LOOP_MS - pos));
      return;
    }
    const [at, fn] = steps[next];
    timer = window.setTimeout(() => {
      pos = at;
      startedAt = performance.now() - 0;
      fn();
      next += 1;
      schedule();
    }, Math.max(0, at - pos));
    startedAt = performance.now();
  };
  const setBtn = (mode: 'pause' | 'play' | 'replay') => {
    toggle.dataset.mode = mode;
    toggle.setAttribute('aria-label', mode === 'pause' ? 'Pause the illustration' : mode === 'play' ? 'Play the illustration' : 'Replay the illustration');
  };
  const play = () => {
    if (playing) return;
    playing = true;
    root.classList.remove('paused');
    setBtn('pause');
    schedule();
  };
  const pause = () => {
    if (!playing) return;
    playing = false;
    clearTimeout(timer);
    pos += performance.now() - startedAt;
    root.classList.add('paused');
    setBtn('play');
  };
  function stop(ended: boolean) {
    playing = false;
    clearTimeout(timer);
    if (ended) setBtn('replay');
  }

  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    if (toggle.dataset.mode === 'replay') {
      loops = 0; pos = 0; next = 0; userPaused = false; play();
    } else if (playing) {
      userPaused = true; pause();
    } else {
      userPaused = false; play();
    }
  });

  const io = new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (inView && !userPaused && toggle.dataset.mode !== 'replay') play();
    else if (!inView) pause();
  }, { threshold: 0.2 });
  io.observe(root);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else if (inView && !userPaused && toggle.dataset.mode !== 'replay') play();
  });

  reset();
  setBtn('pause');
}
