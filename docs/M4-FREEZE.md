# CALIMA Milestone 4: the wave 1 freeze

This file freezes three things from the grey blockout (Milestone 4, wave 1):

1. **The lenses**: where each new Milestone 4 frame stands, where it looks, and what it must show.
2. **The routes**: the ways she walks between the new places, and how long each walk may take.
3. **The budgets**: what each area and each timed frame may cost.

From here on, a miss is a failure, not a reason to change the number. A number changes only by a written ruling.

Every number names the commit it was measured at. The blockout's own numbers were measured at **f82db1a0** (the
wave 1 close) and **c3969c03** (three lenses re-staged after their first film), in a clean detached copy of the code. Node numbers come from `src/world/blockout/row0.mjs` and
`node tools/frames/subjects.mjs --precheck`. Page numbers come from `tools/frames/film.mjs` and `tools/perf/attrib.mjs`.

**Re-checked at b526b791** (the head of `r5/m4` when this file was committed; the blockout's code has not changed
since c3969c03), in a clean detached copy: `row0.mjs` gives the same trees, cover, Harp span, baskets, walks and trails
as the tables below, to the last digit; the Node subject check passes for F69, F71, F72, F82 to F85 and F99; the
blockout's tests pass 13 of 13; and all nine frames below were filmed with every subject check passing and 0 console
errors (one Chrome session, 52 s). The frame costs in §3.2 were measured there too.

Places are engine coordinates (x east, z = minus north), in metres. A lens's `at` is (east, north) = (x, -z).

---

## 1. The lenses

These are the frames from F69 to F99 that exist at the freeze. They are the grey blockout's frames
(`tools/frames/stagings/m4-blockout.mjs`). Each one names:

- **its place**: where the lens stands;
- **its lens**: bearing (degrees from north), height, pitch and field of view;
- **its subjects**: what the filmer checks is in the frame before it takes the picture.

If a named place later moves, the frame fails as "moved". It is never quietly re-shot.

| frame | what it shows | place (at, east/north) | lens | time, weather | subject checks (all must pass) |
|---|---|---|---|---|---|
| F69 | the Cloudline from below: the forest climbing the slope | (326, 134); the forest's lower edge, ground 58 m | eye 1.7 m, bearing 305, pitch +26, fov 40 | 10:00, trade | canopy >= 70 % of the slope's pixels **and** the forest >= 30 % of the frame |
| F71 | above the forest from Benchmark 8's spur | (76.3, 290.0); 5 m on from B8, ground 205 m | eye 1.7 m, bearing 125, pitch -20, fov 60 | 18:30, trade | >= 30 tree crowns seen below the spur |
| F72 | Mistfold across the ravine | (150, 268); the barranco's west rim | eye 9 m, bearing 92, pitch -28, fov 55 | 12:00, trade | >= 10 of the 12 huts; >= 3 net frames; the goat fold; a basket on its cable |
| F73 | the Fog Harp, whole, with Brea at its foot | Brea at (176, 225), 4 m from winch 3 | orbit 58 m out, 24 m up, aimed 11 m up, bearing 36, fov 55 | 15:00, trade | Brea; >= 4 of the 5 winches; both masts; all 5 cables countable |
| F82 | the west wall at golden hour | (-300, 112); the bench, 85 m west of the wall | eye 8 m, bearing 90, pitch +6, fov 60 | 18:40, trade | the Flank's ground >= 40 % of the frame; rock bands 2 to 6 of the wall each drawn and mostly seen (>= 5 strata) |
| F83 | the Pinned Cliff: twelve anchor discs | (-262, 112); 50 m west of the discs | eye 6 m, bearing 90, pitch +12, fov 62 | 18:30, trade | all 12 anchor discs countable |
| F84 | the Boilers' cave mouths | (-487, -70); on the sea, 40 m west of the mouths | eye 5 m, bearing 90, pitch +2, fov 55 | 13:00, trade | >= 2 cave mouths |
| F85 | the Muster: tripods and pegged lines | (-294, 170); the bench north of the lines | eye 7 m, bearing 182, pitch -18, fov 62 | 18:30, trade | >= 5 tripods; all 3 pegged lines |
| F99 | **stand-in**: the view from the glide over the forest, for its cost only | (-8.5, 286.2); 205 m up, 80 m out from T4 on bearing 245 | eye 40.1 m over the ground, bearing 245, pitch -25, fov 60 | 13:00, trade | canopy >= 70 % of the slope's pixels and the forest >= 15 % of the frame |

