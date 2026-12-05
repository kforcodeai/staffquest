/* Small, dependency-free SVG diagrams. Every diagram is an accessible image with a text alternative. */
(function (root) {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Colours come from theme tokens (styles.css), so diagrams follow the light and dark themes.
  const palette = {ink: 'var(--dg-ink)', muted: 'var(--dg-muted)', line: 'var(--dg-line)', box: 'var(--dg-box)', soft: 'var(--dg-soft)', blue: 'var(--dg-blue)', hot: 'var(--dg-hot)', hotSoft: 'var(--dg-hot-soft)', green: 'var(--dg-green)', greenSoft: 'var(--dg-green-soft)'};
  // Older content names quadrant fills with light-theme hex values; map them to tokens.
  const tones = {'#edf2ff': 'var(--dg-soft)', '#fff1e8': 'var(--dg-hot-soft)', '#eaf7f0': 'var(--dg-green-soft)', '#f3f6fb': 'var(--dg-neutral)', '#fff7e0': 'var(--dg-amber-soft)', '#ffffff': 'var(--dg-box)'};
  const tone = value => tones[String(value).toLowerCase()] || value;

  // Split a label into at most `lines` lines of roughly `width` characters.
  function wrap(text, width, lines = 3) {
    const words = String(text).split(/\s+/), out = [];
    let line = '';
    for (const word of words) {
      if ((line + ' ' + word).trim().length > width && line) { out.push(line); line = word; }
      else line = (line + ' ' + word).trim();
    }
    if (line) out.push(line);
    if (out.length > lines) { const kept = out.slice(0, lines); kept[lines - 1] = kept[lines - 1].replace(/.{0,2}$/, '…'); return kept; }
    return out;
  }
  function label(x, y, text, width, opts = {}) {
    const rows = wrap(text, width, opts.lines || 3), size = opts.size || 13, gap = size * 1.25;
    const start = y - ((rows.length - 1) * gap) / 2;
    return '<text x="' + x + '" y="' + start + '" text-anchor="middle" dominant-baseline="middle" font-size="' + size + '" font-weight="' + (opts.weight || 600) + '" fill="' + (opts.fill || palette.ink) + '">' +
      rows.map((row, i) => '<tspan x="' + x + '" dy="' + (i ? gap : 0) + '">' + esc(row) + '</tspan>').join('') + '</text>';
  }
  function frame(width, height, title, body, caption) {
    const id = 'dg' + Math.abs(hash(title + body.length)).toString(36);
    return '<figure class="diagram"><svg viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-labelledby="' + id + '" preserveAspectRatio="xMidYMid meet">' +
      '<title id="' + id + '">' + esc(title) + '</title>' +
      '<defs><marker id="' + id + 'a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="' + palette.muted + '"/></marker></defs>' +
      body.replaceAll('MARKER', 'url(#' + id + 'a)') + '</svg>' + (caption ? '<figcaption>' + esc(caption) + '</figcaption>' : '') + '</figure>';
  }
  function hash(text) { let h = 0; for (const c of String(text)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }

  // Left-to-right pipeline. `hot` marks the stop where the failure usually hides.
  function flow(nodes, opts = {}) {
    const n = nodes.length, boxW = 150, gap = 46, h = 96, pad = 16;
    const width = pad * 2 + n * boxW + (n - 1) * gap, height = h + pad * 2 + (opts.notes ? 34 : 0);
    let body = '';
    nodes.forEach((node, i) => {
      const x = pad + i * (boxW + gap), hot = opts.hot === i;
      body += '<rect x="' + x + '" y="' + pad + '" width="' + boxW + '" height="' + h + '" rx="14" fill="' + (hot ? palette.hotSoft : i === 0 ? palette.soft : palette.box) + '" stroke="' + (hot ? palette.hot : palette.line) + '" stroke-width="' + (hot ? 2.2 : 1.4) + '"/>';
      body += '<text x="' + (x + 12) + '" y="' + (pad + 16) + '" font-size="10.5" font-weight="700" fill="' + (hot ? palette.hot : palette.muted) + '">' + (hot ? '⚡ LOOK HERE' : String(i + 1).padStart(2, '0')) + '</text>';
      body += label(x + boxW / 2, pad + h / 2 + 7, node, 16, {size: 14});
      if (i < n - 1) body += '<line x1="' + (x + boxW + 4) + '" y1="' + (pad + h / 2) + '" x2="' + (x + boxW + gap - 6) + '" y2="' + (pad + h / 2) + '" stroke="' + palette.muted + '" stroke-width="1.6" marker-end="MARKER"/>';
      if (opts.notes && opts.notes[i]) body += label(x + boxW / 2, pad + h + 20, opts.notes[i], 22, {size: 11, weight: 500, fill: palette.muted, lines: 1});
    });
    return frame(width, height, opts.title || ('Flow: ' + nodes.join(' then ')), body, opts.caption);
  }

  // A repeating loop of habits, drawn as a ring.
  function loop(nodes, opts = {}) {
    const size = 490, cx = size / 2, cy = size / 2, r = 176, n = nodes.length;
    let body = '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + palette.line + '" stroke-width="2" stroke-dasharray="5 6"/>';
    if (opts.center) body += label(cx, cy, opts.center, 16, {size: 15, weight: 750, fill: palette.blue});
    nodes.forEach((node, i) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
      const a2 = a + (Math.PI * 2) / n / 2, ax = cx + r * Math.cos(a2), ay = cy + r * Math.sin(a2);
      body += '<path d="M' + (ax + 5 * Math.sin(a2)).toFixed(1) + ' ' + (ay - 5 * Math.cos(a2)).toFixed(1) + ' l' + (-10 * Math.sin(a2)).toFixed(1) + ' ' + (10 * Math.cos(a2)).toFixed(1) + '" stroke="' + palette.muted + '" stroke-width="2" marker-end="MARKER"/>';
      body += '<rect x="' + (x - 66) + '" y="' + (y - 27) + '" width="132" height="54" rx="12" fill="' + (i === 0 ? palette.soft : palette.box) + '" stroke="' + palette.line + '" stroke-width="1.4"/>';
      body += label(x, y, (i + 1) + '. ' + node, 16, {size: 12});
    });
    return frame(size, size, opts.title || ('Loop: ' + nodes.join(', ')), body, opts.caption);
  }

  // A 2×2 matrix. quads = [top-left, top-right, bottom-left, bottom-right].
  function quad(opts) {
    const w = 520, h = 380, l = 70, t = 20, cw = 210, ch = 150;
    const fills = opts.fills || [palette.greenSoft, palette.soft, palette.soft, palette.hotSoft];
    let body = '';
    opts.quads.forEach((q, i) => {
      const x = l + (i % 2) * (cw + 10), y = t + Math.floor(i / 2) * (ch + 10);
      body += '<rect x="' + x + '" y="' + y + '" width="' + cw + '" height="' + ch + '" rx="14" fill="' + tone(fills[i]) + '" stroke="' + palette.line + '"/>';
      body += label(x + cw / 2, y + 38, q[0], 22, {size: 14, weight: 750});
      body += label(x + cw / 2, y + 96, q[1], 28, {size: 11.5, weight: 500, fill: palette.muted, lines: 4});
    });
    body += '<text x="' + (l + cw + 5) + '" y="' + (h - 12) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + palette.muted + '">' + esc(opts.x) + ' →</text>';
    body += '<text transform="translate(22 ' + (t + ch + 5) + ') rotate(-90)" text-anchor="middle" font-size="12" font-weight="700" fill="' + palette.muted + '">' + esc(opts.y) + ' →</text>';
    return frame(w, h, opts.title || 'Two by two matrix', body, opts.caption);
  }

  // A top-down causal chain ("why?" ladder). The final node is styled as the cause.
  function chain(nodes, opts = {}) {
    const w = 520, boxH = 54, gap = 30, pad = 12, h = pad * 2 + nodes.length * boxH + (nodes.length - 1) * gap;
    let body = '';
    nodes.forEach((node, i) => {
      const y = pad + i * (boxH + gap), last = i === nodes.length - 1;
      body += '<rect x="60" y="' + y + '" width="400" height="' + boxH + '" rx="12" fill="' + (last ? palette.hotSoft : i === 0 ? palette.soft : palette.box) + '" stroke="' + (last ? palette.hot : palette.line) + '" stroke-width="' + (last ? 2 : 1.4) + '"/>';
      body += label(260, y + boxH / 2, node, 52, {size: 12.5, lines: 2});
      if (!last) {
        body += '<line x1="260" y1="' + (y + boxH + 2) + '" x2="260" y2="' + (y + boxH + gap - 4) + '" stroke="' + palette.muted + '" stroke-width="1.6" marker-end="MARKER"/>';
        body += '<text x="272" y="' + (y + boxH + gap / 2 + 4) + '" font-size="11" font-weight="700" fill="' + palette.blue + '">' + esc(opts.edge || 'why?') + '</text>';
      }
    });
    return frame(w, h, opts.title || ('Chain: ' + nodes.join(' because ')), body, opts.caption);
  }

  // Horizontal bars for side-by-side numbers. items = [[label, value, note]].
  function bars(items, opts = {}) {
    const w = 520, rowH = 38, pad = 14, h = pad * 2 + items.length * rowH, max = Math.max(...items.map(i => i[1]));
    let body = '';
    items.forEach(([name, value, note], i) => {
      const y = pad + i * rowH, len = Math.max(4, (value / max) * 260);
      body += '<text x="160" y="' + (y + 19) + '" text-anchor="end" font-size="12" font-weight="650" fill="' + palette.ink + '">' + esc(name) + '</text>';
      body += '<rect x="172" y="' + (y + 6) + '" width="' + len + '" height="22" rx="6" fill="' + (opts.hot === i ? palette.hot : palette.blue) + '" opacity="' + (opts.hot === i ? 1 : 0.8) + '"/>';
      body += '<text x="' + (180 + len) + '" y="' + (y + 21) + '" font-size="11.5" font-weight="600" fill="' + palette.muted + '">' + esc(note || value) + '</text>';
    });
    return frame(w, h, opts.title || 'Comparison', body, opts.caption);
  }

  function render(spec) {
    if (!spec) return '';
    if (spec.type === 'flow') return flow(spec.nodes, spec);
    if (spec.type === 'loop') return loop(spec.nodes, spec);
    if (spec.type === 'quad') return quad(spec);
    if (spec.type === 'chain') return chain(spec.nodes, spec);
    if (spec.type === 'bars') return bars(spec.items, spec);
    return '';
  }

  root.SQDiagram = {flow, loop, quad, chain, bars, render, wrap};
})(globalThis);
