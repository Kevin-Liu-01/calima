// @ts-check
/**
 * A `node --test` reporter for Tier 0 (R-M4-62): one JSON line per finished test and per summary, so the counts are
 * read from the runner's own numbers, never parsed out of TAP text (a run killed before its TAP summary printed
 * "NaN passed, NaN failed"). Lines:
 *   {"t":"test:pass"|"test:fail", file, name, nesting, type, ms, skip, todo, error}
 *   {"t":"test:summary", file (null: the whole run), counts, ms, success}
 * Used by tools/tier0/tests.mjs: node --test --test-reporter=<this file> ...
 */

/** @param {any} e */
const errText = (e) => {
  if (!e) return null;
  const c = e.cause && typeof e.cause === 'object' ? e.cause : null;
  return String((c && c.message) || e.message || e).split('\n').slice(0, 3).join(' | ').slice(0, 400);
};

/** @param {AsyncIterable<any>} source */
export default async function* tier0Reporter(source) {
  for await (const ev of source) {
    const d = ev.data || {};
    if (ev.type === 'test:pass' || ev.type === 'test:fail') {
      yield JSON.stringify({
        t: ev.type, file: d.file ?? null, name: d.name, nesting: d.nesting, type: d.details?.type ?? 'test',
        ms: d.details?.duration_ms ?? null, skip: d.skip ?? null, todo: d.todo ?? null,
        error: ev.type === 'test:fail' ? errText(d.details?.error) : null,
      }) + '\n';
    } else if (ev.type === 'test:summary') {
      yield JSON.stringify({ t: ev.type, file: d.file ?? null, counts: d.counts ?? null, ms: d.duration_ms ?? null, success: d.success ?? null }) + '\n';
    }
  }
}
