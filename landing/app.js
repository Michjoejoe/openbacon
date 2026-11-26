// Bacon landing page: menu, hero dot grid, value calculator, billing toggle. Shared by / and /da/.
// The page's language decides number format and the few texts written from here.
const DA = document.documentElement.lang === 'da';
const NUM = DA ? 'da-DK' : 'en-GB';
// The Danish page shows kroner, always without VAT; the English page shows euro.
const TEXT = DA
  ? { hours: ' t', yearly: 'Årlig betaling, ex. moms: du sparer 20\u00a0% i forhold til månedlig.', monthly: 'Betales månedligt, ex. moms. Skift til årligt, og spar 20\u00a0%.', start: 2900, growth: 6600, menu: 'Menu', close: 'Luk menu' }
  : { hours: ' h', yearly: 'Billed yearly: you save 20% compared to paying monthly.', monthly: 'Billed monthly. Switch to yearly and save 20%.', start: 390, growth: 890, menu: 'Menu', close: 'Close menu' };
const money = n => (DA ? Math.round(n).toLocaleString(NUM) + ' kr.' : '€' + Math.round(n).toLocaleString(NUM));
const YEARLY_DISCOUNT = 0.2;
const still = matchMedia('(prefers-reduced-motion: reduce)');

// Phone menu
(() => {
  const btn = document.querySelector('.menu-btn');
  const nav = document.getElementById('nav');
  if (!btn || !nav) return;
  const set = open => {
    btn.setAttribute('aria-expanded', open);
    btn.setAttribute('aria-label', open ? TEXT.close : TEXT.menu);
    nav.classList.toggle('open', open);
  };
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); btn.focus(); }
  });
  matchMedia('(min-width: 861px)').addEventListener('change', e => { if (e.matches) set(false); });
})();

// Hero dot grid: dots move away from the cursor. Runs only while the hero is on screen,
// draws a still grid under reduced motion and on touch screens.
(() => {
  const cv = document.getElementById('dots');
  const hero = cv && cv.closest('.hero');
  if (!cv || !hero || !cv.getContext) return;
  const ctx = cv.getContext('2d');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const PITCH = 14, R = 140, PUSH = 30;
  let pts = [], mouse = null, dpr = 1, w = 0, h = 0, visible = false, raf = 0;

  const animated = () => fine.matches && !still.matches;
  const resize = () => {
    const r = cv.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    w = r.width; h = r.height;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    pts = [];
    for (let y = PITCH / 2; y < h; y += PITCH) for (let x = PITCH / 2; x < w; x += PITCH) pts.push({ x, y, ox: 0, oy: 0 });
    draw(false);
  };
  // Returns true while any dot is still moving, so the loop can rest when nothing changes.
  const draw = move => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    let busy = false;
    for (const p of pts) {
      let tx = 0, ty = 0;
      if (move && mouse) {
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < R && d > 0.01) { const f = (1 - d / R) ** 2 * PUSH; tx = dx / d * f; ty = dy / d * f; }
      }
      if (move) { p.ox += (tx - p.ox) * 0.18; p.oy += (ty - p.oy) * 0.18; } else { p.ox = p.oy = 0; }
      if (Math.abs(tx - p.ox) > 0.05 || Math.abs(ty - p.oy) > 0.05) busy = true;
      ctx.beginPath(); ctx.arc(p.x + p.ox, p.y + p.oy, 1.1, 0, 6.2832); ctx.fill();
    }
    return busy;
  };
  const tick = () => { raf = 0; if (draw(true) && visible) raf = requestAnimationFrame(tick); };
  const wake = () => { if (!raf && visible && animated()) raf = requestAnimationFrame(tick); };
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };

  hero.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = cv.getBoundingClientRect();
    mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    wake();
  });
  hero.addEventListener('pointerleave', () => { mouse = null; wake(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible) stop(); }).observe(hero);
  const calm = () => { stop(); mouse = null; draw(false); };
  still.addEventListener('change', calm);
  fine.addEventListener('change', calm);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else addEventListener('resize', resize);
  resize();
})();

