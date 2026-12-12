// W4, the writing for hour three, first part (Milestone 4, area F; the brief's HR10): "The Harp" (Elder Tavo, Nesra, the
// five winches), the Fogcatchers' barks and the netters' whistles, every line under W1's bars (src/game/text/index.json
// `rules`). The quest's stage ids are its beats in the hour-three run, and its strings make a QuestSpine. The name lint is
// its own tool (tools/tier0/namelint.mjs). Browser-free: node --test src/game/hour3/writing-w4.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { HARP_ID, HARP_STAGES, HARP_REWARD } from '../quest/harp-plan.js';
import { MUSTER_ID, MUSTER_STAGES, MUSTER_REWARD } from '../quest/muster-plan.js';
import { BEATS } from '../../../tools/gates/systems/hour-three.mjs';
import { QuestSpine } from '../quest/spine.js';
import { makeStrings } from '../strings.js';

const DIR = fileURLToPath(new URL('../text/', import.meta.url));
const load = (rel) => JSON.parse(readFileSync(DIR + rel, 'utf8'));
const index = load('index.json');
// W4's manifest is its own file (kept out of index.json: the first load carries no byte of hour three, EN3)
const w4 = load('w4.json');
const W4 = w4.files;
const speakers = { ...index.speakers, ...w4.speakers };
const quests = Object.fromEntries(W4.quests.map((f) => { const q = load(f); return [q.id, q]; }));
const barks = load(W4.barks);
const { lineMax, cardLinesMax, breaMeasureShare } = index.rules;
// W1's own measure (writing-w3.test.mjs's copy): a digit, a live placeholder, a number word, a field measure
const NUMBER = /\d|\{bearing\}|\{n\}|\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|thirty|forty|sixty|eighty|hundred|half|quarter|twice|nought|hands?|paces?|bearing|metres?|minute)\b/i;

const dialogue = [], alone = [];
for (const q of Object.values(quests)) {
  for (const s of q.scenes) for (const c of s.cards) dialogue.push({ at: `${q.id}/${s.id}`, q: q.id, scene: s.id, ...c });
  for (const c of q.breaAlone.cards) alone.push({ at: `${q.id}/alone/${c.on}`, q: q.id, who: 'brea', ...c });
}
const allCards = [...dialogue, ...alone];

test('W4 is "The Harp", "The Muster" and the Mistfold barks; every speaker is one index.json or w4.json knows', () => {
  assert.deepEqual(Object.keys(quests), [HARP_ID, MUSTER_ID]);
  assert.deepEqual(quests[HARP_ID].stages.map((s) => s.id), HARP_STAGES.map((s) => s.id));
  assert.deepEqual(quests[MUSTER_ID].stages.map((s) => s.id), MUSTER_STAGES.map((s) => s.id));
  // the Muster's stages are the runner's beats for it, in order
  assert.deepEqual(MUSTER_STAGES.map((s) => s.id), BEATS.filter((b) => b.quest === MUSTER_ID).map((b) => b.id));
  assert.equal(speakers.isk.name, 'ISK');
  for (const c of dialogue) assert.ok(speakers[c.who], `${c.at}: speaker ${c.who}`);
  assert.equal(speakers.tavo.name, 'TAVO');
  assert.equal(speakers.nesra.name, 'NESRA');
  assert.equal(index.speakers.tavo, undefined, 'W4\'s speakers are not in index.json (EN3)');
  // the scenes the stages play, each with its cast in it
  for (const q of Object.values(quests)) for (const s of q.scenes) for (const c of s.cards) assert.ok(s.cast.includes(c.who), `${s.id}: ${c.who} speaks but is not in the cast`);
  // the barks: the lookout's set ends on its all-clear; one note per winch, then the line that says it is true
  const set = (id) => barks.sets.find((x) => x.id === id);
  assert.ok(set('lookout-mistfold').lines.length >= 3);
  assert.equal(set('netter-notes').lines.length, 6);
  for (const s of barks.sets) assert.ok(s.who && s.when && s.lines.length > 0, s.id);
});