Notes on the lenses:

- **"The slope"** in F69 and F99 is the Cloudline's ground between 60 and 215 m (the band the forest may grow in).
  "Canopy share" is the part of the slope's pixels covered by tree crowns. The check is a new subject kind,
  `canopy` (`src/world/blockout/canopy.js`).
- **F69 moved** at this freeze. The old lens on the east shore, (415, 130), saw the forest as a thin strip on the
  skyline: the forest was 3.8 % of the frame (Node, f82db1a0). Its canopy share passed (83.4 %), but the picture showed
  bare ground. That is why F69 also has the "forest >= 30 % of the frame" line.
- **F71 moved 5 m** off Benchmark 8 along its own bearing. On B8 itself the lens stood on the end of a trail's deck,
  which filled the lower right fifth of the picture (f82db1a0).
- **F82's band check** reads each band's pixels. A grey band in front of ground of the same grey in the low sun changes
  few pixels when it is hidden, so each band must be at least 20 % "seen" (not 50 %).
- **F99 is a stand-in.** The brief's F99 is "20 s into a glide off T4", filmed in sim time. On the line from T4 toward
  the Flank (bearing 245), at 20 s she is about 170 m out and already past the forest's west edge, so a lens there sees
  no forest (Node: 0 canopy rays, f82db1a0). The stand-in stands about 10 s in, over the canopy. The engine lane films
  the real F99 once she can be flown there.
