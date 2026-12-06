/**
 * SampleBank — the manifest-driven asset half of the hybrid audio system
 * (Round 4 decision **D2**, finding `audio-16`).
 *
 * Every buffer that enters the bank must have a manifest row, and that row's
 * `license` must be on `ALLOWED_LICENSES`. That is not paperwork: it is the
 * mechanism that keeps a CC-BY-**NC** file (D3 forbids them) out of a build,
 * and it is what gate `A73-sample-bank` asserts.
 *
 * Nothing here is Ogg-specific — `decodeAudioData` handles .ogg/.webm/.wav, so
 * Wave 3 can drop curated CC0 downloads into `public/audio/` and only touch the
 * two manifests.
 *
 * Loading never throws and never blocks the game: a missing or corrupt file is
 * recorded in `audit().failed` and the caller falls back to synthesis.
 *
 * TWO PHASES (the first-load cap: the bytes fetched before she is under control). `load()` fetches the boot rows (every
 * manifest row without `load: 'late'`: the slice's bank, the music, the UI); `loadLate()` fetches the late rows (the
 * first hour's Milestone 2 bank) after New Game or Continue gives control, the rows of the place she is nearest first.
 * REGION PACKS (Milestone 3). A late row that names a `region` (hour two's voices, cloth and music) is not part of
 * `loadLate()`: `loadRegion(id)` fetches that region's rows the first time she comes near it, and `dropRegion(id)` lets
 * the long music loops go again when she has left (the short cues stay). ./m3/director.js decides when.
 * The manifest's `load` field is the one list: the shipped ledger (tools/tier0/budgets.mjs) reads the same rows.
 * Every ask for a late set is logged (`lateAudit()`): when it was first asked for, when it was decoded, and whether the
 * ask came before the decode (a miss: a sound played with nothing to play). A LOOP the game wants before its sound is in
 * is not played then: `loopReady(set)` logs a WANT and returns null, and the loop starts from silence when its sound
 * lands (then its ask is logged). The late phase fetches every wanted set first. `lateAudit().waited` lists each wait.
 */

import { MANIFEST, SETS, AUDIO_BASE } from './manifest.js';

/** Licences that may enter a shipped bank. NC / ND / SA are refused. */
export const ALLOWED_LICENSES = ['CC0-1.0', 'CC-PD', 'Unlicense', 'PD'];

const isLate = (e) => e.load === 'late';
/** A late row fetched by region, not by the late phase. */
const inPack = (e) => isLate(e) && !!e.region;

/**
 * The late phase's order (lower first), GameAudio's rank: the rows of a machine kind standing near her (`near`: kinds, the
 * set's first word) first, then the place she is in (`weight(place)` 0..1), its stereo beds before its one-shots.
 * @param {{set:string, place?:string, loop?:boolean, ch?:number}} row
 * @param {Set<string>} near
 * @param {((place:string)=>number)|null} weight
 */
export function lateRank(row, near, weight) {
  const kind = row.set.slice(0, row.set.indexOf('/'));
  return (near && near.has(kind) ? 0 : 20) + (1 - (weight ? weight(row.place) : 0)) * 10 + (row.loop && row.ch === 2 ? 0 : 1);
}

export class SampleBank {
  constructor(manifest = MANIFEST, sets = SETS, base = AUDIO_BASE) {
    this.manifest = manifest;
    this.sets = sets;
    this.base = base;

    /** @type {Map<string, AudioBuffer>} decoded buffers by manifest id */
    this._buffers = new Map();
    /** @type {Map<string, object>} manifest row by id */
    this._rows = new Map(manifest.map((e) => [e.id, e]));
    /** @type {{id:string,reason:string}[]} */
    this.failed = [];
    /** @type {{id:string,reason:string}[]} rows refused before they ever loaded */
    this.rejected = [];

    this.bytes = 0;
    this.loading = false;
    this.loaded = false;
    /** @type {Promise<SampleBank>|null} the boot phase */
    this.ready = null;

    /** The late phase (the Milestone 2 bank): its sets, its state and its log. */
    this.lateSets = new Set(manifest.filter(isLate).map((e) => e.set));
    /** @type {Promise<SampleBank>|null} */
    this.lateReady = null;
    this.late = { state: 'waiting', rows: manifest.filter((e) => isLate(e) && !inPack(e)).length, decoded: 0, bytes: 0, controlAt: null, startedAt: null, doneAt: null };
    /** @type {Map<string, number>} late set -> performance.now() its first variant was decoded */
    this._decodedAt = new Map();
    /** @type {Map<string, {set:string, at:number, missed:boolean, n:number, misses:number}>} late set -> its first ask */
    this._asks = new Map();
    /**
     * A LOOP the game wanted before its sound was in (a bed or a positional loop: `loopReady`/`noteWant`). It does not
     * start without its sound: it starts from silence when the sound lands, and its first ask is logged then. This is
     * its wait. @type {Map<string, {set:string, at:number, n:number}>}
     */
    this._wants = new Map();

    /** The region packs: region -> { state, rows, decoded, bytes, at, doneAt, promise }. */
    this.packs = new Map();
    for (const e of manifest) if (inPack(e)) { const k = this.packs.get(e.region) || { state: 'waiting', rows: 0, decoded: 0, bytes: 0, at: null, doneAt: null, promise: null }; k.rows++; this.packs.set(e.region, k); }

    // round-robin cursors per set, so two consecutive footsteps never repeat
    this._cursor = new Map();
  }

