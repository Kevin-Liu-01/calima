import './skills.css';
import TEXT from '../game/text/ui/certs.json';
import { CERTS, ACTS, RANK_AT, MAX_RANK } from '../game/certs/rules.js';
import { netLayout, NODE_R, RULE_W } from './skillsNet.js';

/**
 * THE SKILLS TAB: THE CERTIFICATION NET (M3 area G1, F50; BIBLE §15 "a triangulation net (44 px circles with the broad
 * arrow, 1 px rules; never hexagons), headed CERTIFICATIONS", §18 "the certification net and a detail column").
 *
 * Three disciplines, four ranks each, laid out as a triangulation net (./skillsNet.js): an arm a discipline from the datum
 * in the middle, the same rank joined across the arms, so each rank closes a triangle. A rank is EARNED (the circle filled,
 * the arrow solid), NEXT (the circle open, an arc of what is counted so far) or LATER (a thin circle, a small arrow). The
 * detail column reads the selected one: its perk, what it does, the count, the acts its discipline counts with each one's
 * own tally. Nothing is bought here and no kill is counted. Read from ctx.certs (src/game/certs/live.js); every word is
 * src/game/text/ui/certs.json.
 *
 * Arrow keys move the selection: up and down along an arm, left and right round the net.
 */
const h = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k of Object.keys(attrs)) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const INK = '#EFE6D5', LILAC = '#D8CCE4', DEEP = '#5A2E66';
const arrow = (cx, cy, r) => `M${cx} ${cy - r}V${cy + r * 0.6}M${cx} ${cy - r}L${cx - r * 0.62} ${cy - r * 0.18}M${cx} ${cy - r}L${cx + r * 0.62} ${cy - r * 0.18}`;

