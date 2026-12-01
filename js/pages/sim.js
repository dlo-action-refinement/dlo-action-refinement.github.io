// Simulation page: the gradient-agreement scatter of the single-action states (data of Fig. 5) and the closed-loop
// example trial (data of Fig. 6(a)). Printed statistics come from numbers.tex at build time; the scripts draw the data.
import { el, svg, linear, polyline, niceTicks, fmt, tooltip, pearson, COLOUR } from '../ui/svg.js';

const VIEWS = {
  cos: { label: 'gradient agreement κ', domain: [-1, 1],
    stats: '<span class="sym">r</span> = <b>+0.71</b> (CI [+0.63, +0.78]) · partial <span class="sym">r</span> = +0.72' },
  err: { label: 'prediction error e of the policy action (mm)',
    stats: '<span class="sym">r</span> = <b>+0.19</b> (CI [+0.03, +0.33]) · partial <span class="sym">r</span> = −0.19' },
  first: { label: 'first-order prediction: κ × simulator-gradient-step gain (mm)', identity: true,
    stats: 'slope <b>1.01</b> · <span class="sym">R</span>² = <b>0.76</b> (κ alone: 0.51)' },
};

async function json(name) { return (await fetch(`data/${name}.json`)).json(); }

// ------------------------------------------------------------------ scatter
class Scatter {
  constructor(root, d) {
    this.root = root; this.d = d;
    this.n = d.gain.length;
    this.x = { cos: d.cos, err: d.err, first: d.cos.map((c, i) => c * d.oracle[i]) };
    this.W = 760; this.H = 430;
    this.svg = svg(this.W, this.H, 'viz-svg', 'Refinement gain of each single-action state');
    root.querySelector('.scatter-view').appendChild(this.svg);
    root.querySelectorAll('[data-x]').forEach((b) => b.addEventListener('click', () => this.show(b.dataset.x)));
    this.svg.addEventListener('mousemove', (ev) => this.hover(ev));
    this.svg.addEventListener('mouseleave', () => { tooltip(null); this.mark(null); });
    this.show('cos');
  }

