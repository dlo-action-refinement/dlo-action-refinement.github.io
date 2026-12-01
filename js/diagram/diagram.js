// The three views of "How it works": one decision of the refinement (Fig. 2, Algorithm 1), the gradient steps of
// the example action (Figs. 1 and 3(b)) and the gradient agreement (Fig. 3(a), Sec. III-D).
import { BLOCKS, EDGES, GROUP, STEPS, STEP_TEXT, AGREE_TEXT } from './content.js';
import { texify } from '../ui/math.js';
import { el, svg, rich, linear, polyline, niceTicks, fmt, tooltip, COLOUR } from '../ui/svg.js';

const K = 3, RHO = 3, UNIT_MM = 2, UNIT_RAD = 0.02;
const KAPPA_MEAN = 0.58;

export class MethodViews {
  constructor(root) {
    this.root = root;
    this.tabs = root.querySelectorAll('[data-view-tab]');
    this.stage = root.querySelector('.diagram-stage');
    this.panel = root.querySelector('.diagram-panel');
    this.bar = root.querySelector('.diagram-steps');
    this.tabs.forEach((b) => b.addEventListener('click', () => this.show(b.dataset.viewTab)));
    this.data = {};
    const q = new URLSearchParams(location.hash.slice(1));
    this.show(['loop', 'steps', 'agreement'].includes(q.get('view')) ? q.get('view') : 'loop');
    if (q.has('view')) root.scrollIntoView({ block: 'start' });
  }

  async load(name) {
    if (!this.data[name]) this.data[name] = await (await fetch(`data/${name}.json`)).json();
    return this.data[name];
  }

