// Milestone 3 rule 17 (area F's EF4): the subject check before the shutter. The law (subject-math.mjs) on synthetic
// lenses, the declarations (subjects.mjs) for every frame EF4 names, the Node pre-check on the fixed Malpais lenses, and
// the filmer's refusal wired before its screenshot. Browser-free: node --test tools/frames/subjects.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from './subject-math.mjs';
import { SUBJECTS, EF4_FRAMES, subjectsFor, validateSubjects, precheck } from './subjects.mjs';
import { loadLanes } from './stagings/index.mjs';

const W = 1600, H = 900;
const L = M.lensLookAt([0, 1.7, 0], [0, 1.7, -10], 55, W, H);   // looking down -z (north)

test('the lens: a point on the axis is the frame\'s centre; behind is not in front; the corners of the safe area', () => {
  const c = M.project(L, [0, 1.7, -20]);
  assert.ok(Math.abs(c.x - W / 2) < 1e-6 && Math.abs(c.y - H / 2) < 1e-6 && c.front);
  assert.equal(M.project(L, [0, 1.7, 20]).front, false);
  assert.ok(M.inSafe(L, { x: W * 0.06, y: H * 0.94, front: true }));
  assert.ok(!M.inSafe(L, { x: W * 0.04, y: H / 2, front: true }));
});

test('a member is judged by its floor, its share in the safe area and its unoccluded share, each failure named', () => {
  const pts = (cx, cz, h) => [[cx, 0, cz], [cx, h, cz], [cx + 0.5, h / 2, cz], [cx - 0.5, h / 2, cz]];
  const near = pts(0, -10, 3).map((p) => M.project(L, p));
  const ok = M.judgeMember(L, { minPx: 100 }, near, near.map(() => false));
  assert.ok(ok.pass, ok.why.join());
  const far = pts(0, -400, 3).map((p) => M.project(L, p));
  const small = M.judgeMember(L, { minPx: 20 }, far, far.map(() => false));
  assert.ok(!small.pass && /px tall < 20 px/.test(small.why[0]), small.why.join());
  const side = pts(30, -10, 3).map((p) => M.project(L, p));
  const out = M.judgeMember(L, { minPx: 1 }, side, side.map(() => null));
  assert.ok(!out.pass && /safe area/.test(out.why.join()), out.why.join());
  const hid = M.judgeMember(L, { minPx: 10 }, near, near.map(() => true));
  assert.ok(!hid.pass && /unoccluded/.test(hid.why.join()), hid.why.join());
  const back = pts(0, 10, 3).map((p) => M.project(L, p));
  assert.deepEqual(M.judgeMember(L, {}, back, back.map(() => null)).why, ['behind the lens']);
});

test('a subject needs `min` of its members; the refusal names the frame and each failing subject', () => {
  const good = { name: 'a', pass: true, why: [] }, bad = { name: 'b', pass: false, why: ['3 px tall < 20 px'] };
  assert.ok(M.judgeSubject({ name: 'two of three', min: 2 }, [good, good, bad]).pass);
  const s = M.judgeSubject({ name: 'all', }, [good, bad]);
  assert.ok(!s.pass && /1 of 2 pass, 2 wanted: b \(3 px tall < 20 px\)/.test(s.why[0]), s.why[0]);
  assert.deepEqual(M.judgeSubject({ name: 'none', missing: 'none of it is drawn' }, []).why, ['none of it is drawn']);
  assert.equal(M.refusal('F99', [{ ...s }]), `not staged: F99: subject 'all' ${s.why[0]}`);
  assert.equal(M.refusal('F99', [{ name: 'x', pass: true, why: [] }]), null);
});

test('the ground march: a hill between the lens and a point blocks it; open ground does not', () => {
  const hill = (x, z) => (Math.abs(z + 50) < 5 ? 20 : 0);
  assert.ok(M.groundBlocks(hill, [0, 1.7, 0], [0, 1, -100]));
  assert.equal(M.groundBlocks(() => 0, [0, 1.7, 0], [0, 1, -100]), null);
  const g = M.groundHit(() => 0, [0, 10, 0], [0, -Math.SQRT1_2, -Math.SQRT1_2]);
  assert.ok(Math.abs(g.t - 10 * Math.SQRT2) < 0.01, `${g.t}`);
});

test('every frame EF4 names declares subjects of known kinds, and every lane frame among them is staged by a lane file', async () => {
  assert.deepEqual(validateSubjects(), []);
  for (const id of EF4_FRAMES) assert.ok(subjectsFor({ id })?.length, id);
  const L2 = await loadLanes();
  const staged = new Set(L2.frames.map((f) => f.id));
  const unstaged = EF4_FRAMES.filter((id) => !staged.has(id));
  console.log(`  EF4: ${EF4_FRAMES.length} frames declare subjects; with no staging in any lane file yet: ${unstaged.join(', ') || 'none'}`);
  // (fix round 1) EF4's bar: EVERY staging (the Frame Set's and every lane file's) declares subjects
  const { loadFrameSet } = await import('./frameset.mjs');
  const all = [...loadFrameSet().frames, ...L2.frames];
  const missing = all.filter((f) => !subjectsFor(f)).map((f) => f.id);
  console.log(`  EF4: ${all.length - missing.length} of ${all.length} stagings declare subjects`);
  assert.deepEqual(missing, []);
  // a frame's own `subjects` wins over the table
  assert.deepEqual(subjectsFor({ id: 'F56', subjects: [{ name: 'x', kind: 'sun' }] }), [{ name: 'x', kind: 'sun' }]);
});