  show(key) {
    this.key = key;
    this.root.querySelectorAll('[data-x]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.x === key)));
    this.root.querySelector('.stats-readout').innerHTML = VIEWS[key].stats;
    this.draw();
  }

  draw() {
    const { W, H, d } = this, v = VIEWS[this.key], xs = this.x[this.key], ys = d.gain;
    const L = 58, R = W - 16, T = 14, B = H - 50;
    const pad = (lo, hi) => [lo - 0.04 * (hi - lo), hi + 0.04 * (hi - lo)];
    let [x0, x1] = v.domain || pad(Math.min(...xs), Math.max(...xs));
    let [y0, y1] = pad(Math.min(...ys), Math.max(...ys));
    if (v.identity) { x0 = y0 = Math.min(x0, y0); x1 = y1 = Math.max(x1, y1); }
    const sx = linear(x0, x1, L, R), sy = linear(y0, y1, B, T);
    this.sx = sx; this.sy = sy;
    const s = this.svg;
    s.innerHTML = '';
    s.appendChild(el('rect', { x: L, y: sy(0), width: R - L, height: B - sy(0), fill: COLOUR.worse }));
    s.appendChild(el('text', { x: R - 8, y: B - 8, 'text-anchor': 'end' }, `worse: 26% of the states`));
    for (const t of niceTicks(y0, y1, 8)) {
      s.appendChild(el('line', { x1: L, x2: R, y1: sy(t), y2: sy(t), class: 'gridline', 'stroke-opacity': t === 0 ? 0 : 1 }));
      s.appendChild(el('text', { x: L - 8, y: sy(t) + 4, 'text-anchor': 'end' }, fmt(t, 0)));
    }
    for (const t of niceTicks(x0, x1, 7)) {
      s.appendChild(el('line', { x1: sx(t), x2: sx(t), y1: B, y2: B + 5, stroke: '#9aa2ab' }));
      const dec = Number.isInteger(t) ? 0 : Number.isInteger(+(t * 10).toFixed(6)) ? 1 : 2;
      s.appendChild(el('text', { x: sx(t), y: B + 19, 'text-anchor': 'middle' }, fmt(t, dec)));
    }
    s.appendChild(el('line', { x1: L, x2: R, y1: sy(0), y2: sy(0), stroke: '#6b7480' }));
    s.appendChild(el('line', { x1: L, x2: R, y1: B, y2: B, stroke: '#9aa2ab' }));
    s.appendChild(el('text', { x: (L + R) / 2, y: H - 10, 'text-anchor': 'middle' }, v.label));
    s.appendChild(el('text', { x: 16, y: (T + B) / 2, 'text-anchor': 'middle', transform: `rotate(-90 16 ${(T + B) / 2})` }, 'gain −d of the refinement (mm)'));
    if (v.identity) {
      s.appendChild(el('line', { x1: sx(x0), y1: sy(x0), x2: sx(x1), y2: sy(x1), stroke: '#9aa2ab', 'stroke-dasharray': '5 4' }));
      s.appendChild(el('text', { x: sx(x1 - 0.6) - 8, y: sy(x1 - 0.6), 'text-anchor': 'end' }, 'y = x'));
    }
    // points: worse ones on top so that they stay visible
    const order = [...Array(this.n).keys()].sort((a, b) => (ys[a] < 0) - (ys[b] < 0));
    const g = el('g');
    for (const i of order) {
      g.appendChild(el('circle', { cx: sx(xs[i]).toFixed(1), cy: sy(ys[i]).toFixed(1), r: 3.8,
        fill: ys[i] < 0 ? COLOUR.policy : COLOUR.refine, 'fill-opacity': 0.75, stroke: '#fff', 'stroke-width': 0.8 }));
    }
    s.appendChild(g);
    const fit = pearson(xs, ys), xa = Math.min(...xs), xb = Math.max(...xs);
    s.appendChild(el('line', { x1: sx(xa), y1: sy(fit.icpt + fit.slope * xa), x2: sx(xb), y2: sy(fit.icpt + fit.slope * xb), stroke: COLOUR.ink, 'stroke-width': 2 }));
    const e = d.example;
    s.appendChild(el('circle', { cx: sx(xs[e]), cy: sy(ys[e]), r: 7.5, fill: 'none', stroke: COLOUR.ink, 'stroke-width': 2 }));
    s.appendChild(el('text', { x: sx(xs[e]) + (this.key === 'cos' ? -11 : 11), y: sy(ys[e]) - 10, 'text-anchor': this.key === 'cos' ? 'end' : 'start', class: 'ink halo' }, 'example action'));
    this.hl = el('circle', { r: 6, fill: 'none', stroke: COLOUR.ink, 'stroke-width': 2, visibility: 'hidden' });
    s.appendChild(this.hl);
  }

  mark(i) {
    if (i === null) { this.hl.setAttribute('visibility', 'hidden'); return; }
    this.hl.setAttribute('cx', this.sx(this.x[this.key][i])); this.hl.setAttribute('cy', this.sy(this.d.gain[i]));
    this.hl.setAttribute('visibility', 'visible');
  }

  hover(ev) {
    const r = this.svg.getBoundingClientRect(), px = (ev.clientX - r.left) * this.W / r.width, py = (ev.clientY - r.top) * this.H / r.height;
    const xs = this.x[this.key], ys = this.d.gain;
    let best = -1, bd = 14 * 14;
    for (let i = 0; i < this.n; i++) {
      const dd = (this.sx(xs[i]) - px) ** 2 + (this.sy(ys[i]) - py) ** 2;
      if (dd < bd) { bd = dd; best = i; }
    }
    if (best < 0) { tooltip(null); this.mark(null); return; }
    this.mark(best);
    const d = this.d;
    tooltip(`<b>state ${best + 1}${best === d.example ? ' · example action' : ''}</b><br>
      gain −d ${fmt(d.gain[best], 2, true)} mm (${d.gain[best] < 0 ? 'worse' : 'better'})<br>
      gradient agreement κ ${fmt(d.cos[best], 2, true)}<br>
      prediction error e ${fmt(d.err[best], 1)} mm<br>
      simulator-gradient step ${fmt(d.oracle[best], 2, true)} mm`, ev);
  }
}

// ------------------------------------------------------------------ closed-loop example trial
class Trial {
  constructor(root, d) {
    this.root = root; this.d = d;
    this.shape = svg(600, 440, 'viz-svg', 'Top view of the closed-loop example trial');
    root.querySelector('.trial-view').appendChild(this.shape);
    this.err = svg(320, 230, 'viz-svg', 'Goal error of the example trial after each action');
    root.querySelector('.trial-errors').appendChild(this.err);
    const all = [d.goal, ...d.policy.shapes, ...d.refinement.shapes].flat();
    const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    this.box = { x0: Math.min(...xs) - 10, x1: Math.max(...xs) + 10, y0: Math.min(...ys) - 10, y1: Math.max(...ys) + 10 };
    const slider = root.querySelector('.action');
    slider.addEventListener('input', () => this.set(+slider.value));
    this.set(+slider.value);
  }

  set(t) {
    this.t = t;
    this.root.querySelector('.action-label').textContent = `${t} of ${this.d.steps}`;
    this.drawShapes(); this.drawErrors();
    const p = this.d.policy.errors[t], q = this.d.refinement.errors[t];
    this.root.querySelector('.trial-readout').innerHTML = t === 0
      ? `start: goal error <b>${fmt(p, 1)} mm</b>`
      : `after action ${t}: policy alone <b style="color:${COLOUR.policy}">${fmt(p, 1)} mm</b>,
         refinement <b style="color:${COLOUR.refine}">${fmt(q, 1)} mm</b><br><span class="muted">paired difference d = ${fmt(q - p, 1, true)} mm</span>`;
  }