  show(view) {
    this.view = view;
    this.stop();
    this.tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.viewTab === view)));
    this.stage.innerHTML = '';
    this.bar.innerHTML = '';
    this.bar.hidden = false;
    if (view === 'loop') this.drawLoop();
    else if (view === 'steps') this.drawSteps();
    else this.drawAgreement();
  }

  setPanel(html) { this.panel.innerHTML = texify(html); }

  stop() { clearInterval(this.timer); this.timer = null; }

  // ---------------------------------------------------------------- one decision (Fig. 2)
  drawLoop() {
    const s = svg(1000, 490, 'diagram-svg wide', 'One decision of the refinement');
    s.appendChild(el('defs', {}, `<marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor"/></marker>`));
    s.appendChild(el('rect', { x: GROUP.x, y: GROUP.y, width: GROUP.w, height: GROUP.h, rx: 10, class: 'group-box' }));
    s.appendChild(el('text', { x: GROUP.x + GROUP.w - 10, y: GROUP.y + GROUP.h - 8, class: 'group-label', 'text-anchor': 'end' },
      `repeated <tspan font-style="italic">K</tspan> = 3 times (Algorithm 1)`));
    this.edgeEls = {};
    for (const e of EDGES) {
      const g = el('g', { class: `edge${e.dashed ? ' dashed' : ''}`, 'data-edge': e.id });
      g.appendChild(el('path', { d: e.d, 'marker-end': 'url(#arrow)' }));
      g.appendChild(el('text', { x: e.lx, y: e.ly, class: `edge-label ${e.cls || ''}`, 'text-anchor': e.anchor || 'middle',
        'font-size': e.small ? 12 : 14 }, e.rich ? rich(e.label) : e.label));
      s.appendChild(g);
      this.edgeEls[e.id] = g;
    }
    this.blockEls = {};
    for (const b of BLOCKS) {
      const g = el('g', { class: `blk blk-${b.kind}`, tabindex: 0, role: 'button', 'aria-label': b.title });
      g.appendChild(el('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 8 }));
      const cx = b.x + b.w / 2;
      let y = b.y + 26;
      g.appendChild(el('text', { x: cx, y, class: 'blk-title', 'text-anchor': 'middle' }, b.title.replace('fφ', 'f<tspan baseline-shift="sub" font-size="72%">φ</tspan>')));
      if (b.sec) { y += 18; g.appendChild(el('text', { x: cx, y, class: 'blk-sec', 'text-anchor': 'middle' }, b.sec)); }
      for (const t of b.lines) { y += 19; g.appendChild(el('text', { x: cx, y, class: 'blk-line', 'text-anchor': 'middle' }, t)); }
      g.addEventListener('click', () => this.selectBlock(b.id));
      g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); this.selectBlock(b.id); } });
      g.addEventListener('mouseenter', () => this.hoverBlock(b.id));
      g.addEventListener('mouseleave', () => this.hoverBlock(null));
      s.appendChild(g);
      this.blockEls[b.id] = g;
    }
    this.dot = el('circle', { r: 5, class: 'flow-dot', visibility: 'hidden' });
    s.appendChild(this.dot);
    this.stage.appendChild(s);
    this.bar.innerHTML = `<button type="button" class="btn step-play">▶ Trace one decision</button>
      <button type="button" class="btn step-prev" aria-label="Previous step">‹</button>
      <button type="button" class="btn step-next" aria-label="Next step">›</button>
      <span class="step-count muted"></span>`;
    this.bar.querySelector('.step-play').addEventListener('click', () => (this.timer ? this.stopTrace() : this.playTrace()));
    this.bar.querySelector('.step-prev').addEventListener('click', () => { this.stopTrace(); this.goStep((this.step ?? 0) - 1); });
    this.bar.querySelector('.step-next').addEventListener('click', () => { this.stopTrace(); this.goStep((this.step ?? -1) + 1); });
    this.step = null;
    this.setPanel(`<p class="lead">One decision of the refinement, as in Fig. 2 of the letter. Click a block for its
      role and its equation, or <strong>trace one decision</strong> to follow Algorithm 1 in order.</p>`);
  }

  connected(id) { return EDGES.filter((e) => e.from === id || e.to === id).map((e) => e.id); }

  hoverBlock(id) {
    if (this.step !== null) return;
    for (const [eid, g] of Object.entries(this.edgeEls)) g.classList.toggle('hot', !!id && this.connected(id).includes(eid));
  }

  selectBlock(id) {
    this.stopTrace(); this.step = null; this.clearTrace();
    for (const [bid, g] of Object.entries(this.blockEls)) g.classList.toggle('selected', bid === id);
    for (const [eid, g] of Object.entries(this.edgeEls)) g.classList.toggle('sel', this.connected(id).includes(eid));
    const b = BLOCKS.find((x) => x.id === id);
    this.setPanel(`<h3>${b.detail.title} <span class="muted">· ${b.detail.sec}</span></h3>${b.detail.html}`);
  }

  clearTrace() {
    for (const g of Object.values(this.blockEls)) g.classList.remove('active');
    for (const g of Object.values(this.edgeEls)) g.classList.remove('flow');
    this.dot.setAttribute('visibility', 'hidden');
    const c = this.bar.querySelector('.step-count'); if (c) c.textContent = '';
  }

  playTrace() {
    this.goStep(0);
    this.bar.querySelector('.step-play').textContent = '❚❚ Pause';
    this.timer = setInterval(() => {
      if (this.step >= STEPS.length - 1) { this.stopTrace(); return; }
      this.goStep(this.step + 1);
    }, 3200);
  }

  stopTrace() {
    this.stop();
    const b = this.bar.querySelector('.step-play');
    if (b) b.textContent = '▶ Trace one decision';
  }

  goStep(k) {
    k = Math.max(0, Math.min(STEPS.length - 1, k));
    this.step = k;
    const s = STEPS[k];
    for (const [bid, g] of Object.entries(this.blockEls)) { g.classList.toggle('active', bid === s.block); g.classList.remove('selected'); }
    const hot = [s.edge, ...(s.also || [])];
    for (const [eid, g] of Object.entries(this.edgeEls)) { g.classList.toggle('flow', hot.includes(eid)); g.classList.remove('sel', 'hot'); }
    this.dot.innerHTML = '';
    this.dot.setAttribute('visibility', 'visible');
    const anim = el('animateMotion', { dur: '1.2s', repeatCount: 'indefinite', path: EDGES.find((e) => e.id === s.edge).d });
    this.dot.appendChild(anim);
    anim.beginElement?.();
    this.bar.querySelector('.step-count').textContent = `step ${k + 1} of ${STEPS.length}`;
    const b = BLOCKS.find((x) => x.id === s.block);
    this.setPanel(`<p class="lead"><strong>${k + 1}.</strong> ${s.text}</p><h3>${b.detail.title} <span class="muted">· ${b.detail.sec}</span></h3>${b.detail.html}`);
  }

  // ---------------------------------------------------------------- gradient steps of the example action
  async drawSteps() {
    const d = await this.load('example_action');
    if (this.view !== 'steps') return;
    this.ex = d;
    this.stage.innerHTML = `<div class="viz-grid">
        <div><div class="viz-sub"><p class="viz-title">Top view, simulation</p><div class="shape-view"></div></div>
          <div class="legend-row">
            <span><i class="key" style="border-color:${COLOUR.cableLight};border-top-width:5px"></i>current shape</span>
            <span><i class="key dash" style="border-color:${COLOUR.goal}"></i>goal</span>
            <span><i class="key" style="border-color:${COLOUR.policy}"></i>policy action, reached shape</span>
            <span><i class="key" style="border-color:${COLOUR.refine}"></i>refined action, reached shape</span>
            <span><i class="key thin" style="border-color:${COLOUR.wm}"></i>predicted shape (world model)</span>
          </div></div>
        <div><div class="viz-sub"><p class="viz-title">Motion in unit coordinates (translation plane)</p><div class="motion-view"></div></div>
          <div class="viz-sub"><p class="viz-title">Goal error after <span class="sym">k</span> gradient steps</p><div class="error-view"></div></div></div>
      </div>`;
    this.bar.innerHTML = `<span>Gradient step <span class="sym">k</span></span>
      <span class="segmented k-select" role="group" aria-label="Gradient step">${[0, 1, 2, 3].map((k) => `<button type="button" data-k="${k}">${k}</button>`).join('')}</span>
      <button type="button" class="btn k-play">▶ Play</button>
      <label class="toggle"><input type="checkbox" class="zoom-toggle"> zoom on the goal</label>
      <span class="readout k-readout"></span>`;
    this.bar.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { this.stop(); this.playBtn(false); this.setK(+b.dataset.k); }));
    this.bar.querySelector('.k-play').addEventListener('click', () => {
      if (this.timer) { this.stop(); this.playBtn(false); return; }
      this.playBtn(true);
      let k = this.k >= K ? -1 : this.k;
      this.timer = setInterval(() => { k += 1; if (k > K) { this.stop(); this.playBtn(false); return; } this.setK(k); }, 1100);
      if (k < 0) { k = 0; this.setK(0); }
    });
    this.bar.querySelector('.zoom-toggle').addEventListener('change', (e) => this.zoomTo(e.target.checked));
    this.setupShapeView();
    this.drawMotion();
    this.drawErrors();
    this.setK(0);
  }

  playBtn(on) { const b = this.bar.querySelector('.k-play'); if (b) b.textContent = on ? '❚❚ Pause' : '▶ Play'; }

  setupShapeView() {
    const d = this.ex, W = 600, H = 470;
    const all = [d.current, d.goal, ...d.path.flatMap((p) => [p.sim, p.model])].flat();
    const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const full = { x0: Math.min(...xs) - 12, x1: Math.max(...xs) + 12, y0: Math.min(...ys) - 12, y1: Math.max(...ys) + 12 };
    // zoom window: the stretch of nodes, around the node the refinement brings closest to its goal node, along which
    // the refinement lowers the node distance to the goal (the goal error pairs nodes by index, Eq. (2))
    const a = d.path[0].sim, b = d.path[K].sim, gl = d.goal;
    const gain = (i) => Math.hypot(a[i][0] - gl[i][0], a[i][1] - gl[i][1]) - Math.hypot(b[i][0] - gl[i][0], b[i][1] - gl[i][1]);
    let best = 0;
    a.forEach((_, i) => { if (gain(i) > gain(best)) best = i; });
    let i0 = best, i1 = best;
    while (i0 > 0 && gain(i0 - 1) > 0) i0 -= 1;
    while (i1 < a.length - 1 && gain(i1 + 1) > 0) i1 += 1;
    const pts = [a, b, gl].flatMap((sh) => sh.slice(i0, i1 + 1));
    const zx = pts.map((p) => p[0]), zy = pts.map((p) => p[1]);
    this.windows = { full, zoom: { x0: Math.min(...zx) - 6, x1: Math.max(...zx) + 6, y0: Math.min(...zy) - 6, y1: Math.max(...zy) + 6 } };
    this.zoomed = false;
    this.win = { ...full };
    this.shapeSvg = svg(W, H, 'viz-svg', 'Top view of the example action');
    this.shapeSvg.style.background = '#fff';
    this.stage.querySelector('.shape-view').appendChild(this.shapeSvg);
  }

  zoomTo(on) {
    this.zoomed = on;
    this.setPanel(this.stepPanel());
    const from = { ...this.win }, to = this.windows[on ? 'zoom' : 'full'], t0 = performance.now();
    const tick = (t) => {
      const u = Math.min(1, (t - t0) / 450), e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      for (const k of ['x0', 'x1', 'y0', 'y1']) this.win[k] = from[k] + (to[k] - from[k]) * e;
      this.drawShapes();
      if (u < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  drawShapes() {
    const d = this.ex, s = this.shapeSvg, W = 600, H = 470, w = this.win, k = this.k;
    // equal scales on x and y: fit the window, centred
    const sc = Math.min(W / (w.x1 - w.x0), H / (w.y1 - w.y0));
    const ox = (W - sc * (w.x1 - w.x0)) / 2, oy = (H - sc * (w.y1 - w.y0)) / 2;
    const sx = (x) => ox + (x - w.x0) * sc, sy = (y) => H - oy - (y - w.y0) * sc;
    const line = (pts, attrs) => s.appendChild(el('path', { d: polyline(pts, sx, sy), fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...attrs }));
    s.innerHTML = '';
    s.appendChild(el('defs', {}, `<marker id="ah-p" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${COLOUR.policy}"/></marker>
      <marker id="ah-r" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${COLOUR.refine}"/></marker>`));
    line(d.current, { stroke: '#7d8791', 'stroke-width': 7 });
    line(d.current, { stroke: COLOUR.cableLight, 'stroke-width': 5 });
    const g = d.grasp, m0 = d.path[0].motion, mk = d.path[k].motion;
    const arrow = (m, col, id) => s.appendChild(el('path', { d: `M${sx(g[0])},${sy(g[1])} L${sx(g[0] + m[0])},${sy(g[1] + m[1])}`,
      stroke: col, 'stroke-width': 1.6, 'stroke-dasharray': '5 4', fill: 'none', 'marker-end': `url(#${id})` }));
    arrow(m0, COLOUR.policy, 'ah-p');
    if (k > 0) arrow(mk, COLOUR.refine, 'ah-r');
    s.appendChild(el('circle', { cx: sx(g[0]), cy: sy(g[1]), r: 5, fill: '#fff', stroke: COLOUR.ink, 'stroke-width': 1.5 }));
    s.appendChild(el('text', { x: sx(g[0]) + 9, y: sy(g[1]) - 7, class: 'ink', 'font-size': 13 }, 'grasp'));
    line(d.path[k].model, { stroke: COLOUR.wm, 'stroke-width': 1.6 });
    if (k > 0) line(d.path[0].sim, { stroke: COLOUR.policy, 'stroke-width': 3, opacity: 0.55 });
    const reached = d.path[k].sim, col = k ? COLOUR.refine : COLOUR.policy;
    line(reached, { stroke: col, 'stroke-width': 3.2 });
    line(d.goal, { stroke: COLOUR.goal, 'stroke-width': 1.7, 'stroke-dasharray': '6 4' });
    if (this.zoomed) {   // node distances to the goal: the goal error is their mean
      reached.forEach((p, i) => {
        const q = d.goal[i];
        s.appendChild(el('path', { d: `M${sx(q[0])},${sy(q[1])} L${sx(p[0])},${sy(p[1])}`, stroke: col, 'stroke-width': 1.2 }));
        s.appendChild(el('circle', { cx: sx(p[0]), cy: sy(p[1]), r: 2.6, fill: col }));
        s.appendChild(el('circle', { cx: sx(q[0]), cy: sy(q[1]), r: 2.2, fill: '#fff', stroke: COLOUR.goal, 'stroke-width': 1.2 }));
      });
    }
    // scale bar
    const len = this.win.x1 - this.win.x0 > 120 ? 50 : 10;
    s.appendChild(el('path', { d: `M16,${H - 16} h${len * sc}`, stroke: COLOUR.ink, 'stroke-width': 2 }));
    s.appendChild(el('text', { x: 16, y: H - 24, 'font-size': 12 }, `${len} mm`));
  }

  drawMotion() {
    const W = 340, H = 252;
    const s = svg(W, H, 'viz-svg', 'Motion in unit coordinates');
    this.motionSvg = s;
    this.stage.querySelector('.motion-view').appendChild(s);
  }

  renderMotion() {
    const s = this.motionSvg, H = 252, cx = 150, cy = 108, u = 28, d = this.ex, k = this.k;
    s.innerHTML = '';
    const v = d.path.map((p) => [(p.motion[0] - d.path[0].motion[0]) / UNIT_MM, (p.motion[1] - d.path[0].motion[1]) / UNIT_MM,
      (p.motion[2] - d.path[0].motion[2]) / UNIT_RAD]);
    s.appendChild(el('circle', { cx, cy, r: RHO * u, fill: '#e2f2ec', stroke: COLOUR.refine, 'stroke-width': 1.2 }));
    s.appendChild(el('text', { x: cx + RHO * u * 0.72 + 4, y: cy - RHO * u * 0.72 - 2, fill: COLOUR.refine, 'font-size': 12 }, 'trust region, ρ = 3'));
    for (let t = -RHO; t <= RHO; t++) {
      s.appendChild(el('line', { x1: cx + t * u, x2: cx + t * u, y1: cy - 3, y2: cy + 3, stroke: '#9aa2ab' }));
      s.appendChild(el('line', { y1: cy + t * u, y2: cy + t * u, x1: cx - 3, x2: cx + 3, stroke: '#9aa2ab' }));
    }
    s.appendChild(el('line', { x1: cx - RHO * u - 12, x2: cx + RHO * u + 12, y1: cy, y2: cy, stroke: '#c4c9cf' }));
    s.appendChild(el('line', { y1: cy - RHO * u - 12, y2: cy + RHO * u + 12, x1: cx, x2: cx, stroke: '#c4c9cf' }));
    s.appendChild(el('text', { x: cx + RHO * u + 14, y: cy + 4, 'font-size': 12 }, 'Δx'));
    s.appendChild(el('text', { x: cx + 6, y: cy - RHO * u - 4, 'font-size': 12 }, 'Δy'));
    const P = (q) => [cx + q[0] * u, cy - q[1] * u];
    const pts = v.slice(0, k + 1).map(P);
    if (k > 0) s.appendChild(el('path', { d: pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(''), fill: 'none', stroke: COLOUR.refine, 'stroke-width': 1.8 }));
    pts.forEach((p, i) => {
      const c = el('circle', { cx: p[0], cy: p[1], r: i === k ? 6 : 4.5, fill: i ? COLOUR.refine : COLOUR.policy, stroke: '#fff', 'stroke-width': 2 });
      c.addEventListener('mousemove', (ev) => tooltip(`<b>${i ? `after ${i} step${i > 1 ? 's' : ''}` : 'policy motion v<sub>0</sub>'}</b><br>
        offset Δx ${fmt(v[i][0], 2, true)}, Δy ${fmt(v[i][1], 2, true)}, Δθ ${fmt(v[i][2], 2, true)} units<br>
        distance from v<sub>0</sub> ${fmt(Math.hypot(...v[i]), 2)} units`, ev));
      c.addEventListener('mouseleave', () => tooltip(null));
      s.appendChild(c);
    });
    s.appendChild(el('text', { x: 8, y: H - 24, 'font-size': 12 }, `1 unit = 2 mm, 0.02 rad`));
    s.appendChild(el('text', { x: 8, y: H - 8, 'font-size': 12 },
      `offset from v₀: ${fmt(Math.hypot(...v[k]), 2)} units, rotation ${fmt(v[k][2] * UNIT_RAD, 3, true)} rad`));
  }

  drawErrors() {
    const s = svg(300, 190, 'viz-svg', 'Goal error and predicted goal error after each gradient step');
    this.errSvg = s;
    this.stage.querySelector('.error-view').appendChild(s);
  }

  renderErrors() {
    const s = this.errSvg, d = this.ex, k = this.k, L = 40, R = 224, T = 10, Bm = 156;
    s.innerHTML = '';
    const sx = linear(0, K, L + 10, R - 10), sy = linear(0, 14, Bm, T);
    for (const t of niceTicks(0, 14, 4)) {
      s.appendChild(el('line', { x1: L, x2: R, y1: sy(t), y2: sy(t), class: 'gridline' }));
      s.appendChild(el('text', { x: L - 6, y: sy(t) + 4, 'text-anchor': 'end' }, t));
    }
    s.appendChild(el('line', { x1: L, x2: R, y1: Bm, y2: Bm, stroke: '#9aa2ab' }));
    for (let i = 0; i <= K; i++) s.appendChild(el('text', { x: sx(i), y: Bm + 16, 'text-anchor': 'middle' }, i));
    s.appendChild(el('text', { x: (L + R) / 2, y: Bm + 32, 'text-anchor': 'middle' }, 'gradient step k'));
    s.appendChild(el('text', { x: 12, y: (T + Bm) / 2, 'text-anchor': 'middle', transform: `rotate(-90 12 ${(T + Bm) / 2})` }, 'mm'));
    s.appendChild(el('line', { x1: sx(k), x2: sx(k), y1: T, y2: Bm, stroke: '#c4c9cf', 'stroke-dasharray': '3 3' }));
    const series = [
      { key: 'Jhat', col: COLOUR.wm, dash: '5 4', open: true, name: 'Ê predicted' },
      { key: 'J', col: COLOUR.ink, dash: null, open: false, name: 'E true' },
    ];
    for (const se of series) {
      const pts = d.path.map((p) => [p.k, p[se.key]]);
      s.appendChild(el('path', { d: polyline(pts, sx, sy), fill: 'none', stroke: se.col, 'stroke-width': 2, 'stroke-dasharray': se.dash }));
      for (const [i, val] of pts) {
        const c = el('circle', { cx: sx(i), cy: sy(val), r: i === k ? 5.5 : 4, fill: se.open ? '#fff' : se.col, stroke: se.col, 'stroke-width': 2 });
        s.appendChild(c);
        const hit = el('circle', { cx: sx(i), cy: sy(val), r: 12, fill: 'transparent' });
        hit.addEventListener('mousemove', (ev) => tooltip(`<b>k = ${i}</b><br>goal error E ${fmt(d.path[i].J)} mm<br>predicted goal error Ê ${fmt(d.path[i].Jhat)} mm`, ev));
        hit.addEventListener('mouseleave', () => tooltip(null));
        s.appendChild(hit);
      }
      const last = pts[pts.length - 1];
      s.appendChild(el('text', { x: R + 6, y: sy(last[1]) + 4, fill: se.col, 'font-size': 12 }, se.name));
    }
  }

  setK(k) {
    this.k = k;
    this.bar.querySelectorAll('[data-k]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.k === k)));
    const p = this.ex.path[k];
    this.bar.querySelector('.k-readout').innerHTML = `goal error <b>${fmt(p.J)} mm</b> · <span style="color:${COLOUR.wm}">predicted <b>${fmt(p.Jhat)} mm</b></span>`;
    this.drawShapes();
    this.renderMotion();
    this.renderErrors();
    this.setPanel(this.stepPanel());
  }

  stepPanel() {
    return `${STEP_TEXT.intro}${STEP_TEXT.k[this.k]}${this.zoomed ? STEP_TEXT.zoom : ''}`;
  }

  // ---------------------------------------------------------------- gradient agreement (Fig. 3(a))
  async drawAgreement() {
    const states = await this.load('agreement_states');
    const ex = await this.load('example_action');
    if (this.view !== 'agreement') return;
    this.kappas = states.cos;
    this.kappaExample = ex.kappa;
    this.stage.innerHTML = `<div class="viz-grid">
        <div><div class="viz-sub"><p class="viz-title">Plane of the two descent directions at the policy motion (schematic)</p><div class="agree-view"></div></div></div>
        <div><div class="viz-sub"><p class="viz-title">First-order gain of the refinement</p><div class="agree-readout readout"></div></div>
          <div class="viz-sub"><p class="viz-title">Gradient agreement of the 300 single-action states (GPF)</p><div class="agree-hist"></div></div></div>
      </div>`;
    this.bar.innerHTML = `<div class="slider-row"><span>angle</span><input type="range" class="angle" min="0" max="180" step="0.5" aria-label="Angle between the descent directions"></div>
      <span class="segmented presets" role="group" aria-label="Cases">
        <button type="button" data-kappa="${ex.kappa}">example action</button>
        <button type="button" data-kappa="${KAPPA_MEAN}">mean</button>
        <button type="button" data-kappa="0">κ = 0</button>
        <button type="button" data-kappa="-0.5">κ &lt; 0</button></span>`;
    const slider = this.bar.querySelector('.angle');
    slider.addEventListener('input', () => this.setAngle(+slider.value));
    this.bar.querySelectorAll('[data-kappa]').forEach((b) => b.addEventListener('click', () => this.setAngle(Math.acos(+b.dataset.kappa) * 180 / Math.PI)));
    this.agreeSvg = svg(560, 440, 'viz-svg', 'Descent directions of the model and of the simulator');
    this.stage.querySelector('.agree-view').appendChild(this.agreeSvg);
    this.histSvg = svg(320, 150, 'viz-svg', 'Histogram of the gradient agreement');
    this.stage.querySelector('.agree-hist').appendChild(this.histSvg);
    // drag the tip of the model direction
    const onDrag = (ev) => {
      const r = this.agreeSvg.getBoundingClientRect(), x = (ev.clientX - r.left) * 560 / r.width, y = (ev.clientY - r.top) * 440 / r.height;
      this.setAngle(Math.max(0, Math.min(180, Math.atan2(this.o[1] - y, x - this.o[0]) * 180 / Math.PI)));
    };
    this.agreeSvg.addEventListener('pointerdown', (ev) => { this.dragging = true; this.agreeSvg.setPointerCapture(ev.pointerId); onDrag(ev); });
    this.agreeSvg.addEventListener('pointermove', (ev) => { if (this.dragging) onDrag(ev); });
    this.agreeSvg.addEventListener('pointerup', () => { this.dragging = false; });
    this.setAngle(Math.acos(ex.kappa) * 180 / Math.PI);
  }

  setAngle(deg) {
    this.angle = deg;
    const kappa = Math.cos(deg * Math.PI / 180);
    this.bar.querySelector('.angle').value = deg;
    this.bar.querySelectorAll('[data-kappa]').forEach((b) => b.setAttribute('aria-pressed', String(Math.abs(Math.acos(+b.dataset.kappa) * 180 / Math.PI - deg) < 0.3)));
    this.renderAgreement(kappa);
    this.renderHistogram(kappa);
    const pct = Math.round(kappa * 100);
    let verdict;
    if (kappa > 0.995) verdict = 'The model direction is the steepest descent of the true goal error: the largest first-order gain.';
    else if (kappa > 0.005) verdict = `The ${K} steps reach ${pct}% of the first-order gain of the simulator-gradient step.`;
    else if (kappa > -0.005) verdict = 'The steps are orthogonal to the simulator gradient and leave the goal error unchanged to first order.';
    else verdict = 'The steps raise the true goal error: the refinement makes the action worse.';
    this.stage.querySelector('.agree-readout').innerHTML = texify(`<p style="margin:0 0 6px">$\\kappa=\\cos(${deg.toFixed(1)}^\\circ)=${fmt(kappa, 2)}$</p>
      <p style="margin:0 0 6px">$K\\kappa\\norm{\\GS}_2 = ${fmt(K * kappa, 2)}\\,\\norm{\\GS}_2$ against $\\rho\\norm{\\GS}_2 = ${RHO}\\,\\norm{\\GS}_2$</p>
      <p style="margin:0" class="note">${verdict}</p>`);
    this.setPanel(`${AGREE_TEXT.intro}${AGREE_TEXT.def}<p>Over the 300 states, the model and simulator
      gradients agree in sign on 73% of the motion components and the mean gradient agreement is 0.58.
      The example action has $\\kappa=${fmt(this.kappaExample, 2)}$.</p>`);
  }

  renderAgreement(kappa) {
    const s = this.agreeSvg, W = 560, H = 440, u = 54, o = [196, 212], th = this.angle * Math.PI / 180;
    this.o = o;
    s.innerHTML = '';
    s.appendChild(el('defs', {}, `<marker id="ag-ink" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${COLOUR.ink}"/></marker>
      <marker id="ag-wm" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${COLOUR.wm}"/></marker>`));
    s.appendChild(el('circle', { cx: o[0], cy: o[1], r: RHO * u, fill: '#f6f7f8', stroke: '#c4c9cf', 'stroke-dasharray': '4 4' }));
    s.appendChild(el('text', { x: o[0] - RHO * u * 0.7, y: o[1] - RHO * u * 0.74, 'font-size': 12, 'text-anchor': 'end', 'font-style': 'italic' }, 'trust region'));
    // level lines of the true goal error, to first order (perpendicular to its gradient)
    for (const x of [K * kappa, RHO]) {
      s.appendChild(el('line', { x1: o[0] + x * u, x2: o[0] + x * u, y1: 34, y2: H - 70, stroke: '#9aa2ab', 'stroke-dasharray': '5 4' }));
    }
    s.appendChild(el('text', { x: o[0] + RHO * u + 6, y: 46, 'font-size': 12 }, 'level lines of'));
    s.appendChild(el('text', { x: o[0] + RHO * u + 6, y: 62, 'font-size': 12 }, 'the true goal error'));
    // simulator direction
    s.appendChild(el('line', { x1: o[0], y1: o[1], x2: o[0] + RHO * u, y2: o[1], stroke: COLOUR.ink, 'stroke-width': 2.4, 'marker-end': 'url(#ag-ink)' }));
    s.appendChild(el('text', { x: o[0] + RHO * u + 8, y: o[1] - 6, class: 'ink', 'font-size': 13 }, 'simulator, −∇E'));
    // model direction and its K unit steps
    const dir = [Math.cos(th), -Math.sin(th)], tip = [o[0] + dir[0] * RHO * u, o[1] + dir[1] * RHO * u];
    s.appendChild(el('line', { x1: o[0], y1: o[1], x2: tip[0], y2: tip[1], stroke: COLOUR.wm, 'stroke-width': 2.4, 'marker-end': 'url(#ag-wm)' }));
    const lx = o[0] + dir[0] * (RHO * u + 22), ly = o[1] + dir[1] * (RHO * u + 22);
    s.appendChild(el('text', { x: lx, y: ly + 4, fill: COLOUR.wm, 'font-size': 13, 'text-anchor': dir[0] < -0.2 ? 'end' : dir[0] > 0.2 ? 'start' : 'middle' }, 'model, −∇Ê'));
    for (let i = 1; i <= K; i++) s.appendChild(el('circle', { cx: o[0] + dir[0] * i * u, cy: o[1] + dir[1] * i * u, r: 5.5, fill: COLOUR.refine, stroke: '#fff', 'stroke-width': 1.5 }));
    s.appendChild(el('line', { x1: o[0] + dir[0] * K * u, y1: o[1] + dir[1] * K * u, x2: o[0] + K * kappa * u, y2: o[1], stroke: COLOUR.refine, 'stroke-dasharray': '2 3' }));
    // angle arc
    const ar = 38, large = 0;
    s.appendChild(el('path', { d: `M${o[0] + ar},${o[1]} A${ar},${ar} 0 ${large} 0 ${o[0] + ar * dir[0]},${o[1] + ar * dir[1]}`, fill: 'none', stroke: '#9aa2ab' }));
    s.appendChild(el('text', { x: o[0] + (ar + 8) * Math.cos(th / 2), y: o[1] - (ar + 8) * Math.sin(th / 2) + 4, 'font-size': 12 }, 'arccos κ'));
    s.appendChild(el('circle', { cx: o[0], cy: o[1], r: 6, fill: COLOUR.policy }));
    s.appendChild(el('text', { x: o[0] - 10, y: o[1] + 4, 'text-anchor': 'end', 'font-size': 13, class: 'ink', 'font-weight': 700 }, 'v₀'));
    // first-order gains as bars along the simulator direction
    const yb1 = H - 48, yb2 = H - 18, gx = o[0] + K * kappa * u;
    s.appendChild(el('line', { x1: o[0], x2: o[0], y1: yb1 - 12, y2: yb2 + 6, stroke: '#9aa2ab' }));
    s.appendChild(el('path', { d: `M${o[0]},${yb1} H${gx}`, stroke: kappa >= 0 ? COLOUR.refine : COLOUR.policy, 'stroke-width': 6, 'stroke-linecap': 'butt' }));
    s.appendChild(el('text', { x: Math.max(gx, o[0]) + 8, y: yb1 + 4, 'font-size': 12 }, `refinement: Kκ‖∇E‖ ${kappa < 0 ? '(raises E)' : ''}`));
    s.appendChild(el('path', { d: `M${o[0]},${yb2} H${o[0] + RHO * u}`, stroke: COLOUR.ink, 'stroke-width': 6 }));
    s.appendChild(el('text', { x: o[0] + RHO * u + 8, y: yb2 + 4, 'font-size': 12 }, 'simulator-gradient step: ρ‖∇E‖'));
  }

  renderHistogram(kappa) {
    const s = this.histSvg, W = 320, L = 30, R = W - 12, T = 10, Bm = 112, bins = 20;
    s.innerHTML = '';
    const counts = new Array(bins).fill(0);
    for (const c of this.kappas) counts[Math.min(bins - 1, Math.floor((c + 1) / 2 * bins))] += 1;
    const sx = linear(-1, 1, L, R), max = Math.max(...counts), sy = linear(0, max, Bm, T), bw = (R - L) / bins;
    const cur = Math.min(bins - 1, Math.floor((kappa + 1) / 2 * bins));
    s.appendChild(el('rect', { x: L, y: T, width: sx(0) - L, height: Bm - T, fill: COLOUR.worse }));
    counts.forEach((n, i) => {
      const x = L + i * bw, y = sy(n);
      const r = el('rect', { x: x + 1, y, width: bw - 2, height: Bm - y, rx: 2, fill: i === cur ? COLOUR.ink : '#aab2bb' });
      s.appendChild(r);
      const hit = el('rect', { x, y: T, width: bw, height: Bm - T, fill: 'transparent' });
      const lo = -1 + i * 2 / bins;
      hit.addEventListener('mousemove', (ev) => tooltip(`κ from ${fmt(lo, 1)} to ${fmt(lo + 2 / bins, 1)}<br><b>${n}</b> of ${this.kappas.length} states`, ev));
      hit.addEventListener('mouseleave', () => tooltip(null));
      s.appendChild(hit);
    });
    s.appendChild(el('line', { x1: L, x2: R, y1: Bm, y2: Bm, stroke: '#9aa2ab' }));
    for (const t of [-1, -0.5, 0, 0.5, 1]) s.appendChild(el('text', { x: sx(t), y: Bm + 15, 'text-anchor': 'middle' }, fmt(t, t % 1 ? 1 : 0)));
    s.appendChild(el('text', { x: (L + R) / 2, y: Bm + 32, 'text-anchor': 'middle' }, 'gradient agreement κ'));
    const mx = sx(KAPPA_MEAN);
    s.appendChild(el('line', { x1: mx, x2: mx, y1: T, y2: Bm, stroke: COLOUR.ink, 'stroke-dasharray': '3 3' }));
    s.appendChild(el('text', { x: mx - 4, y: T + 10, 'text-anchor': 'end', 'font-size': 11 }, `mean ${KAPPA_MEAN}`));
    s.appendChild(el('text', { x: L + 4, y: T + 10, 'font-size': 11 }, 'κ < 0'));
  }
}