test('the strings make a QuestSpine (every stage has its note and log; every scene and turn a stage names exists)', () => {
  for (const [id, stages, reward] of [[HARP_ID, HARP_STAGES, HARP_REWARD], [MUSTER_ID, MUSTER_STAGES, MUSTER_REWARD]]) {
    const S = makeStrings({ index, quest: quests[id], tutorial: load(index.files.tutorial), sighting: load(index.files.sighting), barks: load(index.files.barks), systems: load('ui/systems.json'), extraCards: [], extraSighting: [] });
    assert.doesNotThrow(() => new QuestSpine({ strings: S, id, stages, reward, triangles: {}, closingCard: null }));
    for (const st of stages) {
      assert.ok(S.stage(st.id)?.note && S.stage(st.id)?.log, st.id);
      for (const on of Object.values(st.turns || {})) assert.ok(S.turn(on), `${st.id}: turn ${on}`);
      if (st.scene) assert.ok(S.scene(st.scene), `${st.id}: scene ${st.scene}`);
    }
  }
  for (const k of ['talk', 'winch', 'slack', 'tight', 'true', 'tuned']) assert.ok(quests[HARP_ID].prompts[k], `prompt ${k}`);
});

test(`no card over ${cardLinesMax} lines; no line over ${lineMax} characters (cards, notes, logs, barks, prompts)`, () => {
  const tall = allCards.filter((c) => !Array.isArray(c.lines) || c.lines.length < 1 || c.lines.length > cardLinesMax);
  assert.deepEqual(tall.map((c) => c.at), []);
  const lines = [];
  for (const c of allCards) for (const l of c.lines) lines.push([c.at, l]);
  for (const q of Object.values(quests)) {
    for (const s of q.stages) { lines.push([`${q.id}/${s.id}/note`, s.note.replace('{ticks}', '[x][x][x][x][x]')]); lines.push([`${q.id}/${s.id}/log`, s.log]); }
    lines.push([`${q.id}/closing`, q.closing.note], [`${q.id}/logEnd`, q.closing.logEnd], ...q.closing.reward.map((r) => [`${q.id}/reward`, r]));
    for (const [k, v] of Object.entries(q.refusals || {})) for (const l of v) lines.push([`${q.id}/refusal/${k}`, l]);
  }
  for (const s of barks.sets) {
    const tallB = s.lines.filter((l) => l.length > cardLinesMax);
    assert.deepEqual(tallB, [], `bark set ${s.id}`);
    for (const l of s.lines) for (const x of l) lines.push([`barks/${s.id}`, x]);
  }
  const wide = lines.filter(([, l]) => l.length > lineMax);
  assert.deepEqual(wide, [], `${lines.length} lines; widest ${Math.max(...lines.map(([, l]) => l.length))}`);
  assert.ok(lines.length > 90, `${lines.length} lines`);
});

test(`at least ${breaMeasureShare * 100} % of Brea's turns carry a quantity or a bearing (in dialogue and alone), and every marked one does`, () => {
  for (const [name, cs] of [['dialogue', dialogue], ['alone', alone]]) {
    const hers = cs.filter((c) => c.who === 'brea'), marked = hers.filter((c) => c.measure === true);
    const hollow = marked.filter((c) => !NUMBER.test(c.lines.join(' ')));
    assert.deepEqual(hollow.map((c) => c.at), [], `${name}: marked without a number`);
    assert.ok((marked.length - hollow.length) / hers.length >= breaMeasureShare, `${name}: ${marked.length}/${hers.length}`);
  }
});

test('Nesra is met in "The Harp" (bible 6.2): her scene, her kite, nine years; she whistles each winch\'s note', () => {
  const nesra = quests[HARP_ID].scenes.find((s) => s.id === 'nesra');
  const text = nesra.cards.map((c) => c.lines.join(' ')).join(' ');
  assert.match(text, /kite/);
  assert.match(text, /Nine years/);
  assert.ok(nesra.cards.filter((c) => c.who === 'nesra').length >= 4);
  assert.equal(barks.sets.find((x) => x.id === 'netter-notes').who, 'NESRA');
});