  /** Decoded buffer count — the number gate A73 reads. */
  get size() { return this._buffers.size; }

  /** The rows of a phase that may load (licence on the allowlist); the refused ones are recorded once. */
  _licensed(rows) {
    return rows.filter((e) => {
      if (!e.license) { this.rejected.push({ id: e.id, reason: 'no licence row' }); return false; }
      if (!ALLOWED_LICENSES.includes(e.license)) {
        this.rejected.push({ id: e.id, reason: `licence "${e.license}" not on the allowlist` });
        return false;
      }
      return true;
    });
  }

  /**
   * Fetch + decode rows with `concurrency` workers. `next()` hands each worker its next row (null: none left), so the
   * late phase can choose by where she is at that moment.
   */
  _fetch(ac, count, next, { concurrency, onProgress, timeoutMs, onRow }) {
    let done = 0;
    const one = async () => {
      for (;;) {
        const row = next();
        if (!row) return;
        try {
          const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
          const res = await fetch(this.base + row.file, ctl ? { signal: ctl.signal } : undefined);
          if (timer) clearTimeout(timer);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const ab = await res.arrayBuffer();
          // decodeAudioData detaches the ArrayBuffer; measure first.
          const bytes = ab.byteLength;
          const buf = await ac.decodeAudioData(ab);
          this._buffers.set(row.id, buf);
          this.bytes += bytes;
          if (onRow) onRow(row, bytes);
        } catch (err) {
          this.failed.push({ id: row.id, reason: String((err && err.message) || err) });
        }
        done++;
        if (onProgress) onProgress(done / count, row.id);
      }
    };
    return Promise.all(Array.from({ length: Math.min(concurrency, Math.max(count, 1)) }, one));
  }

  /**
   * Fetch + decode the boot rows (everything not marked late). Idempotent: repeated calls return the same promise.
   * `concurrency` keeps the fetch burst off the first frame; `first` (a Set of set ids) is fetched before the rest.
   */
  load(ac, { concurrency = 8, onProgress = null, timeoutMs = 20000, first = null } = {}) {
    if (this.ready) return this.ready;
    this.loading = true;
    const all = this._licensed(this.manifest.filter((e) => !isLate(e)));
    // `first` (set ids, the tells): fetched before the rest, in the manifest's order otherwise
    const rows = first && first.size ? [...all.filter((e) => first.has(e.set)), ...all.filter((e) => !first.has(e.set))] : all;
    let i = 0;
    this.ready = this._fetch(ac, rows.length, () => (i < rows.length ? rows[i++] : null), { concurrency, onProgress, timeoutMs }).then(() => {
      this.loading = false;
      this.loaded = true;
      return this;
    });
    return this.ready;
  }

  /**
   * Fetch + decode the late rows (after control). `rank(row)` orders what is left each time a worker takes a row
   * (lower first; ties keep the manifest's order): GameAudio ranks the place she is in, and its beds, first.
   * Idempotent. Resolves when every late row has landed or failed.
   */
  loadLate(ac, { rank = null, concurrency = 4, onProgress = null, timeoutMs = 20000, controlAt = null } = {}) {
    if (this.lateReady) return this.lateReady;
    const L = this.late;
    L.state = 'loading';
    L.startedAt = performance.now();
    if (controlAt != null) L.controlAt = controlAt;
    const left = this._licensed(this.manifest.filter((e) => isLate(e) && !inPack(e)));
    const next = () => {
      if (!left.length) return null;
      let k = 0;
      if (rank || this._wants.size) {
        let best = Infinity;
        for (let j = 0; j < left.length; j++) {
          let r = Infinity;
          try { r = rank ? rank(left[j]) : 0; } catch { /* a rank that throws ranks last */ }
          // a loop the game already wants (it is waiting, silent, for this set) comes before everything else
          if (this._wants.has(left[j].set)) r -= 1000;
          if (r < best) { best = r; k = j; }
        }
      }
      return left.splice(k, 1)[0];
    };
    const onRow = (row, bytes) => {
      L.decoded++; L.bytes += bytes;
      if (!this._decodedAt.has(row.set)) this._decodedAt.set(row.set, performance.now());
    };
    this.lateReady = this._fetch(ac, left.length, next, { concurrency, onProgress, timeoutMs, onRow }).then(() => {
      L.state = 'done';
      L.doneAt = performance.now();
      return this;
    });
    return this.lateReady;
  }

