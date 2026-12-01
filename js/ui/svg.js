// Small SVG and chart helpers shared by the interactive views.
export const NS = 'http://www.w3.org/2000/svg';

export const COLOUR = {
  ink: '#1e242b', cable: '#2b3440', cableLight: '#b9c0c8', goal: '#1e242b', note: '#56606b',
  policy: '#d55e00', refine: '#0b8a63', wm: '#3a6ea5', wmLight: '#8fb0d4', grid: '#e8eaed', worse: '#f3f4f6',
};

export function el(tag, attrs = {}, html = '') {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
  if (html !== '' && html !== undefined && html !== null) e.innerHTML = String(html);   // 0 is a label too
  return e;
}

export function svg(viewW, viewH, cls = 'viz-svg', label = '') {
  return el('svg', { viewBox: `0 0 ${viewW} ${viewH}`, class: cls, role: 'img', 'aria-label': label });
}

// "E_k" -> E<sub>k</sub> as SVG tspans; also ^ for superscripts and {..} for groups.
export function rich(text) {
  let out = '', i = 0;
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  while (i < text.length) {
    const c = text[i];
    if ((c === '_' || c === '^') && i + 1 < text.length) {
      let j = i + 1, part;
      if (text[j] === '{') { const k = text.indexOf('}', j); part = text.slice(j + 1, k); j = k + 1; }
      else { let k = j; while (k < text.length && /[A-Za-z0-9]/.test(text[k])) k++; part = text.slice(j, k); j = k; }
      out += `<tspan baseline-shift="${c === '_' ? 'sub' : 'super'}" font-size="72%">${esc(part)}</tspan>`;
      i = j;
    } else { out += esc(c); i++; }
  }
  return out;
}

export const linear = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);

export function polyline(points, sx, sy) {
  return points.map((p, i) => `${i ? 'L' : 'M'}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join('');
}

export function niceTicks(lo, hi, n = 5) {
  const span = hi - lo, step0 = span / n, mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => span / s <= n) || mag * 10;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

export const fmt = (v, d = 2, sign = false) => {
  const s = Math.abs(v).toFixed(d);
  if (v < 0 && +s !== 0) return '−' + s;
  return (sign && +s !== 0 ? '+' : '') + s;
};

// One tooltip element per page.
let tip;
export function tooltip(html, ev) {
  if (!tip) { tip = document.createElement('div'); tip.className = 'tooltip'; tip.hidden = true; document.body.appendChild(tip); }
  if (!html) { tip.hidden = true; return; }
  tip.innerHTML = html; tip.hidden = false;
  const pad = 14, w = tip.offsetWidth, h = tip.offsetHeight;
  let x = ev.clientX + pad, y = ev.clientY + pad;
  if (x + w > window.innerWidth - 8) x = ev.clientX - w - pad;
  if (y + h > window.innerHeight - 8) y = ev.clientY - h - pad;
  tip.style.left = `${Math.max(8, x)}px`; tip.style.top = `${Math.max(8, y)}px`;
}

export function pearson(x, y) {
  const n = x.length, mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return { r: sxy / Math.sqrt(sxx * syy), slope: sxy / sxx, icpt: my - (sxy / sxx) * mx };
}