test('plain words: the island\'s forest is only ever the Cloudline; nobody in Mistfold is an enemy; no line threatens', () => {
  const all = [
    ...allCards.flatMap((c) => c.lines),
    ...Object.values(quests).flatMap((q) => [...q.stages.flatMap((s) => [s.note, s.log]), q.closing.note, q.closing.logEnd, q.logSummary]),
    ...barks.sets.flatMap((s) => s.lines.flat()),
  ].join('\n');
  assert.doesNotMatch(all, /\bforest\b|\bjungle\b|\bwoods\b/i);
  assert.doesNotMatch(all, /\b(enemy|enemies|kill you|I'll hurt)\b/i);
});

test('every W4 world fact names its source', () => {
  assert.ok(w4.worldFacts.items.length >= 5);
  for (const f of w4.worldFacts.items) assert.ok(f.line && f.source, JSON.stringify(f));
});

test('Isk (bible 6.2): he speaks first, never threatens, and every claim he makes is tagged true or opinion; the flank facts are tagged true', () => {
  const isk = quests[MUSTER_ID].scenes.find((x) => x.id === 'isk');
  assert.equal(isk.cards[0].who, 'isk');
  const his = quests[MUSTER_ID].scenes.flatMap((x) => x.cards).filter((c) => c.who === 'isk');
  for (const c of his) if (c.claim != null) assert.ok(['true', 'opinion'].includes(c.claim), c.lines.join(' '));
  const tagged = his.filter((c) => c.claim);
  assert.ok(tagged.length >= 6, `${tagged.length} tagged`);
  assert.ok(tagged.some((c) => c.claim === 'opinion') && tagged.some((c) => c.claim === 'true'));
  // never lies about the flank: every line naming the flank, the anchors, the cables or the wave is 'true' or untagged talk
  for (const c of tagged) if (/flank|anchor|cable|wave/i.test(c.lines.join(' '))) assert.equal(c.claim, 'true', c.lines.join(' '));
  // Levelers never fight: no line has Brea strike one
  const all = quests[MUSTER_ID].scenes.flatMap((x) => x.cards).concat(quests[MUSTER_ID].breaAlone.cards).flatMap((c) => c.lines).join(' ');
  assert.doesNotMatch(all, /\b(hit|shot|kill(ed)?|struck) (him|her|them|a Leveler|the Leveler)\b/i);
});

test('Field Books 19 to 24 (the last six of 24): each one ruled page, a sketch, one mark inked, one loading line; dated on the island\'s calendar', () => {
  const books = load(W4.books).books;
  assert.deepEqual(books.map((b) => b.n), [19, 20, 21, 22, 23, 24]);
  for (const b of books) {
    assert.ok(b.inks && b.inks.kind && b.inks.what, `book ${b.n} inks exactly one mark`);
    assert.ok(Array.isArray(b.page) && b.page.length >= 6, `book ${b.n} has a page`);
    assert.ok(b.place && b.sketch && b.loading && b.hand && b.title, `book ${b.n}: place, sketch, loading, hand, title`);
    for (const l of [...b.page, b.loading, b.title]) assert.ok(l.length <= lineMax, `book ${b.n}: ${l}`);
    assert.ok(b.page.join(' ').includes(b.loading), `book ${b.n}: its loading line is on its page`);
    // the game year is Epoch 812 (bible 2); the Harp is older than the Datum
    const m = /^Epoch (\d+)$/.exec(b.dated);
    assert.ok(m ? +m[1] <= 812 : b.dated === 'before the Datum', `book ${b.n}: dated ${b.dated}`);
  }
  assert.doesNotMatch(books.flatMap((b) => b.page).join(' '), /\bforest\b|\bjungle\b|\bwoods\b/i);
});

test('the Dredge\'s Sighting card: W1\'s shape (KIND · WORK · VALUE; LAMP, WEAK, CARRIES only; one plain sentence), its numbers the bible\'s', () => {
  const sc = load(W4.sighting).cards;
  assert.deepEqual(sc.map((c) => c.id), ['dredge']);
  const c = sc[0];
  assert.equal(c.line.split(' · ').length, 3);
  assert.ok(c.line.startsWith(`${c.kind} · `));
  assert.deepEqual(Object.keys(c.lamp), ['calm', 'wary', 'hostile', 'dark']);
  assert.deepEqual(Object.keys(c).filter((k) => !['id', 'at', 'line', 'kind', 'work', 'read'].includes(k)), ['lamp', 'weak', 'carries']);
  assert.match(c.weak.join(' '), /COUPLINGS ×6/);
  assert.match(c.carries.join(' '), /CABLE REEL/);
  for (const l of [c.line, ...Object.values(c.lamp), ...c.weak, ...c.carries]) assert.ok(l.length <= lineMax, l);
  assert.equal(c.read.split(/(?<=[.!?])\s/).length, 1, 'one plain sentence');
});