  /**
   * Fetch + decode one region's pack (once; again after a drop, only what was dropped). Its short cues come before its
   * music. Resolves when every row has landed or failed.
   */
  loadRegion(ac, region, { concurrency = 3, timeoutMs = 20000 } = {}) {
    const K = this.packs.get(region);
    if (!K) return Promise.resolve(this);
    if (K.state === 'loading' || K.state === 'done') return K.promise;
    K.state = 'loading';
    K.at = performance.now();
    const left = this._licensed(this.manifest.filter((e) => inPack(e) && e.region === region && !this._buffers.has(e.id)))
      .sort((a, b) => (a.music ? 1 : 0) - (b.music ? 1 : 0));
    const onRow = (row, bytes) => { K.decoded++; K.bytes += bytes; if (!this._decodedAt.has(row.set)) this._decodedAt.set(row.set, performance.now()); };
    K.promise = this._fetch(ac, left.length, () => left.shift() || null, { concurrency, timeoutMs, onRow })
      .then(() => { K.state = 'done'; K.doneAt = performance.now(); return this; });
    return K.promise;
  }

  /** She has left a region: its music (40 s of stereo, 15 MB decoded) goes; its short cues stay. Returns rows dropped. */
  dropRegion(region) {
    const K = this.packs.get(region);
    if (!K || K.state !== 'done') return 0;
    let n = 0;
    for (const e of this.manifest) if (inPack(e) && e.region === region && e.music && this._buffers.delete(e.id)) { n++; this._decodedAt.delete(e.set); }
    if (n) K.state = 'dropped';
    return n;
  }

  /** The packs as the rows read them. */
  packAudit() {
    const out = {};
    for (const [id, k] of this.packs) out[id] = { state: k.state, rows: k.rows, decoded: k.decoded, megabytes: +(k.bytes / 1048576).toFixed(3), ms: k.doneAt ? Math.round(k.doneAt - k.at) : null };
    return out;
  }

  /**
   * Log an ask for a set (a cue that would play now). Only late sets are logged: the boot sets load before control.
   * Allocation-free after a set's first ask.
   */
  noteAsk(setId) {
    if (!this.lateSets.has(setId)) return;
    const decoded = this._decodedAt.has(setId);
    let a = this._asks.get(setId);
    if (!a) { a = { set: setId, at: performance.now(), missed: !decoded, n: 0, misses: 0 }; this._asks.set(setId, a); }
    a.n++;
    if (!decoded) a.misses++;
  }

  /**
   * A loop the game wants to start now (a bed, a positional loop). Its sound in: its first variant, logged as an ask (as
   * `first`). Not in yet: a want is logged (the late phase fetches it next) and null is returned; the caller keeps the loop
   * silent and asks again (it starts from silence when the sound lands). Not a miss: nothing was played.
   */
  loopReady(setId) {
    if (this.lateSets.has(setId) && !this._decodedAt.has(setId)) { this.noteWant(setId); return null; }
    return this.first(setId);
  }

  /** Log a want: a late loop the game would start now if its sound were in (see loopReady). */
  noteWant(setId) {
    if (!this.lateSets.has(setId) || this._decodedAt.has(setId)) return;
    let w = this._wants.get(setId);
    if (!w) { w = { set: setId, at: performance.now(), n: 0 }; this._wants.set(setId, w); }
    w.n++;
  }

  /** @returns {AudioBuffer|null} */
  get(id) { return this._buffers.get(id) || null; }

  /** Manifest row (licence included) for an id. */
  rowOf(id) { return this._rows.get(id) || null; }

  /** Does this set have at least one decoded variant? */
  has(setId) {
    const list = this.sets[setId];
    if (!list) return false;
    for (const e of list) if (this._buffers.has(e.id)) return true;
    return false;
  }

