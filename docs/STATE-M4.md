# CALIMA Milestone 4 state

Milestone 4 works on branch `r5/m4`, started from main at 3b5bb20d (all of Milestone 3). Newest entries first.

## Milestone 4 side run (Area G-a and the people's eyes) show-and-check (Dec 12 2026)

Measured at **5b168670** (the head of `r5/m4` when this check started) in a clean detached worktree on port 5332. No code
was edited and nothing was committed; the head worktree had 0 changed files at the end of every session. `r5/m4` moved on
during the check (to 2cf2a00f and later); those commits are **not measured** here.

"Before" for each area:

- **Area G-a** (Counterweight Lance, Bronze Gaff, Wire Net): the variants did not exist before this run. Their frames are
  compared with the lane's last film at **bf5665e7** (`20261212T191052Z-bf5665e7-arealg-fix-partial`), same frame ids
  and lenses. No G-a file changed between bf5665e7 and the head; what changed in those frames is the world around them.
- **The people's eyes:** the eye lenses at **89817e04** (`20261212T202223Z-89817e04-people-eyes-before-headprobe-partial`;
  89817e04 has the old eye look, only tools changed), and F21 at **fbf42629**
  (`20261212T190744Z-fbf42629-bo2-show-after-partial`). Same frame ids and lenses.

The after film is `20261212T220312Z-5b168670-ga-show-head-partial` (21 frames, 146 s of Chrome, 0 console errors, every
subject check PASS). The machine was busy throughout: 1-minute load 4.4-9.8, 60-84 % memory free, pressure level 1,
up to 4 sessions queued for slot1. Node test runs were capped at 3 processes.

### Wave 0 lines

