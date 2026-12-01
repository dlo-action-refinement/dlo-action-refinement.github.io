// KaTeX rendering with the letter's notation (macros.tex). katex is loaded as a classic script.
export const MACROS = {
  '\\R': '\\mathbb{R}',
  '\\s': '\\mathbf{s}',
  '\\g': '\\mathbf{g}',
  '\\a': '\\mathbf{a}',
  '\\u': '\\mathbf{u}',
  '\\v': '\\mathbf{v}',
  '\\D': '\\mathbf{D}',
  '\\E': '\\mathcal{E}',
  '\\Eh': '\\hat{\\mathcal{E}}',
  '\\GM': '\\nabla\\hat{\\mathcal{E}}',
  '\\GS': '\\nabla\\mathcal{E}',
  '\\fphi': 'f_{\\phi}',
  '\\norm': '\\left\\lVert #1 \\right\\rVert',
};

export function tex(src, display = false) {
  if (!window.katex) return `<code>${src}</code>`;
  return window.katex.renderToString(src, { displayMode: display, throwOnError: false, macros: { ...MACROS } });
}

// Replace $...$ (inline) and $$...$$ (display) in an HTML string.
export function texify(html) {
  return html
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, s) => tex(s, true))
    .replace(/\$([^$]+?)\$/g, (_, s) => tex(s, false));
}

// Render the maths of every element marked data-tex, once KaTeX has loaded.
export function renderPage() {
  const go = () => document.querySelectorAll('[data-tex]').forEach((e) => { e.innerHTML = texify(e.innerHTML); });
  if (window.katex) go(); else window.addEventListener('load', go);
}
