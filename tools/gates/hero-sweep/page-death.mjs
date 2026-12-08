/**
 * WHAT HAPPENED WHEN A PAGE DIED (M4 w0g R-M4-40). Twice in wave 11 a fresh page closed mid-row with
 * "Protocol error (Runtime.evaluate): Target closed" during A101, and the session kept nothing but that line. This
 * module keeps, for each page, what a crash report needs: the last lines the page printed (every kind, not only
 * errors), the row and the step it was on, the page and browser events (crash, close, disconnect) with their times,
 * and the last memory reading (the machine's free memory and pressure level, the page's JS heap, Chrome's memory).
 * session.mjs feeds it; when a row fails with a page-death error, `report()` is written into that row as `death`.
 *
 * Pure: no browser, no file system, so `page-death.test.mjs` runs it in Node.
 */

/** Does this error message mean the page (or its browser) is gone, not that a row failed? */
export const isPageDeath = (msg) => /Target closed|Session closed|Page crashed|Navigating frame was detached|Connection closed|browser has disconnected|detached Frame/i.test(String(msg || ''));

/**
 * @param {object} [o]
 * @param {number} [o.keep=40] console lines kept (the newest)
 * @param {() => number} [o.now=Date.now]
 */
export function makeDeathLog({ keep = 40, now = Date.now } = {}) {
  const t0 = now();
  const lines = [], events = [], mem = [];
  let row = null, step = null, stepAt = t0, pageNo = 0;
  const s = () => +((now() - t0) / 1000).toFixed(1);
  return {
    /** a new page (a fresh browser): its lines are told apart by page number */
    page() { pageNo++; events.push({ s: s(), page: pageNo, kind: 'new-page' }); return pageNo; },
    /** one console line the page printed (type: log, warning, error, pageerror...) */
    // (M4 w0g) a line the same as the one before is counted on it, not kept again: in wave 12 the WebGL warning filled
    // all 15 kept lines of every dead page, so the lines that mattered were pushed out
    line(type, text) {
      const t = String(text ?? '').slice(0, 240), L = lines[lines.length - 1];
      if (L && L.page === pageNo && L.type === type && L.text === t) { L.repeats = (L.repeats || 1) + 1; L.lastS = s(); return; }
      lines.push({ s: s(), page: pageNo, row, type, text: t }); if (lines.length > keep) lines.shift();
    },
    /** a page or browser event: 'crash' (page 'error'), 'close', 'disconnected' */
    event(kind, text = null) { events.push({ s: s(), page: pageNo, row, step, kind, text: text == null ? null : String(text).slice(0, 240) }); if (events.length > 60) events.splice(1, 1); },
    /** where the session is: the row, and the step in it (reset, pulse, setup, assert, ...) */
    at(r, st) { row = r; step = st; stepAt = now(); },
    /** a memory reading: { free, level, heapMB, chromeMB } (any may be null) */
    memory(m) { mem.push({ s: s(), page: pageNo, row, ...m }); if (mem.length > 8) mem.shift(); },
    /** the record for a row that died: the error, where it was, for how long, the last lines, events and memory */
    report(error, extra = {}) {
      const ev = events.filter((e) => e.page === pageNo);
      return {
        cause: deathCause(ev, extra.browserConnected),
        error: String(error ?? '').slice(0, 300), row, step, stepS: +((now() - stepAt) / 1000).toFixed(1), s: s(), page: pageNo,
        lastLines: lines.filter((l) => l.page === pageNo).slice(-15),
        events: ev.slice(-10),
        memory: mem.slice(-3), ...extra,
      };
    },
  };
}

/**
 * (M4 w0g, R-M4-43: "a page that dies must leave a deaths entry naming its cause") The cause in plain words, from the
 * page's events and whether its browser was still connected when the row failed.
 */
export function deathCause(events = [], browserConnected = null) {
  const has = (k) => events.some((e) => e.kind === k);
  if (has('crash')) return 'the page crashed (its renderer process ended)';
  if (browserConnected === false || has('disconnected')) return 'the whole browser ended (Chrome\'s own process went away, not only the page)';
  if (has('close')) return 'the page was closed';
  return 'unknown: the page stopped answering with no crash, close or disconnect event';
}

/**
 * (M4 w0g) THE CAUSE OF EVERY DEATH SO FAR. All 4 wave 12 deaths and all 3 w0g deaths happened in the same second as a
 * line "KILLED gate Chromes (lvl=2 free=28-32 ...)" in the orchestrator's mem-guard log: the machine-wide guard kills
 * every "Chrome for Testing" when the machine's free memory falls under 30 % (it read 28-32 %). So "the whole browser
 * ended" was the guard, not a crash. This finds such a line within `windowS` seconds of `when` in the log's text (its
 * times are local HH:MM:SS, no date), so a death names it.
 */
export function memGuardKill(logText, when = new Date(), windowS = 20) {
  const sec = (h, m, s) => h * 3600 + m * 60 + s;
  const now = sec(when.getHours(), when.getMinutes(), when.getSeconds());
  const lines = String(logText || '').split('\n').filter((l) => /KILLED gate Chromes/.test(l));
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = /^(\d\d):(\d\d):(\d\d) (.*)$/.exec(lines[i].trim());
    if (!m) continue;
    let d = Math.abs(now - sec(+m[1], +m[2], +m[3]));
    if (d > 43200) d = 86400 - d;
    if (d <= windowS) return { line: lines[i].trim(), offS: d };
  }
  return null;
}