| line | result | numbers at 5b168670 |
|---|---|---|
| Tier 0 | **PASS (10 of 10)** | build (5.57 MB of code); name-lint 0 hits; licences (475 files, 58 rows); asset budgets 0 over a cap; texture ledger 162 of 175 MB; shipped ledger first load 57.61 of 60 MB (57.05 at fbf42629); import graph 0 broken; node-test 929 passed, 0 failed, 1 todo in 174 files; boot 3.9 s, 0 errors; page name-lint 0. The node-test pool ran at concurrency 3 (the machine rule), not on every core as `run.mjs` does; same files, same reporter. |
| Kept stack (official runner, 80 rows, three sessions) | **PASS 79, A9 PENDING** | A, first 26: 25 pass. `A9-perf-budget` PENDING: load 7.03 at its turn, not a quiet box; 59.9 fps, p95 17.9 ms, 137 draws, **scene GPU 19.71 ms** (11.26 ms at fbf42629 at load 8.98). A, next 25: 25 of 25. B: 21 of 21 action rows, plus 8 visual rows judged by eye: each shows its subject; no hand or arm is behind her head; V4's second lens has the draw hand at the jaw, in front of the face and outside the wrap, elbow at shoulder height. Session B took 16.4 min of wall time (over the 12-minute rule). |
| First hour, chained, once | **PASS on beats; C5 FAIL; A-late-programs FAIL** | 28/28 (14/14, 8/8, 6/6), counts. HR8 lowest hp 65. 1,673 s of Chrome. **C5 FAIL:** 77,274 frames in 13.67 min, 72 over 33 ms (52.66 per 10 min), 15 over 50 ms, max 174.9 ms, 0 unnamed. 1-minute load was 5.8 at the start and 5.1 at the end, over the timing rule's 3, so this is not a valid timing reading. **A-late-programs FAIL, 4 programs:** leg 1 `r5-peg-hull` linked in play twice (the Peg's hull, first use 40.5 ms, and its rack, 12.5 ms); leg 2 `r5-screed-hull` (13.5 ms); leg 3 `r5-peg-hull` (28.3 ms). Each is the worn hull's program (`cal-m3-weather-v1|cal-instrument-hull-v2|clean|chip`). |
| A-late-programs first bad commit (the Peg) | bisected | **713fe587** (Instruments outline fix round step 7: the leg atlas's ticks, with the Tiller, Plumb, Peg, Sickle, Gauge and Screed rebuilt from their recipes). Leg 1 alone, unchained, with the head's `tools/gates/systems/`, `tools/perf/hour-hitch-preload.mjs`, `tools/chrome-profile.mjs` and `tools/chrome-slot.mjs` copied over so every commit used one tool: 9b8f95af 0 linked (PASS), b7b69cd3 0 (PASS), its parent **6a495d08 0 (PASS)**, **713fe587** `r5-peg-hull` linked in play (first use 45.0 ms) and the rack (14.3 ms) (FAIL). These four runs do not count for the row (one leg, unchained, copied tools); they only place the commit. Beats 14/14 in each. |
| Screed late program | not bisected | The Screed hull was linked in play at fbf42629 too (first bad 8a24b8da, found by the build-out round 2 check). The fix 4a505c04 (warm the worn hull as each model lands) does not hold at the head: the Screed is linked in play in leg 2 at 5b168670. 713fe587 rebuilt the Screed too, so it is the likely place the fix stopped working; that was not measured (a leg 2 run per commit). |

What got better on the wave 0 lines since fbf42629: Tier 0 passes in full (name-lint and the fog-edge test are fixed).
What got worse: a new late shader (the Peg) and the Screed's late shader is still there; A9's scene GPU reading rose
from 11.26 to 19.71 ms on a busy machine (not a quiet-box number; see the GPU pair below).

**GPU pair** (`tools/perf/attrib.mjs`, the M0.8 back-to-back readback, median ms; run head, then fbf42629, then the head
again, each in its own clean detached worktree; fbf42629 with the head's `tools/chrome-profile.mjs` copied in for the port
guard, tools only; 1-minute load 7.5-12, so not a quiet box):

| frame | 5b168670 (1st) | fbf42629 | 5b168670 (2nd) | draws (head / fbf42629) |
|---|---|---|---|---|
| F02 | 10.1 | 9.6 | 10.3 | 103 / 103 |
| F06 | 12.6 | 12.1 | 12.7 | 151 / 150 |
| F21 | 11.5 | 10.8 | 11.6 | 101 / 101 |

The head costs about 0.5-0.8 ms more GPU per frame than fbf42629 in all three frames, in both head runs. A9's 19.71 ms
was the busy machine, not the game.

### The late variants (Area G-a), re-run in Node at 5b168670

| row | result |
|---|---|
| AV1 handling (`av-swap.mjs`, all 19 cases) | **PASS**, 19/19, 0 failing clauses. Draw 0.333 s; lance-to-gaff and gaff-to-lance swaps 0.65 s each (bar 650 ms) |
| AV2 the owner's bars (`av-lance.mjs`) | **PASS**. Counterweight heavy: palms worst 0.024 m, 0 steps with a hand behind the head, hip lead 0.147 s |
| AV4 | **PASS**. Counterweight wind-up x1.2 (bench 0.517 -> 0.617 s), heavy x1.4 (78 -> 109.2). Bronze Gaff: a large kind's part in one pull (Boat Gaff cannot). Wire Net holds 8 s (Hand Net 5 s); a Sickle's Clearcut cuts the Hand Net at 1.6 s and not the Wire Net (held 8.02 s) |
| AV5 worth | Counterweight **PASS** (35 % faster Tiller kill); Bronze Gaff **PASS** (42.4 %); **Wire Net FAIL, 0 %** (13.33 s both; played to its end, -0.2 %) |
| AV6 made, not bought | **PASS** |
| AV10 size | **PASS**, 0.16 MB shipped |

These match the lane's numbers at bf5665e7.

### Looks (same lens; before as listed above, after 5b168670)

| area | frame | verdict | what changed |
|---|---|---|---|
| Late variants | F92-hit (Counterweight heavy at contact, a Tiller) | same | the lunge and the lance read as before; the Tiller behind now has a dark iron skirt and dark jointed legs (Instruments lane), the salt crust is whiter with clean cracks (ground lane) |
| Late variants | F92-held | closer | she holds the Counterweight in her hand; at bf5665e7 a second, loose lance stood upright in the air beside her |
| Late variants | F92-back | same, still FAIL | a loose lance stands upright in the air beside her, not in her guard (both films) |
| Late variants | F93-rip | same, still FAIL | she stands with the Bronze Gaff low by her side, 3 m from the Sickle: no hook, no pull |
| Late variants | F94-release | same, still FAIL | no net in the air; she stands with her back to the lens |
| Late variants | F94-lying | slightly further | both nets read on the ground (the wire one a bright bronze grid, the cord one fine mesh); new salt-crystal glints scatter around them like glitter |
| People's eyes | F20-eyegold (Ansel, golden, 1 m) | **much closer** | the whites were brass with a mirror streak; now a soft ivory, shaded under the upper lid, with a dark brown iris and one small catch-light |
| People's eyes | F21 (three people, noon, 4 m) | **closer** | at fbf42629 the whites read as metal strips; now dim and shaded; no glowing-sticker look (which 046a2cf4 had) |
| People's eyes | F77-eyegold / F77-eyenoon (Tavo) | closer | no brass; the whites read a little cool grey against his warm skin at golden hour |
| People's eyes | F21-tradergold / F21-healergold | closer | the brass streak is gone; the Trader's lit-side white is still a touch bright and blue-grey |
| People's eyes | F20-breaeyegold (Brea, control) | same | her eyes were not touched, as intended |

Seen in every film of this check and not part of either area: the clouds now show fine horizontal stripes (a sliced,
smeared look; compare F94-release's sky with bf5665e7's). The sky lane's commits since 25c5f8b1 are where this comes
from; it is still there at 6a495d08 (in the head).

The owner page is at `review/m4-ga/20261212T222824Z/index.html` (outside the repo).

## Milestone 4 wave 24 fast final check (Dec 12 2026)

Measured at **f3c0e2f2** (the head of `r5/m4` when this check started) in a clean detached worktree on ports 5300 and 5301.
No code was edited and nothing was committed. Every session ended with 0 changed files in `src/` and `public/`.
**a5aa95e1** was read in its own clean worktree for jog-panel only (the head's tool with `--root`). The stow-row a5aa95e1
numbers are the recorded wave 23 ones (one tool, R-M4-74). The "before" films for the looks are the earlier runs at
**9603462b**. The machine was busy (eight build-out lanes): 1-minute load 2.8-17, 55-80 % memory free, and one guard
kill (see first hour).

### Is the head fit to merge?

**No.** Three rows fail:

1. **The stow row fails on rungs 1 and 2.** It is deeper than a5aa95e1 on both, while the jog hole is closed. This is the
   same reading the kit fix round got at 6e1c970a (the always-on leg fit). The jog hole and the stow row are not yet
   held together by one commit.
2. **The first hour: one of two complete chained runs failed** (21/28). The Screed cut 3 walls before both seals were
   shot (`seal-1`, fail-soft), and the `screed-hull` shader was linked in play (28.1 ms first use).
3. **The roll-flap row (R-M4-96) fails under its tool's grading:** 12 of 36 films stand a panel, all of them the c
   moment (k 0.28, hips upside down). The b moment, where the flap stood before, is 0 of 12.

### Rows

| # | row | result at f3c0e2f2 | numbers |
|---|---|---|---|
| 1 | Tier 0 | **PASS 10/10** | build; name-lint 0 hits (1,706 files); licences; asset budgets 0 over; texture ledger 162 of 175 MB; shipped ledger first load 57.62 of 60 MB; import graph 0 broken; node-test 929 passed, 0 failed, 1 todo (174 files); boot 4.1 s, 0 errors; page name-lint 0 |
| 2a | jog-panel.mjs (Node) | **PASS** | head 1.6 cm2 at k40 (bar 10); a5aa95e1 0 cm2. All 8 variants at the head pass: jog 1.6, gust15 2.4, steady 1.12, sprint 6.72, walk 1.44, roll 0.8, crouch 0.96, stand1 0.96 |
| 2b | 4 kStarterJogBack films at the head | **PASS, 0 of 4 show the leg through** | every film looked at frames 100-281; at the stop (f240-281) the panel is solid in all 4. At 9603462b, all 4 showed a brown thigh patch through the panel at f261-264 |
| 3a | stow row, 3 runs, medians vs a5aa95e1 | **FAIL (rungs 1, 2)** | rung 1 -73.5 mm / 549 steps (a5aa95e1 -63.3 / 1,867): FAIL. Rung 2 -76.7 / 680 (-62.9 / 1,864): FAIL. Rung 3 -70.4 / 561 (-104.6 / 1,905): PASS. Rung 4 -30.5 / 97 (-39.7 / 1,764): PASS; C1 0 frames (median 1.4 mm), C3 1.4762 median |
| 3b | Node margins (10 pages) | **PASS** | rung 1: A100 0.0966 (need 0.09), A104 0.0388 (0.03), STOW 0.0755 (0.075). Rung 4: A100 0.095, A104 0.0489, STOW 0.0904 |
| 4 | roll-flap row (R-M4-96), 4 films each of 9 frames | **FAIL 12/36** (b 0/12) | side, quarter and back c (k 0.28) stand 4/4 each: right panel tip up 0.59-0.78, only 31-34 deg off her hips' own down. a and b: 0/24 (b tip up 0.12-0.31). At 9603462b the b moment stood 5 of 12 |
| 5 | first hour, chained, twice (R-M4-94) | **FAIL (1 of 2)** | run 1 lost to a guard kill (memory pressure level 2 killed every gate Chrome at 22:23 UTC), not counted; rerun. Run 2: 28/28, HR8 lowest hp 59, A-late-programs PASS, runner planned 1+5 walks, 0 stuck. Run 3: 21/28: leg 2 `seal-1` FAIL (the Screed cut wall-1..3; the left seal sealed, the right one not), leg 3 not run; A-late-programs FAIL (`r5-screed-hull` linked in play, 28.1 ms) |
| 5t | C5 hitch (R-M4-93) | **PENDING** | run 2: 17 over 50 ms, max 788.4 ms (783 ms outside the game), read at load 5.6-6.8; needs a quiet rerun (load < 3), not done |
| 6 | kept stack, 80 rows (official runner) | see below | |
| 7a | A100 (crouch leg inside), A101, A-stow, A104, 2 fresh pages per outfit (Starter, Veil) | **PASS 16/16** | 655 s of Chrome, 0 console errors |
| 7b | elbow-plane | **PASS 7/7** | default cases 7/7; the bow from stowed at 7 aim pitches 7/7 (8/8 with the level case) |

**Kept stack (80 rows, official runner): PASS 80/80.** Batch 1: 25 pass and A9-perf-budget PENDING by the runner (load 3.88: median 59.9 fps, p95 17.6 ms, scene GPU 13.05 ms, 137 draws), which passes under R-M4-93/95 (load under 5). Batch 2: 25 of 25. Batch 3: 21 of 21 action rows, plus 8 visual rows judged by eye: each shows its subject; no hand or arm is behind her head; in V4's second lens the draw hand is at the jaw, in front of the face and outside the wrap, with the elbow level. Scene GPU in A9 is 13.05 ms against 11.26 ms at fbf42629 (not graded; the build-out round's world work is between them).

### Looks (before 9603462b, after f3c0e2f2)

| frame | verdict | what changed |
|---|---|---|
| kStarterJogBack, the stop | **better** | the thigh no longer shows through the back panel (4 of 4 films before, 0 of 4 after) |
| F49 roll, side b | **better** | the tall dark flap standing up behind her hips is gone; the panel lies back over the quiver |
| F49 roll, side c | **different, not better** | before, the panel stuck out back; now a narrow dark panel points straight up along her upside-down hips |
| F49 roll, back c | **same** | a dark panel rises up and back over her in both |

The owner page is at `review/m4-w24/20261212T2326Z/index.html` (outside the repo).

## Milestone 4 build-out round 2 show-and-check (Dec 12 2026)

Measured at **fbf42629** (the head of `r5/m4` when this check started) in a clean detached worktree on port 5328. No code
was edited and nothing was committed; every session ended with 0 changed files in the head worktree. "Before" is
**4fc6f798**, the head before this round's lanes started. Its films are the earlier show-and-check runs at 4fc6f798
(`20261212T112423Z-...-bo-show-head1-partial`, `...113132Z-...-bo-show-head2-partial`, `...141436Z-...-fin23-frames-head-partial`)
and a new film at 5a17dbd0 for F06, F21, F23-tiller and F30 (`20261212T191314Z-5a17dbd0-bo2-show-before-partial`). 5a17dbd0
is 4fc6f798 plus one tools-only change, the port guard. F08 is from `20261212T130833Z-5a17dbd0-bo2-brea-before-5a17dbd0-partial`.
The after film is `20261212T190744Z-fbf42629-bo2-show-after-partial` (12 frames, 106 s of Chrome, 0 console errors).
Same frame ids and lenses, except F08: its lens moved 7 cm lower and to 42 deg (was 40) this round. The 2026-11-14
refilm is no longer on disk, so nothing is graded against it.

The machine was busy throughout: 1-minute load 2.5-10, 59-79 % memory free, pressure level 1, and up to 4 sessions
queued for slot1. Node test runs were capped at 3 processes.

### Wave 0 lines

| line | result | numbers at fbf42629 |
|---|---|---|
| Tier 0 | **FAIL** (8 of 10) | **Pass:** build, licences, asset budgets, texture ledger (162 of 175 MB), shipped ledger (first load 57.05 of 60 MB), import graph, boot (4.1 s, 0 errors), page name-lint. **name-lint FAIL:** 29 hits of two listed terms, 28 in `src/world/settlements/brazier.js` and 1 in `src/world/blockout/wall-rock.js`. **node-test FAIL:** 921 passed, 1 failed, 1 todo, 173 files. `tools/gates/systems/hour-three.test.mjs`, the fog-edge test, throws because `environment.js` `_applyFrame` reads `this.u.calDust.value`, and that uniform does not exist in Node. |
| Tier 0 first bad commits | bisected | **name-lint:** **f8ec1bc8** (settlements step 2, the Brazier fire; 0 hits in its parent, 27 at f8ec1bc8, 28 from b7399378 on) and **d8dc9d85** (Flank fix round step 5; 0 to 1). **node-test:** **091bb27c** (sky step 1, which adds the dust-film uniform); the test fails at 091bb27c and passes at its parent 23ba6d67. The earlier name-lint and subjects failures (94bdb14e, 7732b361) are fixed at the head (a8248848, ccc8a2dd). |
| Kept stack (official runner, 80 rows) | **PASS 79, A9 PENDING** | A, first 26: 25 pass. `A9-perf-budget` is PENDING: load was 8.98 at its turn; it read 59.9 fps, p95 17.8 ms, scene GPU 11.26 ms, 136 draws (133 at 4fc6f798). A, next 25: 25 of 25. B: 21 of 21 action rows, plus 8 visual rows judged by eye: each shows its subject; no hand or arm is behind her head; in V4's second lens the draw hand is at the jaw, in front of the face and outside the wrap, with the elbow at shoulder height. A9 alone was not run because the machine never got quiet. |
| First hour, chained, once | **PASS on beats; A-late-programs FAIL** | 28/28 (14/14, 8/8, 6/6), counts. Topple 36.6 s, 2 arrows. HR8 lowest hp 80. **C5 PASS:** 88,623 frames in 12.81 min, 2 over 33 ms, 0 over 50 ms, max 48.7 ms (leg 1 cross, of which 28.4 ms was outside the game). **A-late-programs FAIL:** in leg 2 one program, `screed-hull` (`r5-screed-hull`), is linked in play, with a first use of 13.1 ms. Legs 1 and 3: 0. Chrome time 1,929 s across three launches. |
| A-late-programs first bad commit | bisected | **8a24b8da** (instrument surfaces step 2: `lib/wear.js` puts the worn enamel, with its own program variant, on all six kinds, the Screed included). Leg 2 alone, with the head's `tools/gates/systems/` copied over so both commits used one tool: at 8a24b8da the Screed hull is linked in play (first use 12.9 ms); at its parent 22afe010, 0 are linked (PASS). These two runs do not count for the row (one leg, unchained, copied tools); they only place the commit. |

What got better on the wave 0 lines since 4fc6f798: the earlier Tier 0 failures are fixed, and C5 passes (it failed
at 4fc6f798 with 5 frames over 50 ms on a busier machine). What got worse: two new Tier 0 failures and one new late
shader.

### Looks (before 4fc6f798, after fbf42629)

| area | frame | verdict | what changed |
|---|---|---|---|
| Cloudline | F72-look | closer | the noon haze over Mistfold is gone; sea and huts read clearly |
| Cloudline | F69-look | same | a touch darker; trunks still one tan, one thickness, one lean; the blob bush remains |
| Flank and sea | F84 | much closer | pale wobbly water became a dark blue-green sea with fine ripples and wet black gravel; the surf is one straight white line |
| Flank and sea | F82-beauty | slightly closer | the stuck-on rock patches on the slope are gone; the rust band and bronze discs read; the new relief does not read from this lens; the disc centres glow like lamps |
| Sky | F02-beauty | closer | blue-violet zenith, separate clouds with gold rims; every cloud still one flat cream with no darker underside |
| Sky | F06 | **further** | the calima is one even orange from feet to sky; the dark near ground that gave depth is gone; the ground's swirl pattern shows more |
| Ground, rock, plants | F03 | closer | the hard yellow strip at the slope's foot is gone; the meadow is a darker, more even brown |
| Ground, rock, plants | F02-beauty | mixed | the violet stems now read as a lavender field in the foreground |
| Settlements | F22-beauty | closer | windows recessed in the walls, blue sky, varied houses; the new base band reads as a flat near-black stripe; the street is the same repeating swirl |
| Settlements | F30 | closer | sparks and a smoke column now show; the smoke is a solid dark pillar, not a plume |
| People | F21 | closer | a straw-hatted Trader in pinstripe, a Healer, a Sailor in grey-violet; faces still stare; the two pink panels on the Healer read as loose paper (also at 4fc6f798) |
| Brea's look | F08 | closer | dark violet gradient, a shadow under her boots, deeper violet sash with gold marks; the lens also moved |
| Instruments | F23-tiller | slightly closer | dark jointed legs and a fringe skirt; still a white barrel on stilts; the lamp and the grey plate under it read as a cartoon face |

Draws and triangles at fbf42629, from the film rather than GPU time: every filmed frame is under 350 draws. The most is
F84, with 180 draws and 2.03 M triangles (175 and 1.98 M at 4fc6f798). GPU time was not measured in this check.

The owner page is at `review/m4-bo2/20261212T192505Z/index.html` (outside the repo).

## Milestone 4 wave 23 final check (Dec 12 2026)

I measured at **4fc6f798**, which was the head of `r5/m4` when the check began, in a clean detached worktree. I edited no code and committed nothing. Every session ended with 0 changed files in `src/` and `public/`. During the check, `r5/m4` moved 41 commits past 4fc6f798 (to 77028c6a; 35 files changed under `src/`). Those commits are **not measured** here.

The other worktrees:

- **9603462b** (wave 22's head), **23a0b75d** (wave 20's head) and **a5aa95e1** (wave 0's exit), for the comparisons. Each got the head's `tools/gates/hero-sweep/` and `tools/gates/rung4/`, so every commit was read with one tool (R-M4-74). For its films, 9603462b kept its own `tools/frames/`, because the head's stagings import modules that do not exist at 9603462b. `src/` and `public/` were unchanged.
- 19 bisect worktrees between 9603462b and the head, with the same tools copied over.

All of these worktrees were removed through git afterwards.

Node runs used load under 8. Chrome sessions ran one at a time per slot, through the machine-wide slot protocol (memory 57-83 % free, pressure level 1). A9 alone ran at load 2.28. The kit-clearance cost probe ran at load 2.82-2.99.

### Is the head fit to merge?

**No.** Three things block it:

1. **Tier 0 fails 2 of 10 rows.**
   - `name-lint`: a listed private term appears 3 times in `src/world/weather/weather.test.mjs:13`. The first bad commit is **94bdb14e**; its parent 58adab71 is clean.
   - `node-test`: 908 pass, 2 fail.
     - `subjects.test.mjs`: the EF4 frames F02-beauty, F82-beauty, F22-beauty, F99-look and F72-nomist are listed but not declared. The first bad commit is **7732b361**; c2edeeac passes.
     - `impostors.test.mjs` (the view grid): this is the known flaky case. It draws a random view, and a view almost straight up breaks the frame basis, which happens on about 2.8 % of draws. It passed 3 of 3 when run alone. Neither `octa.js` nor the test has changed since e4e11a6f.
   - Boot: 3.6 s, 0 errors.
2. **First hour run 1 did not finish (13/28).**
   - On leg 1's "return" beat, the runner got stuck 9.4 m short of Matron Ansel. `walkTo` walks a straight line, and she was standing against a Saltrow house wall. Every later beat then had nothing to run on.
   - This runner stall has been seen before ("stuck 5.7 m short" in an earlier wave), and today another lane's 23a0b75d run got stuck at the climb.
   - Run 2: beats 28/28.
   - Run 3: see below.
3. **The `kStarterJogBack` back-panel hole is still there.**
   - `jog-panel.mjs`: 340.32 cm² at k264 (sum 3598.2) at the head and **identical at 9603462b**. a5aa95e1 reads 0. The bar is 10 cm².
   - Two films per commit at 9603462b and at the head both show the brown hole at f262-f264. So the head is the same as 9603462b and worse than a5aa95e1.
   - The fix b229cb7b was reverted in e0083e8d.

### Lines at 4fc6f798

- **Kept stack** (official runner, three sessions plus A9 alone): **80/80 PASS**.
  - A9 alone: 59.9 fps, p95 18 ms, 133 draws.
  - Scene GPU time: 13.9 ms, against 10.16 ms in wave 22.
  - The eight picture rows, judged by eye, all pass. No hand is behind the head. The V4 draw hand is at the jaw, in front of the face, outside the wrap. The elbow is back at shoulder height.
- **First hour.**
  - Run 1: 13/28 (the runner stall). Leg 1 had 0 frames over 50 ms; the worst was 34.1 ms.
  - Run 2: beats 28/28, HR8 lowest hp 64.
    - C5 reads FAIL: 12 frames over 33 ms (9.25 per 10 min) and 3 over 50 ms, each with a named cause. A-late-programs passes on every leg.
    - Run 2's legs ran at 1-minute load 4-7. That is over the timing rule's load of 3, so its frame times are not a valid timing reading.
  - Run 3 (run because run 1 failed): beats 28/28, HR8 lowest hp 55. C5 reads FAIL (15 over 33 ms, 10.23 per 10 min, 6 over 50 ms, max 75.3 ms, all named). Load during play was 2.6-5.6, so its frame times are not a valid timing reading either.
- **Hour two** (R-M4-73/86, once): beats 27/27 (leg 4 10/10, leg 5 6/6, leg 6 11/11); A-late-programs PASS every leg; 9 frames over 50 ms, 0 unnamed. Two of those frames were game-side spikes in `HeroStowKit.clearCloth`: 26.4 ms (leg 5) and 20.6 ms (leg 6). Load was 3.5-7, so these are not valid timing readings.
- **Leg 1 alone, 9 runs** (plus leg 1 of each first-hour run):
  - 0 topple failures in 11.
  - Vial misses: 1 in the nine runs alone (19 arrows). First-hour runs 1 and 2 each missed 1 of 3. The bar is at most 2, so no Fisher test (R-M4-88) was needed.
  - Alone run 2: HR8 lowest hp 19. Hp fell from the cross on. This is the balance-note class (R-M4-89); the other runs read 40-88.
- **Rung rows** (Node, `--three`, medians):
  - Stow row (median depth / median crossing steps):

    | rung | head | 9603462b | a5aa95e1 |
    |---|---|---|---|
    | 1 | -61.8 mm / 443 | -61.8 / 439 | -63.3 / 1867 |
    | 2 | -61.6 / 416 | -61.6 / 418 | -62.9 / 1864 |
    | 3 | -59.1 / 466 | (depth not kept) / 469 | -104.6 / 1905 |
    | 4 | **-30.5 / 95** | -37.0 / 106 | -39.7 / 1764 |

    All PASS, no worse than a5aa95e1.
  - Rung 4, fixed / jit1 / jit2:
    - C1: 0 frames on all three, 2.5 / 1.4 / 0.7 mm. PASS, with a 3 mm bar; 9603462b's median was 10.0 mm.
    - skirtHands: 61/186, 52/154, 49/159. PASS 3/3; 9603462b failed the fixed run.
    - C3: 1.4548 / 1.4762 / 1.5017. The median, 1.4762, is 0.0005 over 9603462b's 1.4757 and under a5aa95e1's 1.479. The jit2 run is over a5aa95e1's 1.4959 on that run.
    - The kite fails on jit1/jit2 at rungs 1 and 4, as before.
- **Page lines** (fresh pages, 0 console errors):
  - A101: 6/6.
  - A100 with crouch: 6/6. Lowest: Starter run 0.0393, Veil sprint 0.0398.
  - A-stow: 6/6.
  - A104: Starter 3/3; Veil 10/10, left forearm >= 0.119.
  - A102, A103, A105, A106, A107 (pan-1 and pan-4) and A16 (pan-1 and pan-4): PASS.
- **Node margins**: all pass their bars and margins.
  - Rung 1: A100 0.0894 (the same as 9603462b, still under the 0.09 margin), A104 0.0388, STOW 0.0778.
  - Rung 4: A100 0.097 (9603462b 0.1291), A104 0.0489, STOW 0.0904 (9603462b 0.0929).
  - Bisect, rung 4 A100 page 8: the first drop below 9603462b's worst is at **4a599629** (0.1254), then **ded6a1d4** (0.097). STOW page 0 drops 0.0929 -> 0.0904 at **4a599629**.
- **elbow-plane** (R-M4-90):
  - Lance: 7/7.
  - `--all`: 24/24.
  - Bow at 7 aims: 8/8 cases PASS; the closest hand is at -0.008 m.
  - At 9603462b with the same tool, the bow fails at aims 0, 0.10 and default (hand +0.020/+0.021 m).
- **Matron Ansel, 5 fresh face films**: the eyes read 5/5, with dark irises and a catch-light. The whites still read tan/brass, with a metallic sheen.
- **Kit-clearance cost** (`kitclear-walk.mjs`, head tool, alternating, load 2.82-2.99, with another lane's browser up):

  | commit | median ms | worst ms | steps over 5 ms |
  |---|---|---|---|
  | 23a0b75d | 1.74-1.79 | 5.06-5.41 | 1-2 |
  | **4fc6f798** | **1.52-1.59** | **4.72-4.97** | **0** |

  The head is better than 23a0b75d on every number. Neither meets wave 22's absolute bars (1.45 / 4.45 / 0), which were set with an older version of the tool on a quieter machine.
- **A9, paired at 9603462b and the head** (back to back, load 3.2-3.7, so each reads PENDING, not quiet): scene GPU 11.19 ms against 11.59 ms; both 133 draws, 59.9 fps, p95 18.0/18.1 ms. The single 13.9 ms reading was noise, not a regression.

### Looks, head against 9603462b

- `kStarterJogBack`: **same.** Both commits show the hole (above).
- `aDrawDownBack`: **better.** At 9603462b her drawing arm passes behind her bowed head; at the head, the head stands clear.
- `aDrawSide`, `aDrawBack`: same to slightly better.
- `gCrouchBack`, `kVeilWalkBack`, `kVeilCrouchBack`: same.
- Outfit 4 rolls (F48, F49 at pan-4): the same, except for one flap in F49-rollfoursideb.
  - A back-panel flap stands straight up in some films: 1 of 2 at the head and 0 of 2 at 9603462b.
  - One film per commit shows it at 9903e546, 9902daea, 3935568c, 97bed85c, eec527e3 and 4a599629, but not at 3229516a.
  - The cloth is not the same from run to run, so the first bad commit is not pinned. The likeliest is 9903e546, where the back panels start to give way to the legs.
- World frames (F02, F03, F82, F72, F23-dredge, F99, F20, F77): the director pass grades the salt pans cooler, greyer and less golden. This is intended, and the call is the owner's. The tree stand-ins in F72 and F99 are white blobs at **both** commits.

### Notes on how it ran

- The first-hour, hour-two and cost-probe chain ran on port **5302**. A port edit did not reach the running script.
- **Slot breach, 14:01:50-14:12:21 UTC.** The lane's first wrapper released slot2 twice: once from an exit trap and once explicitly. It removed a slot2 that the next holder had taken.
  - For those 10 minutes, four film sessions ran as a second gate Chrome while the memory guard had two-Chrome mode closed and believed it held slot2.
  - Shortly after, three face films and one frames film took slot2 just after the guard closed the mode.
  - Memory stayed 58-78 % free, pressure level 1.
  - Fixed in the wrapper: slot2 is released only if `owner.txt` carries the wrapper's own pid, there is no exit trap, and slot2 is taken only while the guard's last mode line reads "open".

## Milestone 4 build-out show-and-check (Dec 12 2026)

Measured at **4fc6f798** (the head of `r5/m4` when this check started) in a clean detached worktree on port 5318.
No code was edited and nothing was committed. Every session ended with 0 changed files in `src/` and `public/`.
"Before" is the film at **73bc08b3** (the head before the build-out lanes started; clean tree, run
`20261212T075619Z-73bc08b3-director-before-lanes-partial` and `...-director-before-kept-partial`). Same frame ids,
same lenses. The 2026-11-14 refilm is no longer on disk, so no frame here is graded against it.

The machine was busy all through (1-minute load 3-10; 51-84 % memory free; up to 15 sessions queued for slot1).

### Wave 0 lines

| line | result | numbers at 4fc6f798 |
|---|---|---|
| Tier 0 | **FAIL** (8 of 10) | build, licences, budgets, texture ledger 161.67 of 175 MB, shipped ledger (first load 56.17 of 60 MB), import graph, boot (4.0 s, 0 errors) and page name-lint PASS. **name-lint FAIL**: 3 hits of one listed term in `src/world/weather/weather.test.mjs` (a comment and two strings). **node-test FAIL**: 909 passed, 1 failed, 1 todo; `tools/frames/subjects.test.mjs` fails because F02-beauty, F82-beauty, F22-beauty, F99-look and F72-nomist declare no subjects. |
| Tier 0 first bad commits | bisected | name-lint: **94bdb14e** (area H fix round, step 1); its parent 49ac689d has 0 hits in that file. node-test: **7732b361** (director pass, step 2, then named FB01-FB03); its parent c2edeeac passes 9 of 9. |
| Kept stack (official runner, 80 rows) | **PASS 79, A9 PENDING** | A, first 26: 25 pass, `A9-perf-budget` PENDING (load 3.9 at its turn; 59.9 fps, p95 17.9 ms, scene GPU 11.54 ms, 133 draws). A, next 25: 25 of 25. B: 21 of 21 action rows, plus 8 visual rows judged by eye (each shows its subject; no hand or arm behind her head; in V4's second lens the draw hand is at the jaw, outside the wrap, elbow at shoulder height). A9 alone was not run: the box never got quiet (load 3-10, up to 15 sessions queued for slot1). |
| First hour, chained, once | **PASS on beats; hitch sub-line C5 FAIL** | 28/28 (14/14, 8/8, 6/6), counts. Topple 36.7 s, 0 vial arrows missed, lowest hp 70. 82,290 frames, 12 over 33 ms, **5 over 50 ms**, max 66.9 ms; all 5 in leg 1 (mise 67.9-71.4 s, cross 81.3 and 113.3 s), where the game's own frame code ran 48-71 ms; machine load 7-9 during leg 1. Leg 2: 0 over 50 (max 41.2 ms). Leg 3: 0 over 33 (max 18.7 ms). `A-late-programs` PASS on every leg. Not bisected (wave 22 read 0-1 over 50 on a quiet box); it needs one rerun on a quiet machine first. |

### Looks (before 73bc08b3, after 4fc6f798)

| area | frame | verdict | what changed |
|---|---|---|---|
| A, the Cloudline | F69 to F69-look (same lens) | much closer | grey box trunks and grey ball crowns became a laurel forest with moss, ferns and leaf litter; the crowns are lit flat from the front |
| A | F71 to F71-look | closer in shape, further in light | leafy crowns, but dark and blobby on red trunks; the sea went from warm to cold grey under a gold sky |
| A | F70 | now staged | refused at 73bc08b3 (7 of 39 trunks), passes at 4fc6f798 |
| A | F96 | same | litter less yellow; the frame colder and greyer |
| B, Mistfold and the Harp | F73-look | closer | the gantry is now a pillar, a curved neck and a comb of fine wires with mist under it; the lens still looks down into a flat green bowl |
| B | F72-look | same | the basket cable now shows |
| D, the Drowned Flank | F84 | much closer | grey boulders on a sand cone became a banded headland with an arch, a blowhole and spray; the near sea is a flat tiled blue |
| D | F85 | much closer | the grey terraces became a bench with sabinas, rocks, the pegged lines and tripods |
| D | F82, F83 | slightly closer | violet shade, each anchor head turned its own way with a stain below |
| E, the Dredge | F23-dredge | closer | white enamel drums with gunmetal bands and raked legs; draws 396 to 218; still reads small beside Brea |
| H, weather | F07 | same | top third of the sky a little darker and bluer (mean 74.7 to 70.1 of 255) |
| I, regions | F99 to F99-look (same lens) | closer | dense green canopy from the glide; a large flat white disc and a white ribbon in the sky remain |
| director grade | F02, F16, F25 | closer | sunlit salt no longer pink, shade cool violet |
| people (wave 0) | F77-face | same | |
| studio | F48 | same (backdrop changed) | the studio backdrop is now grey-violet, so studio frames before 27059d4e differ in background |

New frames with no before (first filmed in this build-out): F69-look, F71-look, F70-rays, F72-basketa, F84-gold,
F82-sea (lens existed), F86, F87, F88, F95, F97, F99-look, F02-beauty. F95 shows a large smooth white sheet on the
slope left of the Harp; F97 shows a flat blue-grey band across the whole frame. Area F (hour three) has no world lens.

Draws and triangles at 4fc6f798 (from the film, not GPU time): every filmed frame is under 350 draws and 6.5 M
triangles; the most is F23-dredge 218 draws, F70-rays 2.18 M triangles.

GPU time at 4fc6f798, back-to-back readback (`tools/perf/attrib.mjs`, 60 frames each; 1-minute load 6.5 at the start and 5.2 at the end, so these read high), bar 14 ms median:

| frame | median ms | p95 ms | verdict | the costliest part |
|---|---|---|---|---|
| F69-look | 16.0 | 16.7 | **FAIL** | alpha-tested leaves 7.2 (paired 7.8), against the forest's 4 ms share |
| F73-look | 14.2 | 14.9 | **FAIL** | opaque 5.6 |
| F84-gold | 12.8 | 13.0 | PASS | opaque 5.0 |
| F23-dredge | 11.9 | 12.2 | PASS | opaque 5.6 |
| F99-look | 11.2 | 11.7 | PASS | opaque 3.9 |
| F02 | 9.2 | 9.5 | PASS | opaque 3.3 |

## Milestone 4 wave 22 final check (Dec 12 2026)

Measured at **9603462b**, the head of `r5/m4`, in a clean detached worktree on port 5300. No code was edited and nothing was committed. Every session (120 of them, Node and Chrome) ended with 0 changed files in `src/` and `public/`, and the head worktree had 0 changed files.

The other worktrees:

- **a5aa95e1** (wave 0's exit), **0f8a7252** (wave 18's head), **c8e24242** (wave 21's head) and **23a0b75d** (wave 20's head), for the comparisons. The head's `tools/gates/rung4/`, `tools/gates/hero-sweep/`, `tools/frames/stagings/people.mjs` and `m4-roll.mjs` were copied over each, so every commit was read with one tool (R-M4-74). That left 48, 21, 6 and 11 changed tool files. `src/` and `public/` were unchanged.
- **5b11d70e, 9b134d58, fe338f93, 3e36b3d8, a11acae6, 2fbf19e2, 1c2b903c, fbe9f9f5, d837cd33, 00246560 and d7816159** (every commit since c8e24242 that changes `src/`, less the four that change only the people's GLBs), for the bisects, with the same tools copied over (0-5 changed tool files; `src/` and `public/` unchanged).

All of these worktrees were removed through git afterwards.

Node ran from 00:01 to 00:31 UTC (rungs, margins, the bisects). Then one session ran at a time, Chrome or the Node cost probe, from 00:31 to 05:32 UTC. Before each session:

- 1-minute load 1.14-2.99 (under 3; A9 alone and the cost probe under 2.5)
- 82-86 % memory free
- pressure level 1
- slot1 free (the memory guard held only slot2)

### Is the head fit to merge?

**No.** Four things block it:

1. **A look is worse than at a5aa95e1, 0f8a7252 and c8e24242.** In `kStarterJogBack` (the Starter jogging, seen from behind), her thigh shows through the back panel as a large brown hole at f259-f264. Filmed alone, with no rows before the clip, at all five commits: a5aa95e1 and 0f8a7252 show no hole; c8e24242 and 2fbf19e2 show only small dark specks; 1c2b903c and the head show the large hole. First bad commit **1c2b903c** (the back panel's stave on, FULL_MAX 2 -> 4).
2. **The kit check's cost still fails R-M4-82.** `kitclear-walk.mjs` (rung 2 sprint), three runs each, alternating, quiet machine:

   | commit | median ms | worst ms | steps over 5 ms |
   |---|---|---|---|
   | 23a0b75d | 1.447-1.458 | 4.40-4.43 | 0 |
   | c8e24242 | 2.551-2.604 | 5.17-5.28 | 2-5 |
   | **9603462b (head)** | **1.248-1.250** | **5.84-6.13** | **1-2** |
   | bar | <= 1.45 | <= 4.45 | 0 |

   The median passes and is better than 23a0b75d. The worst step (step 110) and the count of steps over 5 ms fail. Bisected (three runs each): 5b11d70e and fe338f93 read as 23a0b75d (worst 4.43-4.47, 0 over 5 ms); a11acae6, eight runs, reads as 23a0b75d in six (worst 4.43-4.51 at step 111, 0 over 5 ms) and spikes once each in two (5.83 at step 265, 8.71 at step 110), as fe338f93 did once in eight (6.73 at step 618); **2fbf19e2**, eight runs, reads 7.75-7.97 at step 110 in all eight (median 2.29-2.32, 1 step over 5 ms); 1c2b903c 6.37-13.15; d837cd33 6.17-6.42; 00246560 6.07-6.13. First bad commit **2fbf19e2**. 00246560 and 9603462b brought the median back but not the worst step.
3. **Lines worse than at c8e24242** (all still pass their bars, or fail no worse than a5aa95e1):
   - Node margin, rung 1 A100 (page 3): 0.097 -> **0.0894 m**, under its 0.09 margin (bar 0.06). First bad **1c2b903c** (2fbf19e2 0.097). a5aa95e1 reads 0.0348 there, under the bar.
   - Node margin, rung 1 STOW (page 7): 0.0869 -> 0.0778 m (margin 0.075, still margined), in two steps: **5b11d70e** (0.0823) and **1c2b903c** (0.0778).
   - Rung 4 stow median: -35.5 mm / 94 steps -> **-37.0 / 106**. Depth: 5b11d70e read -39.4, fe338f93 brought it to -28.4, and **1c2b903c** made it -37.0 again (2fbf19e2 -28.4 / 89); crossing count first bad **d837cd33** (fbe9f9f5 88). Both still no worse than a5aa95e1 (-39.7 / 1,764).
   - Rung 4 C3, jit2 run: 1.4826 -> 1.4973. First bad **fe338f93** (9b134d58 1.4826). a5aa95e1 reads 1.4959 on that run, so the head is 0.0014 over a5aa95e1 on one run of three; the median of three is lower than a5aa95e1's (1.4757 against 1.479).
4. **R-M4-84's leg-1 lines are not met by the letter.** Both read better than at c8e24242 (8 of 25 vial arrows missed; one topple failed, in a chained run, in 9 leg-1 runs).
   - Leg 1's vial misses: 2 of 20 arrows at the head against 0 of 18 at 23a0b75d (9 runs each, today), so R-M4-84's "no more vial misses than 23a0b75d" fails by the letter. Six more head runs with the shot trace on (`SLICE_SHOT_TRACE=1`) missed 1 of 13, so the head reads 3 of 33. c8e24242 read 8 of 25 in wave 21. Not bisected (23a0b75d's 0 of 18 leaves nothing to split on a 1-in-10 event). The traced miss (run 6): a 15.2 m shot at a Plumb still on patrol (the runner waited 9.1 s for it to stand still, then loosed anyway); a replay of that arrow from the moment it left the bow passes 1 cm from the glass, but the live arrow passed 8.4 cm above it at 0.41 s, with the glass moving only 1.3 cm. So the gap is between the replayed and the live flight, not the aim. Unexplained.
   - **Leg 1's topple, 1 failure in 15 head runs.** The 9 planned runs toppled 9 of 9, but traced run 2 died at the topple (lowest hp 5, felled by the Plumb at 66.1 s; the beat then passed on the second try). Both vial arrows in that run hit. Cause: she was hurt to 41 hp at the cross, drank the whole gourd there (60 -> 1), and came to the fight at 80 hp with an empty gourd. The same empty-gourd start was seen at 4188c31c (wave 9, fell to 6 hp) and 03e16db7; in 169 leg-1 runs since wave 4 this is the first death at the topple. Not bisected.

What now passes that failed at c8e24242: **the first hour, 3 of 3 chained runs** (R-M4-84); **the topple in the 9 planned leg-1 runs** (14 of 15 with the traced runs); **the stow row on all four rungs** (R-M4-77/82, depth AND crossings no worse than a5aa95e1); **rung 4 C1** is 10.0 mm median (a5aa95e1 18.4; c8e24242 18.1), with 0 frames on the fixed run.

| line | result | numbers at 9603462b |
|---|---|---|
| Tier 0 | **PASS** | 10 of 10. node-test 830 passed, 0 failed, 1 todo (159 files). Boot 3.7 s, 0 errors. First load 55.85 of 60 MB. Texture memory 161.67 of 175 MB. |
| Kept stack (official runner, 80 rows) | **PASS** | 80 of 80. A, first 26: 25 pass, A9 pending (load 4.58 at its turn). A, next 25: 25 of 25. B: 21 of 21 action rows, plus 8 visual rows judged by eye (each shows its subject; no hand or arm behind her head; in V4 the draw hand is at the jaw, outside the wrap, elbow at shoulder height). A9 alone (R-M4-51; load 2.33): PASS, 59.9 fps median, p95 17.7 ms, scene GPU 10.16 ms, 133 draws. |
| First hour, run 1, chained | **PASS** | 28/28, counts. 84,388 frames, worst 41.6 ms, 2 over 33, 0 over 50. Topple 8.3 s, 2 vial arrows, 0 missed. Lowest hp 44. `A-late-programs` PASS. 828 s. |
| First hour, run 2, chained | **PASS** (beats) | 28/28, counts. 98,817 frames, worst **50.8 ms**, 2 over 33, **1 over 50** (the hitch sub-line C5 fails in this run). Topple 40.3 s, 0 missed. Lowest hp 47. `A-late-programs` PASS. 948 s. |
| First hour, run 3, chained | **PASS** | 28/28, counts. 83,183 frames, worst 33.9 ms, 2 over 33, 0 over 50. Topple 29.6 s, 0 missed. Lowest hp 53. `A-late-programs` PASS. 823 s. |
| Leg 1 alone, 9 runs (R-M4-84) | **topple PASS in the 9; vial misses FAIL by the letter** | 14/14 beats in all 9. Topple 9 of 9, 14.2-40.9 s. Vial arrows 20, missed 2 (runs 3 and 5, one each). 23a0b75d, 9 runs right after (same machine, same tool): 14/14, topple 9 of 9 (10.7-26.7 s), 0 of 18 missed. 0 frames over 50 ms in all 18 runs. |
| Leg 1 alone, 6 more with the shot trace | **topple FAIL 1 of 6** | 14/14 beats in all 6 (run 2 after one death). Topple 5 of 6 (13.7-53.3 s; run 2 died at 66.1 s, see above). Vial arrows 13, missed 1 (run 6). |
| Hour two, chained | **PASS** | 27/27 (10/10, 6/6, 11/11), counts. Leg 4: 31,321 frames, worst 33.7 ms, 1 over 33, **0 over 50**. Leg 5: 21,632 frames, worst 25.4, 0 over 33. Leg 6: 68,290 frames, worst 33.4 ms, 1 over 33, **0 over 50**. `A-late-programs` PASS. 1,125 s. 23a0b75d: leg 4 0 over 33, leg 6 1. c8e24242: leg 4 1, leg 6 3. |
| A101, 5 fresh pages per outfit | **PASS** | 10 of 10. Right palm at most 0.024 m, left palm at most 0.0249 m. 0 console errors. |
| A100 (with its crouch leg), 5 fresh pages per outfit | **PASS** | 10 of 10 (bar 0.035). Starter: lance to bow crouch >= 0.0397, run >= 0.0392, sprint >= 0.0405; quiver >= 0.0506; tails >= 0.1362. Veil: crouch >= 0.0399, run >= 0.0398, sprint >= 0.0398; quiver >= 0.081; tails >= 0.1417; middle to her upper back at most 0.311 m (dodge). |
| A104, Starter, 5 fresh pages | **PASS** | 5 of 5. Left forearm to spine >= 0.122 m, right >= 0.137. Holster hair >= 0.036 m. |
| A104, Veil, 15 fresh pages | **PASS** | 15 of 15 (`a104-left-probe.mjs`). Left forearm >= 0.118 m (per page 0.118-0.127), right >= 0.133. The probe's every two-handed frame: lowest 0.1181 m. |
| A-stow-clearance, 5 fresh pages per outfit | **PASS** | 10 of 10 (bar 0.05). Starter: sprint 0.077-0.085, crouch walk 0.084-0.087, dodge 0.121-0.160, crouch 0.293-0.337. Veil: sprint 0.109-0.153, crouch walk 0.090-0.112, dodge 0.123-0.142, crouch 0.436-0.449. |
| Other weapon rows, one page per outfit | **PASS** | Starter 6 of 6 and Veil 6 of 6 (A102, A103, A105, A106, A16, A107). 0 console errors in all 8 page-line sessions. |
| Node margins (R-M4-81) | **PASS the bars; one margin lost** | `margins.mjs`, one row a process, pages 0-9. Rung 1: A100 **0.0894** (page 3; bar 0.06, margin 0.09), A104 0.0388 (page 5), STOW 0.0778 (page 7; bar 0.05, margin 0.075). Rung 4: 0.1291 / 0.0489 / 0.0929. c8e24242: rung 1 0.097 / 0.0346 / 0.0798; rung 4 0.1224 / 0.0415 / 0.0929. |
| Ansel's eyes, 10 fresh face films | **PASS** | 10 of 10 F20-face films show both irises dark with a small catch-light. |
| Kit check cost (R-M4-82) | **FAIL** | See above. |
| Rung rows | **PASS for the merge rules; bars still fail** | Below. |

Stow row (R-M4-77/82), three runs, median worst depth / median crossing steps, one tool:

| rung | 9603462b | c8e24242 | a5aa95e1 |
|---|---|---|---|
| 1 | -61.8 mm / 439 | -73.0 / 929 | -63.3 / 1,867 |
| 2 | -61.6 / 418 | -87.8 / 885 | -62.9 / 1,864 |
| 3 | -59.1 / 469 | -73.0 / 946 | -104.6 / 1,905 |
| 4 | -37.0 / 106 | -35.5 / 94 | -39.7 / 1,764 |

- Every rung is no deeper and has fewer crossing steps than a5aa95e1.
- The deepest single runs are deeper than a5aa95e1's: rung 1 fixed -141.7 mm and rung 3 fixed -134.8 mm, both the quiver in the roll (steps 20-21). a5aa95e1's deepest single runs: rung 1 -104.9 (quiver, roll), rung 3 -121.5 (lance, roll). The medians are the rule (R-M4-77); these are reported, not graded.

Rung 4 rows, three runs (fixed / jit1 / jit2):

| row | 9603462b | c8e24242 | a5aa95e1 |
|---|---|---|---|
| C1 (every step) | 0 frames 2.5 mm / 2 frames 10.0 / 2 frames 10.2, median 10.0 | 3 frames 17.3 / 18.1 / 19.8, median 18.1 | 9 frames 18.4 / 5 frames 18.2 / 6 frames 18.7, median 18.4 |
| skirtHands (skirt / Starter) | 157/149 FAIL, 170/173, 167/176 | 157/149 FAIL, 170/173, 167/177 | 158/153 FAIL, 167/172, 166/168 |
| C2 mean | 0.0199 / 0.0143 / 0.0149 PASS | the same | 0.0713 FAIL / 0.0468 / 0.0480 |
| C3 max | 1.4548 / 1.4757 FAIL / 1.4973 FAIL | 1.4548 / 1.4789 F / 1.4826 F | 1.4548 / 1.479 F / 1.4959 F |
| kite | PASS / FAIL / FAIL | the same | the same |
| shaft at her calves (least, new read) | -28.3 / 2.3 / 9.7 mm | -49.1 / -39.6 / -35.4 | -41.3 / -18.9 / -53.6 |

- C1 is no deeper than a5aa95e1 (R-M4-78/83); it still fails the 3 mm bar on the jittered runs. The C1 drop came at fbe9f9f5 (the coat's side panels give way to her legs).
- head, draw, hair, bars and C1panels pass on all three runs. Rung 1's kite row fails on the two jittered runs at the head, c8e24242 and a5aa95e1, as before.

The elbow-plane probe (`elbow-plane.mjs`, Node, read only; not a wave 0 line) fails 4 of 7 lance-draw cases at the head (jog, sprint, crouch, swap at a jog: the left elbow 0.35-0.38 m behind the head's frontal plane in the first steps of the draw; the right elbow's pole turns 26.7-74.5 deg in one step). c8e24242 reads the same numbers. a5aa95e1 fails 5 of 7.

### Looks

The head, c8e24242, 0f8a7252 and a5aa95e1 were filmed with the head's tool, the same cameras and outfits, and no rows before each clip (R-M4-67): gStandSide, gStandBack, gSprintBack, gWalkBack, kStarterJogBack, kVeilWalkBack, kVeilCrouchBack, hDrawAnchorSide, hClickJogBack. kStarterJogBack was then filmed alone at a5aa95e1, c8e24242, 2fbf19e2, 1c2b903c and the head.

- **kStarterJogBack: worse** than all three (above). First bad 1c2b903c.
- **gSprintBack: the same as c8e24242; better than 0f8a7252 and a5aa95e1** (they show two lances at the end of the stow, f120-f134; the head and c8e24242 show one).
- **gStandSide, gStandBack, gWalkBack: the same** at all four. No hand is behind her head.
- **kVeilWalkBack, kVeilCrouchBack: the same.** The new quiver strap shows at most as a short dark stub at the quiver's band, mostly behind her forearm; the quiver still looks as if it hangs a hand off her hip.
- **hDrawAnchorSide, hClickJogBack: the same.** The draw hand is at the jaw outside the wrap.
- **Cloth (F48, F49 roll frames, `--wear pan-4`), against wave 21's c8e24242 film: the same to slightly better.** The side panels lie a little closer to her legs in the roll (rollfoursided, rollfoursidef); in rollfoursidee one still stands out as a flat board.
- **People (F20, F77 and Brea at their lenses), against wave 21's c8e24242 films: better.** Elder Tavo's and Guild Matron Ansel's skin is one even colour, closer in hue to Brea's, with no olive patches; both are still lighter and redder than Brea. Ansel's orchil band shows as clean piping on her vest, not torn scraps. Tavo's flat beard strips and Ansel's cheek smear are unchanged.
- **Lane pairs**:
  - Kit lane, kStarterJogBack and kVeilWalkBack (c8e24242 against 1c2b903c): worse (the jog hole, above) and the same.
  - Grab lane, gStandBack (c8e24242, 3e36b3d8, 00246560, d7816159): the same.
  - Cloth lane, F49 roll (1c2b903c against d837cd33): slightly better (side panels closer in sided and sidef; still a board in sidee).
  - People lane (c8e24242 against 62c8b9ae): better.

### Bisects (one tool each)

| line | c8e24242 | first bad | its parent |
|---|---|---|---|
| kStarterJogBack back-panel hole (film) | small specks | **1c2b903c**: large hole | 2fbf19e2: small specks |
| kit check worst step | 5.17-5.28 ms | **2fbf19e2**: 7.75-7.97 (8 of 8 runs) | a11acae6: 4.43-4.51 in 6 of 8 runs |
| rung 1 A100 margin (page 3) | 0.097 | **1c2b903c**: 0.0894 | 2fbf19e2: 0.097 |
| rung 1 STOW margin (page 7) | 0.0869 | **5b11d70e**: 0.0823, then **1c2b903c**: 0.0778 | c8e24242 / 2fbf19e2: 0.0869 / 0.0823 |
| rung 4 stow median depth | -35.5 mm | 5b11d70e: -39.4 (fe338f93 back to -28.4), then **1c2b903c**: -37.0 | 2fbf19e2: -28.4 |
| rung 4 stow median crossings | 94 | **d837cd33**: 106 | fbe9f9f5: 88 |
| rung 4 C3 jit2 | 1.4826 | **fe338f93**: 1.4971 | 9b134d58: 1.4826 |

## Milestone 4 wave 21 final check (Dec 11 2026)

Measured at **c8e24242**, the head of `r5/m4`, in a clean detached worktree on port 5300. No code was edited and nothing was committed. Every Chrome session ended with 0 changed files in `src/` and `public/`, and the head worktree had 0 changed files.

The other worktrees:

- **a5aa95e1** (wave 0's exit), **0f8a7252** (wave 18's head) and **23a0b75d** (wave 20's head), for the comparisons. The head's `tools/gates/rung4/`, `tools/gates/hero-sweep/`, `tools/frames/stagings/people.mjs` and `m4-roll.mjs` were copied over each, so every commit was read with one tool (R-M4-74). That left 46, 19 and 8 changed tool files. `src/` and `public/` were unchanged.
- **06119f2f, 752ff461, 467a097d, f99d2c66 and 2e2b83d3**, for the bisects, with the same tools copied over (2-5 changed tool files each; `src/` and `public/` unchanged).

All of these worktrees were removed through git afterwards.

Node ran from 14:51 to 15:27 UTC (rungs, margins and the stow bisect). Then one Chrome session ran at a time, from 15:28 to 20:51 UTC, 83 sessions. The Node cost probe ran between Chrome sessions on a quiet machine. Before each session:

- 1-minute load 1.35-2.98 (under 3; A9 alone and the cost probe under 2.5)
- 75-83 % memory free
- pressure level 1
- slot1 free (the memory guard held only slot2)

### Is the head fit to merge?

**No.** Three things block it:

1. **The stow row (R-M4-77) is deeper than at a5aa95e1 on rungs 1 and 2**, read three times with one tool:

   | rung | c8e24242 | 23a0b75d | 0f8a7252 | a5aa95e1 |
   |---|---|---|---|---|
   | 1 | -73.0 mm / 929 steps | -72.9 / 1,066 | -113.4 / 3,249 | -63.3 / 1,867 |
   | 2 | -87.8 / 885 | -80.4 / 1,174 | -115.5 / 3,185 | -62.9 / 1,864 |
   | 3 | -73.0 / 946 | -78.0 / 1,162 | -93.6 / 3,209 | -104.6 / 1,905 |
   | 4 | -35.5 / 94 | -41.8 / 91 | -45.3 / 1,785 | -39.7 / 1,764 |

   (median worst depth / median crossing steps.) Rungs 3 and 4 pass R-M4-77. Rungs 1 and 2 fail on depth (their crossing counts are about half of a5aa95e1's).

2. **The first hour failed once in three chained runs.** Run 1 stopped at the topple (11/28: "plumb vial: not done in 110 s (3 arrows)"). Runs 2 and 3 played 28/28. The cause is not found, but it is not a one-off: at the head the bow misses the Plumb's glass far more often than before (see "The topple" below).

3. **Two lines are worse than at 23a0b75d**, both from this wave's kit commits:
   - Rung 2's stow median: -80.4 -> -87.8 mm. First bad commit **752ff461** (06119f2f reads -80.4 / 1,174; 752ff461 reads -87.8 / 885, as the head). Rung 1's median moved -72.9 -> -73.0 mm at the same commit.
   - The kit check's cost. `kitclear-walk.mjs` (Node, leg 4's sprint, rung 2), three runs each, alternating, quiet machine: 23a0b75d median 1.45 ms, worst 4.41-4.43, 0 steps over 5 ms; 06119f2f the same (1.44-1.46, 4.40-4.45, 0); **752ff461** median 2.55-2.61, worst 5.17-5.32, 2-6 steps over 5 ms; head 2.56-2.61, 5.15-5.31, 4-6. First bad commit 752ff461. On the page, hour two's slow frames grew with it (below).

R-M4-79, R-M4-80 and R-M4-81 are met (below).

| line | result | numbers at c8e24242 |
|---|---|---|
| Tier 0 | **PASS** | 10 of 10. node-test 830 passed, 0 failed, 1 todo (159 files). Boot 3.7 s, 0 errors. First load 55.85 of 60 MB. Texture memory 161.67 of 175 MB. |
| Kept stack (official runner, 80 rows) | **PASS** | 80 of 80. A, first 26: 25 pass, A9 pending (load 4.48 at its turn). A, next 25: 25 of 25. B: 21 of 21 action rows, plus 8 visual rows judged by eye (each shows its subject; no hand or arm behind her head; in V4 the draw hand is at the jaw, outside the wrap, elbow at shoulder height). A9 alone (R-M4-51; load 2.62): PASS, 59.9 fps median, p95 18.0 ms, scene GPU 11.07 ms, 133 draws. |
| First hour, run 1, chained | **FAIL** | 11/28. Leg 1 stopped at `topple`: 3 vial arrows in 110 s, 1 hit. 42,146 frames, worst 34 ms, 1 over 33, 0 over 50. `A-late-programs` PASS. |
| First hour, run 2, chained | **PASS** | 28/28, counts. 78,838 frames, worst 41.4 ms, 1 over 33, 0 over 50. Lowest hp 80. `A-late-programs` PASS. 780 s. |
| First hour, run 3, chained | **PASS** | 28/28, counts. 81,657 frames, worst 41.6 ms, 1 over 33, 0 over 50. Lowest hp 53 (at the topple: 4 vial arrows, 2 missed). `A-late-programs` PASS. 801 s. |
| Hour two, chained | **PASS** | 27/27 (10/10, 6/6, 11/11), counts. Leg 4: 31,277 frames, worst 33.4 ms (`HeroStowKit.clearCloth` 19.8 ms of it), 1 over 33, **0 over 50**. Leg 5: 21,686 frames, worst 25.0, 0 over 33. Leg 6: 67,926 frames, worst 42.5 ms, 3 over 33 (clearCloth 13.0-14.9 ms in two of them), 0 over 50. `A-late-programs` PASS. 1,126 s. At 23a0b75d: leg 4 worst 25.0, 0 over 33; leg 6 worst 33.4, 1 over 33. |
| A101, 5 fresh pages per outfit | **PASS** | 10 of 10. Tip 0.48-0.50 m. Click to first swing 0.387-0.416 s. Right palm at most 0.024 m, left at most 0.025 / 0.0247 m. 0 console errors. |
| A100 (with its crouch leg), 5 fresh pages per outfit | **PASS** | 10 of 10 (bar 0.035). Starter: lance to bow crouch >= 0.0415, run >= 0.0392, sprint >= 0.0395; lance to quiver >= 0.0515; tails >= 0.122. Veil: crouch >= 0.0404, run >= 0.0393, sprint >= 0.0391; quiver >= 0.0815; tails >= 0.1107; middle to her upper back at most 0.282 m (graded legs). |
| A104, Starter, 5 fresh pages | **PASS** | 5 of 5. Left forearm to spine >= 0.122 m, right >= 0.133. |
| A104, Veil, 30 fresh pages (R-M4-79) | **PASS** | 30 of 30 (`a104-left-probe.mjs`). Graded left forearm >= 0.118 m (per page 0.118-0.127), right >= 0.126. The probe's every two-handed frame: lowest 0.1167 m. Every reading >= 0.11. |
| A-stow-clearance, 5 fresh pages per outfit | **PASS** | 10 of 10 (bar 0.05). Starter: sprint 0.074-0.091, crouch walk 0.082-0.087, dodge 0.090-0.120, crouch 0.203-0.321. Veil: sprint 0.096-0.135, crouch walk 0.098-0.125, dodge 0.107-0.132, crouch 0.334-0.444. |
| Other weapon rows, one page per outfit | **PASS** | Starter 6 of 6 and Veil 6 of 6 (A102, A103, A105, A106, A16, A107). 0 console errors in all 9 page-line sessions. |
| Node margins (R-M4-81) | **PASS** | `margins.mjs`, one row a process, pages 0-9. Rung 1: A100 0.097, A104 0.0346, STOW **0.0798** (page 6, Starter dodge; bar 0.05, margin 0.075). Rung 4: 0.1224 / 0.0415 / 0.0929. 23a0b75d, same way: rung 1 0.0951 / 0.0338 / 0.039; rung 4 0.1224 / 0.0442 / 0.0929. |
| Ansel's eyes, 20 fresh face films (R-M4-80) | **PASS** | 20 of 20 F20-face films at the head show both irises dark with a small catch-light; no milky eye. |
| Rung rows | **FAIL** | Stow above. Rung 4 below. |

Rung 4 rows, three runs (fixed / jit1 / jit2):

| row | c8e24242 | 23a0b75d | a5aa95e1 |
|---|---|---|---|
| C1 (every step) | 3 frames 17.3 / 18.1 / 19.8 mm, median 18.1 | 17.0 / 18.1 / 19.8, median 18.1 | 9 frames 18.4 / 5 frames 18.2 / 6 frames 18.7, median 18.4 |
| skirtHands (skirt / Starter) | 157/149 FAIL, 170/173, 167/177 | 157/149 FAIL, 170/173, 167/176 | 158/153 FAIL, 167/172, 166/168 |
| C2 mean | 0.0199 / 0.0143 / 0.0149 PASS | the same | 0.0713 FAIL / 0.0468 / 0.0480 |
| C3 max | 1.4548 / 1.4789 FAIL / 1.4826 FAIL | 1.4548 / 1.4843 F / 1.4978 F | 1.4548 / 1.479 F / 1.4959 F |
| kite | PASS / FAIL / FAIL | the same | the same |

- C1 is no deeper than a5aa95e1 (R-M4-78), but still fails the 3 mm bar. The fixed run went 17.0 -> 17.3 mm at **467a097d** (752ff461 reads 17.0; 467a097d 17.3).
- Rung 4's median crossing count went 85 (752ff461) -> 94 at 467a097d (23a0b75d 91). Its median depth went -41.8 -> -35.5 mm at the same commit.
- head, draw, hair, bars and C1panels pass on all three runs at the head, as at 23a0b75d.
- Rung 1's kite row fails on the two jittered runs at every commit read (head, 23a0b75d, 0f8a7252, a5aa95e1). Rungs 2-3 kite pass.

Node margin bisect: rung 4 A104 went 0.0442 -> 0.0415 m (page 4, the wrap's sash strand 06 at the holster) at **c8e24242**; 2e2b83d3 reads 0.0442. Rung 1 page 7 went 0.0437 -> 0.035 at the same commit. Both still pass the 0.03 margin.

### The topple

The first hour's leg 1 ends its fight when two arrows hit the Plumb's glass vial. Counting the arrows loosed at the vial in every first-hour leg 1 since wave 9 (27 runs before this wave): 23 had no miss and 4 had one. At the head, in 6 runs (the three chained runs and three leg-1-alone runs): misses 2 (the failed run), 0, 2, 0, 3, 0. At 23a0b75d, 3 leg-1-alone runs today, alternating with the head: 0, 0, 0 (topple 12.0-32.5 s; head 17.5-145.8 s).

More leg-1-alone runs, alternating, on a quiet machine:

| commit | runs | topple failed | runs with a miss | vial arrows missed |
|---|---|---|---|---|
| 23a0b75d | 3 | 0 | 0 | 0 of 6 |
| f99d2c66 | 9 | 0 | 2 | 2 of 20 |
| 2e2b83d3 | 9 | 1 (122.5 s: 2 arrows, 1 hit; then no clear shot found, 42 of the scan's points blocked) | 4 | 4 of 21 |
| c8e24242 | 9 (3 chained + 6 alone) | 1 | 4 | 8 of 25 |

Both failed topples came at 2e2b83d3 or later (2 of 18 runs); none in 39 runs before it (27 from waves 9-20 and 12 today). That is suggestive, not proven (Fisher exact, one-sided, p about 0.09). Misses already rise at f99d2c66. **Not bisected to one commit.** 2e2b83d3 is the first commit where the topple failed. It changed `src/entities/playerAnimator.js` (the gait's trunk eased back over 0.25 s at a stance's end), `src/hero/index.js` and `meleeLayer.js`'s stow hand-off.

### Looks

The four commits were filmed today with the head's tool, the same cameras and outfits, and no rows before each clip (R-M4-67): gStandSide, gSprintBack, gWalkBack, kVeilWalkBack, kVeilCrouchBack, hDrawAnchorSide, hClickJogBack (sim time).

- **gSprintBack: better.** At the end of the stow two lances show on her back at a5aa95e1 (f128-136), 0f8a7252 (f120-128) and 23a0b75d (f128-136). The head shows one throughout.
- **gStandSide: the same.** After the stow the wrap's tails stand out sideways at 0f8a7252, 23a0b75d and the head alike (f130-145).
- **gWalkBack: the same.** The Starter's back panel lies along the stowed lance from about f200 at all four commits.
- **kVeilWalkBack and kVeilCrouchBack: the same** at all four. The quiver hangs clear of the Veil's coat at her right hip with no strap in view at all four.
- **hDrawAnchorSide and hClickJogBack: the same.** The draw hand is at the jaw outside the wrap; no hand is behind her head.
- **Cloth (F48-back, F48-side, F49 roll frames, worn with `--wear pan-4`): the same** as the w20 films of a5aa95e1, 0f8a7252 and 23a0b75d.
- **People**: Ansel's face is better than at all three (the lips a dusky rose with shape instead of a flat shiny orange band; less waxy; no milky eye). Tavo's moustache is better (hair-like, darker, of a piece with the beard, where the older films show a pale smooth roll).
- **Lane pairs**: the kit lane's kStarterJogBack and kVeilWalkBack (23a0b75d against 467a097d): the same. The grab lane's gStandBack (23a0b75d's code at 7b959960 against f99d2c66 and the head): better (the bow no longer vanishes at f172; it still jumps from pale to red that frame). gSprintBack (the same three): better (one lance).

A first-hour run's frames before its stop are in the run (the stop frame: she stands facing a house wall in Saltrow after the Plumb walked off).

## Milestone 4 wave 20 final check (Dec 11 2026)

Measured at **23a0b75d**, the head of `r5/m4`, in a clean detached worktree on port 5300. Every session started and ended with 0 changed files. No code was edited and nothing was committed.

The other worktrees:

- **a5aa95e1** (wave 0's exit), **0f8a7252** (wave 18's head) and **031e7bc1** (wave 19's head), for the comparisons. The head's `tools/gates/rung4/`, `tools/gates/hero-sweep/`, `tools/frames/stagings/people.mjs` and `m4-roll.mjs` were copied over each, so every commit was read with one tool (R-M4-74). That left 41, 13 and 8 changed tool files. `src/` and `public/` were unchanged.
- Short-lived worktrees for the stow scan, the walk-from-behind film scan and the people re-films. These were clean.

All of these worktrees were removed through git afterwards.

Node ran from 07:33 to 07:47 UTC. The stow scan ran to about 07:56. Then one Chrome session ran at a time, from 07:57 to 10:43 UTC. Before each session the machine was quiet:

- 1-minute load under 3 (A9 alone: under 2.5)
- 71-77 % memory free
- pressure level 1
- slot1 free (the memory guard held only slot2)

### Is the head fit to merge?

**No.** The stow row (R-M4-74) is deeper than at a5aa95e1 on rungs 2, 3 and 4, with one tool:

| rung | 23a0b75d | a5aa95e1 |
|---|---|---|
| 2 | -77.9 mm | -54.8 mm |
| 3 | -78.0 mm | -50.9 mm |
| 4 | -41.8 mm | -39.7 mm |

The deepening on rungs 2 and 3 came in during this wave. At 031e7bc1 they read -66.5 and -66.9 mm. Bisected over every commit between 031e7bc1 and the head that changes `src/`, the first bad commit is **9f04c438** (`kitClear.js`, the check's cheaper looks). 68b2a622 still reads -66.5 / -66.9 mm. From 9f04c438 to the head, every commit reads -77.9 / -78.0 mm. Rung 4 already read -41.9 mm at 031e7bc1.

The head is shallower than 0f8a7252 on every rung (one tool), so no line is worse than the wave 18 floor (R-M4-76).

Three lines need a ruling:

- **Rung 4 C1.** With the head's every-step read, C1 fails at 3 frames, 17.0 mm (roll). a5aa95e1 reads 9 frames, 18.4 mm, so under R-M4-75 the head is no deeper. With the old every-fourth-step read (`R4C1STEP=4`), the head reads 1 frame, 9.5 mm, against 2 frames, 4.8 mm at a5aa95e1.
- **A104 on the Veil failed 1 of 15 fresh pages.** On that page, at the light-1 windup, the left forearm came within 0.100 m of the spine on a two-handed frame (bar 0.10). The other 14 Veil pages read 0.165-0.186 m. 0f8a7252 passed 10 of 10 (0.166-0.173 m). The fail did not return in 10 further pages, so it was not bisected.
- **Guild Matron Ansel's left eye** rendered once as a white ball with no iris (F20-face, the first people film at the head). Three more films at the head, two of them with the same 8 frames in the same order, show both eyes normal. So does c1d13fe2, filmed twice. Her face in 27 earlier films since wave 18 shows no such eye. Not bisected.

Everything else passes or fails no worse than at a5aa95e1:

- Tier 0
- the kept stack, 80/80
- the first hour, twice
- hour two, with 0 frames over 50 ms in every leg (R-M4-73)
- A101, A100, A-stow-clearance and the other weapon rows
- rung 4 skirtHands, which fails as at a5aa95e1
- rung 4 C2, which passes for the first time

No filmed look is worse than at a5aa95e1 or 0f8a7252 in a way that repeats.

| line | result | numbers at 23a0b75d |
|---|---|---|
| Tier 0 | **PASS** | 10 of 10 checks. node-test: 830 passed, 0 failed, 1 todo (159 files). Boot 3.7 s, 0 errors. First load 55.84 of 60 MB. Texture memory 161.67 of 175 MB. |
| Kept stack (official runner, 80 rows) | **PASS** | 80 of 80. B: 21 of 21 action rows, plus 8 visual rows judged by eye. Each visual row shows its subject, no hand or arm is behind her head, and the draw hand is at the cheek outside the wrap. A, first half: 26 of 26, including `A9-perf-budget` (59.9 fps, scene GPU 13.65 ms, 133 draws). A, second half: 25 of 25. A9 alone (R-M4-51; load 2.25): PASS, 59.9 fps median, p95 17.9 ms, scene GPU 12.97 ms, 133 draws. |
| First hour, run 1, chained | **PASS** | 28/28 (14/14, 8/8, 6/6), "counts for the row". 75,923 frames: worst 41.7 ms, 1 over 33 ms, 0 over 50 ms. Lowest hp 80. `A-late-programs` PASS in every leg. 756 s of Chrome. |
| First hour, run 2, chained | **PASS** | 28/28, counts. 94,394 frames: worst 41.6 ms, 1 over 33 ms, 0 over 50 ms. Lowest hp 75. `A-late-programs` PASS. 908 s. |
| Hour two, chained | **PASS** | 27/27 (10/10, 6/6, 11/11), counts. Leg 4: 31,266 frames, worst 25.0 ms, 0 over 33, **0 over 50**. Leg 5: 21,639 frames, worst 25.0 ms, 0 over 50. Leg 6: 68,122 frames, worst 33.4 ms (`Player._finishFrame` 12.9, `HeroRig.update` 11.0, `HeroStowKit.clearCloth` 10.8 ms), 1 over 33, 0 over 50. `A-late-programs` PASS. 1,126 s. |
| A101, 5 fresh pages per outfit | **PASS** | 10 of 10. Tip 0.479-0.498 m. Click to first swing 0.381-0.416 s. Worst palm 0.0249 m. 0 console errors. |
| A100 (with its crouch leg), 5 fresh pages per outfit | **PASS** | 10 of 10. Starter: crouch 0.0416-0.0474 m, run at least 0.0395, sprint at least 0.0396, tails at least 0.1451. Veil: crouch 0.0406-0.0628, run 0.0393-0.0437, sprint 0.0391-0.0416, tails 0.1173, sprint midMax at most 0.283. Node `a100.mjs --page --rung 4`, seeds 0-4, unforced and forced: all legs pass (at 031e7bc1 sprint fails, 0.0148-0.0226). |
| A104, fresh pages | **FAIL 1 of 15 (Veil)** | Starter 5 of 5. Veil: 4 of 5 in the first set (light-1 left forearm 0.100 m on page 2), then 10 of 10 (0.165-0.186 m). 0f8a7252: 10 of 10, 0.166-0.173 m. |
| A-stow-clearance, 5 fresh pages per outfit | **PASS** | 10 of 10. Starter: sprint 0.075-0.084, crouch walk 0.083-0.089, dodge 0.098-0.168, crouch 0.177-0.317. Veil: sprint 0.099-0.159, crouch walk 0.091-0.112, dodge 0.110-0.146, crouch 0.359-0.449. |
| Other weapon rows, one page per outfit | **PASS** | Starter 6 of 6 and Veil 6 of 6 (A102, A103, A105, A106, A16, A107). 0 console errors. |
| Rung rows (Node `rung4/row.mjs`, one clip per process, one tool) | **FAIL** | See the table below. |

Stow row: the worst signed depth, with the piece and the clip, and the number of steps with a crossing.

| rung | 23a0b75d | 031e7bc1 | 0f8a7252 | a5aa95e1 |
|---|---|---|---|---|
| 1 | -66.9 mm (bow, slide), 1,005 steps | -66.9 (bow, slide), 976 | -157.3 (lance, roll), 3,231 | -104.9 (quiver, roll), 1,945 |
| 2 | **-77.9** (bow, slide), 1,174 | -66.5 (bow, slide), 1,236 | -198.4 (lance, roll), 3,139 | -54.8 (lance, sprint), 1,917 |
| 3 | **-78.0** (lance, roll), 1,162 | -66.9 (bow, slide), 1,012 | -85.2 (lance, climb), 3,209 | -50.9 (bow, slide), 1,981 |
| 4 | **-41.8** (lance, roll), 91 | -41.9 (lance, roll), 88 | -45.3 (quiver, roll), 1,785 | -39.7 (quiver, roll), 1,757 |

Rung 4 rows:

| row | 23a0b75d | 031e7bc1 | 0f8a7252 | a5aa95e1 |
|---|---|---|---|---|
| skirtHands | FAIL, 157 against the Starter's 149 | FAIL, 157 / 149 | FAIL, 157 / 149 | FAIL, 158 / 153 |
| C1 | FAIL, 3 frames, 17.0 mm (roll) | FAIL, 9, 17.0 | FAIL, 9, 18.4 | FAIL, 9, 18.4 (jump 15.7) |
| C1 with `R4C1STEP=4` | FAIL, 1 frame, 9.5 mm | not read | not read | FAIL, 2, 4.8 |
| C2 | **PASS**, mean 0.0199, max 0.0355 | FAIL, 0.0713 | FAIL, 0.0713 | FAIL, 0.0713 |

- C3 (1.4548), head, draw (clear 0.0093, face skin 0.0031), hair, kite, bars and C1panels pass at the head.
- With `--chain` at the head, rung 4 reads: C1 FAIL, 4 frames, 15.4 mm. skirtHands and C2 pass. Stow -42.3 mm.

Node probes (informational):

- `kitclear-walk.mjs`, leg 4 sprint: 0 NaN steps, median 1.62 ms, p95 3.29, worst 6.10 ms. That misses its 2 ms Node bar.
- `margins.mjs`, rows A100 / A104 / STOW, pages 0-9:
  - Rung 4: worst 0.1224 / 0.0442 / 0.0929.
  - Rung 1: worst 0.0951 / 0.0338 / **0.039** (page 6, Starter dodge, quiver to right calf; bar 0.05). On that page, 031e7bc1, 59625824, c1edb8b7 and 68b2a622 read 0.0798. From 9f04c438 on it reads 0.039. The Chrome A-stow-clearance row passes on its 10 pages.

### Looks

The head was filmed with the head's tool. The comparison commits used the head's tool over their own `src/`, with the same cameras, the same outfit and the same rows before each clip (R-M4-67), except where noted.

- **13 handling clips** (grabs, draws, jog, sprint, swap): 12 look the same as at a5aa95e1, 0f8a7252 and 031e7bc1. `hClickJogBack` looks better than at a5aa95e1 and 0f8a7252 (the same as 031e7bc1). The draw hand is at the jaw outside the wrap, and no hand is behind her head. The older commits' frames are wave 18's and wave 19's own films of the same clips.
- **Walk from behind (`gWalkBack`)**: the same. From about f165 to f285 the Veil's back panel twists and folds along the stowed lance. A film of this clip alone at 0f8a7252, c9c7430a, c08418f6, 66857d39, 59625824, 9f04c438 and fe41b9f8 shows the same twist at every commit. So do 031e7bc1 and a5aa95e1. An earlier 0f8a7252 film (`clips/20261211T054422Z-m4w20-before`, an older tool) hung flat; that did not repeat with one tool.
- `gWalk3q`: better (no stiff fan). `gSprintBack` and `gSprint3q`: the same.
- `kVeilCrouchBack`: the same at all four commits.
- **Cloth**: F48-back is better (the panels hang together). F48-side and the 17 F49 roll frames are the same at all four commits.
- **People**:
  - Elder Tavo: the face is better (softer under-eye, smoother moustache, shaped lips). The profile and hands are the same.
  - Guild Matron Ansel: the profile is better (a soft hairline behind the ear). The face and hands are the same, apart from the white eye seen once (above).
- **Lane pairs**: the kit lane's `kVeilCrouchBack` (0f8a7252 against ff85599e) and the draw lane's `hDrawAnchor*` (c103c28e against d76da6e5) look the same. The kit lane's after-film ran 10 rows before the clip, so that pair does not meet R-M4-67.

## Milestone 4 wave 19 final check (Dec 11 2026)

Measured at **031e7bc1**, the head of `r5/m4`, in a clean detached worktree on port 5300. There were 0 changed files at the start and end of every session. No code was edited and nothing was committed.

Three more worktrees were used:

- **0f8a7252** (wave 18's head) for the Node rung rows, with its own tools. It stayed clean.
- **a5aa95e1** (wave 0's exit) for the Node rung rows. The head's `tools/gates/rung4/`, `tools/gates/hero-sweep/` and `tools/frames/stagings/people.mjs` were copied over it, so it was not clean (38 changed tool files; `src/` and `public/` were unchanged).
- A bisect worktree, moved from commit to commit. It was clean at every step.

All four were removed through git afterwards.

The film comparison reuses wave 18's films of 0f8a7252 and a5aa95e1 (`clips/20261210T220434Z-final-w18-head`, `clips/20261210T220953Z-final-w18-a5`, and the people runs `20261210T220845Z`, `20261210T221350Z`). The head was filmed in the same way: `session.mjs --rows none --frames F20` with the same 13 clips. No rows ran before any clip at any of the three commits (R-M4-67). `session.mjs` and the clip stagings did not change between 0f8a7252 and the head.

Node ran first, from 02:24 to 02:33 UTC. One Chrome session then ran at a time, from 02:34 to 05:06 UTC. Before each session the machine was quiet: 1-minute load under 3 (A9 alone: under 2.5), memory 73-78 % free, pressure level 1, and slot1 free (the memory guard held only slot2).

### Is the head fit to merge?

**No.** Two lines got worse during this wave. Each was bisected to one commit:

- **A100 on the Veil fails on 4 of 5 fresh pages.** At 0f8a7252 it passed 5 of 5. In a crouch, the stowed lance's shaft comes within 0.028 m of the stowed bow (3 pages); at a run it comes within 0.0056 m (1 page). The bar is 0.035 m. At 0f8a7252 the crouch read 0.0715 m. First bad commit: **c9c7430a** (the kit's rigid shell over the long coat).
- **Hour two, leg 4: 88 frames over 50 ms** (worst 58.3 ms) and 4,935 over 33 ms. At 0f8a7252 leg 4 had 0 over 33 ms (worst 25.5 ms). In those frames `HeroStowKit.clearCloth` takes 22-39 ms. The beats still pass (27/27, "counts for the row"). First bad commit: **e7431982** (`LEG_DEEP_CAP`). At a7cb8e3a, leg 4 alone ran 0 frames over 33 ms (worst 18.5 ms). At e7431982 it ran 161 over 50 ms (worst 66.9 ms).

The rung rows also fail:

- **The stow row (R-M4-61) still fails on every rung.** It was a wave 19 must-fix (R-M4-65, R-M4-68).
- **Rung 4 skirtHands and C2 fail with the same numbers as at a5aa95e1** (R-M4-68).
- **Rung 4 C1 fails deeper than at a5aa95e1:** 9.5 mm against 4.8 mm, read by the same tool (2 frames at both; bar 3 mm).

Everything else passes: Tier 0, the kept stack (80/80), the first hour (twice), hour two's beats, A101, A104, A-stow-clearance, and the other weapon rows. No filmed look is worse than at a5aa95e1 or at 0f8a7252.

| line | result | numbers at 031e7bc1 |
|---|---|---|
| Tier 0 | **PASS** | 10 of 10 checks. node-test: 829 passed, 0 failed, 2 todo (159 files, all in the parallel pool). Boot ready in 3.6 s, 0 errors. First load 55.81 of 60 MB. 0 broken imports. |
| Kept stack (official runner, 80 rows) | **PASS** | 80 of 80. B: 21 of 21 action rows, plus 8 visual rows judged by eye. Each shows its subject; no hand or arm is behind her head; the draw hand is at the cheek outside the wrap. A, first half: 26 of 26, including `A9-perf-budget` (load 2.84; 59.9 fps, scene GPU 10.77 ms, 133 draws). A, second half: 25 of 25. A9 alone (R-M4-51; load 2.02): PASS, 59.9 fps, scene GPU 10.67 ms, 133 draws. |
| First hour, run 1, chained | **PASS** | 28/28 (14/14, 8/8, 6/6), "counts for the row". 74,683 frames in 10.59 min; 1 over 33 ms, 0 over 50 ms. The worst frame was 41 ms at the leg 1 cross: a 33 ms keydown task outside the game's frame. Lowest hp 61. Seal-1 and seal-2 PASS. `A-late-programs` PASS in every leg. 744 s of Chrome. |
| First hour, run 2, chained | **PASS** | 28/28, counts. 76,222 frames in 10.84 min; 2 over 33 ms, 0 over 50 ms. Worst 43.2 ms at the leg 1 cross (garbage collection, the heap shrank 254 MB). Lowest hp 83. Seals PASS. `A-late-programs` PASS. 758 s. |
| Hour two, chained | beats **PASS**, frames **FAIL** | 27/27 (10/10, 6/6, 11/11), counts. Worst frame per leg: **58.3** / 26.5 / 34.6 ms. Leg 4: 8,295 frames, **4,935 over 33 ms, 88 over 50 ms**. They fall between 23.8 s and about 36 s of the walk to the brazier (x 107 to 56, z 157 to 218). Each is named: `Player._finishFrame` 41.1, `HeroRig.update` 39.2, `HeroStowKit.clearCloth` 39.0 ms. Leg 6's worst: `clearCloth` 11.2 ms (16 ms at 0f8a7252). `A-late-programs` PASS. 1,139 s. |
| A101, 5 fresh pages per outfit | **PASS** | 10 of 10. Ready-guard tip 0.482-0.498 m (bar 0.35-0.55). Click to first swing 0.379-0.415 s game time (bar 0.45). Worst left palm to haft 0.0249 m. 0 console errors, 0 deaths. |
| A100, 5 fresh pages per outfit | **FAIL** | Starter 5 of 5, **Veil 1 of 5**. Veil #1, #3, #4: "crouch: the shaft axis passes 0.0284-0.0286 m from the stowed bow axis (touching at 0.035)". Veil #5: "run: 0.0056 m". Tails pass on every page: Starter 0.1314 m, Veil 0.1196 m (bar 0.06). Sprint lance middle at most 0.212 (Starter) and 0.275 m (Veil), bar 0.30. |
| A104, 5 fresh pages per outfit | **PASS** | 10 of 10. |
| A-stow-clearance, 5 fresh pages per outfit | **PASS** | 10 of 10. Nearest stowed piece to a calf/heel (bar 0.05; 1.5x is 0.075): Starter sprint **0.067**-0.084, crouch walk 0.086-0.092, dodge 0.079-0.176, crouch 0.265-0.309. Veil sprint 0.109-0.160, crouch walk 0.086-0.098, dodge 0.120-0.156, crouch 0.436-0.449. |
| Other weapon rows, one page per outfit | **PASS** | Starter 6 of 6 and Veil 6 of 6: A102, A103, A105, A106, A16, A107. 0 console errors. |
| Rung rows (Node `rung4/row.mjs`, one clip per process) | **FAIL** | See the table below. |

Rung rows, same tool (the head's `row.mjs`) at the head and at a5aa95e1; 0f8a7252 with its own `row.mjs`. Stow row: worst signed depth (bar +0.5 mm) and the number of steps with a crossing.

| rung | 031e7bc1 | 0f8a7252 | a5aa95e1 |
|---|---|---|---|
| 1 | -66.9 mm (bow, slide), 976 steps | -117.3 (bow, slide), 3,117 | -104.9 (quiver, roll), 1,945 |
| 2 | -66.5 (bow, slide), 1,236 | -117.3, 3,100 | -54.8 (lance, sprint), 1,917 |
| 3 | -66.9 (bow, slide), 1,012 | -117.3, 3,085 | -50.9 (bow, slide), 1,981 |
| 4 | -41.9 (lance, roll), 88 | -40.6 (quiver, roll), 1,720 | -39.7 (quiver, roll), 1,757 |
| idle, rung 1 | -17.2 (bow; lance +5.7) | -32.5 | -20.4 |
| rung 4 skirtHands | FAIL 157 against the Starter's 149 | FAIL 163 / 153 | FAIL 158 / 153 |
| rung 4 C1 | FAIL 2 frames, **9.5 mm** (roll), 4.1 (jump) | FAIL 2, 6.5 / 4.2 | FAIL 2, 4.8 / 4.1 |
| rung 4 C2 | FAIL mean 0.0713, max 0.377 | FAIL 0.0718 | FAIL 0.0713 |

- On rung 4, head, draw, hair, bars, kite, C1panels and C3 pass at all three commits. The head's draw row reads face skin +3.1 mm (a5aa95e1: -6.6 mm).
- With `--chain` at the head, rung 4 C1 fails at 1 frame, 13.3 mm (roll). C2 (0.033) and skirtHands pass.
- With the head's tool, a5aa95e1 reads differently than with wave 18's tool on rungs 1-3 (wave 18: -98.2 / -146.8 / -98.2 mm). The stow number at a fixed commit moves with the tool.

Node margin probe (`hero-sweep/margins.mjs`, one page per process, 10 pages per row and rung) at 031e7bc1:

| row | Starter (rung 1) worst | Veil (rung 4) worst | 1.5x aim |
|---|---|---|---|
| A100 tail | 0.0970 | 0.1311 | 0.09: both hold |
| A104 hair | 0.0338 | 0.0442 | 0.03: both hold |
| A-stow | 0.0798 | 0.0929 | 0.075: both hold on all 10 pages |

The margin probe and the Node `rung4/a100.mjs` do not see the A100 break. At the head and at 0f8a7252, `a100.mjs --rung 4` reads the same numbers to the 0.1 mm (bow gap: idle 0.054, walk 0.046, run 0.0395, sprint 0.0394 m). It has no crouch leg.

### The two bisects

Each step used fresh pages or a single leg, on a quiet machine, in a clean worktree.

**A100 on the Veil, 5 fresh pages per commit.** "Bad" means a FAIL or any leg under 0.035 m.

- ef3ad193: good. 5 of 5 pass; crouch bow 0.0711-0.0758 m.
- 1a403b91: good. 5 of 5 pass; crouch 0.0696-0.0740 m.
- **c9c7430a: bad**, 1 of 5 pass. Run 0.0213 / 0.0218 / 0.0309 m. One page read NaN for every kit line.
- 855df4ff: bad, 1 of 5 pass. Run 0.0101 / 0.0251 m. Two pages read NaN.
- The head: bad, 1 of 5 pass, no NaN reads.

**Hour two leg 4 alone (`--legs 4`, from its fixture).** "Bad" means any frame over 50 ms or more than 100 over 33 ms.

- 031e7bc1: bad. 62 over 50 ms, worst 58.1 ms, `clearCloth` up to 42.3 ms.
- 891cdf77: good. 0 over 33 ms, worst 24.9 ms.
- 66857d39: good. 0 over 33 ms, worst 25.0 ms.
- a7cb8e3a: good. 0 over 33 ms, worst 18.5 ms.
- **e7431982: bad.** 161 over 50 ms, 5,477 over 33 ms, worst 66.9 ms, `clearCloth` up to 41.7 ms.
- Beats passed 10 of 10 at every step.

### Film (looked at by eye; same 13 clips and cameras at a5aa95e1, 0f8a7252 and the head)

All films are of the Starter. No clip shows the Veil in a crouch, so the A100 break is not on film.

- `hClickJogBack` **better** than both: the back panel hangs down and folds. At a5aa95e1 and 0f8a7252 it streams out sideways. The kit is the same.
- `hClickSprintBack` **same** as 0f8a7252: the panel hangs; the quiver rides on her right hip.
- `hDrawAnchor3q` **better** than both: at full draw (f90, f110) the string runs past the outside of the wrap's back edge. At a5aa95e1 and 0f8a7252 it runs into the top of the wrap.
  - On the way in (f70) the string crosses in front of her brow and nose at the head. At 0f8a7252 it crosses beside her nose. Same in kind.
- `hDrawAnchorSide` **same**: the gloved draw hand is at the corner of her jaw, outside the wrap; the elbow is level.
- `hJog`, `hBowGrabSide`, `hLanceGrabSide`, `hLanceGrabHead`, `hLanceGrab3qb`, `hBowGrab3qb`, `hbWalkDraws`, `hSwapNear`, `hClickBack` **same** as 0f8a7252.
  - In `hBowGrab3qb` the head's lens shows a windmill behind her head that the other two do not. That is the background, not her kit.
- Kept visual rows (V1-V49, V-traversal) **same** as wave 18's head shots.
- People, same lenses:
  - Ansel's bare forearm **better**: matte. At 0f8a7252 and a5aa95e1 it shines like plastic.
  - Ansel's profile **slightly better** than 0f8a7252: a few grey strands at the temple. The hard edge of the painted hair below the ear is unchanged.
  - Tavo's beard **slightly better** than 0f8a7252: greyer, with fewer pale chips on the lip. It still reads as painted bands up close. Better than a5aa95e1.
  - Ansel's face and Tavo's hands and profile **same**.
- In every head frame looked at, no hand or arm is behind her head, no cloth enters her face, and no weapon is held the wrong way.
- Lane pairs:
  - The kit fix lane's pair (08e380ff vs 031e7bc1) does not meet R-M4-67. The after film ran 16 rows first and wears the Veil; the before film ran 2 rows and wears the Starter.
  - The draw fix lane's after film (8ca09fbf) ran 3 rows first; its before film (0f8a7252) ran none.
  - By eye, the draw lane's string change is **better** in both of its pairs.
- No comparison against the 2026-11-14 refilm: these clips are not in that set.

### Not re-run

The 4x throttle seal test. F77 GPU ms. The A100 crouch leg in Node (the tool has none).

Chrome sessions (seconds): Tier 0 boot about 10; A101 442; A100 and A104 632; A-stow-clearance 489; Starter weapon rows 415; Veil weapon rows 415; head film 234; people 58; kept B 813; kept A first half 326; kept A second half 220; first hour run 1 744; first hour run 2 758; hour two 1,139; A9 alone 13; A100 bisect 4 x about 130; hour two leg 4 bisect 5 x 305-319. About 148 minutes in all.

## Milestone 4 wave 18 final check (Dec 10 2026)

Measured at **0f8a7252**, the head of `r5/m4`, in a clean detached worktree on port 5300. There were 0 changed files at the start and end of every session, and the worktree was removed through git afterwards. One comparison worktree was used at **a5aa95e1** (wave 0's exit). Its game code (`src/`, `public/`) was unchanged, but the head's measuring and filming tools were copied over it (`tools/gates/rung4/`, `tools/gates/hero-sweep/`, `tools/frames/stagings/people.mjs`). That way the rung rows, the clips and the people frames use the same tool and the same cameras at both commits. It was removed through git afterwards. No code was edited and nothing was committed.

Node ran first. Then one Chrome session ran at a time, from 21:23 to 23:25 UTC. Before each session the machine was quiet: 1-minute load under 3 (A9 alone: under 2.5), memory 72-77 % free, pressure level 1, and slot1 free (the memory guard held only slot2).

### Does wave 0 exit? Is the head fit to merge?

**No, as the lines are written.** Every page line now passes:

- A100, A101, A104 and A-stow-clearance each pass on 5 fresh pages per outfit (40 of 40 pages).
- The other weapon rows pass (12 of 12).
- Tier 0, the kept stack (80 of 80), the first hour (twice) and hour two pass.
- No filmed look is worse than at a5aa95e1.

The rung rows still fail:

- **The stow row (R-M4-61) fails on every rung at the head and at a5aa95e1.** So under R-M4-65 it is not a regression and does not block. It is a Milestone 4 must-fix (deadline wave 19). It is deeper at the head on rungs 1 and 3: -117.3 mm against -98.2 mm.
- **Three graded rung 4 rows fail with the one-clip-at-a-time tool (R-M4-66): skirtHands, C1 and C2.** They fail with the same numbers at a5aa95e1 when read by the same tool, so the game did not regress here. No ruling covers them yet.
- With the old chained tool, C1 is a real change: a5aa95e1 passes (2.8 mm, 0 frames) and the head fails (5.9 mm, 1 frame in the roll; bar 3 mm). The margins lane reported this break.

| line | result | numbers at 0f8a7252 |
|---|---|---|
| Tier 0 | **PASS** | 10 of 10 checks. node-test: 821 passed, 0 failed, 1 todo (156 files, all in the parallel pool). Boot ready in 3.7 s, 0 errors. First load 55.74 of 60 MB. 0 broken imports. |
| Kept stack (official runner, 80 rows) | **PASS** | 80 of 80. B: 21 of 21 action rows, plus 8 visual rows judged by eye (each shows its subject; no hand or arm behind her head). A, first half: 26 of 26, including `A9-perf-budget` (load 2.57; 59.9 fps, scene GPU 10.57 ms, 133 draws). A, second half: 25 of 25. A9 alone (R-M4-51; load 2.11): PASS, 59.9 fps, scene GPU 11.51 ms, 133 draws. |
| First hour, run 1, chained | **PASS** | 28/28 (14/14, 8/8, 6/6), "counts for the row". 85,983 frames in 12.16 min; 1 over 33 ms, 0 over 50 ms. The worst frame was 42.6 ms at the leg 1 cross; a 30 ms keydown task ran outside the game's frame. Lowest hp 73. `A-late-programs` PASS in every leg. Seal-1 and seal-2 PASS. 836 s of Chrome. |
| First hour, run 2, chained | **PASS** | 28/28, counts. 83,493 frames in 11.89 min; 1 over 33 ms, 0 over 50 ms. The worst frame was 41.2 ms at the leg 1 cross; the game's own code took 13.6 ms of it. Lowest hp 78. `A-late-programs` PASS. 820 s of Chrome. |
| Hour two, chained | **PASS** | 27/27 (10/10, 6/6, 11/11), counts. Worst frame per leg: 25.5 / 25.4 / **50.0** ms. 0 over 50 ms, but the leg 6 frame sits exactly on the bar. Its named parts: `Player._finishFrame` 18.6 ms, `HeroStowKit.clearCloth` 16 ms, `HeroRig.update` 16 ms; the cause is "unattributed". Lowest hp 91. `A-late-programs` PASS. 1,125 s of Chrome (R-M4-63: up to 20 minutes). |
| A101, 5 fresh pages per outfit | **PASS** | **10 of 10.** Ready-guard tip 0.491-0.506 m (bar 0.35-0.55). Click to first swing 0.385-0.417 s game time (bar 0.45). Worst left palm to haft 0.0249 m. 0 console errors, 0 deaths. |
| A100, 5 fresh pages per outfit (R-M4-64) | **PASS** | **10 of 10.** Nearest wrap/knot tail to the stowed shaft, over every leg: Starter 0.1126 m (page 5, sprint), Veil 0.1447 m (bar 0.06; 1.5x is 0.09). Sprint lance middle at most 0.214 m (Starter) and 0.256 m (Veil), bar 0.30. |
| A104, 5 fresh pages per outfit (R-M4-64) | **PASS** | **10 of 10.** Holster: the haft's nearest approach to her hair is 0.047-0.052 m (Starter) and 0.048-0.053 m (Veil). Bar 0.02; 1.5x is 0.03. |
| A-stow-clearance, 5 fresh pages per outfit (R-M4-64) | **PASS** | **10 of 10.** Nearest stowed piece to a calf/heel capsule (bar 0.05; 1.5x is 0.075): Starter sprint 0.075-0.082, crouch walk 0.083-0.086, dodge 0.103-0.156, crouch 0.221-0.322. Veil sprint 0.093-0.120, crouch walk 0.095-0.112, dodge 0.115-0.146. |
| Other weapon rows, one page per outfit | **PASS** | Starter 6 of 6 and Veil 6 of 6: A102, A103, A105, A106, A16, A107. 0 console errors. |
| Rung rows (Node `rung4/row.mjs`, one clip per process) | **FAIL** | Stow row (R-M4-61, bar +0.5 mm on every step), worst per rung: 1: -117.3 mm (bow, slide; 3,117 steps crossing), 2: -117.3 (3,100), 3: -117.3 (3,085), 4: -40.6 (quiver, 1,720). Idle alone: -32.5 mm on rungs 1-3. Rung 4 also fails skirtHands (163 steps against the Starter's 153), C1 (2 frames, 6.5 mm in the roll and 4.2 mm in the jump; bar 3 mm) and C2 (mean 0.0718 m/s; bar 0.05). Head, draw, hair, kite, bars, C1panels and C3 pass. |
| Rung rows at a5aa95e1 (same tool, R-M4-65) | stow **FAIL** there too | Stow worst per rung: -98.2 mm (lance; 1,966 steps crossing), -146.8 (quiver; 1,925), -98.2 (1,989), -42.5 (quiver; 1,769). Idle -31.0 mm. Rung 4 skirtHands (163 against 158), C1 (6.5 / 4.2 mm) and C2 (0.0718) fail with the same numbers as at the head. The draw row's face-skin read is -6.4 mm (it is +3.4 mm at the head). |
| Rung 4 with `--chain` (the old tool) | C1 changes | Head: C1 **FAIL**, 1 frame 5.9 mm (roll); C2 0.0328 and skirtHands pass. a5aa95e1: C1 pass (2.8 mm), C2 and skirtHands pass. The stow row fails at both (-29.5 / -38.5 mm). |

Node margin probe (`hero-sweep/margins.mjs`, one page per process, 10 pages per row and rung) at 0f8a7252:

| row | Starter (rung 1) worst | Veil (rung 4) worst | 1.5x bar |
|---|---|---|---|
| A100 tail | 0.0963 | 0.1301 | 0.09: both hold |
| A104 hair | 0.0338 | 0.0442 | 0.03: both hold |
| A-stow | **0.0670** (sprint, page 7; page 6 0.0739) | 0.0929 | 0.075: Starter misses on 2 of 10 pages; the bar (0.05) holds on all |

### Film (looked at by eye)

The head and a5aa95e1 were filmed with the same 13 clips and the same cameras. Both films ran no rows before the clips (R-M4-67).

- `hBowGrabSide` **better**: at a5aa95e1 the wrap tails cross her mouth and nose at f28-f40. At the head her face is clear.
- `hJog` **better**: at a5aa95e1 a tail curls across her face at f151-f155. At the head her face is clear. The drawn lance's shaft crosses her nose and mouth at f149 at both commits. It is drawn in front of her face, not through it.
- `hLanceGrabHead` **better**: the tail streams behind her neck instead of down the front.
  - From this lens the stowed bow crosses in front of her jaw at f40-f55 at both commits.
- `hLanceGrab3qb` **better**: at a5aa95e1 her right fist and the butt are up at her shoulder. At the head her right hand holds the haft near her hip, blade forward and down. The quiver sits on her hip, not a hand off it.
- `hBowGrab3qb` **better**: the quiver and lance sit on her back and hip, not hanging out.
- `hClickSprintBack` **better**:
  - The quiver rides on her right hip.
  - At f80 the back flap hangs down; at a5aa95e1 it sticks out to her left.
- `hClickJogBack` **same**: the left flap streams sideways at both commits. The quiver sits closer at the head.
- `hClickBack`, `hbWalkDraws`, `hSwapNear` **same**.
- `hDrawAnchorSide`, `hDrawAnchor3q` **same**: the glove is at the corner of her jaw, outside the wrap, at both commits.
  - In the three-quarter lens at full draw, the bowstring runs up into the top of her head wrap at both commits. These frames cannot show whether it passes in front or goes in.
- Kept visual rows (V2, V3, V4, V13, V21) against a5aa95e1: **same**; the quiver sits closer to her back.
- People, same lenses at both commits:
  - Tavo face **better**: the beard is hair strands, not a plaster block, and the brows are soft grey.
  - Tavo hands **better**: a cord wound round the hand that holds the roll.
  - Ansel face **better**: lines, sun spots and greyer brows.
  - Ansel profile **same, different look**: grey hair combed back where a5aa95e1 had dark coils. Its lower edge at the nape is a hard line.
  - Ansel hands **same**.
- In every head frame I looked at:
  - No cloth enters her face.
  - No hand or arm is behind her head.
  - No weapon is held the wrong way.
  - The kit sits on her back and hip. On film it does not visibly go into her clothes, but the Node stow row says it does, by up to 4-12 cm on some steps.
- Lane pairs:
  - Grab fix (da68deab to a92c446d): the lance guard is **better** (right hand at the hip); the jog face and the draw anchor are **same**.
  - Clothkit fix (a92c446d to c73887fd): the sprint flap is **better**; the jog flap is **same**.
  - Margins fix (c73887fd to 0f8a7252): **same** by eye. That pair does not meet R-M4-67: the after film ran 12 rows before its clips and the before film ran none.
- No comparison against the 2026-11-14 refilm: these clips and lenses are not in that set.

### Not re-run

The 4x throttle seal test. F77 GPU ms.

Chrome sessions (seconds): Tier 0 boot 10; A101 443; A100 and A104 630; A-stow-clearance 488; Starter weapon rows 414; Veil weapon rows 414; head film 223; head people frames 62; a5aa95e1 film 232; a5aa95e1 people frames 61; kept B about 810; kept A first half about 330; kept A second half about 220; A9 alone about 15; first hour run 1 836; first hour run 2 820; hour two 1,125. About 119 minutes in all.

## Milestone 4 wave 17 final check (Dec 10 2026)

Measured at **90887dfa**, the head of `r5/m4`, in a clean detached worktree on port 5300. There were 0 changed files at the start and end of every session, and the worktree was removed through git afterwards. Two comparison worktrees were used, at 47b1a0d2 and a5aa95e1, for the sprint-flap film and three Node rung reads. Both were removed the same way. No code was edited and nothing was committed.

Node ran first, then one Chrome session at a time from 16:34 to 18:33 UTC. Before each session the machine was quiet: 1-minute load under 3 (A9 alone: under 2.5), memory at least 50 % free (72-82 %), pressure level 1, and slot1 not held by the memory guard.

### Does wave 0 exit? Is the head fit to merge?

**No.** The A101 regression (R-M4-60) is fixed: 10 of 10 fresh pages. Tier 0, the kept stack, the first hour (twice) and hour two pass. Three lines still fail: A100 on fresh pages, the rung stow row (R-M4-61), and the weapon rows. No filmed look is worse than at a5aa95e1.

| line | result | numbers at 90887dfa |
|---|---|---|
| Tier 0 | **PASS** | 10 of 10 checks. node-test: 816 passed, 0 failed, 1 todo (152 files, all in the parallel pool, 0 run alone). Boot ready in 3.8 s, 0 errors. First load 55.74 of 60 MB. 0 broken imports. Load at start 1.80. |
| Kept stack (official runner, 80 rows) | **PASS** | 80 of 80. B: 21 of 21 action rows, plus 8 visual rows judged by eye. A, first half: 25 pass; `A9-perf-budget` was PENDING in the session (load 3.51; 59.9 fps, scene GPU 10.84 ms, 133 draws). A, second half: 25 of 25. A9 alone (R-M4-51; load 2.48): PASS, 59.9 fps, scene GPU 9.72 ms, 133 draws. |
| First hour, run 1, chained | **PASS** | 28/28 (14/14, 8/8, 6/6), "counts for the row". 76,376 frames in 10.84 min, 2 over 33 ms, 0 over 50 ms, worst 34.7 ms (the leg 1 cross; the game's own code took 14.8 ms of it). Lowest hp 70. `A-late-programs` PASS in every leg. Seal-1: 4 arrows at 1.2 / 2.1 / 3.0 / 4.7 s, all drawReady, 4 weak-point hits, both seals off. 755 s of Chrome. |
| First hour, run 2, chained | **PASS** | 28/28, counts. 84,866 frames in 12.15 min, 2 over 33 ms, 0 over 50 ms, worst 41.7 ms (the leg 1 cross; the game's own code took 11.8 ms). Lowest hp 48. `A-late-programs` PASS. Seal-1: 4 of 4 weak-point hits, both seals off. 836 s of Chrome. |
| Hour two, chained | **PASS** | 27/27 (10/10, 6/6, 11/11), counts. Worst frame per leg 18.4 / 25.0 / 34.3 ms. 0 over 50 ms. `A-late-programs` PASS. 1,125 s of Chrome, inside R-M4-63's 20 minutes. |
| D3: A101, 5 fresh pages per outfit | **PASS** | **10 of 10** (Starter 5/5, Veil 5/5). Ready-guard tip 0.491-0.505 m (bar 0.35-0.55); shaft direction y -0.42 on every page. Click to first swing 0.383-0.415 s game time (bar 0.45). Worst left palm to haft 0.0222-0.0258 m. 0 console errors, 0 deaths. |
| D3: A100, 5 fresh pages per outfit | **FAIL** | **9 of 10** (Starter 5/5, Veil 4/5). Veil #1: "sprint: wrap/knot tail 0.0567 m from the shaft" (bar 0.06). Sprint tails on the other Veil pages 0.083-0.093 m; Starter sprint tails 0.090-0.142. Sprint lance middle at most 0.213 m (Starter) and 0.270 m (Veil), bar 0.30. 0 console errors. |
| Rung rows (Node `rung4/row.mjs`) | **FAIL** | The stow row (R-M4-61, no penetration, >= 0.5 mm) fails on every rung. Deepest: rung 1 -0.1121 m (lance; bow -0.0813, quiver -0.0467; 3,222 steps with a crossing), rung 2 -0.1302 (3,521), rung 3 -0.1098 (3,016), rung 4 -0.0445 (2,129). These are the fix lane's numbers. Every other graded row on rung 4 passes. Roll-kit: 0 of 4 rolls fail on every rung. |
| Weapon rows (one page per outfit) | **FAIL** | Starter **8 of 10**: A104 "holster: the haft came within 0.010 m of the ponytail" (bar 0.02); A-stow-clearance "crouchWalk: the quiver comes 0.045 m from a calf/heel capsule" (bar 0.05; sprint 0.084, crouch 0.094, dodge 0.128). Rung 4 **9 of 10**: A100 "dodge: wrap/knot tail 0.0582 m from the shaft" (bar 0.06). A-stow-clearance on rung 4: sprint 0.159, crouch walk 0.097, dodge 0.140, PASS. 0 console errors. |

The A104 and A-stow-clearance results differ from page to page at the same commit. A second Starter page at 90887dfa ran A100, A101, A104 and A-stow-clearance, then a sprint film. All four passed: holster hair 0.050 m; quiver to leg 0.071 at a sprint and 0.083 in a crouch walk. The same four rows at 47b1a0d2 gave A100 dodge tail 0.0343 (FAIL) and A-stow-clearance sprint 0.019, crouch walk 0.033 (FAIL). At a5aa95e1 they gave 4 of 4 pass.

### Film (looked at by eye; same cameras at a5aa95e1, 47b1a0d2 and the head)

- `hClickSprintBack`, `hClickJogBack`, `hClickBack`:
  - **Better than a5aa95e1.** The quiver rides on her right hip instead of a hand off it, and the lance lies across her back.
  - **Same as 47b1a0d2.**
- **The sprint back-flap flare (wave 17 judge and fix lane): not new, and the same as at a5aa95e1.**
  - In my head film the flap hangs down as at 47b1a0d2. In that session the sprint came after other clips, not after weapon rows.
  - The lanes' films that show the flap sticking out sideways (f40cfa7a and 90887dfa) ran the sprint after weapon rows on the same page.
  - I ran A100, A101, A104 and A-stow-clearance (Starter), then the sprint clip, at a5aa95e1, 47b1a0d2 and 90887dfa. The flap sticks out to her left in all three, from about f50 (a5aa95e1, 47b1a0d2) or f70 (head) to the end.
  - The wave 17 lanes' "fine at 47b1a0d2" compared pages with different histories.
- `hJog`:
  - Face **better than a5aa95e1**: at a5aa95e1 a wrap tail lies across her mouth at f153-f155; at the head her face is clear.
  - The drawn lance's shaft crosses her jaw at f149-f151 at all three commits.
- `hBowGrabSide` (face clear at f28-f44), `hLanceGrabSide`, `hLanceGrabHead`, `hbWalkDraws`, `hSwapNear`, `hBowGrab3qb`, `hLanceGrab3qb`: **same** as 47b1a0d2.
  - In the lance three-quarter grab (f45-f65) the blade points low behind her left hip and the butt up at her right shoulder, at both commits.
- Kept visual rows against a5aa95e1 (wave 13's shots): **same**; the quiver and lance sit closer to her back.
  - V-traversal: the lance lies on her back in the steps panel instead of standing in the air.
  - V4's second lens: the draw hand is at the cheek, outside the wrap.
- Tavo against a5aa95e1 and 47b1a0d2:
  - Face **better**: the beard ends in uneven clumps instead of a plaster block or even stripes, though some bright fine streaks remain up close. The pale card at the collar is gone.
  - Hands **better**: one twisted cord with crossing turns.
  - Profile slightly better. Village the same.
  - F77 draws 139 calls at all three commits; median frame 16.7 ms (vsync-locked, not a GPU number).
- No wrap-tail cloth enters her face in any head frame looked at. No hand or arm is behind her head. The kit sits on her back.
- No comparison against the 2026-11-14 refilm: these clips and frames are not in that set.

### Other Node reads

- `row.mjs` "bars" (a wrist behind the head plane above the shoulders, not graded on rungs 2 and 3) reads 11 steps in the jump on rungs 2 and 3 in the full run at 90887dfa. It read the same at 47b1a0d2 and in the a5aa95e1 full run (wave 13). With `--only jump` it reads 0 at all three commits, so the count depends on the clips before it.

### Not re-run

The 4x throttle seal test. F77 GPU ms.

Chrome sessions (seconds): Tier 0 boot 10; kept B 813; kept A first half 327; kept A second half 221; A9 alone 13; A101 442; A100 245; head film and A-sweep-wind 221; Tavo film 36; Starter weapon rows 524; rung 4 weapon rows 524; first hour run 1 755; first hour run 2 836; hour two 1,125; sprint-flap test 133 at each of three commits. About 108 minutes in all.

## Milestone 4 wave 16 final check (Dec 10 2026)

Measured at **47b1a0d2**, the head of `r5/m4`, in a clean detached worktree on port 5300 (0 changed files at the start and end of every session; removed through git afterwards). Two comparison worktrees were used, at a5aa95e1 (film only) and 19ec5b7f (A101 only, and Node tests at 19ec5b7f and c7fd98e2), and both were removed the same way. No code was edited and nothing was committed. Node checks ran first. Then one Chrome session ran at a time, from 11:58 to 13:48 UTC, each on a quiet machine: 1-minute load under 3 (A9 alone: under 2.5), memory at least 50 % free (it was 80-81 %), pressure level 1, and slot1 not held by the memory guard.

### Does wave 0 exit? Is the head fit to merge?

**No.** The kept stack, the first hour and hour two pass. The D3 rows and the rung rows fail; both passed at a5aa95e1.

| line | result | numbers at 47b1a0d2 |
|---|---|---|
| Kept stack (official runner, 80 rows) | **PASS** | 80 of 80. B: 21 of 21 action rows, plus 8 visual rows judged by eye. A, first half: 25 pass, and `A9-perf-budget` was PENDING in the session (load 3.12; 59.9 fps, scene GPU 12.74 ms, 133 draws). A, second half: 25 of 25. A9 alone (R-M4-51; load 1.31): PASS, 59.9 fps, scene GPU 10.94 ms, 133 draws. |
| First hour, once, chained | **PASS** | 28/28 (14/14, 8/8, 6/6), "counts for the row". 84,546 frames in 11.95 min, 1 over 33 ms, 0 over 50 ms. The worst frame was 41.9 ms at the cross; the game's own code took 14.7 ms of it and the browser the rest. Lowest hp 58. `A-late-programs` PASS in every leg. Seal-1: 4 arrows, 4 weak-point hits, both seals off. 826 s of Chrome. |
| Hour two, once, chained | **PASS** | 27/27 (10/10, 6/6, 11/11). Worst frame per leg 18.6 / 24.0 / 33.3 ms; 0 over 50 ms. Lowest hp 103. `A-late-programs` PASS. 1,126 s of Chrome: **over the 15-minute cap**. |
| D3: A101, 5 fresh pages per outfit | **FAIL** | **7 of 10** (Starter 4/5, Veil 3/5), 0 deaths, 0 console errors. All 3 fail on one clause, the ready-guard tip: 0.563 / 0.792 / 0.719 m, bar 0.35-0.55 m. The tip was 0.487-0.505 m on the passing pages. Click to first swing 0.387-0.417 s of game time (bar 0.45). |
| D3: A100, 5 fresh pages per outfit | **FAIL** | **9 of 10**. Starter #1: "dodge: wrap/knot tail 0.0424 m from the shaft" (bar 0.06). Sprint lance middle 0.208-0.270 m (bar 0.30). |
| Rung rows (Node `rung4/row.mjs`) | **FAIL** | The stow row fails on rungs 1, 2 and 4. The nearest the kit comes to her clothes, per rung: **1.3 / 1.9** / 4.3 / **2.6** mm (bar 4; at a5aa95e1: 4.1 / 6.5 / 6.3 / 5.8). Rung 1: the quiver 1.3 mm from her right calf in the lance unstow, the lance 2.8 mm from the skirt at the pelvis in a sprint, the quiver 2.3 mm in a roll, the bow 3.3 mm from the back panel in a climb. Rung 4: the quiver 2.6 mm from the coat's right skirt in a climb. Every other graded row on rung 4 passes. Roll-kit: 0 of 4 rolls fail on every rung. |
| Weapon rows (one page each) | **FAIL** | Starter **7 of 10**: A100 (dodge tail 0.049 m from the shaft), A101 (ready-guard tip 0.834 m), A-stow-clearance (at a sprint the quiver 0.034 m from a calf/heel capsule; in a crouch walk the lance 0.020 m from one, and "the quiver is 0.042 m over the terrain"). Rung 4 **9 of 10**: A104 ("holster: the haft came within 0.008 m of the ponytail"). |
| Tier 0 | **FAIL** (one test) | 9 of 10 checks pass. Boot 3.7 s, 0 errors. First load 55.73 of 60 MB. 0 broken imports. node-test: 800 pass, **1 fail** (148 files): "seal volley pace (R-M4-44)". It failed in 3 of 3 full runs, including one at load 1.3, and passes alone (9 of 9 in its file, twice). The same full run also fails at 19ec5b7f and passes at c7fd98e2 (791/0). The test is timed by the wall clock, and the code it tests did not change since c7fd98e2. The likely cause is CPU contention from the heavier cloth tests that came in after c7fd98e2. |

### Where the A101 ready-guard failure comes from

- At c7fd98e2 (wave 15): 10 of 10 pages, tip 0.480-0.505 m.
- At 19ec5b7f (after both tails fix commits and the first two stow commits, before the stow fix round): **10 of 10**, tip 0.474-0.505 m.
- At 47b1a0d2: **3 of 10 fail** (plus the Starter weapon-row page). On the failing pages the guard's shaft points upward (shaft direction y -0.20 to -0.37, against -0.42 on the passing pages).
- So the break is in 8e1eef0f, 90d8d066, 9ca80f5d or 47b1a0d2 (the stow fix round). Ten pages per commit does not narrow it further.

### Node checks at 47b1a0d2

- The tail lens (`tail-side.test.mjs`, 16 runs): worst face share 0.045 (bowUnstow, 135 deg wind, jog-side lens). The other 15 runs read 0. Bar 0.05: PASS.
- Ear line, `tail-face`, `tail-kit`, `tail-shape` (2/2), `bow-hip` (4/4), `bow-quiver` (2/2), `handling-bands` (7/7): PASS.
- `stow-gap.test.mjs` 3/3 PASS. Per pose, max mm off her body and clothes (bow / lance / quiver):
  - idle 19 / 17 / 11
  - run 23 / 28 / 18
  - sprint 46 / 27 / 29
  - crouch 42 / 20 / 15
  - climb 58 / 26 / 20
  - mantle 29 / 22 / 19
  - slide 46 / 43 / 19
  - jump 52 / 36 / 31
  - three climbs 62 / 31 / 21
- `rung4/a100.mjs`: PASS on rung 1 and rung 4. Rung 1 sprint: bow 0.0395, quiver 0.0567, tails 0.1112, middle 0.213. Rung 4 sprint: 0.0392, 0.0827, 0.0713, 0.272.
- Handling bench: bow and lance, 47 failing clauses in 17 of 26 cases. Gaff in the loop: 9 in 4 of 6. Against wave 15:
  - clickJog gains "W3 a wrist moved 0.080 m in a step (bar 0.08)".
  - lanceDrawCrouch goes from 9 failing clauses to 8.
  - swap12Jog goes from 6 to 5.
- `A-sweep-wind` (page row, in the film session): PASS at 47b1a0d2.

### Film (looked at by eye; head filmed in this check, a5aa95e1 filmed with the same lenses where the clip existed then)

- `hBowGrabSide`: **better**. At c7fd98e2 the tail lies across her mouth, cheek and nose at f31-f37. At the head her face is clear in every frame checked (f28-f44, and every 8th frame f0-f131).
- `hLanceGrabSide`: face **same** (clear in both). At the head the tail streams level behind her head from f36 to f80, now with ripples. From this lens the drawn lance's shaft crosses in front of her face from f42 on, in both commits.
- `hLanceGrabHead`: **better**. The tail streams back behind her shoulder instead of down the near side of her neck. In both commits the stowed bow crosses in front of her jaw from this lens at f40.
- `hJog`: tail **better**. The drawn lance's shaft crosses her face at f149-f151, **the same at a5aa95e1**, so it is not new. At a5aa95e1 the tail crossed her mouth at f153.
- `hbWalkDraws`: **better**. The lance tip passes close to her nose at f63 in both.
- `hSwapNear`: **same**. Clear at a5aa95e1, 2818ce81 and the head.
- `hClickSprintBack`, `hClickJogBack`, `hClickBack`: kit **better** than a5aa95e1 and c7fd98e2. The quiver rides on her right hip, not a hand off it, and the lance lies close across her back. Near the quiver's foot the stowed bow's lower tip passes close to the tube; the frames cannot show whether it touches.
- `hBowGrab3qb`: kit **better**, grab **same**. After the put-away (f108, f131) the bow's lower limb crosses in front of the top of the quiver from this lens.
- `hLanceGrab3qb`: **same**. The right hand takes the haft at her hip.
- V-traversal: steps panel **better** than a5aa95e1 (the lance on her back, not in the air). Ledge climb: the lance lies diagonally across her back. Slide: same. The other 7 visual rows look the same as at a5aa95e1. In V4's second lens the draw hand is at the cheek, outside the wrap.
- Tavo against a5aa95e1 (people code unchanged since ff8913b3):
  - Face **better**: hair strands instead of a plaster beard, greyer brows; the beard still reads as vertical stripes up close.
  - Profile slightly better.
  - Hands: the lens and pose changed. The hand now holds a roll, and the twine reads as separate stiff rings.
  - Village the same.
- No wrap-tail cloth enters her face in any head frame looked at. No hand or arm is behind her head.
- No comparison against the 2026-11-14 refilm: these clips are not in that frame set.

### Not re-run

The 4x throttle seal test. Tavo's jaw follow (Node only).

Chrome sessions (seconds): Tier 0 boot 10; kept B 811; kept A first half 325; kept A second half 218; A101 441; A100 245; head film and A-sweep-wind 228; Tavo film at the head 48; a5aa95e1 film 113 + 48; first hour 826; hour two 1,126; Starter weapon rows 524; rung 4 weapon rows 524; A9 alone 13; A101 at 19ec5b7f 448. About 99 minutes in all. Hour two was over the 15-minute cap.

## Milestone 4 wave 15 final check (Dec 10 2026)

Measured at **c7fd98e2**, the head of `r5/m4`, in a clean detached worktree on port 5300 (0 changed files at the start and end of every session; removed through git afterwards). No code was edited and nothing was committed. The handling bench ran in Node first, then one Chrome session at a time from 08:54 to 09:48 UTC. Each session waited for a 1-minute load under 3 (A9 alone: under 2.5), memory at least 50 % free, pressure level 1, and slot1 not held by the memory guard. Game code changed since wave 14 (`carryStow.js`, the cloth `propCaps.js` / `rig.js` / `solver.js`, `secondaryMotion.js`, `orokit.js`, `stowkit.js`, the people `bank.js` / `face.js` / `index.js` / `person.js`, and Tavo's GLB and hair atlas), so everything below was re-run.

### Results

| line | result | numbers |
|---|---|---|
| Tier 0 | **PASS** | 10 of 10. 791 tests pass, 0 fail (145 files). First load 55.72 of 60 MB. 0 broken imports. Boot 3.7 s, 0 errors. |
| Kept stack (official runner, 80 rows) | **PASS** | 80 of 80. B: 21 of 21 action rows, plus 8 visual rows judged by eye. A (first half): 26 of 26, including `A9-perf-budget` in the session (load 2.82: 59.9 fps, scene GPU 13.62 ms, 133 draws). A (second half): 25 of 25. A9 alone (R-M4-51; load 2.17 at the start): PASS, 59.9 fps, scene GPU 10.48 ms, 133 draws. |
| A101, 5 fresh pages per outfit | **PASS** | 10 of 10 (5 Starter, 5 Veil), 0 deaths, 0 console errors. Click to first swing 0.385-0.409 s game time on 30 clicks (bar 0.45); holds 0.385-0.417 s. Every hold played a heavy and every click a light (60 of 60). Worst left palm to haft 0.0238-0.0250 m per page (bar 0.0425). Draw frames 15.8-16.8 ms. |
| A100, 5 fresh pages per outfit | **PASS** | 10 of 10 (5 Starter, 5 Veil), 0 deaths, 0 console errors. Sprint lance middle 0.242-0.270 m (bar 0.30). Dodge in the strap frame 0.255-0.259 m. Chrome RSS per page 2586-2749 MB, flat; every close left 0 processes. |
| First hour, once, chained | **PASS** | 28/28 (14/14, 8/8, 6/6), "counts for the row". 100,029 frames in 14.15 min, 0 over 33 ms, 0 over 50 ms, worst 33.1 ms. Lowest hp 54 (leg 1). `A-late-programs` PASS in every leg (0 linked). 955 s of Chrome: **over the 15-minute cap**. |
| Seal-1 (quiet machine) | as before | Shots at 1.1 / 2.0 / 3.0 / 4.6 s, draw 1.00 / 0.76 / 0.76 / 1.00, all `drawReady` true, all 4 hit, both seals off. |
| Handling bench (Node, at c7fd98e2) | 48 + 9 fail | Bow and lance: 48 failing clauses in 16 of 26 cases. Gaff in the loop: 9 in 4 of 6. The same counts as the bench lane's 651b4190. |
| Stow gap (Node, R-M4-53) | bars PASS, seat todo | Every piece inside its bar (bow 0.07, quiver 0.15, lance 0.17 m). The lance seated within 0.05 m: todo, 158 mm at climb f61. |

### Before and after film (looked at by eye; before f96f9fe5, after c7fd98e2, same clips and lenses)

- `hBowGrabSide`, tails at 0.37-0.70 s: **worse**. Before, the tails streamed well ahead of her face. Now one tail lies across her cheek, under her eye (f34) and over her mouth (f37). The Node `tail-side` test passes at this head, so the bench and the page disagree.
- `hBowGrabSide`, put-away 1.43-1.87 s: **same**. The tails blow back; the bow's upper limb passes in front of her chest at 1.53 s in both.
- `hBowGrab3qb`: **same**. The quiver hangs about a hand off her right hip and the stowed lance stands off her back in both.
- `hLanceGrabSide`, tails at 0.47-0.70 s: **better**. Before, they flew across her face; now they stay behind her ear and neck.
- `hLanceGrab3qb`: **same**. After the put-away the lance and quiver stand off her back and right side.
- `hLanceGrabHead` / `hLanceGrabTop` (new, no before): from the side the stowed bow seems to cross her face at 0.73-1.17 s; from above it passes beside the left of her head.
- Tavo (before 6d916c36; face frames at 48f5543a, hands and village at 979e8970): face **better** (the beard and moustache are hair with broken edges; still flaky up close); profile **better**; hands **better**, but the F77-hands lens also changed at 35e7eb2d; village **same**.
- No hand or arm is behind her head in any frame looked at. The 8 kept visual rows each show their subject; in V4's second lens the draw hand is at the cheek, outside the wrap. V-traversal looks the same as wave 14.
- No comparison against the 2026-11-14 refilm: these clips are not in that frame set.

### Not re-run

Hour two, the rung rows and weapon-row pages, the 4x throttle seal test. Tavo's jaw follow is Node-only.

Chrome sessions (seconds): Tier 0 boot 10 (57 with Node); kept B 810; kept A first half 325; kept A second half 219; A101 443; A100 245; first hour 955; A9 alone 12. About 50 minutes in all. The first hour was over the 15-minute cap.

## Milestone 4 wave 14 final check (Dec 8 2026)

Measured at **ed58cb1c**, the head of `r5/m4`, in a clean detached worktree on port 5300 (0 changed files at the start and end of every session; removed through git afterwards). No code was edited and nothing was committed. Node checks ran first, then one Chrome session at a time from 06:20 to 07:17 UTC. Each session waited for a 1-minute load under 3 (A9 alone: under 2.5). Game code changed since wave 13 (ed58cb1c `src/hero/carry.js`, the stowed lance after a climb), so the kept stack and the first hour were re-run.

### Results

| line | result | numbers |
|---|---|---|
| Tier 0 | **PASS** | 10 of 10. 771 tests pass, 0 fail. First load 55.71 of 60 MB. 0 broken imports. Boot 4.7 s, 0 errors. |
| Kept stack | **PASS** | 80 of 80. B: 21 of 21 action rows, plus 8 visual rows judged by eye. A (second half): 25 of 25. A (first half): 25 of 25 graded; `A9-perf-budget` was PENDING there (load 3.66). A9 alone (load 2.34): PASS, 59.9 fps, scene GPU 11.12 ms, 133 draws. |
| First hour, once, chained | **PASS** | 28/28 (14/14, 8/8, 6/6), "counts for the row". 3 frames over 33 ms (34.6, 41.7 at the cross; 33.5 at the topple), 0 over 50 ms; the game's own code took 9.1-15.1 ms of each, the rest was the browser. Legs 2 and 3 worst 24.9 / 24.3 ms. Lowest hp 73. `A-late-programs` PASS in every leg (0 linked). |
| Test Chrome memory, 5 fresh pages | **FLAT** | RSS per page 2757 / 2593 / 2636 / 2537 / 2759 MB; footprint 2411 / 2288 / 2301 / 2212 / 2474 MB. By type steady: browser 220-225, GPU 478-481, utility 284-286, renderer 1551-1772 MB. Every close left 0 processes; strays 2 (18 MB) on every page. Wave 13's tool at f77cbbf3 grew 3482 to 5191 MB. |
| A100 on those 5 pages | **PASS** | 5 of 5 (3 Starter, 2 Veil), 0 failing clauses, 0 deaths, 0 console errors. Sprint lance middle 0.255-0.269 m (bar 0.30). |

### Seal-1 (quiet machine)

Shots at 1.1 / 2.0 / 2.9 / 4.6 s, draw 1.00 / 0.76 / 0.76 / 1.00, all from `sealDraw` (`drawReady` true), all 4 hit. The slow-page half (4x CPU throttle, R-M4-48) was not re-run here.

### Visual rows

V-traversal, steps panel: the stowed lance lies on her back beside the quiver and bow, as at 05a4c9eb and in the hero lane's frame at ed58cb1c. At a5aa95e1 it hung in the air behind her. Closer than wave 13. Ledge climb and cinder slide panels: the same as wave 13. The other 7 visual rows each show their subject. No hand is behind her head. In V4 the draw hand is at the cheek, outside the wrap.

### Not re-run

A101 (D3), the rung rows, hour two, the 4x throttle seal test, and a page row for stowed-piece gaps (none exists yet).

Chrome sessions (seconds): Tier 0 boot 12; kept B 828; kept A first half 325; kept A second half 217; memory/A100 128; first hour 852; A9 alone 12. About 40 minutes in all. No session was over the 15-minute cap.

## Milestone 4 wave 13 final check (Dec 8 2026)

Measured at **a5aa95e1**, the head of `r5/m4`, in a clean detached worktree on port 5300 (0 changed files at the start and end of every session; removed through git afterwards). No code was edited and nothing was committed. Node rows ran first, then one Chrome session at a time from 04:15 to 06:05 UTC. Each session waited for a 1-minute load under 3 (A9 alone: under 2.5). Game code changed since wave 12 (2f7b9fa2 `malpais-region.js`, f77cbbf3 `kitClear.js`), so the kept stack, hour two and the rung rows were re-run.

### Does wave 0 exit?

**Yes. All 5 exit lines pass at a5aa95e1.**

| exit line | result | numbers |
|---|---|---|
| Kept stack holds | **PASS** | 80 of 80. B: 21 of 21 action rows, plus 8 visual rows judged by eye. A2: 25 of 25. A1: 25 of 25 graded in the session; `A9-perf-budget` was PENDING there (load 3.53). A9 alone (load 2.11): PASS, 59.9 fps, scene GPU 11.17 ms, 133 draws. |
| First hour, 2 chained runs (R-M4-45: each its own session) | **PASS** | Run 1 (load 2.82 at start): 28/28, 1 frame over 33 ms, 0 over 50 ms, worst 33.8 ms (leg 1, the cross), lowest hp 75, 900 s of Chrome. Run 2 (load 2.76): 28/28, 1 over 33 ms, 0 over 50 ms, worst 41.4 ms (leg 1, the cross), lowest hp 80, 750 s. `A-late-programs` PASS in every leg. Both "count for the row". |
| Hour two 27/27, chained | **PASS** | 27/27 (10/10, 6/6, 11/11). Worst frame per leg 18.7 / 25.0 / 33.5 ms. 0 over 50 ms, 0 unnamed. Lowest hp 103. 1,124 s of Chrome. |
| Rung rows pass | **PASS** | Node rung row, rungs 1-4 PASS. Smallest stow gap 0.0041 / 0.0065 / 0.0063 / 0.0058 m (bar 0.004), the same as wave 11. Rung 4 passes every graded row. Roll-kit: 0 of 4 rolls fail on every rung. Weapon rows, one page each: Starter 10 of 10, rung 4 10 of 10. |
| D3 rows (R-M4-43, quiet machine) | **PASS** | Load 2.94 at the start of the session. **A101: 10 of 10 fresh pages** (5 Starter, 5 Veil), 0 deaths. **A100: 9 of 9 in the session**; the 10th page (Veil #5) was not run ("budget": the session ran out of time). It ran alone in a second session (load 2.20): PASS. So A100 is 10 of 10. |

Tier 0: PASS, 10 of 10. 766 tests pass, 0 fail. First load 55.71 of 60 MB. 0 broken imports. Boot 3.5 s, 0 errors.

### D3 numbers (R-M4-42 holds in game time)

- A101 click to first swing, game time: 0.385-0.439 s on the 30 graded clicks (bar 0.45). One Veil page had a slow click frame: 1.556 s real time for 0.439 s of game time; it passed.
- Every hold played a heavy (30 of 30) and every click a light (30 of 30).
- Hold cases (not graded on the 0.45 bar): 0.385-0.461 s game time.
- Worst left palm to haft: 0.0207-0.0314 m (bar 0.0425).
- A100: sprint 0.254-0.270 m; dodge in the strap frame 0.257-0.288 m.
- Node lance click: 0.383 s at idle, jog and sprint; 0.017 s with the lance in hand; 0 failing clauses.
- The session's load rose to 62 by its end; no page died. The memory guard logged no kill from 04:12 to 06:06 UTC. The lowest free memory in its telemetry was 30 %, during the A1 session.

### R-M4-44, seal-1

- Both chained runs fired every seal-1 shot from `sealDraw` (`drawReady` true on all 9 shots).
- Shot times: run 1 1.1 / 2.0 / 3.0 / 4.6 s (a 5th arrow at 6.7 s, after the stall); run 2 1.1 / 2.0 / 2.9 / 4.7 s. Draw at release 1.00 / 0.76 / 0.76 / 1.00 and 1.00 / 0.75 / 0.75 / 1.00. Every seal-1 arrow hit.
- The machine was quiet, so neither page was slow. **The slow-page half of R-M4-44 is still not shown in Chrome.**

### Visual rows

The 8 kept visual rows each show their subject. No hand is behind her head. In V4's second lens the draw hand is at the cheek, outside the wrap, and the bow arm is clear of the chest. V-traversal, steps panel: the lance stands upright and apart from her back; at 05a4c9eb it leaned on her back. The row is not graded on this, but it is a look regression to check (see backlog).

Chrome sessions (seconds): Tier 0 46; D3 696; first hour 901 / 751; kept B / A2 / A1 811 / 218 / 325; hour two 1,127; Starter weapon rows 527; rung 4 weapon rows 527; A100 Veil #5 34; A9 alone 12. About 83 minutes in all. Hour two (1,127 s) and first-hour run 1 (901 s) are at or over the 15-minute cap.

## Milestone 4 wave 12 final check (Dec 7 2026)

Measured at **a401e2b5**, the head of `r5/m4`, in a clean detached worktree on port 5300 (0 changed files at the start and end). One A101 test run used a second clean worktree at 9fddcb43. I removed both through git afterwards. I edited no code and committed nothing. Commits since wave 11: 9fddcb43 (the first-hour runner's seal volley) and a401e2b5 (the page-death recorder in `session.mjs`). No game code changed.

### Does wave 0 exit?

**No. 4 of 5 exit lines pass. The D3 line fails at the head.**

| exit line | result | numbers |
|---|---|---|
| First hour, 2 chained runs in a row (R-M4-40) | **PASS** | Run 1: 28/28, 0 frames over 50 ms, 1 over 33 ms, worst 41.3 ms (the cross; the game's own code took 9.8 ms of it), lowest hp 65. Run 2: 28/28, 0 over 50 ms, 0 over 33 ms, worst 33.3 ms, lowest hp 63. `A-late-programs` PASS in every leg. Both runs "count for the row". |
| D3 rows | **FAIL** | A100: 10 of 10 fresh pages (5 Starter, 5 Veil). A101, session 1: **3 of 10** (4 pages died, 3 Starter pages failed). A101, session 2 at the head: **9 of 10**, 0 deaths. |
| Kept stack, hour two, rung rows | not re-run | No game code changed. They passed at 05a4c9eb. |

Tier 0: PASS, 10 of 10. 755 tests pass, 0 fail. First load 55.71 of 60 MB. 0 broken imports. Boot 3.5 s, 0 errors.

### R-M4-40, the seal-1 flake

- Both runs shot seal-1's first volley at the fast pace: arrows at 1.1 / 2.0 / 3.0 / 4.7 s and 1.1 / 2.1 / 3.1 / 4.7 s. The third arrow left in the stall each time (stall time 2.16 s and 2.22 s). All 4 hits landed on seals in each run.
- So these two runs do not test the fix. Since 9fddcb43, 1 of 4 chained runs (the lane's run 1) still had the slow pace.
- The cause is found only in part, and the fix is not shown to work.

### A101 at the head

| session | code | A101 | failures |
|---|---|---|---|
| 1 (load average 30-40) | a401e2b5 | 3/10 | 4 deaths ("Target closed"), all in the grading step, 28-33 s in. 3 Starter fails: "the bow never came into her hand within 1.2 s". Those pages had single frames of 1.44-1.90 s; the game clock moved only 0.07-0.95 s in the 1.2 s window. |
| 2 (test run) | 9fddcb43, without the recorder | 9/10 | Starter sprint hold: "asked for a heavy and a light played" (0.715 s real time, 0.429 s game time). |
| 3 (load 3 at the start, 24 at the end) | a401e2b5 | 9/10 | Starter jog hold: the same clause (0.957 s real time, 0.429 s game time). |

- The recorder caught all 4 deaths. In each, the only event was the page opening ("new-page"); no crash, close or disconnect event fired first.
- Memory at each death: machine 77-85 % free, pressure level 1.
- The last lines before the deaths: "the Malpais prewarm did not run: Cannot read properties of null (reading 'dispose')" on all 4 pages. On 2 Veil pages, also `system "Player.update" threw: TypeError: Cannot read properties of undefined (reading 'at')`.
- Chrome's total MB grew between rows in session 1, from 7,555 to 11,346. I did not check whether that is real growth or shared memory counted more than once.
- Every graded grip number passed on every page that finished. Worst left palm 0.0226-0.0299 m (bar 0.0425). Click to first swing 0.386-0.417 s of game time (bar 0.45).

Chrome sessions (seconds): Tier 0 boot 10; first hour 769 / 755; D3 (A100 + A101) 755; A101 at 9fddcb43 459; A101 at the head 460. Total about 53 minutes.

## Milestone 4 wave 11 final check (Dec 7 2026)

Measured at **05a4c9eb**, the head of `r5/m4`. I used a clean detached worktree on port 5300. It had 0 changed files at the start and end of every session. I removed it through git afterwards. I edited no code and committed nothing. The Node rows ran first. Chrome then ran one session at a time from 13:23 to 15:16 UTC, about 113 minutes in all. The commits since wave 10:
- e34241c7: A101's click clause is timed on the game's own clock (R-M4-38). Only a gate tool changed.
- 76096f37: the kit's cloth check reads far fewer cloth points a frame (R-M4-37).
- 05a4c9eb: in a roll, the quiver is packed 0.11 m in toward her hip (was 0.1).

### The two answers

**(a) Wave 0 does not exit as the line is written. 4 of 5 exit lines pass. The first hour fails: run 1 lost a beat.** The slow frames are fixed: no first-hour or hour-two run has a frame over 50 ms.

| exit line | result | numbers at 05a4c9eb |
|---|---|---|
| Kept stack holds | **PASS** | 80 of 80. B: 21 of 21 action rows, plus 8 visual rows judged by eye. A2: 25 of 25. A1: 26 of 26, including `A9-perf-budget` in the session (quiet box, load 2.72): 133 draws, 59.9 fps, GPU 11.37 ms. A9 alone (load 2.16): PASS, 59.9 fps, GPU 11.18 ms. |
| First hour, 2 chained runs | **FAIL** | **Run 1: FAIL**, 21 of 28 beats. Leg 2 beat `seal-1` failed: "not built: fail-soft: the Screed cut 3 walls (wall-1, wall-2, wall-3)". Leg 3 did not run. That run's frames were fine: 1 over 33 ms, 0 over 50 ms, worst 41.4 ms at the cross. The game's own code took 9 ms of that frame; the other 32.4 ms was the browser. Lowest hp 61. **Run 2: PASS**, 28 of 28, 0 frames over 33 ms, worst 25.1 ms, lowest hp 70. **Run 3** (an extra run, not part of the line): **PASS**, 28 of 28, 1 over 33 ms, 0 over 50 ms, worst 42 ms at the cross (the browser again, not the game), lowest hp 85. Every leg of every run: 0 shaders built in play. |
| Hour two 27/27, chained | **PASS** | 27 of 27 (10/10, 6/6, 11/11). Worst frame per leg 18.5 / 24.1 / 33.2 ms. 0 over 50 ms. Lowest hp 91. 0 shaders built in play. |
| Rung rows pass | **PASS** | Node rung row, rungs 1-4 all pass. Smallest stow gap per rung: **0.0041** / 0.0065 / 0.0063 / 0.0058 m (bar 0.004). Rung 1's smallest is now the bow (the quiver is 0.0079 m). Rung 4 passes every graded row, C1 included. Roll-kit: 0 of 4 rolls fail on every rung. Rung 4's sprint roll leans 119.7 deg (bar 120). Weapon rows, one page each: Starter 10 of 10, rung 4 10 of 10. |
| D3 rows pass | **PASS** | **A101:** Starter 5 of 5 fresh pages. Veil 4 of 5 in the main session; page 5 crashed before it was graded ("Protocol error (Runtime.evaluate): Target closed"). A re-run of 2 Veil pages: 2 of 2 pass. So 6 of 6 graded Veil pages pass. Every click from holstered took 0.385-0.416 s of game time (bar 0.45). Worst left palm 0.0255 m (bar 0.0425). **A100:** 10 of 10 fresh pages. Sprint 0.251-0.270 m. Dodge in the strap frame 0.256-0.263 m. Node lance click: 0.383 s at idle, jog and sprint, 0.017 s with the lance in hand, 0 failing clauses. |

**(b) No.** The side roll is still switched OFF (`SIDE_ROLL` false), so the roll is the old roll. I filmed no roll frames. The Node roll row with the side roll off: 0 of 5 rolls fail the kept clauses on any rung. R-M4-20 fails 5 of 5 on every rung:

| R-M4-20 clause (Node roll row, 5 rolls) | rung 1 | rung 2 | rung 3 | rung 4 |
|---|---|---|---|---|
| left shoulder touches first | yes | **no** | yes | yes |
| most a joint turns in one step (bar 25 deg) | **30.7-32.6** | **24.6-34.8** | **30.2-31.4** | **32.6-32.9** |
| kit off her back (bar 0.15 m) | **0.33-0.35** | **0.32-0.34** | **0.24-0.36** | **0.28-0.36** |

Page roll rows: stand and jog both PASS.

### Lane claims checked

- **Kit lane, "no frame over 50 ms in the first hour (twice) or hour two": confirmed.** 3 first-hour runs and 1 hour-two run, 0 frames over 50 ms. No slow frame named the kit check.
- **Kit lane, "rung 1 quiver 0.0079 m; smallest gaps 0.0041 / 0.0065 / 0.0063 / 0.0058 m": confirmed**, the same numbers. The rung 1 margin is 0.1 mm.
- **Kit lane, "rung 4 sprint roll leans 119.7 deg": confirmed** (bar 120).
- **Kit lane, "kit check worst 4.4 ms in Node": not checked.** My timing hook read 0 ms per call, so it was not on the path the row uses. I have no number.
- **Kit lane, "first hour passes twice": not held.** My run 1 lost the `seal-1` beat (the Screed cut her 3 walls). This beat failed the same way in earlier waves too. It is a game beat, not a frame.
- **A101 lane, "5 of 5 on each outfit": confirmed, with a crash.** A fresh Veil page closed mid-row ("Target closed"). This is the second such crash in two sessions (the lane's was on a Starter page). Re-run pages passed.
- **A101 lane, "a slow page is covered only by the Node test": now seen on real pages, but not on a graded clause.** On fresh pages the ungraded "hold" cases ran at 52.6 ms frames (Starter page 3: 1.046 s real time, 0.462 s game time) and 125 ms frames (Veil page 2: 2.306 s real time, 0.493 s game time). Every graded click ran at 15.7-17.1 ms frames.
- **Roll lane, "side roll still off, no commits": confirmed.** `shoulderRoll.js` last changed at 2d2ff480. I did not re-run the side-roll-on numbers.

### Gates (all at 05a4c9eb)

| row | result | numbers |
|---|---|---|
| Tier 0 | **PASS, 10 of 10** | `node-test` 753 pass, 0 fail. First load 55.71 of 60 MB. 0 broken imports. Boot 3.6 s, 0 errors. |
| Kept stack | PASS, 80 of 80 | The 8 visual rows were judged by eye. Each shows its subject. No hand is behind her head. In V4's second lens the draw hand is at the cheek, outside the wrap. |
| Weapon rows, session pages | PASS | Starter 10 of 10, rung 4 10 of 10. |
| Fresh pages | 21 of 22 graded pass, 1 crash | A101: 11 of 11 graded (plus 1 crash). A100: 10 of 10. |

Chrome sessions (seconds): Tier 0 46; Starter weapon rows 522; rung 4 weapon rows 522; fresh pages 715; page roll rows 17; kept stack B / A2 / A1 810 / 219 / 323; first hour 777 / 744 / 810; hour two 1,129; A9 alone 12; A101 Veil re-run 97.

## Milestone 4 wave 10 final check (Dec 7 2026)

Measured at **01d18670**, the head of `r5/m4`. I used a clean detached worktree on port 5300. It had 0 changed files at the start and end of every session, and I removed it through git afterwards. No code was edited and nothing was committed. Node rows ran first. Chrome then ran one session at a time from 10:16 to 11:57 UTC, about 98 minutes in all. The commits since wave 9:
- ad54c0a5, 01d18670: the lance pull-in works only at a sprint on her feet, and starts at 0.27 m.
- 6575ef8f, 7b1588f1: rows only.
- 2d2ff480: the side roll, still switched OFF.
- 09314463: see-through wreck shaders are now built during the warm-up.
- 2f0ea739: runners only.

### The two answers

**(a) Wave 0 does not exit. 2 of 5 exit lines pass: the kept stack and hour two.**

| exit line | result | numbers at 01d18670 |
|---|---|---|
| Kept stack holds | **PASS** | 80 of 80. B: 21 of 21 action rows, plus 8 visual rows judged by eye. A2: 25 of 25. A1: 25 of 25 graded. `A9-perf-budget` was PENDING in the session (load 4.16). Run alone on a quiet box (load 2.33): PASS, 133 draws, 59.9 fps, GPU 10.91 ms. |
| First hour, 2 chained runs (R-M4-34) | **FAIL** | **Run 1: PASS** (load 2.41). 28/28 beats, lowest hp 36. 2 frames over 33 ms and 0 over 50 ms; worst 41.9 ms. That frame was a key event outside the game's frame (`onkeydown` 31 ms). The other slow frame was 41.6 ms at `plumb-2`: `HeroStowKit.clearCloth` 33.6 ms. **Run 2: FAIL** on C5 (load 2.05). 28/28 beats, lowest hp 63. 4 frames over 33 ms and **1 over 50 ms: 50.1 ms at `plumb-2`, leg 2**. It is named: `Player.update` 44 ms, `HeroRig.update` 35.2 ms, `HeroStowKit.clearCloth` 35.1 ms. The frame before it was 41.3 ms, with `clearCloth` 36 ms. `A-late-programs` PASS in every leg of both runs: 0 shaders built in play. |
| Hour two 27/27, chained (R-M4-35) | **PASS** | 27/27 (10/10, 6/6, 11/11). Worst frame per leg 18.3 / 25.8 / 33.2 ms. 0 frames over 50 ms, 0 unnamed. Lowest hp 91. `A-late-programs` PASS in every leg. |
| Rung rows pass | **FAIL** | Node rung row, rung 1: **stow 0.0037 m** (bar 0.004): the quiver during the roll, step 24. Rungs 2-4 PASS: stow 0.0065 / 0.0063 / 0.0055 m. Rung 4 passes every graded row, including C1 (hem 0.0028 m deep, bar 0.003). Roll-kit: 0 of 4 rolls fail on every rung; worst trunk tilt on rung 4 is 118.9 deg (bar 119). Weapon rows, one page each: Starter 10 of 10, rung 4 10 of 10. |
| D3 rows pass | **FAIL** | **A101: 9 of 10 fresh pages.** The Veil passed 5 of 5. Starter page 3 failed one clause: "from holstered, idle click: 0.569 s to the first swing frame at 24.8 ms frames" (R-M4-19 bar 0.45 s). That page's longest frames were 28.9 / 21.2 / 20.7 ms, with 0 over 50 ms and 0 shaders linked. The bow came back to her hand within 0.713 s. **A100: 10 of 10 fresh pages** (5 Starter, 5 Veil). Sprint 0.253-0.270 m. Dodge in the strap frame 0.256-0.261 m. A101 and A100 also passed on both session pages. Node lance click: 0.383 s at idle, jog and sprint; 0.017 s with the lance already in hand; 0 failing clauses. |

**(b) No.** The side roll is still switched OFF (`SIDE_ROLL` false), so the roll is the wave 8 and wave 9 roll. No frames were filmed. The Node roll row, side roll off, 0 of 5 rolls failing the kept clauses on every rung:

| R-M4-20 clause (Node roll row, 5 rolls per rung) | rung 1 | rung 4 |
|---|---|---|
| left shoulder touches first | 5/5 | 5/5 |
| lowest point, k 0.26-0.38 (bar 0.06 m) | -0.003 to -0.002 (pass) | -0.003 (pass) |
| kit off her back (bar 0.15 m) | **0.28-0.36** | **0.28-0.36** |
| most a joint turns in one step (bar 25 deg) | **32.5-33.9** | **32.6-33.5** |

Page roll rows: stand and jog both PASS. Kit 0.0331 / 0.0348 m under the ground. On the stand page the back of her left shoulder touches first. On the jog page, no first touch was recorded (`firstTouch` was empty).

### Lane claims checked

- **"The A100 dodge leg reads over 0.30 m while the row says PASS": refuted.** Since M2 fix wave 3 (ruling 4), the kept-stack RESTATED patch grades the dodge leg's four geometric clauses in the strap frame. The upright-frame `midMax` is reported but not graded. On 10 fresh pages the strap reading was 0.256-0.261 m and the upright reading 0.326-0.356 m.
- **"Rung 1 Node row fails by 0.3 mm": confirmed.** 0.0037 m, the quiver in the roll at step 24.
- **"A101 failed on 2 of 5 rung 4 pages": not reproduced.** The Veil passed 5 of 5 here. The one failure was on a Starter page, and it was the click-time clause during slow frames, not a late bow.
- **"The first hour passes twice at 2f0ea739": not held at 01d18670.** Run 2 has a 50.1 ms frame. The late-shader fix (09314463) holds: 0 shaders built in play in any leg.
- **"`clearCloth` is the slow code": confirmed.** It took 33.6, 36.0 and 35.1 ms in the three slowest first-hour frames that ran game code.
- **Roll lane (side roll off): confirmed.** The kept roll clauses fail 0 of 5 on every rung. Roll-kit fails 0 of 4 on every rung.

### Gates (all at 01d18670)

| row | result | numbers |
|---|---|---|
| Tier 0 | **9 of 10 in the session** | `node-test` 746 pass, 1 fail. The failing test was `src/world/impostors/impostors.test.mjs` ("the view grid"), run while the Node rows were running. Re-run alone: 747 pass, 0 fail. First load 55.7 of 60 MB. 0 broken imports. Boot 3.5 s, 0 errors. |
| Kept stack | PASS, 80 of 80 | The 8 visual rows were judged by eye. Each shows its subject. No hand is behind her head. In V4's second lens the draw hand sits at the cheek, outside the wrap. |
| Weapon rows, session pages | PASS | Starter 10 of 10, rung 4 10 of 10. |
| Fresh pages | 19 of 20 | A101: 9 of 10. A100: 10 of 10. |

Chrome sessions (seconds): Tier 0 47; Starter weapon rows 523; rung 4 weapon rows 522; fresh pages 717; page roll rows 17; kept stack B / A2 / A1 810 / 215 / 324; first hour 815 / 758; hour two 1,126; A9 alone 12.

## Milestone 4 wave 9 final check (Dec 7 2026)

Measured at **4188c31c**, the head of `r5/m4`, in a clean detached worktree on port 5300 (0 changed files at the start
and end of every session; removed through git afterwards). No code was edited and nothing was committed. Node rows ran
first; Chrome ran one session at a time from 07:09 UTC. The commits since wave 8 are cd4dcabd (`kitClear.js`: the
stowed lance is pulled in toward her back past 0.265 m), d664cfe3 (gate rows only), 724cedbf (the side roll, switched
OFF) and 4188c31c (`melee.js`: the lance's stow and draw waits).

### The two answers

**(a) Wave 0 does not exit: 2 of 5 exit lines pass (the kept stack, the D3 rows).** The weapon rows now pass on all
42 pages run, but cd4dcabd breaks the rung 4 Node row and the rung 4 roll-kit row, and first-hour run 1 fails.

| exit line | result | numbers at 4188c31c |
|---|---|---|
| Kept stack holds | **PASS** | 80 of 80 (see Gates). |
| First hour, 2 chained runs (re-run: `melee.js` and `kitClear.js` changed) | **FAIL** | Run 1 (load 1.5 at start): 28/28 beats, but **death 1 at climb, lowest hp 6** (HR8 FAIL), and one **158.3 ms frame** at 215.5 s (climb), named: first use of `r5-peg-hull` (481.5 ms and 144.8 ms; `A-late-programs` FAIL, 2 linked in leg 1). Run 2 (load 2.3): 28/28, lowest hp 51, 0 over 33 ms, max 33.3 ms, `A-late-programs` PASS. |
| Hour two 27/27, chained | **PASS** on beats | 27/27 (10/10, 6/6, 11/11), lowest hp 46, `A-late-programs` PASS every leg. Worst frame per leg 18.4 / 33.7 / 50.2 ms; leg 6 has 2 frames over 50 ms (50.2, 50.1), cause "unattributed". |
| Rung rows pass | **FAIL** | Node rung row, rung 4: **stow 0.0014 m** (the lance, while she climbs over a ledge; bar 0.004) and **C1 0.0068 m** (a coat hem in her leg; bar 0.003). Rungs 1-3 PASS (stow 0.0041 / 0.0065 / 0.0063 m). Bisected in Node on clean trees: at 815fd03e rung 4 passes (stow 0.0055 m, C1 0.0028 m); at cd4dcabd and every commit after it, it fails with the same numbers. So the A100 fix (cd4dcabd) causes it. Pages: the rung 4 weapon session 10 of 10; `A-stow-clearance` 10 of 10 fresh pages (5 Starter, 5 Veil), worst gap 0.088-0.111 m. |
| D3 rows pass | **PASS** | A101: 5 of 5 fresh Starter pages and 5 of 5 fresh Veil pages, plus both session pages (12 of 12); worst left palm 0.0228-0.0250 m (bar 0.0425). A100: 5 of 5 Starter and 5 of 5 Veil fresh pages, plus both session pages; sprint 0.245-0.265 m, worst leg 0.286 m (dodge; bar 0.30). Lance click in Node (R-M4-19): 0.383 s idle/jog/sprint, 0.017 s with the lance in hand; 0 failing clauses. |

Weapon rows, one page each (10 rows: A100-A107, A-stow-clearance, A16): Starter 10 of 10, rung 4 10 of 10.

**(b) The roll does not read as a side shoulder roll in any mid frame.** The side roll (724cedbf) is committed switched
OFF, so the roll is the wave 8 roll. 32 frames filmed and judged (rungs 1 and 4, side-on and three-quarter,
k 0.10-0.62): the same as wave 8. k 0.28: head down, the bow and lance pointing into the ground. k 0.32-0.36: upside
down with a boot in the air, then on her back with her legs up. Rung 4 adds a dark coat panel standing up at
k 0.28-0.32. k 0.44-0.62: rising, reads right.

| R-M4-20 / R-M4-30 clause (Node roll row, 5 rolls a rung) | rung 1 | rung 4 |
|---|---|---|
| left shoulder touches first | 5/5 | 5/5 |
| lowest point, k 0.26-0.38 (bar 0.06 m) | **0.073-0.106** | **0.071-0.101** |
| kit off her back (bar 0.15 m) | **0.29-0.36** | **0.28-0.36** |
| most a joint turns in a step (bar 25 deg) | **31.0-32.6** | **32.6-33.1** |

Kept roll clauses (R-M4-28): roll row 0 of 5 fail on every rung. **Roll-kit FAILS on rung 4: 2 of 4** (jog trunk tilt
121.2 deg, sprint 120.3 deg, bar 120); rungs 1-3 0 of 4 fail (kit at most 0.0361 m under, bar 0.05). Bisected in Node:
at 815fd03e rung 4 passes (tilt at most 118.9 deg); at cd4dcabd and 724cedbf it fails with the same numbers. Page roll rows (stand, jog) PASS: kit 0.0332 / 0.0346 m under, body 0.0001 /
0.0055 m under; the back of the left shoulder touches first.

### Gates (all at 4188c31c)

| row | result | numbers |
|---|---|---|
| Tier 0 | PASS, 10 of 10 | First load 55.7 of 60 MB. Imports 0 broken. Tests 747 pass, 0 fail. Boot 3.6 s, 0 errors. |
| Kept stack | **PASS, 80 of 80** | B 21 of 21 action rows + 8 visual rows judged by eye (each shows its subject; no hand behind her head; in V4's second lens the draw hand is at the cheek, outside the wrap). A2 25 of 25. A1 25 of 25 graded; `A9-perf-budget` PENDING in the session (load 5.05: 133 draws, 59.9 fps, GPU 10.61 ms reported only); run alone on a quiet box (load 2.23): PASS, 133 draws, 59.9 fps, GPU 11.36 ms. |
| Weapon rows, Starter / rung 4 session pages | PASS, 10 of 10 / 10 of 10 | |
| Fresh pages | PASS, 30 of 30 | A101 10, A100 10, A-stow-clearance 10 |

Chrome sessions (seconds): Tier 0 47; roll frames rung 1 / rung 4 116 / 124; weapon rows Starter / rung 4 522 / 523;
fresh A101 + A100 pages 705 (the A-stow-clearance copies did not fit the 840 s session budget and ran in their own
session, 497); page roll rows 17; kept stack B / A2 / A1 807 / 216 / 322; first hour 964 / 750; hour two 1,127; A9
alone 12. About 113 minutes in all.

### Each fix, re-run

- **A100 (cd4dcabd): the row passes, but it breaks two other rows.** A100 12 of 12 pages. Rung 4 Node rung row
  (stow 0.0014 m, C1 0.0068 m) and rung 4 roll-kit (tilt 121.2 deg) fail from this commit on.
- **A101 (4188c31c): passes.** 12 of 12 pages, the bow back in her hand every time.
- **A-stow-clearance (R-M4-32): passes on 12 of 12 pages.** The cause of wave 8's 0.040 m was not found by this check.
- **Side roll (724cedbf): switched off; the roll is unchanged.** R-M4-20/R-M4-30 fail on all 20 Node rolls.

## Milestone 4 wave 8 final check (Dec 7 2026)

Measured at **92bbfc82**, the head of `r5/m4`, in a clean detached worktree on port 5300. The worktree had 0 changed
files at the start and at the end of every session, and was removed afterwards through git. No code was edited, and
nothing was committed or pushed. Node rows ran first, alongside the Tier 0 boot and the filmed frames; no Node work ran
during the timed runs. Chrome ran one session at a time through slot1, 04:20 to 06:31 UTC, about 131 minutes in all.
Raw frames are deleted; small JPGs, contact sheets, run reports and the gate logs are kept.

| session | seconds |
|---|---|
| Tier 0 boot | 47 (whole step) |
| frames: look, Tavo, Harp, Flank, click draw, roll rung 1 (54) / roll rung 4 (16) | 394 / 123 |
| kept stack B / A2 / A1 (29 / 25 / 26 rows) | 807 / 216 / 323 |
| Starter weapon rows / rung 4 weapon rows | 522 / 522 |
| A101@pan-1, 10 fresh pages / A101@pan-4, 10 fresh pages | 448 / 447 |
| A100@pan-1, 6 fresh pages / A100@pan-4, 5 fresh pages | 151 / 128 |
| page roll rows (stand, jog) | 17 |
| frame costs (`attrib.mjs --probe d1`: F70, F96, F72-laurel, F73-look, F82, F83) | 410 |
| first hour, runs 1 / 2 | 905 / 790 |
| hour two, chained | 1,127 |
| hour three leg 7 (`--blockout`, handoff from this hour two) | 204 |
| F70 again with `--shoot-unstaged` (its staging refused it) | 18 |
| `A9-perf-budget` again on a quiet box | 12 |
| `A-stow-clearance@pan-4`, 5 fresh pages | 250 |

### The six answers

**(a) Wave 0 does not exit.** Three exit lines pass (the kept stack, the first hour, hour two). Two fail: the rung lines (`A-stow-clearance@pan-4` failed on the rung 4 session page, then passed on 5 of 5 fresh pages) and the D3 rows (A101 18 of 20 fresh pages on a clause that is not the palm; A100 5 of 6 fresh Starter pages). R-M4-24's palm margin is met on every page.

| exit line | result | numbers at 92bbfc82 |
|---|---|---|
| Kept stack holds | **PASS** | 80 of 80: A1 26/26, A2 25/25, B 21/21 action rows. `A9-perf-budget` was PENDING in the A1 session (1-min load 3.12, not a quiet box; 133 draws, 59.9 fps, GPU 10.48 ms reported only) and PASS when run alone on a quiet box (load 2.62: 133 draws, 59.9 fps median, GPU 12.08 ms). The 8 visual rows (V1, V2, V3, V4, V13, V21, V49, V-traversal) judged by eye: each shows its subject; no arm or hand behind the head; in V4's second lens the draw hand sits at the cheek, outside the wrap. |
| First hour, 2 chained runs, every frame over 50 ms named | **PASS** | Run 1: 28/28, 94,668 frames in 13.4 min, 2 over 33 ms (34.2 ms in leg 1: the game's frame code ran 21 ms and nothing loaded, the other 13.2 ms was the browser; 41.9 ms at `plumb-2`, leg 2), 0 over 50 ms, lowest hp 75. Run 2: 28/28, 80,267 frames in 11.5 min, 0 over 33 ms, max 31.8 ms, lowest hp 75. `A-late-programs` PASS in every leg. Both runs count for the row. No frame over 100 ms (R-M4-8 holds). |
| Hour two 27/27, chained | **PASS** | 27/27 (10/10, 6/6, 11/11). Worst frame per leg 18.5 / 25.0 / 33.3 ms; 0 counted over 33 ms. Lowest beat hp 103. `A-late-programs` PASS in all 3 legs. The run counts for the row (tree clean). |
| Rung rows pass | **FAIL** | Node rung row: rungs 1-4 PASS. Stow gap 0.0041 / 0.0065 / 0.0063 / 0.0055 m (bar 0.004; rung 1's lowest is the bow, 0.1 mm over its bar). Rung 4 C1 deepest 0.0028 m (bar 0.003). Page, one session at rung 4: **9 of 10**: `A-stow-clearance@pan-4` FAIL, at a sprint the stowed bow came 0.040 m from a calf/heel capsule. On 5 fresh pages afterwards it passed 5 of 5 (sprint leg gap 0.096-0.110 m, the lance closest). Under R-M4-6 the session page's failure still fails the line. It passed on the rung 4 page at 70515a8c and at 2861b9b0. |
| D3 rows pass, or a ruling asked | **FAIL** | See the D3 table below. A101's left palm now has real margin on every page, but 2 of 20 fresh pages fail another clause, and A100 fails on 1 of 6 fresh Starter pages. |

D3 rows (R-M4-24, R-M4-25, R-M4-19):

| row | result | numbers at 92bbfc82 |
|---|---|---|
| A101, left palm (R-M4-24: worst <= 0.0425 m on 10 + 10 fresh pages) | **PASS on the palm** | Starter: 10 fresh pages, worst left palm 0.0238-0.0249 m per page. Veil: 10 fresh pages, 0.0235-0.0249 m. The session pages: 0.0277 m (Starter), 0.0243 m (Veil). Wave 7 read 0.051-0.052 m. |
| A101, the whole row on those 20 pages | **FAIL, 18 of 20** | Starter page 8: "aim after a swing (idle): the bow never came into her hand within 1.2 s". Veil page 10: the same clause at a jog. The lance lane met this clause on 1 of its pages; the check at 2861b9b0 saw it on 0 of 22. |
| A100 (the holstered lance's middle within 0.30 m of her upper back) | **FAIL** | Starter, 6 fresh pages: 5 of 6 pass; page 3 sprint 0.305 m. The others 0.250-0.293 m. Veil, 5 fresh pages: 5 of 5 (0.265-0.292 m). Session pages: 0.252 m (Starter), 0.267 m (Veil). |
| Clicks to the first swing on the pages (R-M4-25: <= 0.43 s) | **PASS** | 0.383-0.416 s over every A101 swing on all 22 pages. |
| Lance click from holstered, Node (R-M4-19) | **PASS** | Table below. |
| Handling bench / gaff loop / gaff bench / lance rows bench | unchanged | 50 failing clauses in 16 of 26 cases / 8 in 4 of 6 / 19 of 19 pass / 0 clauses in 6 runs. |

Lance click from holstered, Node handling bench (`--only click,clickJog,clickSprint,clickHeld,clickHeldJog`):

| clause | idle | jog | sprint |
|---|---|---|---|
| wrist step, bar 0.08 m (jog and sprint against her chest) | 0.0748 | 0.0713 | 0.0749 |
| click to first swing, bar 0.45 s | 0.383 | 0.383 | 0.383 |
| elbow swing, bar 25 deg a step | 20.4 | 19.1 | 22.5 |
| hip lead, bar at least 0.040 s | 0.083 | 0.083 | 0.167 |
| closest the blade comes to her face | 0.635 m | 0.537 m | 0.495 m |
| behind-head and head-plane steps | 0 | 0 | 0 |

With the lance in hand (`clickHeld`, `clickHeldJog`) the click reaches the first swing in 0.017 s (bar 0.35). The
idle wrist step rose from 0.0653 m (wave 7) to 0.0748 m; it still passes. By eye (16 frames, 0.1-0.4 s after the
click, standing and at a jog, side-on and from behind): no hand goes behind her head; at a jog the lance comes forward
low and level, blade ahead of her and below her face (the wave 7 fault, the blade passing in front of her face, is
gone in these frames). Standing side-on, the lance stays hidden behind her body for the first 0.3 s.

**(b) The roll does not read as a tight shoulder roll in any of the mid frames.** 32 frames (rung 1 and rung 4,
side-on and three-quarter, k 0.10-0.62), all filmed and judged. They look the same as wave 7's. k 0.28: head down, the
bow and lance pointing at the ground (side-on) or lying out on the ground beside her (three-quarter). k 0.32: upside
down with one boot at the sky. k 0.36: on her back, legs in the air. Rung 4 adds a dark coat panel standing up at
k 0.28-0.32. k 0.44-0.62: rising, reads right. The kit is not pinned to her back (R-M4-26 is not committed); the Node
stick strips (`stickstrip.mjs`, sprint and stand) show the same: at k 0.20 and 0.44 the bow and lance stick out level
across her, and from three-quarter at k 0.28-0.36 they lie on the ground along her body.

| R-M4-20 clause (Node roll row, 5 rolls a rung) | rung 1 | rung 2 | rung 3 | rung 4 |
|---|---|---|---|---|
| left shoulder touches first | 5/5 | **0/5** | 5/5 | 5/5 |
| lowest point, k 0.26-0.38 (bar 0.06 m) | **0.082-0.123** | 0.034-0.051 | **0.093-0.116** | **0.082-0.101** |
| kit off her back (bar 0.15 m moved off) | **0.156-0.225** | **0.173-0.209** | **0.181-0.256** | **0.155-0.248** |
| most a joint turns in a step (bar 25 deg) | **32.5-33.9** | **24.6-33.8** | **30.2-31.2** | **32.6-33.5** |

Kept roll clauses (R-M4-28): **PASS**. Roll row 20 of 20 kept clauses (rung 3 sprint: head 0.064 m above her hips with
both feet off; wave 7: 0.023 m under). Roll kit row 16 of 16 (kit at most 0.035 m under the ground, bar 0.05; trunk
tilt at most 119.3 deg on rung 3, bar 120: 0.7 deg of margin). Page roll rows (stand, jog) PASS: kit at most 0.0332 m
under, body at most 0.0054 m under, her head stays 0.226-0.231 m above her hips while both feet are off. Standing roll: the back of her left shoulder
first touches at k 0.255 (0.023 m at k 0.296). Jog roll: nothing comes within the 0.03 m touch line (lowest, the back
of the left shoulder, 0.081 m at k 0.281). At k 0.28 the kit lifts her 0.131 m (stand) and 0.185 m (jog); wave 7:
0.174 / 0.182 m.

**(c) F70 is not finished.** Its staging check refuses it: 7 of 39 trunks seen (8 needed; 9 at wave 7). Filmed again with `--shoot-unstaged` to judge it. By eye it looks about the same as wave 7, a little darker: the floor is still mostly one even leaf layer; the roots read as dark straps running down the slope; a few small mossy rocks; the stream and waterfall show only as a pale smudge far back; tree heather at the top right. Frame cost (`attrib.mjs --probe d1`, load 10-12 when the run started, so these may
read high): F70 11.0 ms (laurels 1.75 ms), F96 12.3 ms (laurels 2.55 ms, bar 3.6), **F72-laurel 15.0 ms (cap 14)**.
F96 by eye: closer than wave 7. The floor is damp and patchy (soil, leaf litter, moss) instead of a flat leaf sheet with
pale blotches; a few small rocks, roots as dark lines, tree heather and ferns at the edges, the stream a faint grey line.
F72-laurel by eye: the slope is still a bare, even tan-olive dune with a few ferns at its top edge. Lamps (R-M4-21,
`lamp-read.mjs` on this check's F96 stills): calm 1.41x the fog round it, wary 1.15x, hostile 1.15x (hue 333 deg, 0 deg
off #FF2D8C, chroma 0.36 against calm 0.10). By eye the hostile lamp is the easiest to see (a saturated pink disc);
the calm lamp is a pale tan disc. By the tool's brightness number the calm lamp is the brightest of the three.

**(d) Tavo is closer to Brea but not at her level, and no second Fogcatcher started.** FP1 PASS (face texel density
0.969 of Brea's, outfit 0.709, 29,129 triangles, 3 draws, 5 torso layers), FP2 PASS (nearest face salt-porter-2 at
8.57 mm, line 5.62), R-M4-23 PASS (own textures 5.24 MB, bar 6.5; six people 35.65 MB, line 40). By eye: the beard is
one modelled mass again (R-M4-27), made of overlapping clumps with an uneven lower edge; the shredded-paper strips of
wave 7 are gone. The moustache is a shaped mass and his lower lip shows. Still below Brea: close up the beard reads as
carved, feather-like plaster with a hard top edge on the cheek, the brows as a crumbly grey band, and the robe at 3 m
as a flat panel. Brea's face (freckles, lashes, shaped brows, stitched wrap) is far richer. Only Tavo's two files exist
for the Fogcatchers; no second person's code or model exists.

**(e) Mistfold is not finished by eye; the Harp is built but rough.** Town 57,411 + worn-ground layer 2,052 = 59,463
of 60,000 triangles (R-M4-15 PASS). Far hut 3,430 of 3,500. Mistfold Node tests 19 of 19. Harp: 2 draws, 0 emissive
(MF2 PASS in Node); every footing reaches the ground. F72-look's subject check PASS. From above (F72-look) the roofs now
read as patchy, lumpy laid sod with a crown at each smoke hole, a clear step from wave 7's smooth domes, but faint rings
still show and the grass between the huts is still a smooth, even green. F72-hutbrea and F77: the roofs read as laid
turf; a trodden path reaches the door; pale flat chips still lie on the path by the door in F77. The Harp (F73-look,
F73-winch, F73-trough): the frame is a thin dark-bronze lattice with five cables, winches, drip collars, a stone basin,
a pipe and a trough. Compared with the middle of wave 8 the grass around it lost its camouflage blotches; the kit itself
looks the same: box-like blocks, a flat slab and a plain coil, well below the Pan Houses' level. F73-look 13.3 ms
(cap 14; load 10-12).

**(f) The Flank's strata and the Pinned Cliff are started, not finished.** Node rows PASS (`flank-rows.mjs`): DF1 outline
(no straight vertical run over 3 m), DF1 beds (bands thicken and thin), DF2 (four rocks as separate bands), DF3 (12
heads, 3.0 m discs within 0.1 m, a cable from each into the sea, 0 emissive), DF4 (sabinas lean 225 +-15 deg, crowns
<= 10 % of the bench), DF11 (16.81 MB resident, 3.66 MB shipped). By eye, against the middle of wave 8: closer. The
bands now drift in colour and carry dark streaks, two tiers of rock faces stand above the wall, and the bench has light
and shade swells. Still: the bands are even, parallel stripes across the whole wall, the whole frame has a pink-red
cast, and the bench is a flat pink plain with scattered stones. F82-sea shows the wall, the headland and the sea at
golden hour; it reads best of the three. Twelve discs countable in F83. Frame cost: **F82 14.5 ms (cap 14) FAIL**,
F83 13.5 ms (load 10-12). The silhouette-layer count of DF1 was not measured here (no tool for it in this check).

### Each fix, re-run

- **Roll (dd582304): holds.** Roll kit 16 of 16 and the kept roll clauses 20 of 20, as reported. R-M4-20 fails on all
  20 rolls; the kit pin (R-M4-26) is not committed. The roll looks the same as at wave 7.
- **Lance (a52beb6b-71e86a58): the palm fix holds; the row does not pass.** Every A101 palm reading is 0.0235-0.0277 m.
  2 of 20 fresh pages fail "the bow never came into her hand within 1.2 s". A100 fails on Starter page 3 (0.305 m).
  Clicks 0.383-0.416 s on the pages.
- **Forest (b34490d6-bd358b94): F70's staging fails at 7 of 39 trunks, as reported.** F72-laurel 15.0 ms (lane: over
  its cap). The calm lamp's number is the highest of the three, as reported.
- **Tavo (dea9037e, 92bbfc82): numbers hold** (FP1, FP2, R-M4-23 as reported). Not at Brea's level by eye.
- **Mistfold and the Harp (8c836d6a-16d50e58): numbers hold** (town 59,463, far hut 3,430, 19 of 19 tests).
- **Flank (2cdd9456-fffab45f): Node rows hold.** F82 is still over its 14 ms cap (14.5 ms here at load 10-12; lane
  14.9 ms).
- **New regression:** `A-stow-clearance@pan-4` failed on the rung 4 session page (bow 0.040 m from a calf). It passed on 5 of 5 fresh pages after (gap 0.096-0.110 m). The hero commits since 2861b9b0 that could touch it are dd582304 (`kitClear.js`, `coatSwing.js`, both roll-only) and 651d96e8 (`meleeLayer.js`, the click draw); the cause was not found.

### Gates (all at 92bbfc82)

| row | result | numbers |
|---|---|---|
| Tier 0 | PASS, 10 of 10 | Build 4.93 MB of code. Name lint 0 hits. Licences 453 files against 57 rows. Asset budgets 0 over a cap. Texture ledger 161.67 of 175 MB. First load 55.7 of 60 MB. Imports 0 broken. Tests 747 pass, 0 fail. Boot 3.5 s, 0 errors. |
| Freeze (`row0.mjs`) | ran, 0 errors | |
| Hour three leg 7 on the page (`--blockout`) | 3 of 7 | walk-north PASS on grey 141.7 s of 156; fog-edge PASS on grey 7.6 s of 30; mistfold PASS on grey 10.6 s of 30; netter-whistle, tavo-harp, nesra, brazier-mistfold not built. hp 115 throughout. `A-late-programs` PASS. |
| Frames | 69 of 70 filmed, every subject check PASS but F70 | F70 refused: 7 of 39 trunks seen (8 needed). F02, F03, F05 the same as wave 7 (closer than the 2026-11-14 refilm); F48 the same as wave 7 (studio stand-in light). |

## Milestone 4 wave 7 final check (Dec 6-7 2026)

Measured at **70515a8c**, the head of `r5/m4`, in a clean detached worktree on port 5300. The worktree had 0 changed
files at the start and at the end of every session, and was removed afterwards through git. No code was edited, and
nothing was committed or pushed. Node rows ran first, and alongside the Tier 0 boot and the filmed frames. No Node work
ran during the timed runs. Chrome ran one session at a time through slot1, 22:28 to 00:20 UTC, about 112 minutes in
all. Raw frames are deleted; small JPGs, contact sheets, clips, run reports and the gate logs are kept.

| session | seconds |
|---|---|
| Tier 0 boot | 51 (whole step) |
| frames: look, Tavo, roll rung 1 (32) / roll rung 4 (16) | 213 / 123 |
| clips: click draw from holstered (7 lenses) | 85 |
| page roll rows (stand, jog) | 17 |
| kept stack B / A2 / A1 (29 / 25 / 26 rows) | 809 / 216 / 322 |
| Starter weapon rows / rung 4 weapon rows | 523 / 523 |
| A101@pan-1, 5 fresh pages | 215 |
| steep raise, 5 fresh pages | 104 |
| frame costs (`attrib.mjs --probe d1`: F70, F96, F72-laurel) | 187 |
| first hour, runs 1 / 2 | 788 / 848 |
| hour two, chained | 1,125 |
| hour three leg 7 (`--blockout`, handoff from this hour two) | 204 |
| A101@pan-4 and A102@pan-4, 5 fresh pages each | 396 |

### The five answers

**(a) Wave 0 does not exit.** The line that held it at wave 6, the lance click from holstered (R-M4-19), now passes
every Node clause. Three exit lines pass (the kept stack, the first hour, hour two). Two fail: the rung lines and the D3
rows. A101 failed once on a page in each outfit, and the roll's rework broke two Node rows that passed at wave 6.

| exit line | result | numbers at 70515a8c |
|---|---|---|
| Kept stack holds | **PASS** | 80 of 80: A1 26/26 (`A9-perf-budget` PASS: 133 draws, 59.9 fps median, GPU 11.32 ms; load 2.29 at the start of A1), A2 25/25, B 21/21 action rows. The 8 visual rows (V1, V2, V3, V4, V13, V21, V49, V-traversal) judged by eye: each shows its subject; no arm or hand behind the head; in V4's second lens the draw hand sits at the cheek, outside the wrap. |
| First hour, 2 chained runs, every frame over 50 ms named | **PASS** | Run 1: 28/28, 80,725 frames in 11.4 min, 2 over 33 ms (34.6 ms at `cross`, leg 1: the game's frame code ran 8.7 ms and nothing loaded; the other 25.9 ms was the browser. 33.4 ms at `plumb-2`, leg 2), 0 over 50 ms, lowest hp 73. Run 2: 28/28, 87,017 frames in 12.4 min, 0 over 33 ms, max 25.7 ms, lowest hp 84. `A-late-programs` PASS in every leg. Both runs count for the row. R-M4-8 holds (no frame over 100 ms). |
| Hour two 27/27, chained | **PASS** | 27/27 (10/10, 6/6, 11/11). Worst frame per leg 18.4 / 24.9 / 25.6 ms; 0 over 33 ms. Lowest beat hp 103. `A-late-programs` PASS in all 3 legs. |
| Rung rows pass | **FAIL** | Page, one session at rung 4: 10 of 10. Fresh pages (R-M4-9): A102@pan-4 5 of 5; **A101@pan-4 4 of 5** (page 1: light-2 left palm 0.052 m off the haft, bar 0.05; the other pages 0.035-0.048 m, two past the R-M4-6b margin line 0.0425). Node rung row: rungs 2-4 PASS (rung 4 C1 deepest 0.0028 m, bar 0.003); **rung 1 FAIL**: stow gap 0.0036 m (bow, roll step 15; bar 0.004; it was 0.0041 at wave 6). |
| D3 rows pass, or a ruling asked | **FAIL** | Lance click from holstered, Node (R-M4-19): **PASS** every clause (table below). **A101@pan-1 FAIL on the Starter session page**: light-2 left palm 0.051 m off the haft (bar 0.05; 0.043 m at 508d62b6). On 5 of 5 fresh pages it passes (worst 0.030 / 0.042 / 0.036 / 0.041 / 0.041 m). Steep raise 5 of 5 fresh pages (worst arm step 0.047-0.050 m; bar 0.06; margin line 0.051). Clicks to the first swing on the pages 0.402-0.449 s (bar 0.45); heavy draws from holstered 0.42-0.459 s (not graded). Handling bench 50 clauses in 16 of 26 cases (wave 6: 60 in 19); gaff loop 8 in 4 of 6 (unchanged); gaff bench 19/19. |

Lance click from holstered, Node handling bench (`--only click,clickJog,clickSprint,clickHeld,clickHeldJog`):

| clause | idle | jog | sprint |
|---|---|---|---|
| wrist step, bar 0.08 m (jog and sprint against her chest) | 0.0653 | 0.068 | 0.078 |
| click to first swing, bar 0.45 s | 0.417 | 0.417 | 0.417 |
| right wrist path to the first swing, against her chest (aim at most 1.2 m) | 0.894 m | 1.050 m | 1.189 m |
| fastest wrist step / average step on that path | 1.52 | 1.55 | 1.52 |
| elbow swing, bar 25 deg a step | 19.4 | 19.2 | 22.6 |
| hip lead, bar at least 0.040 s | 0.083 | 0.067 | 0.15 |
| behind-head and head-plane steps | 0 | 0 | 0 |

With the lance in hand (`clickHeld`, `clickHeldJog`) the click reaches the first swing in 0.017 s (bar 0.35). The draw
path is not near-even: its fastest step is still about 1.5 times its average, the eased-path ratio that R-M4-19 names.

**(b) The roll does not read as a tight shoulder roll in every frame.** 32 frames (rung 1 and rung 4, side-on and
three-quarter, k 0.10-0.62), all filmed and judged. k 0.10: a low lunge. k 0.20: folded forward and head down, the kit
still on her back. **k 0.28: head down with both hands up; the bow and lance point straight down to the ground in front
of her (side) or lie out on the ground beside her (three-quarter). k 0.32: upside down with one boot pointing at the
sky. k 0.36: on her back with her legs in the air**, lower than at wave 6 but not curled: no knees-to-chest ball. Rung 4
adds a dark coat panel standing straight up at k 0.20 and k 0.32. k 0.44-0.62: rising, reads right. Closer than wave 6
at k 0.36 (less float), the same at k 0.28-0.32.

| R-M4-20 clause (Node roll row) | rung 1 | rung 2 | rung 3 | rung 4 |
|---|---|---|---|---|
| left shoulder touches first (5 rolls each) | 5/5 | **0/5** | 5/5 | 5/5 |
| lowest point, k 0.26-0.38 (bar 0.06 m) | **0.082-0.099** | 0.045-0.051 | **0.083-0.108** | **0.082-0.106** |
| kit off her back (bar 0.15 m) | **0.28-0.29** | **0.32-0.35** | **0.24-0.37** | **0.28-0.36** |
| most a joint turns in a step (bar 25 deg) | **28.8-30.6** | **24.6-36.7** | **28.9-33.4** | **28.8-34.9** |

Kept roll-row clauses: **19 of 20**: rung 3 sprint, head 0.023 m under her hips with both feet off, at k 0.347 (bar
<= 0). Roll kit row 16 of 16 (kit at most 0.0382 m under, bar 0.05; trunk tilt at most 119.6 deg, bar 120). Page roll
rows (stand, jog) PASS, but **nothing touches within 0.03 m on the page**: the back of the left shoulder is lowest at
0.078 m at k 0.28, and the kit lifts her 0.174 m (stand) and 0.182 m (jog) at k 0.28 (0.128 / 0.125 m at 508d62b6).

**(c) F70 no longer looks cheap.** By eye: crowns of dark laurel sprays with sky between them, trunks with scanned bark,
a floor of real fallen leaves, cool grey-blue fog; no beige-pink wash, no flat leaf cards. It is bare: an even slope
with one fern, and no rocks, roots, moss or water (the frame's written target asks for tree heather, ferns, a small
waterfall and wet rock). Staging: 9 of 39 trunks seen (8 needed); the 9th sits exactly on its 40 % line. Frame costs
(`attrib.mjs --probe d1`; load 8.6 when the run started, so these may read high): laurel patch 2.5 ms in F70, **3.45 ms
in F96 (bar 3.6)**, 2.95 ms in F72-laurel; whole frames F70 10.3 ms, F96 11.3 ms, F72-laurel 13.1 ms (cap 14).

F96 (R-M4-21): **PASS**. Read off each lamp's disc against the fog in the box round the Plumb: calm 1.08x, wary 1.12x,
**hostile 1.41x** (hue 333 deg, 0 deg off #FF2D8C). By eye the hostile lamp is the easiest of the three to see, a pink
disc; the calm lamp is a dull tan disc. `lamp-read.mjs` reports the calm lamp at 1.27x, but its calm blob is the white
tag on the drum's top, not the lamp.

**(d) Tavo is not at Brea's level, and no second Fogcatcher started.** FP1 PASS (face texel density 0.969 of Brea's,
outfit 0.739, 28,331 triangles, 3 draws, 5 torso layers), FP2 PASS (nearest face salt-porter-2 at 8.57 mm, line 5.62),
R-M4-23 PASS (own textures 5.24 MB, bar 6.5; shared atlas 4.19 MB; six people 35.65 MB, line 40). By eye, fixed since
wave 6: bushy grey brows, curly wool on the sheepskin, no dark slash on the shoulder, no pale patch above the ear, a
woven border, patches and folds on the robe. Still plainer than Brea: the beard reads as a block of white strips like
shredded paper, and the moustache as a flat band. No code for a second Fogcatcher exists.

**(e) Mistfold is not finished by eye.** Town 59,625 triangles in its shipped file (R-M4-15: at most 60,000; PASS).
Mistfold Node tests 18/18. F72-look's subject check passes (12 of 12 huts, the net frames, the goat fold, the basket,
6 laurels). By eye: close up (F72-hutbrea, F77) the roofs read as laid turf in courses, a big step from wave 6. From
above (F72-look) the twelve roofs still read as round grassy domes, the grass round the town is a smooth even green
with faint stripes, and a brown V shape near the lens cuts the top-left corner. In F72-laurel the leaf floor ends in a
ragged edge on smooth pale green. Small dark triangle chips still lie on the path in F77-quarter and F77-profile.

### Each fix, re-run

- **Roll (7c8a2232): the roll-kit claim holds; the roll is still a tumble.** Roll kit 16/16 as reported. The two kept
  rows the lane named as broken are still broken at the head (roll row rung 3 sprint, 0.023 m; rung row rung 1 stow,
  0.0036 m).
- **Lance (d3b10472, 47d016e0): every R-M4-19 click clause holds in Node**, as reported. Refuted: "one even path".
  The fastest wrist step is 1.52-1.55 times the average. By eye, from behind and from her right, the right hand reaches
  the shaft at her shoulder and swings the lance out to her right side, then down to her waist, and the left hand
  joins. At a jog the blade passes in front of her face.
- **Forest (8486e151-ca0900ac): holds.** F96 laurels 3.45 ms (lane: 3.5); F70 9 trunks with the 9th on the line.
- **Tavo (70515a8c): numbers hold** (FP1, FP2, R-M4-23 as reported). The beard is still below Brea's level.
- **Mistfold (cb039789-6d01b5e5): the Node rows hold.** From above, the roofs still do not read as laid turf.

### Gates (all at 70515a8c)

| row | result | numbers |
|---|---|---|
| Tier 0 | PASS, 10 of 10 | Build 4.92 MB of code. Name lint 0 hits. Licences 446 files against 46 rows. Asset budgets 0 over a cap. Texture ledger 152.33 of 175 MB. First load 55.67 of 60 MB. Imports 0 broken. Tests 743 pass, 0 fail. Boot 4.5 s, 0 errors. |
| Freeze (`row0.mjs`) | ran, 0 errors | |
| Hour three leg 7 on the page (`--blockout`) | 3 of 7 | walk-north PASS on grey 141.6 s of 156; fog-edge PASS on grey 7.6 s of 30; mistfold PASS on grey 10.6 s of 30; netter-whistle, tavo-harp, nesra, brazier-mistfold not built. hp 115 throughout. `A-late-programs` PASS. |
| Frames | 48 of 48 filmed, every subject check PASS | F02, F03, F05 closer than the 2026-11-14 refilm and the same as wave 6; F48 the same as wave 6 (studio stand-in light). |

## Milestone 4 wave 6 final check (Dec 6 2026)

Measured at **7e5d6d64**, the head of `r5/m4`, in a clean detached worktree on port 5300. The worktree had 0 changed
files at the start and at the end, and was removed afterwards through git. No code was edited, and nothing was
committed or pushed. Node checks ran while Chrome filmed frames; the box was kept quiet during the timed runs. Chrome ran
one session at a time through slot1, about 112 minutes in all. Raw frames are deleted; small JPGs, run
reports and the gate logs are kept.

| session | seconds |
|---|---|
| Tier 0 boot | 9 |
| frames, look (19) | 109 |
| frames, roll rung 1 / rung 4 (16 + 16) | 116 / 124 |
| kept stack B / A2 / A1 (29 / 25 / 26 rows) | 805 / 216 / 321 |
| Starter weapon rows | 520 |
| rung 4 weapon rows | 521 |
| fresh pages: A101@pan-4, A102@pan-4, A101@pan-1 (5 each) | 618 |
| page roll rows (stand, jog) | 17 |
| first hour, runs 1 / 2 | 762 / 942 |
| hour two, chained | 1,124 |
| hour three leg 7 (`--blockout`, handoff from this hour two) | 193 |
| steep raise, 5 fresh pages | 102 |
| frame costs (`attrib.mjs --probe d1`: F70, F72-laurel, F96) | 198 (a first try failed to boot: no server on the port; about 15 s) |

### The five answers

**(a) Wave 0 does not exit. Four of five exit lines pass (the kept stack, the first hour, hour two, rung 4); the D3 line fails on the lance click from holstered (R-M4-1b) and the handling bench.**

| exit line | result | numbers at 7e5d6d64 |
|---|---|---|
| Kept stack holds | **PASS** | 80 of 80: A1 26/26 (`A9-perf-budget` PASS on a quiet box: load 2.25, 133 draws, 59.9 fps median, GPU 11.71 ms), A2 25/25, B 21/21 action rows. The 8 visual rows (V1, V2, V3, V4, V13, V21, V49, V-traversal) judged by eye: each shows its subject; no arm or hand behind the head. In V4 the draw hand is hidden by her head from that lens, so "at the cheek, outside the hair" could not be confirmed from this shot. |
| First hour, 2 chained runs, every frame over 50 ms named | **PASS** | Run 1: 28/28, 78,013 frames in 11.0 min, 1 over 33 ms (41.7 ms at `cross`, leg 1: the game's frame code ran 9 ms, nothing loaded or built, the other 32.7 ms was the browser), 0 over 50 ms, lowest hp 90, `A-late-programs` PASS in every leg. Run 2: 28/28, 99,308 frames in 14.0 min, 0 over 33 ms, 0 over 50 ms, max 25.5 ms, lowest hp 42 (HR8 PASS), `A-late-programs` PASS in every leg. R-M4-16: 0 frames over 50 ms in either run, so none needed a cause; the runner named the one frame over 33 ms. Both runs count for the row (`counts` true, tree clean). No frame over 100 ms (R-M4-8 holds). |
| Hour two 27/27, chained | **PASS** | 27/27 (10/10, 6/6, 11/11). Worst frame per leg 18.3 / 25.0 / 24.5 ms; 0 over 33 ms. Lowest beat hp 103. `A-late-programs` PASS in all 3 legs. 1,124 s of Chrome. |
| Rung 4 rows pass | **PASS** | Node rung row, rung 4: every graded row passes; C1 deepest 0.0023 m (bar 0.003; 0.0029 at 4a24acd0), C1 panels 0 frames; stow 0.006 m. Page, one session: 10 of 10. Fresh pages (R-M4-9): A101@pan-4 5 of 5 (4 fresh pages plus the session's first page), left palm worst 0.0331-0.0356 m per page (bar 0.05, margin line 0.0425); A102@pan-4 5 of 5 fresh pages. |
| D3 rows pass, or a ruling asked | **FAIL** | A101 in the Starter: PASS on the session page (left palm 0.0324 m) and on 5 of 5 fresh pages (0.0284 / 0.0311 / 0.0326 / 0.0338 / 0.0356 m). Click to first swing on the pages 0.317-0.36 s. `A-draw-elbow-level` at the steep raise: **PASS 5 of 5** (4 fresh pages plus the session's first page), worst arm step per page 0.047 / 0.0486 / 0.047 / 0.0503 / 0.0486 m (bar 0.06; R-M4-6b margin line 0.051). **Lance click from holstered (R-M4-1b): wrist step FAIL in Node, 0.141 m idle, 0.198 m jog, 0.172 m sprint** (bar 0.08), unchanged since 4a24acd0. Same cases also fail: jog left palm 0.0471 m along the haft (bar 0.010), sprint lance jump at the take 0.0568 m, elbow swing 40.7 / 107.3 deg in a step (bar 25), hip lead -0.267 / none / -0.05 s. Handling bench 60 clauses in 19 of 26 cases (61 at 4a24acd0); gaff loop 8 in 4 of 6 (unchanged); gaff bench 19/19. |

**(b) Mistfold is not finished by eye, but it has no stand-ins.** No grey stand-in trees or drums in F72-look,
F72-hutbrea, F72-hutcut or F72-laurel; no frame recorded a stand-in. The town is 57,630 triangles (R-M4-15: at most
60,000; PASS). From above (F72-look) the twelve roofs read as lumpy, mottled moss domes: better than the smooth olive
mounds of wave 5, but still not clearly laid turf. In F72-laurel the laurel crowns read as dark lumpy clouds over a smooth,
bare green slope with a dark smear across it.

**(c) Tavo is closer to Brea but not at her level.** FP1 PASS (face texel density 0.968 of Brea's, outfit 0.66 of hers,
27,212 triangles, 3 draws, 5 torso layers), FP2 PASS (nearest face salt-porter-2 at 8.58 mm, line 5.62). His textures
take 12.58 MB resident (the 40 MB line for six people would need about 75 MB; known, unchanged). By eye: his face (deep
lines, heavy lids, hooked nose) is now near Brea's face in detail. What still reads plainer: the beard is a soft white
smear with no clear strands, the brows read as two white bars, the sheepskin reads as blurry cream noise, and the robe
is still a mostly flat grey-green; a dark slash shows on the sheepskin at the shoulder in the profile frame. Beside Brea,
whose cloth has trim, embroidery and layers, he reads a step plainer, no longer a level plainer.

**(d) The roll does not read as a shoulder roll in every frame.** 32 frames (rung 1 and rung 4, side-on and
three-quarter, k 0.10-0.75), all filmed. k 0.10: a low lunge. k 0.20: tucked, head down. **k 0.28: folded upside-down
over her shoulders with knees up; it reads as a forward tumble, and in three-quarter view the bow, lance and quiver
splay out round her. k 0.36: on her back with her legs in the air and a clear gap under her body: she floats on her kit.**
Rung 4 adds coat panels that stick straight up at k 0.28 and straight down into the ground like a post at k 0.36.
k 0.44: already a crouch on her feet, a large jump from k 0.36. k 0.52-0.75: rising, reads right. Numbers: Node roll row
20 of 20, roll kit 16 of 16 (kit worst 0.0395 m under, bar 0.05), head under hips -0.046 m with both feet off (bar ≤ 0),
0 arms behind the head; back toward the ground up to 61.7 deg, trunk tilt 114.4 deg. First touch: rungs 1 and 4 the back
of the left shoulder at k 0.265 (0.009 / 0.012 m); **rungs 2 and 3 nothing touches** (lowest 0.14 and 0.062 m). Page
roll rows (stand, jog) PASS, but **nothing comes within the 0.03 m touch line on the page**, and at k 0.28 the kit lifts
her 0.209 m (stand) and 0.22 m (jog).

**(e) F70 still looks cheap.** It passes its staging check at exactly the bar (6 of 39 trunks seen, 6 needed). By eye:
the frame is washed in beige-pink fog; the trunks are smooth pale pink-olive tubes; the near crown is a grey-brown ball
covered in flat leaf cards; the leaf litter is a flat red-brown pattern of cartoon leaves; the root foot reads as a smooth
mossy bump. Frame cost (`attrib.mjs --probe d1`): F70 11.4 ms whole (cap 14), 79 draws, 1.58 M triangles; **the laurel patch alone 4.2 ms (bar 4): FAIL**, the forest floor 1.1 ms more. F96 12.3 ms, laurel patch 4.75 ms. F72-laurel 13.5 ms whole (cap 14), 172 draws.

### Each fix, re-run

- **Roll (50053c66, 7e5d6d64): shape better, contact and float not fixed.** See (d). The lane's claims hold: rungs 1
  and 4 touch at k 0.265, rungs 2 and 3 and the page do not; she floats on her kit at k 0.36.
- **Lance (3e1ac7c7): holds.** Click cases as the lane reported (jog palm 0.0471 m, sprint passes the palm clause;
  elbow 40.7 / 107.3 deg). A101 passed on all 16 pages of this check (worst 0.0356 m).
- **Forest (e0dee635-e0477c6e): F70 staged 6 of 39 (at the bar).** No new trunk. Still cheap by eye.
- **Tavo (967e7f9e-ba2a2863): numbers hold** (FP1, FP2 as the lane reported). Better by eye; see (c).
- **Lamps (06a661eb-a896b65c): the lamps show again and glow in the fog.** `lamp-read` on this check's F96 stills: calm
  1.37x the fog round it (hue 2 deg off), wary 1.26x (0 deg off), **hostile 1.11x (14 deg off)**, halo 0.45 / 0.40 /
  0.41 deg (R-M4-14 bar 1.0). By eye each lamp is a small lit dot in its own colour with a soft ring; the hostile one
  is a pink-magenta dot, no longer a dark dot. The first hour ran 28/28 in both chained runs (above).

### Gates (all at 7e5d6d64)

| row | result | numbers |
|---|---|---|
| Tier 0 | PASS, 10 of 10 | Build 4.9 MB of code. Name lint 0 hits. Licences 441 files against 39 rows. Asset budgets 0 over a cap. Texture ledger 152 of 175 MB. First load 55.64 of 60 MB. Imports 0 broken. Tests 742 pass, 0 fail. Boot 3.5 s, 0 errors. |
| Node roll row, rungs 1-4 | PASS, 20 of 20 | distance 3.548 m whole, 3.525 m cut; invulnerable 0.12-0.4 s |
| Node roll kit, rungs 1-4 | PASS, 16 of 16 | kit worst 0.0326 m under on the roll-kit row, 0.0395 m on the roll row (bar 0.05; margin line 0.0425) |
| Node rung row, rungs 1-4 | PASS on every graded row | stow min 0.0041 / 0.02 / 0.0072 / 0.006 m (rung 1 bow on its 0.004 bar, as before) |
| Freeze (`row0.mjs`) | ran, 0 errors | the blockout files are unchanged since 4a24acd0 |
| Hour three leg 7 on the page (`--blockout`) | 3 of 7 | walk-north PASS on grey 141.7 s of 156; fog-edge PASS on grey 7.6 s of 30; mistfold PASS on grey 10.5 s of 30; netter-whistle, tavo-harp, nesra, brazier-mistfold not built. hp 115 throughout. `A-late-programs` PASS. |
| Frames | 51 of 51 filmed | F02, F03, F05 closer than the 2026-11-14 refilm and the same as wave 5; F48 the same as wave 5 (studio stand-in light, as before). |

## Milestone 4 wave 5 final check (Dec 6 2026)

Measured at **4a24acd0**, the head of `r5/m4`, in a clean detached worktree on port 5300. The worktree had 0 changed
files at the start and at the end, and was removed afterwards through git. No code was edited, and nothing was
committed or pushed. Node checks ran first. Chrome ran one session at a time through slot1, about 120 minutes in all
(10:15 to 12:17 UTC). Raw frames are deleted. Run reports and clips are kept.

| session | seconds |
|---|---|
| Tier 0 boot | 45 (whole step) |
| frames, look (23) | 126 |
| frames, roll rung 1 / rung 4 (16 + 16) | 116 / 122 |
| kept stack A1 / A2 / B (26 / 25 / 29 rows) | about 320 / 215 / 805 |
| Starter weapon rows | 784 |
| rung 4 weapon rows | 520 |
| steep raise, 5 fresh pages | 102 |
| five fresh pages: A101 / A102 / A104 / A107 @pan-4 | 212 / 173 / 190 / 219 |
| page roll row, 3 runs (6 rolls) | about 50 |
| clips (hSteepAim, hRoll) | 81 |
| first hour, runs 1 / 2 | 812 / 773 |
| hour two, chained | 1,122 |
| hour three leg 7 (`--blockout`, handoff from this hour two) | 193 |
| frame costs (`attrib.mjs --probe d1`, 6 frames) | about 310 |

### The four answers

**(a) Wave 0 does not exit.** Two of five exit lines pass (hour two, the kept stack). Three fail.

| exit line | result | numbers at 4a24acd0 |
|---|---|---|
| Kept stack holds | **PASS** | 80 of 80: A1 26/26 (`A9-perf-budget` PASS on a quiet box: load 2.13, 133 draws, 59.9 fps median, GPU 12.62 ms), A2 25/25, B 21/21 action rows. The 8 visual rows (V1, V2, V3, V4, V13, V21, V49, V-traversal) judged by eye: each shows its subject, no hand or arm behind the head, the draw hand at the cheek outside the hair. |
| First hour, 2 chained runs, no frame over 50 ms | **FAIL (by 0.4 ms)** | Both 28/28. Run 1: 83,812 frames, 1 over 33 ms (41 ms at `cross`), 0 over 50 ms, lowest hp 88. Run 2: 79,029 frames, 3 over 33 ms, **1 over 50 ms: 50.4 ms** at `plumb-2` (leg 2, 208.9 s into the leg, right after a 42.4 ms frame), lowest hp 53. No frame over 100 ms in either run (R-M4-8 holds). `A-late-programs` PASS in every leg of both runs; late sounds 0 missed. The run report names no cause for the 50.4 ms frame. |
| Hour two 27/27, chained | **PASS** | 27/27 (10/10, 6/6, 11/11). Worst frame per leg 24.8 / 26.1 / 24.7 ms; 0 over 33 ms. Lowest beat hp 103. 1,122 s of Chrome. `A-late-programs` PASS in all 3 legs. |
| Rung 4 rows pass | **FAIL** | Node: every graded row passes on rungs 1-4, but **C1 is on its bar**: 0 frames, deepest 0.0029 m (bar 0.003; 0.0018 at be197ee0). Page, one long session: 10 of 10. Five fresh pages (R-M4-9): **A101@pan-4 4 of 5** (page 3: light-2 left palm 0.076 m off the haft, bar 0.05; the other pages 0.032-0.035 m; ready tip 0.443-0.501 m). A102@pan-4 5 of 5 (4 distinct arcs each; light-1 to heavy fist gap 0.114-0.217 m; on the long page it was 0.052 m with the row still passing). |
| D3 rows pass, or a ruling asked | **FAIL** | `A-draw-elbow-level` at -1.15 (R-M4-7): **PASS 5 of 5 fresh pages**, worst arm step per page 0.0487 / 0.0501 / 0.047 / 0.047 / 0.0498 m (bar 0.06; the margin is 0.010 m, not the 0.02 m that R-M4-6 asks for); it also passed on the Starter page. **`A101-lance-grip` (Starter) FAIL**: light-2, a two-handed frame with the left palm 0.126 m off the haft. Lance click from holstered (R-M4-1b): time PASS on the page (0.32-0.357 s over 30 clicks, bar 0.45); **wrist step FAIL in Node, 0.141 m** (bar 0.08). Handling bench 61 clauses in 19 of 26 cases; gaff loop 8 in 4 of 6 (both unchanged). Gaff bench 19/19, a107 bench 18/18, lance rows bench 0 clauses in 6 runs. |

**(b) Mistfold is not finished.** The huts no longer read as towers: every hut's own stone base shows 0.25 m above its
ledge, walls between ledges are at most 1.25 m, and huts 2 and 3 end on the cliff's rock (Node, all at 4a24acd0). The
roof ring score is -0.016 / -0.012 / -0.108 (bar under 0.2) and roof stone against turf brightness 0.30-0.32 (bar
0.7). But grey stand-in trees show in F72-look, F72-hutbrea, F72-laurel and the Tavo frames, and pale grey stand-in
drums stand beside hut 3 in F72-hutcut. From above (F72-look) the twelve roofs read as smooth olive mounds, not laid
turf. The town is 60,874 triangles; the lane raised its own limit from 60k to 64k instead of cutting. MF1's other
parts (net frames, goat fold, cistern, people at work) were not checked here.

**(c) Tavo is not yet at Brea's level.** FP1 (as the lane measured: face texel density 0.967 of Brea's, 22,308
triangles, 3 draws, 5 cloth layers) and the violet share were not re-measured here. By eye at 4a24acd0, in F77 and the
seven close frames: the gold net on his front panel reads from chest to knee; his robe is one flat grey-green sheet
with little fold or wear; his sheepskin reads as grey gravel; his white beard looks painted on; his nose hook is mild.
Beside Brea, whose cloth has trim, embroidery and layered edges, he reads a level plainer. Stand-in trees are behind him
in F77-face and F77-quarter.

**(d) The roll does not read as a shoulder roll in every frame.** 32 frames (rung 1 and rung 4, side-on and
three-quarter, k 0.10-0.75). k 0.10: a low lunge with both feet down (no hop). k 0.20: bent over, the left hand
reaching down. **k 0.28: she dives forward onto her left forearm with her head low and leading and her back leg kicked
high; this reads as a dive onto the hand and face, not a shoulder roll.** k 0.36 side-on: on her left side in a tuck
(reads right). k 0.44 three-quarter: on her side with her legs out. k 0.52-0.75: a crouch, then standing. Rung 4
matches rung 1; all 16 rung 4 frames catch the roll.

### Each fix, re-run

- **Roll (6597ff3c, 4a24acd0): the numbers hold; the look does not.** Page roll row (`tools/gates/roll-shape.mjs`),
  3 runs, 6 of 6 PASS: head over the hips while both feet are off 0.156-0.192 m; body under the ground 0.0144-0.0213 m
  (so the R-M4-10 margin, at most 0.04 m, holds 6 of 6); kit under the ground 0.0227-0.0270 m (bar 0.05). First touch:
  knees at k 0.099-0.103, left forearm k 0.224-0.232, left shoulder k 0.297-0.307 on 5 of 6 rolls; on the 6th
  (a standing roll) the shoulder stops at 0.031 m, just over the 0.03 m touch line. The head never touches. At k 0.28
  the head is 0.180-0.186 m up. Node, rungs 1-4: roll row 20 of 20, roll kit 16 of 16, kit 0 m under, head over hips
  0.161 m on every rung (rung 3 was 0.012 m), first touch forearm k 0.245, shoulder k 0.306. Rung 3 stow 0.0083 m
  (bar 0.004; was 0.0032). Rung 1 stow 0.0041 m, still on its bar. Rung 3 roll-kit lowest point 0.0422 m under (bar
  0.05).
- **Handling (1dec00aa, 71f247d1): the steep raise holds; A101 got worse.** Steep raise 5 of 5 fresh pages (above);
  Node `rmbFromStowed` arm step 0.042 m against the shoulder, 0.0441 m in her own frame. A102@pan-4 5 of 5. The lane
  saw a new A101@pan-4 failure on 2 of 8 pages; here it failed on 1 of 5 at pan-4 and on the Starter page (0.126 m).
- **Fog (5a5cedc2-549d7262): holds by number.** F70 and F96 film with their subject checks passing. `lamp-read`
  on this check's stills: calm #F1E9D4 (2 degrees off its token), wary #89BD14 (4 degrees), hostile #A3174B
  (5 degrees); halo 0.27 / 0.22 / 0.18 degrees (proposed bar 1.0). The hostile lamp is 0.36x as bright as the fog
  around it, so it reads as a dark dot. Freeze amendment 4.2 still needs a ruling.
- **Mistfold (7bb48349, ebd10ebe, 064e24e9): holds by number** (the Node lines in (b)); not finished by eye.
- **Tavo (9172156f, 18f3b2d2): better, not done** (see (c)).

### Gates (all at 4a24acd0)

| row | result | numbers |
|---|---|---|
| Tier 0 | PASS, 10 of 10 | Build 4.89 MB of code. Name lint 0 hits. Licences 441 files against 39 rows. Asset budgets 0 over a cap. Texture ledger 152 of 175 MB. First load 55.63 of 60 MB. Imports 0 broken. Tests 733 pass, 0 fail. Boot 3.4 s, 0 errors. |
| `npx vite build` (scratch outDir) | PASS | |
| New-area Node tests (laurel, fog, Fogcatchers, Mistfold, hour three, forest, persons, baskets) | PASS, 45 of 45 | |
| Freeze (`row0.mjs`) | same as at be197ee0, every line | The twelve anchor-disc lines match `docs/M4-FREEZE.md` §4.1 digit for digit. F83 was not filmed in this check. |
| Hour three leg 7 on the page (`--blockout`) | 3 of 7 | rest-to-dawn PASS 15 s of 17. walk-north PASS on grey 141.7 s of 156. fog-edge PASS on grey 6.4 s of 30. mistfold PASS on grey 10.7 s of 30. netter-whistle, tavo-harp, nesra, brazier-mistfold not built. |
| Hour three leg 7 in Node (10 plays) | 3 of 7 | walk-north 115.7-117 s (budget 156); fog-edge 8.5-9.2 s; mistfold 10.9-11.1 s. |
| Frame costs (`attrib.mjs --probe d1`; caps 350 draws, 14 ms) | PASS | F72-look 130 draws, 1.97 M triangles, 11.2 ms. F73-look 194, 2.30 M, 12.2 ms. F69 93, 0.92 M, 9.6 ms. F77 120, 1.10 M, 7.8 ms. F70 77, 1.23 M, 8.9 ms. F96 98, 1.36 M, 9.5 ms. |
| Frames (55) | 55 of 55 filmed, every subject check PASS | 0 console errors. |
| F02, F03, F05 against their accepted anchors (fb6d5f0) | same as the anchor; far closer than the Nov 14 refilm | Pixels off by more than 16 of 255: F02 16.8 %, F03 25.8 % (the quest card), F05 8.9 %. The Nov 14 refilm against the same anchors: 98.7 / 94.4 / 90.0 %. |
| F48, F72-look, F73-look against the wave 4 final check | F48 same; the look frames changed on purpose | Same measure: F48 4.4 %, F72-look 22.1 % (terraces, laurels, new roofs), F73-look 27.2 %. |

### Not done

- The cause of the 50.4 ms frame in first-hour run 2 is not found; the report records when, not why.
- F83 was not filmed, so the "12 discs counted" condition of R-M4-11 was not re-checked on the page.
- FP1, FP2 and the violet share for Tavo, and the six-people memory line (FP11), were not re-measured.
- MF1's net frames, goat fold, cistern and street of five people at work were not checked.
- The steep-aim clip (`hSteepAim`) shows a level aim from behind her, so the steep aim is judged by numbers only.

## Milestone 4 wave 4 final check (Dec 6 2026)

Measured at **0d98329e**, the head of `r5/m4`, in a clean detached worktree on port 5300 (0 changed files at the
start and at the end; removed afterwards through git). No code was edited, nothing was committed or pushed. Node
checks ran first. Chrome ran one session at a time through slot1, about 150 minutes in all. Two comparison runs used
`tools/perf/clean-measure.sh` at 4f43c9b1. Raw frames are deleted; run reports and clips are kept.

| session | seconds |
|---|---|
| Tier 0 boot | 9.3 |
| frames, look and back views (24) | 145 |
| frames, roll strips F86-F89 (32) | 341 |
| kept stack A1 / A2 / B (26 / 25 / 29 rows) | about 320 / 215 / 800 |
| Starter weapon rows + 2 clips | 890 |
| rung 4 weapon rows | 521 |
| five fresh pages: A104@pan-4 and A107@pan-4 / A107@pan-1 and A-stow-clearance@pan-1 / A-stow-clearance@pan-4 | 415 / 462 / 236 |
| `A-roll-shape-stand` and `-jog`, 3 runs | about 50 |
| first hour, runs 1 / 2 / 3 | 743 / 787 / 756 |
| hour two, chained | 1,122 (legs 305 / 212 / 605) |
| hour three leg 7 (without / with `--blockout`) | 29 / 196 |
| frame costs (`attrib.mjs --probe d1`, 6 frames) | about 300 |
| clips on a fresh page (jog draws, steep aim, roll x2) | 141 |
| A101@pan-4 and A102@pan-4 on fresh pages (2 at the head, 1 at 4f43c9b1) | about 240 |

### The three answers

**(a) Wave 0 does not exit.** Three of five exit lines pass (the first hour, hour two, the kept stack). Two fail
(the rung 4 rows and the D3 handling rows).

| exit line | result | numbers at 0d98329e |
|---|---|---|
| First hour, 2 chained runs, no frame over 50 ms | **PASS, with a warning** | 3 chained runs, 28/28 each. Run 1: lowest hp 78, 75,494 frames, 2 over 33 ms, **1 over 50 ms: 207.5 ms** at the `ditch` beat, the last seconds of leg 1, inside the game's own animation-frame callback (not a screenshot). Run 2: lowest hp 46, 80,194 frames, 0 over 33 ms, worst 32.3 ms. Run 3: lowest hp 70, 76,802 frames, 1 over 33 ms (41.9 ms at `cross`), 0 over 50 ms. `A-late-programs` PASS in every leg of all three runs; late sounds 0 missed in every leg. |
| Hour two 27/27, chained | **PASS** | 27/27 (10/10, 6/6, 11/11). Seconds per leg 305 / 212 / 605 (each under 900). Worst frame per leg 18.6 / 18.6 / **58.4 ms** (leg 6, at (212, 33), 204 s into the leg, unattributed game code; one more at 50.0 ms the next frame). Lowest beat hp 103. `A-late-programs` PASS in all 3 legs. |
| Rung 4 rows pass | **FAIL** | Node: 10 of 11 graded rows; **C1 FAIL**, 2 frames of the coat skirt 0.013 m into her legs, in the roll. Page, one long session: 8 of 10. **A101@pan-4 FAIL**: the ready guard's tip 0.551 m (canon 0.35-0.55); the light-2 left palm 0.0348 m (fixed: it was 0.071 m at 4f43c9b1). **A102@pan-4 FAIL**: only 3 distinct arcs among the four swings. On fresh pages both pass 2 of 2 at the head, so both sit on a bar and flip. A104@pan-4 and A107@pan-4 now hold their margins (below). |
| D3 rows pass, or a ruling asked | **FAIL** | `A-draw-elbow-level` (Starter page) FAIL: arm step 0.0784 m at the -1.15 aim (raise 0.252 s wrist; 0.0787 m relative at 0.202 s elbow); bar 0.06 (R-M4-7). Handling bench 61 clauses in 19 of 26 cases; gaff loop 8 in 4 of 6. Gaff bench 19/19. Lance rows bench 0 clauses in 6 runs. The lance click from holstered (R-M4-1b) was not measured on the page; the handling lane reports it not done. |
| Kept stack holds | **PASS** | 80 of 80: A1 26/26 (`A9-perf-budget` PASS on a quiet box: 133 draws, 59.9 fps median, GPU 11.81 ms, load 2.65), A2 25/25, B 21/21 action rows; the 8 visual rows judged by eye: each shows its subject and no hand or arm is behind her head. |

**(b) The twelve huts are as good as the first; Mistfold as a whole is not finished.** F72-look shows all twelve
with the same ringed turf roof, a few flat roof stones, coursed stone walls that reach the ground, and varied door
things. Near the first hut the roof reads as thick layered turf with a ragged lip. From above the rings read a little
like a tortoise shell, and the roof stones show as pale patches. From the downhill side the first hut stands on a
stone drum about 2 m tall (its walls now reach the ground), which reads as a short tower. The trees, paths and the two
basket cables around Mistfold are still grey stand-ins. Costs pass (below).

**(c) The roll does not read as a shoulder roll yet.** Side-on and three-quarter in rung 1 (F86, F87): k 0.10 a
lunge; k 0.20 the left hand reaches down; k 0.28 her face and head go down to the ground before her shoulder, the
body face-down over her knees (this still reads as a fall onto the head); k 0.36 a tight tuck; k 0.44 on her left hip;
k 0.52-0.75 up through a crouch to standing. The middle and the end read right; the start does not. Rung 4 (F88,
F89): F88-a, F88-d, F89-a, F89-b and F89-f show her standing still at a moment she should be rolling, so the staging
still misses frames; the frames that caught the roll match rung 1. The clip `hRollKit` on a fresh page shows the
same: a fast drop, a low tumble, up again. The numbers pass (below).

### Gates (all at 0d98329e)

| row | result | numbers |
|---|---|---|
| Tier 0 | PASS, 10 of 10 | Build 4.87 MB of code. Name lint 0 hits. Licences 440 files against 38 rows. Asset budgets 0 over a cap. Texture ledger 140 of 175 MB. First load 55.61 of 60 MB. Imports 0 broken. Tests 714 pass, 0 fail. Boot 3.3 s, 0 errors. |
| Kept stack, the official runner, 80 rows in 3 sessions | **PASS, 80 of 80** | as above |
| Starter weapon rows, one page | 12 of 13 | PASS: A107 (worst 0.075 m), A104 (left forearm to spine 0.127 m), A105, A32, A16, A17, A100, A101 (palm 0.024 m), A102, A103, A106, A-stow-clearance (dodge: kit to calf 0.192 m). **FAIL: `A-draw-elbow-level`** (above). |
| Rung 4 rows, one long page | **8 of 10** | PASS: A100, A103, A104 (0.126 m), A105, A106, A-stow-clearance (0.184 m), A16, A107 (0.075 m). FAIL: A101, A102 (above). |
| Five fresh pages each (R-M4-6) | **PASS, 25 of 25** | A104@pan-4: 0.128 / 0.121 / 0.126 / 0.122 / 0.127 m (target 0.12). A107@pan-4: 0.075 / 0.075 / 0.074 / 0.075 / 0.073 m (target 0.08). A107@pan-1: 0.075 m x5. A-stow-clearance@pan-1: kit to calf 0.167-0.169 m (bar 0.05). A-stow-clearance@pan-4: 0.181-0.184 m. |
| Page roll row (`tools/gates/roll-shape.mjs`), 3 runs | **5 of 6** | Head under hips while both feet are off: -0.089 to -0.127 m (never under). Kit under the ground 0 m. Arms behind head 0. **Body under the ground 0.011-0.056 m (bar 0.05): jog run 1 FAIL at 0.056 m (left calf, ground slope 3.5 deg)**; the others 0.011, 0.045, 0.011, 0.044, 0.049 m. Distance 3.34-3.40 m; cannot be hit from 0.124-0.135 s to 0.384-0.399 s. |
| Node roll row (`roll-row.mjs`), rungs 1-4 | 20 of 20 | Head over hips while both feet are off by at least 0.04 m (rung 3) and 0.105 m (rungs 1, 2, 4). Kit 0 m under. Body at most 0.0382 m under (rung 3, thigh). Arms behind head 0. |
| Node `roll-kit.mjs`, rungs 1-4 | 16 of 16 | Kit 0 m under; lowest point mid-roll at most 0.0382 m under; trunk 110.7 deg off upright (bar 120); higher foot 0.223 m over her head. |
| Node stow row, rungs 1-4 (bar 4 mm) | PASS | 4.1 / 20 / 7.4 / 5.1 mm (rung 1 the bow, on its bar). |
| Node `stow-legs.mjs`, rungs 1-4 | PASS | Stowed kit to calf or heel 0.157-0.178 m (bar 0.05). |
| Node A100, rungs 1-4 | PASS | |
| Node a107 bench | 18 of 18 cycles | worst 0.075 m |
| Hour three leg 7 on the page (`--blockout`, handoff from this check's hour two) | 1 of 7 | rest-to-dawn PASS 14.9 s of 40. **walk-north FAIL: 141.6 s of 110.** fog-edge FAIL (fog:entered fired once, its payload did not match). mistfold passes on grey (2.1 s of 30). netter-whistle, tavo-harp, nesra, brazier-mistfold not built. Without `--blockout` the same leg plays only its first beat (the Cloudline region is not found). |
| Hour three leg 7 in Node (10 plays) | 1 of 7 | walk-north 115.7-117 s (budget 110); mistfold 10/10, 19.4-20.2 s; fog-edge sight 0.547-0.597 (wants 0.47-0.53). |
| Frame costs (back-to-back readback, `--probe d1`; caps 350 draws, 14 ms) | PASS | F69 93 draws, 0.92 M triangles, 9.5 ms. F99 120, 1.12 M, 8.8 ms. F72-look 130, 1.15 M, 9.1 ms. F73-look 194, 1.91 M, 11.6 ms. F82 129, 1.04 M, 10.0 ms. F83 128, 1.00 M, 9.2 ms. |
| Freeze (`row0.mjs`) | same, except the discs | Every place, walk, trail, tree count, cover, Harp span and basket line is the same as at 7a7743ef to the last digit. The twelve anchor-disc lines differ: same height (27.5 m), but they now face 249-299 deg (was 254-289), stand 81-82 deg steep (was 90) and their cables run 137-189 m (was 153-204 m). This is the west wall rebuilt as one cliff in wave 2 (984a606e onwards). The freeze file's F83 lens and its subject check (12 of 12 countable) still pass. |
| Frames (56) | 56 of 56 filmed, every subject check PASS | 0 console errors in either session. |
| F02, F03, F05 against their accepted anchors (fb6d5f0) | same as the anchor; far closer than the Nov 14 refilm | Pixels off by more than 16 of 255: F02 17.4 %, F03 28.6 % (the quest card), F05 7.3 %. The Nov 14 refilm against the same anchors, same measure: 98.6 / 94.3 / 90.2 %. |
| F48, back views, F72-look, F73-look, F82, F49-bowjog | no Nov 14 frame exists (new in M4) | Against the wave 3 final check's frames, same measure: F48 0.9 %, F73-look 1.1 %, F49-bowjog 1.9 %, F72-look 7.3 % (eleven new huts), F82 12.5 % (the wall rebuilt). |

### Each lane's fix, re-run

- **Roll (b313072d to 0d98329e): numbers hold, the look does not pass.** A-stow-clearance passes 5/5 on fresh pages in both outfits (0.167 and 0.181 m; the lane said 0.168 and 0.177). No half turn on film. The standing page roll's body-under number still jumps between runs (0.011-0.049 m) and the jog roll failed once at 0.056 m. Rung 4 C1 is 0.013 m on 2 frames, as the lane said. The start of the roll still puts her head down first.
- **Handling (f3f756ce, 2dadd93f): holds.** A101 Starter palm 0.024 m and rung 4 light-2 left palm 0.035 m (both pass the palm clause); gaff bench 19/19; A104@pan-4 5/5 at 0.121 m or more. The steep aim and the lance click are not done, as the lane said.
- **Kit (2825c599, 672bfd44): holds.** Stow row rung 1 4.1 mm, as reported, still on its bar.
- **Huts (86b07e21, da519f08): holds by eye.** The roofs read as layered rings; the dark stripes are gone in every look frame. Hut 5's door step (0.45 m by the lane) was not re-measured here; all 714 unit tests pass in Tier 0.
- **Wall (4fe2e6a1 to dbba4aba): holds.** F82 is one cliff with waved strata, a broken top and talus at each end; still strongly banded and warm red. F82 10.0 ms and F83 9.2 ms. Walk-north stays over its budget on the page (141.6 s) and in Node (115.7-117 s).

### Not done

- The lance click from holstered (R-M4-1b) was not measured on the page.
- The two roll clips made after the Starter rows on the same page show her frozen in one mid-run pose; I re-made them on a fresh page. The Starter visual rows V1, V3, V13, V49 after the action rows on that page were not judged (the kept stack's own visual rows were).
- Mistfold's memory on a live page (`m4-look-probe`) was not run.
- Hut 5's door step was not measured on the page.

## Milestone 4 wave 3 final check (Dec 5 2026)

Measured at **7a7743ef**, the head of `r5/m4`, in a clean detached worktree on port 5300 (0 changed files at the
start and the end; removed afterwards). No code was edited, nothing was committed or pushed. Node checks ran first.
Chrome ran one session at a time through slot1, about 105 minutes in all.

| session | seconds |
|---|---|
| Tier 0 boot | 9.5 |
| frames (24) | 133 |
| kept stack, part A1 (26 rows) | about 300 |
| kept stack, part A2 (25 rows) | about 215 |
| kept stack, part B (29 rows) | about 800 |
| Starter weapon rows + two clips | 810 |
| rung 4 weapon rows | 521 |
| `A104@pan-4` on 5 fresh pages | 190 |
| first hour, run 1 | 816 |
| first hour, run 2 | 764 |
| hour two, chained | 1,122 (legs 304 / 212 / 606) |
| `A107@pan-4` again, `A9` alone, frame costs | about 610 (A107 rung 4 again x7 across 4 commits, about 44 s each; A9 12 s; frame costs 197 s) |

Raw frames are deleted; run reports are kept.

### The three answers

**(a) Wave 0 does not exit.** Three of five exit lines pass: the first hour (2 of 2), hour two, and the kept stack (80 of 80). Two fail: the rung 4 rows and the D3 handling rows.

| exit line | result | numbers at 7a7743ef |
|---|---|---|
| First hour, 2 chained runs, no frame over 50 ms | **PASS** | Run 1: 28/28, lowest hp 70, 84,224 frames, 1 over 33 ms (34.3 ms at `cross`), 0 over 50 ms. Run 2: 28/28, lowest hp 84, 77,903 frames, 1 over 33 ms (33.5 ms at `cross`), 0 over 50 ms. `A-late-programs` PASS in all 3 legs of both runs (leg 1 included). |
| Hour two 27/27, chained | **PASS** (1 run at the head) | 27/27 (10/10, 6/6, 11/11). Worst frame per leg 18.8 / 25.0 / 24.9 ms; 0 over 33 ms. Lowest beat hp 103 (`quench-2`). Seconds per launch 304 / 212 / 606. `A-late-programs` PASS in all 3 legs. The three chained runs of the exit are the 3 at 4cdbc77a; at the head there are now two (6fb5f15d by the runners lane, and this one). |
| Rung 4 rows pass | **FAIL** | Node: 10 of 11 graded rows (C1 fails: 1 frame of the coat skirt 0.0188 m into her legs, in the roll). Page: `A104@pan-4` 3 of 6 (left forearm to spine in light-2: 0.098 / 0.096 / 0.120 / 0.104 / 0.098 m on fresh pages, 0.114 m on the long page; bar 0.10). `A107@pan-4` FAIL on the long page (sprint cycle 1: elbow at shoulder height 0.116 m behind her head; bar 0.10). Run again: 1 of 4 at the head (0.116 / 0.114 / 0.119 and 0.122 at a jog / pass at 0.088). It is not the newest commits: at 418dcac0 it read 0.100 (pass) and 0.115 (fail); at 5fe94609 0.100 (pass); at 70574e51 0.080 (pass). The row sits on its bar and flips from run to run. The Starter's own reading in the same session was 0.099. |
| D3 rows pass, or a ruling asked | **FAIL, rulings asked** | Handling bench 63 clauses in 21 of 26 cases; gaff loop 8 in 4 of 6. `A-draw-elbow-level` FAIL: arm step 0.0794 m at the -1.15 aim (bar 0.06). |
| Kept stack holds | **PASS** | 80 of 80: 72 action rows pass (A9 on a quiet-box re-run), and the 8 visual rows were judged by eye. |

**(b) Wave 1 is frozen.** `docs/M4-FREEZE.md` matches what I measured. `row0.mjs` at the head gives the same numbers
as the file, to the last digit: 1,985 trees (1,640 laurel, 345 heather), 74.3 % of the band under a crown, Harp span
60.01 m, both baskets (80.6 m / 32.2 s and 80.2 m / 32.1 s, clearance 2.0 and 1.8 m, basket 2 stranded 12.1 m up),
and every walk and trail walk in §2.2. The blockout code has not changed since b526b791. The blockout tests pass. F69,
F71, F72, F73, F82, F84 and F85 were filmed with every subject check passing. Frame costs at the head (back-to-back readback, `--probe d1`): F69 90 draws, 0.83 M triangles, 9.3 ms (the file: 90, 0.83 M, 9.3 ms); F99 119 draws, 0.96 M triangles, 8.5 ms (the file: 119, 0.96 M, 9.0 ms). Both under the 350-draw and 14 ms bars. F99's 30 s frame count is still not measured, as the file says.

**(c) The first hut is not good enough to copy to twelve yet.** The wall is good: coursed fieldstone with moss, a
striped felt curtain in a stone door frame, a bench, a pot, a fog net beside it. The roof is the problem. From near it
reads as one smooth green cap, like a mushroom or a felt hat, not as thick lumpy turf; its short grass fringe reads as
a row of teeth; and the cords with hanging weights add to the hat look. From the sea side it still stands on a ring of
flagstones and kerb above a green mound. Its cost is fine (my run at the head: F72-look 83 draws, 8.0 ms; F73-look 165 draws, 10.9 ms;
caps 350 draws and 14 ms). Fix the roof first, then copy.

### Gates (all at 7a7743ef)

| row | result | numbers |
|---|---|---|
| Tier 0 | PASS, 10 of 10 | Build 4.85 MB of code. Name lint 0 hits. Licences 439 files against 38 rows. Asset budgets 0 over a cap. Texture ledger 140 of 175 MB. First load 55.58 of 60 MB. Imports 0 broken. Tests 705 pass, 0 fail. Boot 3.4 s, 0 errors. |
| Kept stack, the official runner (`tools/gates.mjs --kept-stack`), 80 rows in 3 sessions | **PASS, 80 of 80** | A1 25 pass + `A9-perf-budget` PENDING (the box was not quiet: load 4.4; GPU 10.86 ms, 59.9 fps, 133 draws). A2 25 of 25. B 21 of 21 action rows; the 8 visual rows (V1, V2, V3, V4, V13, V21, V49, V-traversal) judged by eye: each shows its subject and no hand or arm is behind her head. `A9-perf-budget` re-run alone on a quiet box (load 2.3): PASS, 133 draws, 59.9 fps median, GPU 11.52 ms. |
| Starter weapon rows, one page | 12 of 13 | PASS: A107, A104, A105, A32, A16, A17, A100, A101, A102, A103, A106, A-stow-clearance (worst head cover 13.3 %). **FAIL: `A-draw-elbow-level`**: arm step 0.0794 m at the -1.15 aim (raise at 0.200 s elbow, 0.267 s wrist; bar 0.06). |
| A100 on the page (Starter) | PASS | Lowest gap to the bow 0.0429 m at a run (bar 0.035). Lowest gap to the quiver 0.0683 m at a sprint (bar 0.045). Hair and wrap tails 0.1345 m (bar 0.06). Lance tilt at run and sprint 36.1-42.6 deg (bar 30-60). |
| Rung 4 rows, one long page | **9 of 10** | PASS: A100, A101, A102, A103, A104 (0.114 m), A105, A106, A-stow-clearance, A16. **FAIL: A107** (see above). |
| `A104@pan-4`, 5 fresh pages | **2 of 5** | 0.098 / 0.096 / 0.120 / 0.104 / 0.098 m (bar 0.10). With the long page: 3 of 6. At b526b791 it was 4 of 6. |
| Node rung row (`tools/gates/rung4/row.mjs`) | rung 4: 10 of 11 | head, draw (2.9 mm), skirtHands (202 steps against 216), hair, stow **5.9 mm** (lance 6.1, bow 6.0, quiver 5.9; bar 4), kite 61.1 mm, bars 0, C1panels, C2, C3 1.45 pass. **C1 FAIL** (roll). |
| Node stow row, rungs 1-4 | **rung 1 FAIL** | 3.2 / 5.0 / 4.2 / 5.9 mm (bar 4). Rung 1: the bow 3.2 mm from the Starter's clothes. At b526b791 it was 4.1 / 20 / 15.3 / 2.9 mm. |
| Node A100, rungs 1-4 | PASS | Lowest bow gap 0.0391 m, lowest quiver gap 0.0537 m (rung 2), tails 0.0861 m, tilt 34.5-51.5 deg. |
| Node roll (`roll-kit.mjs`), rungs 1-4 | 14 of 16 | Kit under the ground 0 m in all 16 rolls (bar 0.05). Trunk at most 105.5 deg off upright (bar 120). Higher foot at most 0.034 m over her head. Behind-head 0, head-plane 0, wrist clause 0. **FAIL**: rungs 2 and 3 sprint, her lowest point 0.0707 m under the ground (bar 0.05). |
| Outfit-change cost (Node) | PASS | Worst frame after a change 4.0-12.8 ms; the kit check's setup spread over 7-10 frames. |
| Handling bench (Node) | 63 clauses in 21 of 26 | `bowUnstowJog`: ready at 0.517 s (jog band 0.3-0.6), spine yaw added 7.0 deg (band 5-10), elbow 17.8 deg a step (bar 25); **one clause left**: wrist bends sideways 30.8 deg (bar 30). Gaff bench 19/19. |
| Hour three Node play (leg 7) | as the runners lane said | walk-north 10/10 (64.0-64.7 s), mistfold 10/10 (17.6-18.2 s), fog-edge 0/10 (sight 0.547-0.597; the beat wants 0.47-0.53). 38 of 38 tests pass in the hour-three, Mistfold, blockout and late-check files. |
| F02, F03, F05, F10 against anchors | same as the anchor; far closer than the Nov 14 refilm | Pixels changed by more than 16 of 255, against the accepted anchor (fb6d5f0): F02 15.8 %, F03 26.4 % (the quest card), F05 7.7 %, F10 11.3 %. The Nov 14 refilm against the same anchors: 97.7 / 94.1 / 92.6 / 90.0 %. (This measure is not the one the earlier checks used, so the numbers are not comparable with theirs.) |
| Frames (24) | 24 of 24 filmed, every subject check PASS | 0 console errors. |

### Each lane's fix, re-run

- **Kit lane (5fe94609, 418dcac0): holds.** Rung 4 stow 5.9 mm, exactly as reported. The lane said rung 1's stow
  (3.2 mm) and rung 4's C1 break because of the handling lane's new roll; I measured both failures and C1's one frame
  is in the roll. I did not re-run with the roll switched off.
- **Handling lane (4948d87a, 70574e51): numbers hold; the roll's look fails.** Every Node number repeats (trunk 105.5
  deg, foot over head 0.028-0.034 m, kit 0 m under, body 0.0195-0.0265 m under, rungs 2 and 3 sprint 0.0707 m; bench
  63 clauses; `bowUnstowJog` 0.517 s and wrist 30.8 deg). On film (clip `hRollKit`), the standing roll is a flat dive,
  then a moment head-down with the feet up, then a jump back to standing. It does not read as a shoulder roll. The bow
  at a jog (clip `hJogDraws`): her right hand reaches back at shoulder height, the bow comes off and is carried level
  at the hip, arms beside the body; no hand behind the head.
- **Look lane (b896e24c to 7a7743ef): Tier 0 holds (10 of 10).** The hut is better; the roof is not done (above).
- **Freeze lane (6714deac): holds** (b, above).
- **Runners lane (6fb5f15d): holds in Node.** Fog-edge fails by number in Node, as reported. The late-shader check
  ran in every leg of my hour runs: 0 shaders linked in play and 0 slow first uses, in all 3 legs of both first-hour runs and all 3 legs of hour two.

### Not done

- The hut and Harp costs were re-measured (F72-look 83 draws, 0.52 M triangles, 8.0 ms; F73-look 165 draws, 1.34 M triangles, 10.9 ms), but their memory when loaded (MF11 resident) was not.
- I did not re-run the rung 1 stow row or rung 4 C1 with the new roll switched off, so "the roll causes them" is the kit lane's claim, not mine. C1's one bad frame is in the roll.
- Hour three leg 7 was not run on the page.
- The first hour's leg 3 audio bank missed 3 and 2 late sounds (of 18 asked) in the two runs; the runner does not grade this.
- The changed-pixel numbers for F02-F10 use my own measure (pixels off by more than 16 of 255), so they cannot be compared with the earlier checks' numbers.

### Rulings asked

1. **`A107@pan-4` flips on its bar.** It read 0.080-0.122 m over 8 page runs at 4 commits (bar 0.10), with no code
   change that moves the arm. The Starter reads 0.099 in the same row. Ask: either fix the sprint and jog draw so the
   elbow keeps 0.02 m inside the bar, or grade it as 5 runs out of 5 like A104.
2. **R-M4-1, the lance click (from the handling lane, not changed here):** allow A101's click from holstered up to
   0.45 s (0.35 s plus the 0.10 s wind-up), so the wrist path can stay at 0.08 m a step.
3. **The roll's look:** the numbers pass, the film does not read as a shoulder roll. Ask whether R-M4-4 needs a
   picture bar (for example: the head never lower than the hips while the feet are off the ground).
4. **`A-draw-elbow-level`:** three kinds of fix have failed at 0.0726-0.12 m against 0.06. Ask whether the steep
   aim (-1.15) keeps the 0.06 bar or gets its own.

## Milestone 4 wave 2 final check (Dec 5 2026)

Measured at **4a3bc488**, the head of `r5/m4`, in a clean detached worktree on port 5300 (0 changed files at the start
and the end; removed afterwards). One more clean worktree at a8b3f622 was used for one Node comparison. No code was
edited, nothing was committed or pushed. Node checks ran first. Chrome ran one session at a time through slot1, about
61 minutes in all:

| session | seconds |
|---|---|
| Tier 0 boot | about 10 |
| frames (22) | 149 |
| Starter weapon rows + `A-draw-elbow-level` | 715 |
| rung 4 page rows x5 + A100 | 458 |
| kept-stack rows | about 290 |
| first hour (stopped at once, restarted with the late-shader preload) | about 30 |
| first hour, chained | 873 |
| hour two, chained | 1,122 |

Raw frames are deleted; run reports are kept.

**Verdict (a): wave 0 does not exit.** One of four exit lines passes, and the head breaks a kept row.

| exit line | result | numbers at 4a3bc488 |
|---|---|---|
| First hour, chained (2 of 2 at 155f726d, 1 at a8b3f622, + 1 now) | **FAIL this run** | 28/28 beats, HR8 lowest hp 45, but C5 FAIL: 1 frame over 50 ms (141.2 ms at 316.4 s of leg 1, as the quest closes). `A-late-programs` PASS in legs 2-3; leg 1 was not covered (the preload was not passed to the leg 1 child). |
| Hour two 27/27, 3 chained runs | **PASS** | 3 runs at 4cdbc77a (27/27 each) + 1 at the head: 27/27, `A-late-programs` PASS (0 linked, 0 first uses over 5 ms). Seconds per launch 304 / 212 / 606. New: leg 5 has one 142.9 ms frame at the `rung-3` beat, cause "fetch/decode" with `armor-pan-3.glb` fetched; worst frames legs 4 and 6: 18.4 and 24.8 ms. |
| Rung 4 rows pass | **FAIL** | Node: 10 of 11 (stow 2.9 mm, bar 4). Page: `A104@pan-4` 4 of 5 (run 4: left forearm 0.099 m from the spine in light-2, bar 0.10); `A-stow-clearance@pan-4` 5 of 5 (worst head cover 12.2-15.4 %). |
| D3 rows pass, or a ruling asked | **FAIL, rulings asked** | Handling bench 66 clauses in 21 of 26 cases; gaff loop 8 in 4 of 6; `A-draw-elbow-level` FAIL. |
| Kept stack holds | **FAIL** | `A100-lance-holster` FAIL in 3 of 3 sessions at 4a3bc488 (passed at a8b3f622). |

**Verdict (b): the blockout is ready for the owner's grey page** for the five things the brief names (the Dredge, a
Leveler, the Harp, a hut, a basket). F69 (the Cloudline from below), F82 (the west wall) and F84 (the caves) pass
their subject checks but do not read as their subject; they are on the page marked "not yet".

### Gates (all at 4a3bc488)

| row | result | numbers |
|---|---|---|
| Tier 0 | PASS, 10 of 10 | Build 4.82 MB of code. Name lint 0 hits. Licences 437 files against 37 rows. Asset budgets 0 over a cap. Texture ledger 140 of 175 MB. First load 55.55 of 60 MB. Imports 0 broken. Tests 686 pass. Boot 3.3 s, 0 errors. |
| Kept-stack rows touched (`tools/gates.mjs --kept-stack`) | **5 of 6** | PASS: A1, A20b, A16, A17 (looseRear 0.0675), A65 (after one browser relaunch). **FAIL: A100**, the stowed lance's shaft 0.0185 m from the stowed bow's axis at a run (touching at 0.035). |
| Starter weapon rows, one page | 11 of 13 | PASS: A107, A104, A105, A32, A16, A17 (looseRear 0.0853), A101, A102, A103, A106, A-stow-clearance (worst head cover 12.8 %). **FAIL: A100** (run 0.0282 m from the bow, bar 0.035; sprint 0.0377 m from the quiver, bar 0.045) and `A-draw-elbow-level`. |
| `A100-lance-holster`, before and after | regression | Nearest lance-to-bow gap at a run: 0.061 m at a8b3f622, 0.0282 m at 4a3bc488. Lance-to-quiver at a sprint: 0.126 m, now 0.0377 m. Three sessions: 0.0282, 0.0112 (sprint), 0.0185 m. |
| `A-draw-elbow-level` | FAIL | Arm step at the -1.15 raise 0.079 m (bar 0.06; 0.0793 at a8b3f622). New at the head: -1.15 with KeyD, 0.0636 m at 0.033 s. |
| F02, F03, F05, F10 against anchors | same as the anchor, closer than the Nov 14 refilm | Share of pixels off the accepted anchor (fb6d5f0): F02 24.3 %, F03 39.7 % (the quest card is a later step), F05 12.4 %, F10 7.4 %. Against the Nov 14 refilm: 96-100 % for F02/F03/F05. |
| Grey frames and rung views (22) | 22 of 22 filmed, all subject checks PASS | 0 console errors. |

### Each lane's fix, re-run

- **Kit lane (4a3bc488): numbers hold, two side effects left out.**
  - Stow row: 4.1 / 20 / 6.0 / 2.9 mm on rungs 1-4 (bar 4 mm). Kite row: 72.8 / 225.8 / 103.8 / 61.1 mm (bar 45).
  - Kite clip bench: wrist step 0.079 m (bar 0.08), palm 6 mm, 0 steps with a hand behind the head.
  - Dodge roll on the page: the quiver 0.422-0.433 m under the ground in all 5 rung 4 runs.
  - **Left out:** `A100` now fails (above). **Left out:** the handling bench rose 65 -> 66: `bowUnstowJog` gains W11 elbow
    pole 51.9 deg a step (bar 25). At a8b3f622 the same case has 2 clauses, not 3 (run in a clean worktree there).
  - **Likely, not proven:** `src/hero/kitClear.js` rebuilds its fields and cloth groups cold whenever the outfit
    changes. Both new long frames (141.2 and 142.9 ms) fall at outfit changes.
- **Handling lane (26cd213e, ed5d309b): holds.** `src/entities/anim/` at ed5d309b equals a8b3f622 (empty diff). Head yaw
  in the lance stow 9.6 / 10.4 deg, as reported.
- **Runners lane (259c0742, a2289522): holds.** The region run at a2289522: 8/8, clean, worst 25.1 ms, 815 s of
  Chrome. Both my hour reports say whether they count (both count). `run-counts` and `private-build` tests pass.
- **World lane (894970ad, 44b134ca, 4a26df29): holds.** Row 0 at the head: 8 walks with no way on the walk grid, each now
  with a trail (B8 609 m for 153 m straight; T4 627 m; T5 421 m; B10 279 m; B9 186 m; Harp footing 144 m; basket ends 53
  and 60 m), and winch-1's trail 98 m. Forest 1,988 trees (1,642 laurel, 346 heather), 70.9 % under a crown (bar 70; it
  was 72.4 % at e8c0eabc). F69's cost (13.8 ms) was not re-measured.
- **Dredge lane (c8dcd222, 17144704): holds.** Dredge and Leveler tests pass in Tier 0. F23-dredge: 7 drums, 7 of 14
  legs seen. The Dredge is still not in play; the `combat.js` change still has no owner sign-off.

### Not done

- The first hour's leg 1 had no late-shader check (my mistake), and only one first-hour run was made, so the long frame
  at its end was not seen twice. The hour-two long frame has the same likely cause.
- F69's cost run, the region crossing and the hour-three rows were not re-run.

## Milestone 4 wave 0 final check, after the fix round (Dec 5 2026)

Measured at **155f726d**, the head of `r5/m4`, in one clean detached worktree on port 5300. The worktree had 0 changed
files at the start and at the end, and it was removed afterwards. I edited no code, committed nothing and pushed
nothing. Node checks ran first, with no Chrome open. Chrome ran one session at a time through the slot queue, from
11:30 to 13:06 UTC: about 83 minutes over 10 launches:

| session | seconds |
|---|---|
| Tier 0 boot | 22 |
| frames | 88 |
| rung 4 rows | 515 |
| Starter rows | 531 |
| first hour, run 1 | 811 |
| hour two | 1,122 (3 launches) |
| first hour, run 2 | 764 |
| elbow rows and clips | 344 |
| kept-stack runner | 224 |
| fresh-page retry | 243 |

My raw frames are deleted. The run reports are kept.

**Verdict: wave 0 does not exit.** Two of the four exit lines pass and two fail:

| exit line | result | numbers at 155f726d |
|---|---|---|
| First hour 28/28, 2 of 2 chained runs | **PASS** | 28/28 and 28/28 |
| Hour two 27/27 with 0 late shaders | **PASS** | 27/27; `A-late-programs` PASS in all 3 legs |
| Rung 4 rows pass | **FAIL** | 9 of 11 Node rows: stow 0.4 mm (bar 4 mm), kite 2.0 mm (bar 45 mm). On the page, A104@pan-4 and A-stow-clearance@pan-4 each pass 1 of 2. |
| D3 rows pass | **FAIL** | handling bench: 70 clauses in 21 of 26 cases; gaff loop: 8 clauses in 4 of 6; `A-draw-elbow-level` FAIL |

No lane's numbers were refuted. One failure that a lane's own run showed was left out of its result: see
`A-draw-elbow-level` below.

### Gates

| row | result | numbers at 155f726d |
|---|---|---|
| Tier 0 | PASS, 10 of 10 | Build: 4.75 MB of code. Name lint: 0 hits. Licences: 437 files against 37 rows. Asset budgets: 0 over a cap. Texture ledger: 140 MB of 175. First load: 55.49 MB of 60. Imports: 0 broken. Tests: 637 pass. Boot: 3.4 s, 0 errors. |
| `A-first-hour`, chained, run 1 | **PASS** | 28/28. HR8 lowest hp 54, at `topple` in leg 1 (the beat record agrees). C5: 83,657 frames in 11.83 min; 1 over 33 ms (34.6 ms at `cross`); 0 over 50 ms. `A-late-programs`: PASS in the leg 1 launch and in the legs 2-3 launch. 811 s of Chrome. |
| `A-first-hour`, chained, run 2 | **PASS** | 28/28. HR8 lowest hp 70, at `cross` (the beat record agrees). C5: 78,280 frames in 11.06 min; 0 over 33 ms; max 31.4 ms. `A-late-programs`: PASS in both launches. 764 s of Chrome. |
| `A-hour-two`, chained, once | **PASS** | 27/27 (leg 4 10/10, leg 5 6/6, leg 6 11/11). Worst frame per leg: 18.5 / 25.3 / 24.8 ms; 0 over 33 ms. Lowest beat hp: 103, in leg 6. Seconds per launch: 304 / 212 / 606, each under 900. `A-late-programs` PASS: 0 linked in play, 0 first uses over 5 ms. |
| Kept-stack rows the wave touches (`tools/gates.mjs --kept-stack`) | PASS, 5 of 5 | A1-boot-clean, A20b-no-system-errors, A16-draw-anchor, A17-draw-beats (looseRear 0.090 m), A65-save-restore. |
| Weapon rows, Starter outfit (`session.mjs`, one page) | PASS, 12 of 12 | A100, A101, A102, A103, A104, A105, A106, A107, A32, A16, A17 (looseRear 0.069 m), A-stow-clearance. **A103:** on the 29.1 deg slope uphill, the lowest guard reading is 0.042 m and the lowest over all frames is 0.056 m (it was 0.011 m into the ground at 39298a3c). On a fresh page, a second A-stow-clearance timed out at 151 s before it measured anything; that is not counted. |
| Weapon rows, rung 4 (`@pan-4`) | 8 of 10 on one long page; the 2 failures pass on fresh pages | PASS: A107, A16, A100, A101, A102, A103, A105, A106. **A104@pan-4 FAIL** on the long page: in the holster, the haft came within 0.019 m of her hair. It passed on a fresh page. **A-stow-clearance@pan-4 FAIL** on the long page, run last after A106: the stowed gear covered 100 % of the head box at every standing yaw. Run first on the retry page, it passed (standing worst 13.1 %, running 0 %). So each is 1 of 2. |
| `A16@pan-1`, `A107@pan-1` | PASS | A16@pan-1 ran after `A-draw-elbow-level`'s 177 s and passed. At d4d43fc2 it failed late in a page; the full-quiver reset (bf99c534) holds. |
| `A-draw-elbow-level` (not a kept row) | **FAIL** | Failing clauses: arm step at the pitch -1.15 raise (0.168 m; 0.079 m at 39298a3c), and `looseElbowSwingsBack` when she side-steps with KeyD and with KeyA. The hero-anim lane's own page run at bf99c534 has the same failure (0.183 m), but its result did not list it. |

### Hours lane (systems): fix round checked

- **Late shaders: holds.** `A-late-programs` passes in all 9 legs I ran (2 first-hour runs and 1 hour-two run). Leg 3
  of the first hour and leg 5 of hour two, which failed at d4d43fc2, are clean.
- **HR8 sampler: holds.** In both runs, leg 1's sampler sees 27,480 and 26,553 frames. Its minimum equals the lowest
  beat record (54 and 70).
- **Hour two:** the lane's own chained run at cf41e927 was 26/27. My chained run at the head is 27/27. Only 1 chained
  run at the head exists, against the 3 the original exit asks for.

### Rung 4 lane (armory): fix round checked

- **Node rows:** re-derived at 155f726d and equal to the lane's at 228f462a:

  | row | result | numbers |
  |---|---|---|
  | head | PASS | 3.36 cm, against 3.45 cm into her own face skin |
  | draw | PASS | 2.9 mm clear; face skin 4.3 mm inside the arm's reach |
  | C1 | PASS | 0 frames |
  | C1panels | PASS | 0 frames |
  | C2 | PASS | 0.039 m/s |
  | C3 | PASS | 1.45 |
  | hair | PASS | 0 steps |
  | skirtHands | PASS | 205 steps (Starter: 219) |
  | bars | PASS | 0 steps |
  | stow | **FAIL** | 0.4 mm |
  | kite | **FAIL** | 2.0 mm (Starter: 2.3 mm) |

- **Outline vs rung 3: PASS.** Front 0.160, three-quarter 0.199, side 0.170 (bar 0.045). These are higher than the
  0.121 / 0.121 / 0.137 measured at d4d43fc2, because the coat now closes at the back.
- **Frames F48 (front, side, back, three-quarter, run, draw):** filmed, and all pass their subject checks.
  - The coat reads as a long coat, closed at the back to the knee.
  - The hood, goggles and veil read at a glance, and the hair stays under the hood.
  - In the run, the arms swing fore and aft beside her body.
  - In the draw, the hand is at her cheek, outside the veil. The elbow is about level and the bow arm is clear of her
    chest.

### Hero-anim lane (D3): fix round checked

- **Handling bench: re-derived exactly.** 70 clauses in 21 of 26 cases; the gaff loop has 8 clauses in 4 of 6.
- **W3 wrist steps:**
  - PASS: lanceDrawWalk and lanceDrawJog.
  - FAIL (bar 0.08 m): click 0.141, clickJog 0.199, clickSprint 0.172, lanceDrawCrouch 0.217, swap12Jog 0.090,
    swap21Jog 0.084, heldBowSprint 0.082.
- **Other Node benches:**
  - gaff bench: 19/19
  - net bench: 8/8
  - lance rows: 0 failing in 6 runs
  - A103 slope bench: 0 of 18 failing at 25 deg
  - aim-rig bench: 150/150
  - A107 bench: 18 cycles, 0 failing
- **bowUnstowJog still fails 5 clauses:**
  - 0.6 s, against a band of 0.3-0.5 s
  - the bow jumps 0.020 m at the grip
  - its first 0.10 m is 42.4 deg off the keeper axis (bar 5 deg)
  - spine yaw 11.4 deg (band 5-10)
  - elbow pole 26.0 deg in a step (bar 25)
- **The clip `hJogDraws`** (Starter outfit): the bow comes off her back and is carried level at her hip. Her arms
  keep swinging beside her body, and no hand goes behind her head.

### Seams lane (hour three): fix round checked

- **Budgets: hold.** Hour three's Node play gives budgets of 390 / 360 / 385 / 250 / 265 s for legs 7 to 11, all
  under 420.
- **Beats:** all 34 fail by name, 0/34, as designed.
- **Not re-run:** the `A-region-hitch` page row. Its last pass was at 53ec768e, before cf41e927 changed when a live
  kind's materials get the world's settings. The engine lane has not yet confirmed the seams lane's one-line change to
  `tools/perf/region-hitch.test.mjs`.

### Accepted frames

| frame | changed share vs its anchor today | at the wave 0 check | by eye |
|---|---|---|---|
| F02 | 23.9 % | 24.2 % | same |
| F03 | 39.3 % | 40.2 % | same |
| F05 | 12.4 % | 9.9 % | same |

**Repeat floor:** today's films differ from films of def294d2 by 11.6 / 12.4 / 4.6 %. Films of 5cdfc45 and def294d2
differ from each other by 14.1 / 16.1 / 9.7 %. Nothing has changed (rule 32).

All three frames match their anchors, which were judged closer than the 2026-11-14 refilm. So all three are still
closer than that refilm. The references were not reopened for this check. F48 has no accepted anchor yet.

### Open

1. **Rung 4:** stow (0.4 mm) and kite (2.0 mm) fail in Node, and they fail in the Starter outfit too. The cause is
   where the kit sits on her back (`src/hero/stowkit.js`) and the kite's open, not the coat.
2. **Rung 4 on the page:** A104@pan-4 and A-stow-clearance@pan-4 each failed once, late in a long page, and passed on
   fresh pages. Run each 5 times on fresh pages to tell a real failure from leftover page state.
3. **D3:**
   - handling bench 70 + 8 clauses
   - the clicks' wrist steps cannot reach 0.08 m inside A101's 0.35 s (the lane's own arithmetic)
   - `A-draw-elbow-level` arm step at the steep-down raise: 0.079 m at 39298a3c, 0.183 m at bf99c534, 0.168 m at
     155f726d
4. **`session.mjs` outlives its slot:** after it released the slot, it stayed alive for 6 min 20 s and 6 min 5 s
   (its watchdog ended both) and for 4 min 28 s (it exited without a watchdog line). That breaks rule 25. The slot
   was free, so no other lane waited.
5. **Hour two:** one chained run at the head. The original exit asks for three.
6. **`A-region-hitch`:** not re-run since 53ec768e.

## Milestone 4 wave 0 check: late shaders, weapon handling, rung 4 (Dec 5 2026)

Measured at **39298a3c**, the head of `r5/m4`, from one clean detached worktree on port 5300. It had 0 changed files at
the start and at the end and was removed afterwards. No code was edited, nothing was committed, nothing was pushed.
Node checks ran first with no Chrome open. Chrome ran one session at a time through the slot queue, 06:59 to 07:34 UTC:
about 30 minutes over 5 launches (Tier 0 boot about 10 s, the weapon rows session 761 s, the kept-stack runner 225 s,
frames 73 s, the first hour 711 s).

**Verdict: wave 0 does not exit yet.**
- `A-first-hour` read **21/28** (leg 1 14/14, leg 2 7/8, leg 3 not run). `seal-1` failed: "fail-soft: the Screed cut 3
  walls". The late-shader lane's chained run at the same commit read 16/28 (death at `plumb-2`). So the first hour is
  0 of 2 at 39298a3c, failing at two different beats. It was 3 of 3 at 09a7213b and 1 of 1 at 590d9a6c.
- D3's rows do not pass: the handling bench fails 73 + 11 clauses and A103 fails.
- Rung 4 is built and shown, with five failing rows.

Every lane's own numbers were re-derived and held: none was refuted.

### Gates

| row | result | numbers at 39298a3c |
|---|---|---|
| Tier 0 | PASS, 10 of 10 | Build 4.75 MB of code. Name lint 0 hits. Licences: 437 files against 37 rows. Asset budgets: 0 over a cap (Brea + armor-pan-4.glb 38,496 tris of 60,000, 3 draws of 6). Texture ledger 140 MB of 175. Shipped ledger: first load 55.48 MB of 60 (56.38 at e1433ad8: the rungs' files are now listed as deferred, which the game already did). 614 tests pass. 0 broken imports. Boot 3.5 s, 0 errors. |
| `A-first-hour`, chained, once | **FAIL** | 21/28. Lowest hp 68. `seal-1`: 7 arrows, 3 on the weak spots (63, 68, 64 damage), 4 off them; the left seal came off, the right stayed sealed; the Screed cut wall-1, wall-2 and wall-3. The quest itself moved on (fail-soft), the runner stopped the leg. |
| `A-late-programs`, first hour | PASS (legs 1-2) | 0 programs linked in play, 0 slow first uses, in two launches. |
| C5, first hour, measured whole | PASS (legs 1-2 only) | 0 over 50 ms, 1 over 33 ms in 13.6 min of play: 41.5 ms at the cross in leg 1 (js 7.1, sim 4.9, submit 2.2 ms, 118 GL calls, 0 programs: not a shader). Runner count: 74,399 frames in 10.51 min. |
| Kept-stack rows the wave touches (`tools/gates.mjs --kept-stack`) | PASS, 5 of 5 | A1-boot-clean, A20b-no-system-errors, A16-draw-anchor, A17-draw-beats (looseRear 0.090 m), A65-save-restore (its first try timed out on a screenshot; the fresh-browser retry passed). |
| Weapon rows (`session.mjs`, one page) | 8 PASS, 2 FAIL | PASS: A100, A101, A102, A104, A105, A106, A107, A32. **A103 FAIL**: uphill heavy, the guard after the swing put the blade 0.011 m into the ground (the hero-anim lane's number exactly). **A-draw-elbow-level FAIL** once (not a kept row): arm step 0.079 m at the pitch -1.15 raise, and `looseElbowSwingsBack` walking; not re-run. A16 and A17 also failed in this page after A-draw-elbow-level's 177 s (A17 looseRear 0.016 m) and passed in the kept-stack runner, so they are counted as passing. |
| Not run | | A-stow-clearance and the rung 4 rows `@pan-4` (A16, A107, A-stow-clearance; A101@pan-4 was PENDING: "hero not clean after the reset", the lance still out). The session's watchdog stopped it at its budget, 135 s after it released the slot. |

### Late shaders and the Hand Net frame (engine lane)

- My first hour (legs 1-2): 0 programs linked in play. This agrees with the lane.
- Re-read from the lane's own probe files (Node, no Chrome):
  - Leg 5 alone at 590d9a6c: 21,595 frames, worst 25.4 ms, 0 over 33, `A-late-programs` PASS. Confirmed.
  - Hour two chained at 39298a3c: 27/27; worst frame per leg 25.1 / 25.1 / 25.0 ms; 0 over 33. `A-late-programs` FAIL
    with 2 entries: two 0 ms links of a `//Mesh ShaderMaterial` near the guild house (x 6, z 205, hour 14.94, leg 4).
    Confirmed.
  - Hour two chained at 32082a71 had one **50.6 ms frame** in leg 4 (submit 52.1 ms, 2 programs, while the Sonde's
    hull and tether built in play), with 11 late entries. Not in the lane's acceptance lines. It is gone at 39298a3c.
  - First hour chained at 590d9a6c: 28/28. At 39298a3c: 16/28. Confirmed.

### Weapon handling (hero-anim lane, D3)

- Handling bench: **73 failing clauses in 21 of 26 cases** (bow and lance), **11 in 4 of 6** (the gaff in the loop).
  The nine W3 cases (a wrist over 0.08 m in a step) are the lane's nine, with the same values: swap12Jog 0.100,
  swap21Jog 0.084, heldBowSprint 0.082, lanceDrawWalk 0.098, lanceDrawJog 0.093, lanceDrawCrouch 0.217, click 0.193,
  clickJog 0.311, clickSprint 0.212 m. Confirmed.
- Gaff bench 19/19. Net bench 8/8, 0 failing clauses. Lance-rows bench 0 failing in 6 runs. A107 bench 18 cycles,
  0 failing. Confirmed.
- A103: fails at 0.011 m, as the lane said.

### Rung 4, the Veil (armory lane, D2)

All Node numbers re-derived at 39298a3c and equal to the lane's:

| row | result | numbers |
|---|---|---|
| Outline vs rung 3 (front / three-quarter / side; bar 0.045) | PASS | 0.106 / 0.098 / 0.087 |
| Outline vs rung 1 | no bar | 0.042 / 0.036 / 0.031 (the hood adds most of it) |
| Hair stays inside the hood | **FAIL** | 279 steps, up to 0.133 m out |
| C1, skirts in her legs | **FAIL** | 89 frames, deepest 0.030 m (the Starter's own front panels: 3 frames) |
| C1, sash panels in a skirt | **FAIL** | 39 frames, deepest 0.022 m |
| Stowed kit clearance | **FAIL** | 1.8 mm (bar 4 mm) |
| Kite roll clearance | **FAIL** | 2.1 mm; the Starter alone 2.3 mm |
| Hands into hood, veil, goggles | PASS | 0 bad steps |
| Draw arm vs hood and veil | PASS on its relative bar | the draw arm comes 0.037 m inside its tube radius of the veil, and 0.036 m of her own face skin: the draw path passes her chin in every outfit |
| Hands into skirts | PASS | 259 steps; the Starter's own side pieces 266 |
| C2 hem still / C3 stretch | PASS | 0.003 m/s mean; 1.35 of 1.46 |
| Owner's bars | PASS | 0 steps with a wrist behind the head or over it |

Frames F48, F48-front, -side, -back, -run, -draw filmed at 39298a3c (subject checks pass). By eye: hood, goggles and veil
read at a glance; the long coat reads as dark side flaps; in the draw the hand is at the cheek, the elbow level, the bow
arm clear of the chest; in the run the arms swing fore and aft.

### Accepted frames

| frame | changed share vs anchor today | at the M3 exit | by eye |
|---|---|---|---|
| F02 | 24.2 % | 24.4 % | same |
| F03 | 40.2 % | 38.8 % | same |
| F05 | 9.9 % | 6.7 % | same |

Floor: today's films differ from films of 5cdfc45 by 14.3 / 16.0 / 9.5 % and from films of def294d2 by 5.6 / 10.1 /
1.5 %; def294d2's F05 read 10.4 % against its anchor. No change counts (rule 32).

### Open

1. **The first hour at 39298a3c: 0 of 2** (`plumb-2` death; `seal-1` fail-soft). Run it again at 39298a3c and at
   590d9a6c to place the cause.
2. **D3:** 73 + 11 handling clauses; A103 0.011 m.
3. **Rung 4:** hair collider, skirts as cloth, stow and kite clearance, a coat that reads as a coat.
4. **`A-late-programs` in hour two:** two `//Mesh ShaderMaterial` links at the guild house.
5. **session.mjs:** its watchdog fired 135 s after the slot was released (rule 25), and a rows session over its budget
   drops rows silently as NOT-RUN. A16 and A17 fail after A-draw-elbow-level on the same page.
6. **A camera inside geometry:** in the first hour's leg 2, the still at `barbed` shows only a flat green surface (once
   in five runs read).
7. Not run here: hour two, A-stow-clearance, the rung 4 weapon rows on the page.