// Hero pig: dissolves into ink dust where the mouse passes, then pulls itself together.
// The SVG shows at rest; the canvas only takes over while dust is in the air. Off on touch
// screens and under reduced motion.
(() => {
  const roll = document.querySelector('.pig-roll');
  const img = roll && roll.querySelector('img');
  const cv = document.getElementById('pig-dust');
  const hero = cv && cv.closest('.hero');
  if (!roll || !img || !cv || !hero || !cv.getContext) return;
  const ctx = cv.getContext('2d');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const STEP = 2, R = 64, SPREAD = 46;
  let grains = [], mouse = null, dpr = 1, w = 0, h = 0, raf = 0, ready = false;

  // Sample the drawing into grains: one per inked 2 px cell, with its own colour and direction.
  const build = () => {
    const r = cv.getBoundingClientRect();
    if (!r.width || !img.complete || !img.naturalWidth) return;
    dpr = window.devicePixelRatio || 1;
    w = r.width; h = r.height;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const off = document.createElement('canvas');
    off.width = Math.round(w); off.height = Math.round(h);
    const o = off.getContext('2d', { willReadFrequently: true });
    o.drawImage(img, 0, 0, off.width, off.height);
    const data = o.getImageData(0, 0, off.width, off.height).data;
    grains = [];
    for (let y = 0; y < off.height; y += STEP) for (let x = 0; x < off.width; x += STEP) {
      const i = (y * off.width + x) * 4;
      if (data[i + 3] < 90) continue;
      const a = Math.random() * 6.2832, k = 0.4 + Math.random() * 0.6;
      grains.push({ x, y, c: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`, dx: Math.cos(a) * k, dy: Math.sin(a) * k - 0.3, t: 0 });
    }
    // Draw by colour, so the fill style changes only a few times per frame.
    grains.sort((p, q) => (p.c < q.c ? -1 : p.c > q.c ? 1 : 0));
    ready = true;
  };

  // Returns true while any grain is still out of place.
  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    let busy = false, fill = '';
    for (const g of grains) {
      if (mouse) {
        const d = Math.hypot(g.x - mouse.x, g.y - mouse.y);
        if (d < R) g.t = Math.min(1, g.t + (1 - d / R) * 0.35);
      }
      if (g.t > 0) { g.t = Math.max(0, g.t - 0.022); busy = true; }
      const e = g.t * g.t * (3 - 2 * g.t);
      ctx.globalAlpha = 1 - e * 0.85;
      if (g.c !== fill) { fill = g.c; ctx.fillStyle = fill; }
      ctx.fillRect(g.x + g.dx * e * SPREAD, g.y + g.dy * e * SPREAD, STEP + 0.3, STEP + 0.3);
    }
    ctx.globalAlpha = 1;
    return busy;
  };
  const tick = () => {
    raf = 0;
    if (draw() || mouse) raf = requestAnimationFrame(tick);
    else roll.classList.remove('dusting');
  };

  const near = e => {
    const r = cv.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    return x > -R && y > -R && x < r.width + R && y < r.height + R ? { x, y } : null;
  };
  hero.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !fine.matches || still.matches) return;
    if (!ready) build();
    if (!ready) return;
    mouse = near(e);
    if (mouse && !roll.classList.contains('dusting')) roll.classList.add('dusting');
    if (mouse && !raf) raf = requestAnimationFrame(tick);
  });
  hero.addEventListener('pointerleave', () => { mouse = null; });
  const rebuild = () => { ready = false; };
  if (window.ResizeObserver) new ResizeObserver(rebuild).observe(cv); else addEventListener('resize', rebuild);
})();

// Value calculator
(() => {
  const emp = document.getElementById('v-emp');
  const hrs = document.getElementById('v-hrs');
  const cost = document.getElementById('v-cost');
  if (!emp || !hrs || !cost) return;
  // The form has no submit; Enter in a field must not reload the page.
  emp.form?.addEventListener('submit', e => e.preventDefault());
  // Paint the slider track up to the thumb
  const fill = el => el.style.setProperty('--fill', ((el.value - el.min) / (el.max - el.min)) * 100 + '%');
  // Small companies get a decimal, so 0.4× never reads as 0×
  const times = n => n.toLocaleString(NUM, { maximumFractionDigits: n < 10 ? 1 : 0 }) + '×';
  const update = () => {
    [emp, hrs, cost].forEach(fill);
    const e = +emp.value, h = +hrs.value, c = +cost.value;
    const hours = e * 0.3 * h * 46;
    const worth = hours * c;
    // Compare with the yearly price of the plan that fits the company size
    const plan = e <= 150 ? { name: 'Bacon Start', monthly: TEXT.start } : { name: 'Bacon Growth', monthly: TEXT.growth };
    document.getElementById('o-emp').textContent = e;
    document.getElementById('o-hrs').textContent = h.toLocaleString(NUM) + TEXT.hours;
    document.getElementById('o-cost').textContent = money(c);
    document.getElementById('r-hours').textContent = Math.round(hours).toLocaleString(NUM) + TEXT.hours;
    document.getElementById('r-money').textContent = money(worth);
    document.getElementById('r-roi').textContent = times(worth / (plan.monthly * 12));
    document.getElementById('r-plan').textContent = plan.name;
  };
  [emp, hrs, cost].forEach(el => el.addEventListener('input', update));
  update();
})();

// Billing toggle: yearly gives 20% off
(() => {
  const buttons = document.querySelectorAll('[data-billing]');
  const note = document.getElementById('billing-note');
  const set = mode => {
    const yearly = mode === 'yearly';
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.billing === mode));
    document.querySelectorAll('[data-price]').forEach(el => {
      el.textContent = money(+el.dataset.price * (yearly ? 1 - YEARLY_DISCOUNT : 1));
    });
    document.querySelectorAll('[data-was]').forEach(el => {
      el.textContent = yearly ? money(+el.dataset.was) : '';
    });
    if (note) note.textContent = yearly ? TEXT.yearly : TEXT.monthly;
  };
  buttons.forEach(b => b.addEventListener('click', () => set(b.dataset.billing)));
  set('monthly');
})();