  drawShapes() {
    const s = this.shape, W = 600, H = 440, b = this.box, d = this.d, t = this.t;
    const sc = Math.min(W / (b.x1 - b.x0), H / (b.y1 - b.y0)), ox = (W - sc * (b.x1 - b.x0)) / 2, oy = (H - sc * (b.y1 - b.y0)) / 2;
    const sx = (x) => ox + (x - b.x0) * sc, sy = (y) => H - oy - (y - b.y0) * sc;
    const line = (pts, attrs) => s.appendChild(el('path', { d: polyline(pts, sx, sy), fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...attrs }));
    s.innerHTML = '';
    line(d.policy.shapes[0], { stroke: '#b9c0c8', 'stroke-width': t ? 3 : 5, opacity: t ? 0.6 : 1 });
    if (t > 0) {
      line(d.policy.shapes[t], { stroke: COLOUR.policy, 'stroke-width': 3 });
      line(d.refinement.shapes[t], { stroke: COLOUR.refine, 'stroke-width': 3 });
    }
    line(d.goal, { stroke: COLOUR.ink, 'stroke-width': 1.6, 'stroke-dasharray': '6 4' });
    s.appendChild(el('path', { d: `M16,${H - 14} h${50 * sc}`, stroke: COLOUR.ink, 'stroke-width': 2 }));
    s.appendChild(el('text', { x: 16, y: H - 22 }, '50 mm'));
  }

  drawErrors() {
    const s = this.err, d = this.d, t = this.t, L = 44, R = 300, T = 12, B = 186;
    const lg = (v) => Math.log10(v), y0 = lg(2.4), y1 = lg(120);
    const sx = linear(0, d.steps, L + 6, R - 6), sy = (v) => linear(y0, y1, B, T)(lg(v));
    s.innerHTML = '';
    for (const v of [3, 5, 10, 20, 50, 100]) {
      s.appendChild(el('line', { x1: L, x2: R, y1: sy(v), y2: sy(v), class: 'gridline' }));
      s.appendChild(el('text', { x: L - 6, y: sy(v) + 4, 'text-anchor': 'end' }, v));
    }
    s.appendChild(el('line', { x1: L, x2: R, y1: B, y2: B, stroke: '#9aa2ab' }));
    for (let i = 0; i <= d.steps; i += 2) s.appendChild(el('text', { x: sx(i), y: B + 16, 'text-anchor': 'middle' }, i));
    s.appendChild(el('text', { x: (L + R) / 2, y: B + 34, 'text-anchor': 'middle' }, 'action'));
    s.appendChild(el('text', { x: 12, y: (T + B) / 2, 'text-anchor': 'middle', transform: `rotate(-90 12 ${(T + B) / 2})` }, 'goal error (mm, log scale)'));
    s.appendChild(el('line', { x1: sx(t), x2: sx(t), y1: T, y2: B, stroke: '#c4c9cf', 'stroke-dasharray': '3 3' }));
    for (const [key, col] of [['policy', COLOUR.policy], ['refinement', COLOUR.refine]]) {
      const pts = d[key].errors.map((v, i) => [i, v]);
      s.appendChild(el('path', { d: pts.map(([i, v], j) => `${j ? 'L' : 'M'}${sx(i)},${sy(v)}`).join(''), fill: 'none', stroke: col, 'stroke-width': 2 }));
      s.appendChild(el('circle', { cx: sx(t), cy: sy(d[key].errors[t]), r: 5, fill: col, stroke: '#fff', 'stroke-width': 1.5 }));
    }
    const hit = el('rect', { x: L, y: T, width: R - L, height: B - T, fill: 'transparent', style: 'cursor:pointer' });
    const at = (ev) => {
      const r = s.getBoundingClientRect(), px = (ev.clientX - r.left) * 320 / r.width;
      return Math.max(0, Math.min(d.steps, Math.round((px - sx(0)) / (sx(1) - sx(0)))));
    };
    hit.addEventListener('mousemove', (ev) => {
      const i = at(ev);
      tooltip(`<b>${i ? `after action ${i}` : 'start'}</b><br><span style="color:${COLOUR.policy}">policy alone</span> ${fmt(d.policy.errors[i], 1)} mm<br>
        <span style="color:${COLOUR.refine}">refinement</span> ${fmt(d.refinement.errors[i], 1)} mm`, ev);
    });
    hit.addEventListener('mouseleave', () => tooltip(null));
    hit.addEventListener('click', (ev) => { const i = at(ev); this.root.querySelector('.action').value = i; tooltip(null); this.set(i); });
    s.appendChild(hit);
  }
}

json('agreement_states').then((d) => new Scatter(document.getElementById('scatter'), d));
json('closed_loop_example').then((d) => new Trial(document.getElementById('trial'), d));
