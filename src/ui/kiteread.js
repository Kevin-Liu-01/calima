import TEXT from '../game/text/ui/kite.json';

/**
 * THE KITE'S READ-OUT (BIBLE §18: "in flight only, bottom-centre, two numerals and a streamer glyph: wind over the ground
 * and climb or sink": `WIND 045 · 5 m/s` · `LIFT +0.8`; KF9; F55). Two numbers and a streamer, nothing else: no altitude,
 * no tape, no map. The numbers are the flight law's (src/game/kite/flight.js `readOut`: the wind's bearing it comes from in
 * three digits, its speed, and her climb or sink in m/s).
 *
 *   const r = new KiteRead()   r.update(f, flying)   f the law's body (player.kite); hidden unless flying
 *
 * The page is written only when a shown number changes (the numbers are compared as integers), so a steady glide costs no
 * string and no layout. It lives in #hud, so whatever hides the HUD hides it.
 */
const CSS = `
.kite-read { position: absolute; left: 50%; bottom: 152px; transform: translateX(-50%); display: none; align-items: center; gap: 12px;
  padding: 6px 14px; font-family: var(--cal-font-mono, 'IBM Plex Mono', monospace); font-size: 15px; font-weight: 500; letter-spacing: 0.04em;
  color: var(--cal-glass-text, #F1EEE6); background: rgba(var(--cal-glass-rgb, 34, 30, 44), 0.62); white-space: pre; pointer-events: none; font-variant-numeric: tabular-nums; }
.kite-read.on { display: flex; }
.kite-read svg { width: 22px; height: 14px; overflow: visible; }
.kite-read i { font-style: normal; opacity: 0.6; }`;

export class KiteRead {
  constructor(root = document.getElementById('hud') || document.body) {
    if (!document.getElementById('kite-read-css')) {
      const s = document.createElement('style'); s.id = 'kite-read-css'; s.textContent = CSS; document.head.appendChild(s);
    }
    const el = document.createElement('div');
    el.className = 'kite-read';
    el.dataset.readout = 'kite';
    const T = TEXT.readout;
    this._wind = document.createElement('span');
    this._dot = document.createElement('i'); this._dot.textContent = '·';
    this._lift = document.createElement('span');
    // the streamer glyph: a cane and its cloth, the cloth up in a climb and down in a sink
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 22 14');
    const post = document.createElementNS(NS, 'path'); post.setAttribute('d', 'M2 0 V14'); post.setAttribute('stroke', 'currentColor'); post.setAttribute('stroke-width', '1.5');
    this._cloth = document.createElementNS(NS, 'path'); this._cloth.setAttribute('d', 'M2 3 L20 5 L20 8 L2 8 Z'); this._cloth.setAttribute('fill', '#A05CC0');
    this._cloth.style.transformOrigin = '2px 5px';
    svg.append(post, this._cloth);
    el.append(this._wind, this._dot, this._lift, svg);
    root.appendChild(el);
    this.el = el; this.T = T;
    this._b = this._s = this._l = NaN; this._on = false;
  }

  /** @param {{ windBearing: number, windOver: number, vy: number } | null} f @param {boolean} flying @param {number} windK the share of the wind the law adds */
  update(f, flying, windK = 0.4) {
    if (flying !== this._on) { this._on = flying; this.el.classList.toggle('on', flying); }
    if (!flying || !f) return;
    // the same numbers readOut gives, as integers
    const b = f.windBearing | 0, s = Math.round(f.windOver / windK), l = Math.round(f.vy * 10);
    if (b !== this._b || s !== this._s) {
      this._b = b; this._s = s;
      this._wind.textContent = `${this.T.wind} ${String(b).padStart(3, '0')} · ${s} ${this.T.speed}`;
    }
    if (l !== this._l) {
      this._l = l;
      this._lift.textContent = `${this.T.lift} ${l < 0 ? '−' : '+'}${(Math.abs(l) / 10).toFixed(1)}`;
      this._cloth.style.transform = `rotate(${Math.max(-40, Math.min(40, -l * 1.5))}deg)`;
    }
  }

  dispose() { this.el.remove(); }
}