- **F72-look, F73-look** (the settlements lane's wave 2 frames) use the same lenses as F72 and F73. The settlements
  lane's turntable frames of the one finished hut (F72-hutdoor and the rest) are studio frames, not world lenses, and are
  not frozen here.

### Frames from the brief that do not exist yet

F70, F74-F81, F86-F98 have no staging at the freeze. Each is staged by its own area in a later wave. Rule 28 still
applies to each: its place, subjects and pose clause are written when it is first staged, and then frozen.

---

## 2. The routes

### 2.1 The trails

A trail is a 3 m wide grey deck that climbs at most 0.5 (27 deg), with short flights of steps (up to 0.68, 34 deg)
where the ground is too narrow to zigzag. The trails were found by `src/world/blockout/trails.mjs` and are stored in
`src/world/blockout/trails-data.js`. Lengths at f82db1a0:

| trail | from | to | length | steepest | steps |
|---|---|---|---|---|---|
| trail-winch-1 | Mistfold's street (222, -261) | winch 1 | 99.2 m | 0.474 | 0 m |
| trail-b8 | Mistfold's street | Benchmark 8 (72, -293) | 623.4 m | 0.496 | 0 m |
| trail-t4 | Benchmark 8 | T4's top (64, -320) | 29.9 m | 0.424 | 0 m |
| trail-way-in | the Cloudline's edge (182, -146) | B7, by the Harp's east footing | 148 m | 0.500 | 0 m |
| trail-basket-1-a | the Harp's floor (176, -229) | basket 1, end a | 52 m | 0.435 | 0 m |
| trail-basket-2-a | the Harp's floor | basket 2, end a | 59.8 m | 0.407 | 0 m |
| trail-b9 | the Muster's east gate (-275, -146) | B9 on the cliff top (-190, -112) | 176.9 m | 0.491 | 0 m |
| trail-b10 | the Muster's south gate (-297, -127) | B10 (-400, 82) | 267.6 m | 0.655 | 13.2 m |
| trail-t5 | the Muster's east gate | T5 (-133, -165) | 428.5 m | 0.666 | 16.8 m |

Changed at this freeze: the three Flank trails now start at the Muster's gates. Before, they started on the middle
pegged line and ran through all three lines (the wave 2 check's F85). No trail deck now crosses the lines or comes
within 3 m of them or of a tripod (`blockout.test.mjs`, f82db1a0).

### 2.2 The walks, and their time budgets

Rule 29: a beat's walking budget is the blockout's measured time on the game's own walk grid, plus 10 %. The time is at
the jog (5.0 m/s on flat ground; slopes are slower, so this is a floor). All measured at f82db1a0 by `row0.mjs`.

**On bare ground** (no trail needed):

| walk | length | time at the jog | frozen budget (+10 %) |
|---|---|---|---|
| Mistfold street to winch 1 | 64.1 m | 12.8 s | 14.1 s |
| Mistfold street to winch 2 | 68.1 m | 13.6 s | 15.0 s |
| Mistfold street to winch 3 | 67.0 m | 13.4 s | 14.7 s |
| Mistfold street to winch 4 | 69.9 m | 14.0 s | 15.4 s |
| Mistfold street to winch 5 | 77.3 m | 15.5 s | 17.1 s |
| Mistfold street to B7 | 83.7 m | 16.7 s | 18.4 s |
| the Harp's floor to the barranco's step | 48.8 m | 9.8 s | 10.8 s |
| Mistfold street to basket 1, end b | 70.2 m | 14.0 s | 15.4 s |
| Mistfold street to basket 2, end b | 67.7 m | 13.5 s | 14.9 s |
| the Muster to the Pinned Cliff's foot | 72.1 m | 14.4 s | 15.8 s |
| the Muster to the dry cave | 279.6 m | 55.9 s | 61.5 s |

**On the trails** (each of these had no way on bare ground at row 0):

| walk | length | time at the jog | frozen budget (+10 %) |
|---|---|---|---|
| Mistfold street to winch 1, by its trail | 97.6 m | 19.5 s | 21.5 s |
| Mistfold street to B8 | 608.7 m | 121.7 s | 133.9 s |
| Mistfold street to T4's top | 627.2 m | 125.4 s | 137.9 s |
| the Cloudline's edge to the Harp's east footing | 143.8 m | 28.8 s | 31.7 s |
| the Harp's floor to basket 1, end a | 52.6 m | 10.5 s | 11.6 s |
| the Harp's floor to basket 2, end a | 59.9 m | 12.0 s | 13.2 s |
| the Muster to B9 (the cliff top) | 192.0 m | 38.4 s | 42.2 s |
| the Muster to B10 | 278.9 m | 55.8 s | 61.4 s |
| the Muster to T5 | 421.0 m | 84.2 s | 92.6 s |

"The Muster" is (-297, -146), the middle of its lines; a walk from there crosses the bench on foot to a gate.

### 2.3 The baskets

| basket | span | ride at 2.5 m/s | lowest clearance over the ground | state before the quest |
|---|---|---|---|---|
| basket-1 | 80.6 m | 32.2 s | 2.0 m | stranded, at end b |
| basket-2 | 80.2 m | 32.1 s | 1.8 m | stranded, mid-span, 12.1 m over the floor (the cache) |

---

## 3. The budgets

### 3.1 The forest and the places (Node, f82db1a0)

| line | bar | measured |
|---|---|---|
| trees in the Cloudline | <= 2,000 (the EF8 slope's count) | 1,985 (1,640 laurel, 345 heather) |
| ground 60-215 m under a crown, from above (CL1) | >= 70 % | **74.3 %** (was 70.9 % at 4a3bc488; the crowns grew from 3.0 to 3.25 m) |
| trees outside the band, in a clearing, or over a landing field | 0 | 0, 0, 0 |
| F69: canopy share of the slope's pixels (CL1) | >= 70 % | 83.9 % (Node model) |
| the Harp's span (MF2) | 60 m +-2 | 60.01 m |
| the west wall's rock bands (DF1, grey) | >= 5 | 6 (16-41 m), unbroken from z -142.5 to -82.5 |

### 3.2 The timed frames at blockout (page, b526b791)

The bars are the brief's (CL10, EN4, EN5). GPU time is the back-to-back readback method (`tools/perf/attrib.mjs
--probe d1`: the frame rendered and read back, frame after frame, so it is not tied to the 60 Hz screen). Draws and
triangles count the main view, the shadow maps and the post chain.

Measured at **b526b791** (the head of `r5/m4`; the blockout's code is the same as at c3969c03), in a clean detached
copy, Chrome 151, Apple M3 Pro, 1600 x 900 at DPR 1.25, 60 frames back to back for each median, 3 pairs for each
owner. One Chrome session, 106 s, 0 console errors.

| frame | draws (bar 350) | triangles (bar 6.5 M) | median GPU ms (bar 14) | p95 GPU ms | the costliest parts (ms) |
|---|---|---|---|---|---|
| F69 | **90** | **0.83 M** | **9.3** (9.4 at the end) | 10.7 | terrain 3.6, the grey blockout 1.2, the Malpais 0.65, post 1.4, shadow maps 0.5 |
| F99 (stand-in) | **119** | **0.96 M** | **9.0** (8.4 at the end) | 9.7 | terrain 2.8, Saltrow 0.6, props 0.6, the grey blockout 0.35, post 1.2, shadow maps 0.3 |

- **The forest's own share in F69 (bar 4 ms):** at most **1.2 ms**. The grey forest is part of the grey blockout's one
  scene group, so 1.2 ms is the whole grey blockout (the forest and every other grey shape in view). The forest alone is
  less.
- **F99's frame count (EN4: 1,782 or more frames in 30 s, 0 over 33 ms):** not measured. The stand-in is a fixed lens,
  not a glide, so there is nothing to time over 30 s yet. The engine lane measures it on the real F99.
- **What this does not count:** Brea, the people and the hour's systems (the frames hide them), and any finished art.
  Each area's look wave adds its own art against the per-frame lines in §3.3. The headroom at blockout is about
  4.7-5.0 ms of GPU and about 230 draws per frame.

### 3.3 Per area: size and memory (the brief's lines, frozen)

These are the brief's lines (M4-BRIEFS §13). The blockout ships 0 bytes of art, so none is measured yet; each area
measures its own at its look wave against these lines.

| area | shipped MB | resident MB at Mistfold | resident MB at the Muster |
|---|---|---|---|
| A the Cloudline (ground, rock, three plants, the impostor atlas) | 20 | 24 | 0 |
| B Mistfold and the Harp | 10 | 13 | 0 |
| C the Fogcatchers; the Levelers | 22 + 3 | 40 | 4 |
| D the Flank | 14 | 0 | 18 |
| E the Dredge | 5 | 0 | 5 |
| G late weapons, customization | 5 + 7 | 4 | 4 |
| H sound | 3 | 0 | 0 |
| always there (Brea, one rung, sky, UI, weapons, far tiles) | - | 76 | 76 |
| **all of Milestone 4** | **about 232 of 275** | **about 157 of 175** | **about 107 of 175** |

Per frame (each area's cost row): F69 and F70 (CL10), F72 and F73 (MF10), F82 and F83 (DF10): draws <= 350,
triangles <= 6.5 M, median GPU <= 14 ms. The forest's own share in F69 and F70 <= 4 ms. The Harp's cables in <= 2
draws. Surf and sea-cave foam <= 1.0 ms. Terrain alone <= 6 ms in F82 and F83. F99 (EN4): 1,782 or more frames in 30 s,
0 over 33 ms, median GPU <= 14 ms.

The first load stays <= 60 MB with 0 bytes of the Cloudline, the Flank or hour three in it (EN3).

---

## 4. Amendments (each by a written ruling)

### 4.1 The twelve anchor discs after the west wall was rebuilt (ruling R-M4-11, Dec 5 2026)

In wave 2 the west wall was rebuilt as one cliff (commits 984a606e to dbba4aba). The discs moved with it: each now sits
on the face of rock band 3, so it faces where that face faces and leans back with it. Their height did not change.

Ruling R-M4-11 accepts the new numbers, on two conditions. Both hold:

- **F83 still counts 12 discs.** Page: 12 of 12 countable at 0d98329e (the wave 4 final check). Node: 12 of 12 at
  9d3206c0 (`node tools/frames/subjects.mjs --precheck F83`: each disc 27-39 px, 100 % in the frame, 100 % seen).
- **Each cable reaches the sea**, by the layout's own rule: it runs due west to the 1.1 m line, where the ground drops
  under the current's depth line (`seaEnd` in `src/world/sites/pinned-layout.js`). Those 12 end points did not move
  (same to the decimetre as at wave 1). The ground there is 1.03-1.10 m. Open water below 0 m starts 17-52 m further
  west (Node, 9d3206c0).

Numbers from `node src/world/blockout/row0.mjs` (Node). "Faces" is the compass bearing of the disc's front. "Steep" is
how far the disc's face is from flat ground (90 = straight up). "Cable" is the cable's run west to the 1.1 m line.

| disc | height | faces (was) | steep (was) | cable (was) |
|---|---|---|---|---|
| anchor-01 | 27.5 m | 249 (261) | 82 (90) | 137 m (153) |
| anchor-02 | 27.5 m | 249 (278) | 82 (90) | 150 m (164) |
| anchor-03 | 27.5 m | 254 (287) | 82 (90) | 159 m (171) |
| anchor-04 | 27.5 m | 264 (289) | 82 (90) | 173 m (181) |
| anchor-05 | 27.5 m | 274 (288) | 81 (90) | 177 m (183) |
| anchor-06 | 27.5 m | 280 (284) | 82 (90) | 178 m (184) |
| anchor-07 | 27.5 m | 279 (279) | 82 (90) | 179 m (185) |
| anchor-08 | 27.5 m | 276 (274) | 82 (90) | 180 m (186) |
| anchor-09 | 27.5 m | 278 (268) | 82 (90) | 181 m (188) |
| anchor-10 | 27.5 m | 290 (263) | 82 (90) | 184 m (192) |
| anchor-11 | 27.5 m | 299 (258) | 82 (90) | 185 m (196) |
| anchor-12 | 27.5 m | 287 (254) | 82 (90) | 189 m (204) |

"Now" is measured at **9d3206c0** (the discs' code is the same as at 0d98329e). "Was" is measured at **7a7743ef** (the
wave 3 final check), both in Node. In short: the discs now face 249-299 (was 254-289), lean back 8-9 degrees (was
upright), and their cables are 6-15 m shorter (137-189 m, was 153-204 m), because the rebuilt face stands further west.
Every other line of `row0.mjs` (places, walks, trails, trees, cover, the Harp's span, the baskets) is the same as at
7a7743ef to the last digit (the wave 4 final check, 0d98329e).

### 4.2 The fog frames F70 and F96 move into the finished laurel patch (proposed Dec 6 2026; needs a ruling)

Rule 28 freezes a frame's place, subjects and pose when it is first staged. The fog lane first staged F70 and F96 at
9d3206c0, at (222, -196). The wave 5 check (be197ee0) found two problems there: every tree is a grey stand-in, and in
F96 the Plumb is a speck whose lamp colour cannot be read. F96 was also filmed at dusk, but the brief asks for dawn. So
the fog lane moved both frames, in commits 5a5cedc2 to 71328f6c (`tools/frames/stagings/m4-fog.mjs`). This section asks
for a ruling to freeze the new staging.

Where they stand now. All are inside the forest's one finished patch (74 laurels within 22 m of (246, -228)). The fog
bank covers the whole patch at dawn and dusk: `bankDensity` is 1.0 at eye height there (Node).

| frame | place (x, z) | bearing | lens | hour | subject check |
|---|---|---|---|---|---|
| F70 | (236, -246) | 130 | eye 1.7 m, pitch 6, fov 60 | 19.5 (dusk) | at least 6 of the 35 laurel trunks within 25 m, each at least 40 % unhidden (trunks in a forest hide each other) |
| F96, F96-wary, F96-hostile | (235, -247) | 168 | eye 1.7 m, pitch 29, fov 38 | 6.8 (dawn) | the Plumb 25 m off, at least 30 % of it seen |

F96 looks 29 degrees up the slope. The patch lies on a 30 degree slope. No level line inside the patch shows the whole
Plumb: on every level line, ground or a trunk hides part of it (Node search over every 1 m and every 3 degrees).
F96-wary and F96-hostile are the same lens with the Plumb held wary and hostile. They answer WN5: "a person reads calm,
wary and hostile from three stills".

Measured at 71328f6c in a clean worktree (`node tools/perf/lamp-read.mjs`, run
`20261206T093235Z-71328f6c-m4h-fix-fog3-partial`):

| still | lamp size | lamp colour | reads as | halo |
|---|---|---|---|---|
| F96 (calm) | about 10 px across | #EEE6D2 | calm, hue 3 degrees off #F2EAD3 | 0.27 degrees |
| F96-wary | about 8 px across | #94C715 | wary, hue 2 degrees off #B5E61D | 0.18 degrees |
| F96-hostile | about 6 px across | #A51047 | hostile, hue 5 degrees off #FF2D8C | 0.18 degrees |

The brief's "halo no wider than a set angle" has no number yet. Proposed: **at most 1.0 degree** of the lens's height
(about 24 px in a 900 px frame). All three stills pass it.