test('the filmer checks the subjects on the frozen frame BEFORE its screenshot and refuses a failing one (no picture)', () => {
  const src = readFileSync(new URL('./film.mjs', import.meta.url), 'utf8');
  const iCheck = src.indexOf("checkSubjects(fid, ss)"), iShot = src.indexOf("const shot = await page.screenshot");
  assert.ok(iCheck > 0 && iShot > iCheck, 'the check comes before the shutter');
  assert.match(src.slice(iCheck, iShot), /notStaged: true, error: sc\.refusal/);
  assert.match(src.slice(iCheck, iShot), /continue;/);
  // the page measures with the same law (rule 21)
  assert.match(readFileSync(new URL('./subject-page.mjs', import.meta.url), 'utf8'), /import \* as M from '\.\/subject-math\.mjs'/);
});

test('the Node pre-check on the fixed Malpais lenses (the recipe\'s ground, terrain the only occluder): printed', async () => {
  const L2 = await loadLanes();
  for (const id of ['F56', 'F57', 'F58']) {
    const f = L2.frames.find((x) => x.id === id);
    if (!f) continue;
    const r = await precheck(f);
    console.log(`  ${id}: ${r.refusal || 'its data subjects pass'}`);
    assert.ok(Array.isArray(r.subjects));
  }
});

test('(M3 exit fix) the drawn pixels: a member with no pixel on the frame is "not drawn", however it stands in the scene', () => {
  const w = 20, h = 10, buf = () => new Uint8Array(w * h * 4);
  const base = buf(), without = buf();
  // a 4 x 6 block of it in the frame (rows 2-7, columns 5-8; bottom-up as readPixels gives them)
  for (let y = 2; y < 8; y++) for (let x = 5; x < 9; x++) { const i = (y * w + x) * 4; base[i] = 200; base[i + 1] = 90; }
  const d = M.diffMask(base, without, w, h);
  assert.deepEqual([d.px, d.rows], [24, 6]);
  assert.deepEqual(d.box, [5, 2, 8, 7]);
  // a noisy pixel (it moves between two draws of the same frame) is not counted
  const base2 = base.slice(); base2[(2 * w + 5) * 4] = 0;
  assert.equal(M.diffMask(base, without, w, h, { floor: base2 }).px, 23);
  // at a device pixel ratio of 2 the counts are CSS px
  assert.equal(M.diffMask(base, without, w, h, { dpr: 2 }).px, 6);
  // the ray verdict passed it (F63 in the exit's long session: visible in the graph, nothing drawn)
  const rays = { px: 605, share: 0.18, box: [515, 139, 946, 743], inLens: 1, visible: 1, samples: 40, pass: true, why: [] };
  const none = M.withPixels(rays, { minPx: 120 }, { drawn: 0, alone: 0, rows: 0, box: null });
  assert.ok(!none.pass && /not drawn: 0 px/.test(none.why[0]), none.why.join());
  // half of it behind blades: the rays said hidden (a blade card is solid to a ray), the pixels say 55 % seen
  const half = M.withPixels({ ...rays, visible: 0.1, pass: false, why: ['10 % of it unoccluded < 70 %'] }, { visible: 0.5 }, { drawn: 550, alone: 1000, rows: 80, box: [0, 0, 10, 80] });
  assert.ok(half.pass, half.why.join());
  assert.equal(half.visibleRays, 0.1);
  assert.equal(half.visible, 0.55);
  const low = M.withPixels(rays, {}, { drawn: 300, alone: 1000, rows: 80, box: [0, 0, 10, 80] });
  assert.ok(!low.pass && /30 % of its pixels seen < 70 %/.test(low.why[0]), low.why.join());
});

test('(M3 exit fix) the page reads every mesh member off the drawn frame before the shutter', () => {
  const src = readFileSync(new URL('./subject-page.mjs', import.meta.url), 'utf8');
  assert.match(src, /M\.withPixels\(j, spec, rig\.measure\(m\.roots\)\)/);
  assert.match(src, /PIXEL_KINDS = new Set\(\['hero', 'object', 'path', 'machines', 'people'\]\)/);
  // the shadow map is held across the draws, and everything hidden is shown again
  assert.match(src, /sm\.autoUpdate = false/);
  assert.match(src, /finally \{ unhold\(\); \}/);
});