export class SkillsPage {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = null;
    this.sel = null;          // { cert, rank } (rank 1-4)
    this._on = () => { if (this.root) this.paint(); };
    ctx.events?.on?.('certification-granted', this._on);
  }

  /** What she holds: per discipline { n, rank }, and the acts counted one by one. */
  data() {
    const C = this.ctx.certs, counts = C?.rules?.counts?.() ?? {}, ranks = C?.rules?.ranks?.() ?? {}, acts = {};
    for (const l of C?.rules?.log ?? []) acts[l.act] = (acts[l.act] ?? 0) + (l.n ?? 1);
    return { counts, ranks, acts };
  }

  state(cert, rank, D = this.data()) { const r = D.ranks[cert] ?? 0; return rank <= r ? 'earned' : rank === r + 1 ? 'next' : 'later'; }

  mount(host) {
    this.unmount();
    this.root = h('div', 'sk', host);
    this.root.dataset.screen = 'skills';
    if (!this.sel) {
      const D = this.data(), cert = [...CERTS].sort((a, b) => (D.counts[b] ?? 0) - (D.counts[a] ?? 0))[0];
      this.sel = { cert, rank: Math.max(1, Math.min(MAX_RANK, (D.ranks[cert] ?? 0) || 1)) };
    }
    this.paint();
    this._onKey = (e) => {
      if (!this.root) return;
      const i = CERTS.indexOf(this.sel.cert);
      let hit = true;
      if (e.code === 'ArrowUp') this.sel.rank = Math.min(MAX_RANK, this.sel.rank + 1);
      else if (e.code === 'ArrowDown') this.sel.rank = Math.max(1, this.sel.rank - 1);
      else if (e.code === 'ArrowRight') this.sel.cert = CERTS[(i + 1) % CERTS.length];
      else if (e.code === 'ArrowLeft') this.sel.cert = CERTS[(i + CERTS.length - 1) % CERTS.length];
      else hit = false;
      if (hit) { this.paint(); e.preventDefault(); }
    };
    window.addEventListener('keydown', this._onKey);
    return this.root;
  }

  unmount() {
    if (this._onKey) window.removeEventListener('keydown', this._onKey);
    this._onKey = null;
    this.root?.remove();
    this.root = null;
  }

  paint() {
    const R = this.root;
    if (!R) return;
    R.textContent = '';
    const D = this.data(), T = TEXT.screen;
    const net = h('section', 'sk-net', R);
    h('div', 'sk-head', net, TEXT.head);
    const stage = h('div', 'sk-stage', net);
    const L = netLayout();
    const svg = s('svg', { width: L.w, height: L.h, viewBox: `0 0 ${L.w} ${L.h}`, role: 'img', 'aria-label': TEXT.head }, stage);
    // the rules first (1 px): the arms, then each rank's triangle; a rule between two earned stations is ruled in full
    for (const e of L.edges) {
      const st = [e.a, e.b].map((q) => (q === 'datum' ? 'earned' : this.state(...q.split(':').map((v, i) => (i ? Number(v) : v)), D)));
      const full = st.every((x) => x === 'earned');
      s('line', { x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, stroke: full ? LILAC : INK, 'stroke-opacity': full ? 0.9 : 0.28, 'stroke-width': RULE_W, ...(full ? {} : { 'stroke-dasharray': '2 5' }) }, svg);
    }
    // the datum in the middle: a small ringed dot, no arrow
    s('circle', { cx: L.datum.x, cy: L.datum.y, r: 5, fill: 'none', stroke: INK, 'stroke-opacity': 0.8, 'stroke-width': RULE_W }, svg);
    s('circle', { cx: L.datum.x, cy: L.datum.y, r: 1.6, fill: INK }, svg);
    for (const n of L.nodes) {
      const st = this.state(n.cert, n.rank, D), on = this.sel.cert === n.cert && this.sel.rank === n.rank;
      const g = s('g', { class: `sk-node ${st}${on ? ' on' : ''}`, 'data-node': `${n.cert}:${n.rank}`, tabindex: 0 }, svg);
      s('circle', { class: 'sk-c', cx: n.x, cy: n.y, r: NODE_R - 0.5, fill: st === 'earned' ? DEEP : 'rgba(30,26,40,0.72)', stroke: st === 'later' ? INK : LILAC, 'stroke-opacity': st === 'later' ? 0.4 : 1, 'stroke-width': 1 }, g);
      if (st === 'next') {
        const from = n.rank > 1 ? RANK_AT[n.rank - 2] : 0, k = Math.max(0, Math.min(1, ((D.counts[n.cert] ?? 0) - from) / (RANK_AT[n.rank - 1] - from)));
        const C = 2 * Math.PI * (NODE_R - 5);
        if (k > 0) s('circle', { class: 'sk-arc', cx: n.x, cy: n.y, r: NODE_R - 5, fill: 'none', stroke: LILAC, 'stroke-width': 2, 'stroke-dasharray': `${(C * k).toFixed(1)} ${C.toFixed(1)}`, transform: `rotate(-90 ${n.x} ${n.y})` }, g);
      }
      const r = st === 'later' ? 6 : 10;
      s('path', { d: arrow(n.x, n.y, r), fill: 'none', stroke: st === 'later' ? INK : st === 'earned' ? '#F6F0FA' : LILAC, 'stroke-opacity': st === 'later' ? 0.45 : 1, 'stroke-width': st === 'earned' ? 2 : 1.2 }, g);
      if (on) {
        // the selection: four 6 px ticks round the circle, the lilac line
        const q = NODE_R + 6;
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s('path', { d: `M${n.x + sx * q} ${n.y + sy * (q - 6)}V${n.y + sy * q}H${n.x + sx * (q - 6)}`, fill: 'none', stroke: LILAC, 'stroke-width': 1 }, g);
      }
      const t = s('text', { x: n.tx, y: n.ty, 'text-anchor': n.anchor, fill: INK, 'fill-opacity': st === 'later' ? 0.45 : 0.85, 'font-family': "'IBM Plex Mono', monospace", 'font-size': 11 }, g);
      t.textContent = TEXT.ranks[n.rank - 1];
      g.addEventListener('click', () => { this.sel = { cert: n.cert, rank: n.rank }; this.paint(); });
    }
    for (const c of L.names) {
      const t = s('text', { x: c.x, y: c.y, 'text-anchor': c.anchor, fill: INK, 'font-family': "'Chakra Petch', sans-serif", 'font-weight': 600, 'font-size': 14, 'letter-spacing': '0.2em' }, svg);
      t.textContent = TEXT.certs[c.cert].name;
    }
    // the detail
    const { cert, rank } = this.sel, st = this.state(cert, rank, D), n = D.counts[cert] ?? 0, of = RANK_AT[rank - 1];
    const col = h('aside', 'sk-col gs-glass', R);
    const head = h('div', 'sk-cert', col);
    h('b', null, head, TEXT.certs[cert].name);
    h('span', null, head, fill(T.rank, { n: TEXT.ranks[rank - 1] }));
    const sw = h('div', `sk-state ${st}`, col);
    h('i', null, sw);
    h('span', null, sw, T[st]);
    h('div', 'sk-perk', col, TEXT.certs[cert].perks[rank - 1]);
    h('div', 'sk-does', col, T.does[cert][rank - 1]);
    const bar = h('div', 'sk-bar', col);
    h('i', null, bar).style.width = `${(Math.min(1, n / of) * 100).toFixed(1)}%`;
    h('div', 'sk-n', col, fill(T.progress, { n: Math.min(n, of), of }));
    h('div', 'sk-sub', col, T.counts);
    const ul = h('ul', 'sk-acts', col);
    const ids = Object.keys(ACTS).filter((a) => ACTS[a] === cert);
    ids.forEach((id) => { const li = h('li', null, ul, T.acts[cert][this._actIndex(cert, id)]); h('b', null, li, String(D.acts[id] ?? 0)); });
    h('div', 'sk-kills', col, T.kills);
  }

  /** The act ids of a discipline in the words' own order (certs.json screen.acts). */
  _actIndex(cert, id) {
    const order = { transect: ['unseen', 'undercut', 'reed'], bearing: ['triangle', 'resection', 'dark', 'vial'], ballast: ['benchmark', 'pried', 'made'] };
    return order[cert].indexOf(id);
  }

  audit() {
    const R = this.root, q = (sel) => (R ? [...R.querySelectorAll(sel)] : []);
    return {
      mounted: !!R, head: R?.querySelector('.sk-head')?.textContent ?? null, sel: this.sel ? `${this.sel.cert}:${this.sel.rank}` : null,
      nodes: q('.sk-node').map((n) => ({ id: n.dataset.node, state: n.classList.contains('earned') ? 'earned' : n.classList.contains('next') ? 'next' : 'later', d: 2 * (Number(n.querySelector('.sk-c')?.getAttribute('r')) + 0.5) })),
      rules: q('line').length, ruleW: [...new Set(q('line').map((l) => Number(l.getAttribute('stroke-width'))))], polygons: q('polygon, polyline').length,
      words: q('text, .sk-head, .sk-perk, .sk-does, .sk-n').map((e) => e.textContent),
    };
  }

  dispose() { this.unmount(); this.ctx.events?.off?.('certification-granted', this._on); }
}