  /**
   * Pick the next variant of a set. Round-robin with a random start so a
   * five-step run never sounds like a loop, and never the same file twice in a
   * row when the set has more than one variant.
   */
  pick(setId) {
    const list = this.sets[setId];
    if (!list || !list.length) return null;
    if (this.lateSets.has(setId)) this.noteAsk(setId);
    let c = this._cursor.get(setId);
    if (c === undefined) c = (Math.random() * list.length) | 0;
    for (let k = 0; k < list.length; k++) {
      const row = list[(c + k) % list.length];
      const buf = this._buffers.get(row.id);
      if (buf) {
        this._cursor.set(setId, (c + k + 1) % list.length);
        return { buffer: buf, row };
      }
    }
    return null;
  }

  /** First variant of a set, without advancing the cursor (loops, probes). An ask: a late set's is logged. */
  first(setId) {
    if (this.lateSets.has(setId)) this.noteAsk(setId);
    return this.peek(setId);
  }

  /** First decoded variant of a set, not logged as an ask (a director checking whether a bed has landed). */
  peek(setId) {
    const list = this.sets[setId];
    if (!list) return null;
    for (const row of list) {
      const buf = this._buffers.get(row.id);
      if (buf) return { buffer: buf, row };
    }
    return null;
  }

  /** Sets that have at least one decoded buffer. */
  setIds() {
    const out = [];
    for (const id of Object.keys(this.sets)) if (this.has(id)) out.push(id);
    return out;
  }

  /**
   * The late phase as the rows read it, times in seconds after control (or after the late load began when no control
   * time was given): per late set its decode, its first ask and the lead between them; `missed` lists every set first
   * asked for before it was decoded.
   */
  lateAudit() {
    const L = this.late;
    const t0 = L.controlAt ?? L.startedAt;
    const s = (t) => (t == null || t0 == null ? null : +((t - t0) / 1000).toFixed(3));
    const sets = [];
    for (const set of this.lateSets) {
      const d = this._decodedAt.get(set) ?? null, a = this._asks.get(set) || null;
      sets.push({ set, decodedS: s(d), askedS: a ? s(a.at) : null, leadS: a && d != null ? +((a.at - d) / 1000).toFixed(3) : null,
        asks: a ? a.n : 0, misses: a ? a.misses : 0 });
    }
    const asked = sets.filter((x) => x.asks > 0);
    const leads = asked.filter((x) => x.leadS != null && x.misses === 0).map((x) => x.leadS);
    // each loop that waited for its sound: wanted at, its sound in at, started at (its first ask), and the wait (started
    // - wanted; a loop not yet started waits on)
    const waited = [];
    for (const w of this._wants.values()) {
      const a = this._asks.get(w.set), d = this._decodedAt.get(w.set) ?? null;
      waited.push({ set: w.set, wantedS: s(w.at), decodedS: s(d), startedS: a ? s(a.at) : null, waitS: a ? +((a.at - w.at) / 1000).toFixed(3) : null });
    }
    return {
      state: L.state, rows: L.rows, decoded: L.decoded, megabytes: +(L.bytes / 1048576).toFixed(3),
      startedS: s(L.startedAt), doneS: s(L.doneAt), lastDecodedS: sets.reduce((m, x) => (x.decodedS != null && x.decodedS > m ? x.decodedS : m), 0),
      asked: asked.length, missed: asked.filter((x) => x.misses > 0).map((x) => ({ set: x.set, askedS: x.askedS, decodedS: x.decodedS, misses: x.misses })),
      minLeadS: leads.length ? Math.min(...leads) : null,
      waited, maxWaitS: waited.reduce((m, x) => (x.waitS != null && x.waitS > m ? x.waitS : m), 0),
      sets,
    };
  }

  /**
   * Gate-facing summary. `unlicensed` must always be 0: it counts decoded
   * buffers with no manifest licence, which is the failure A73 exists to catch.
   */
  audit() {
    let unlicensed = 0;
    const licenses = {};
    for (const id of this._buffers.keys()) {
      const row = this._rows.get(id);
      if (!row || !row.license || !ALLOWED_LICENSES.includes(row.license)) unlicensed++;
      else licenses[row.license] = (licenses[row.license] || 0) + 1;
    }
    let lateMissed = 0;
    for (const a of this._asks.values()) if (a.misses > 0) lateMissed++;
    return {
      size: this._buffers.size,
      declared: this.manifest.length,
      sets: this.setIds().length,
      bytes: this.bytes,
      megabytes: +(this.bytes / 1048576).toFixed(3),
      unlicensed,
      licenses,
      failed: this.failed.slice(0, 12),
      failedCount: this.failed.length,
      rejected: this.rejected.slice(0, 12),
      rejectedCount: this.rejected.length,
      loaded: this.loaded,
      loading: this.loading,
      late: { state: this.late.state, rows: this.late.rows, decoded: this.late.decoded, asked: this._asks.size, missed: lateMissed },
    };
  }
}
