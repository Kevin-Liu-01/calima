# Milestone 3 state (branch r5/m3)

Milestone 3 works on its own branch until Milestone 2 exits; this file joins docs/STATE.md then.

## Milestone 3 wave 1: the grey blockout (Nov 20 2026)

Wave 1 of Milestone 3 ran on its own branch, `r5/m3`, branched from `r5/int` at ddc31c1, beside the Milestone 2 fix
wave and exit run. Milestone 2 has not exited. The defaults of the M3 brief's open questions apply: wave 1 starts now
on its own paths (Q2); the four new Instruments are shown as grey silhouettes first (Q3); two Kilns stand at the Yards
with one awake (Q4).

Four lanes worked in the one tree: A (the Malpais and the Kiln Yards), B (the Survey Kite), C (the Kiln, Spindle, Davit
and Sonde), and E+F (hour two's runner, regions, the region hitch). Each had one builder turn, one judge and one fix
round. Nothing was pushed, and nothing reached `main` or `r5/int`.

The review was taken at **2336356** in a clean detached worktree with its own Vite cache, in one Chrome session of 13.4
minutes. Every number below names its commit.

**Verdict: NOT CLEAN.** Nothing regressed, but the wave-1 exit is not met (see "Open" below).

### Gates at 2336356

- **Tier 0: PASS.**
  - Node checks: 8 of 8, with 380 tests passing and 0 failing in 70 files. Five rows are todo; each is a failing bar
    waiting on a ruling.
  - Boot ready in 4.3 s with 0 errors. Rendered-page name lint: 0.
  - First load: 55.9 MB of 60, with 0 Malpais bytes. `public/` is 59.38 MB. Texture ledger: 137.33 MB of 175.
- **`vite build`: green**, 4.33 MB of code.
- **Kept rows the wave touches: 9 of 9 pass.**
  - The rows: A1, A20b, A3 (6.75 m/s), A28 (peak 1.50 m), A46 (worst 0.024 m), A61 (2,757 colliders), A65,
    A-climb-1m and A-slide.
  - They were chosen for the code the wave touched: the player's flight seam, the ground hook in
    `recipe.heightAt`, the Malpais colliders and the save field.
  - A65 passed on the runner's retry. Its first try timed out on a screenshot, which is the known flake (D10).
- **The slice: 14 of 14**, stopped at the reward, after 295 s of Chrome.
- **Accepted frames: no change from Milestone 3.**
  - F08, F11, F13, F14 and F19 match the film at e18e8a3 to within 0.001 % of their pixels.
  - Every other accepted frame is within its own repeat noise, except F09, F10 and F16. Against ddc31c1 those three
    differ only in her figure's outline or a sash panel.
  - The same differences appear between films of commits with no hero or cloth change (ddc31c1 against e18e8a3 and
    a45b567), so they are cloth state between sessions.
  - Ground the blockout moved outside a computed mask: 0 in every frame (a45b567).
- **Differences inherited from `r5/int` (ddc31c1), not from M3.** The owner should still see them:
  - F03's tutorial card;
  - Saltrow in F05;
  - F20 now stands in Saltrow's street;
  - the head turn in F08, F11 and F13 (Q1).

### Area A: the Malpais and the Kiln Yards (Node at 2336356 unless named)

- **The seams:** `src/world/sites/kilnyards-layout.js` (the wellheads seam) and `src/world/island/lift.js` (`liftAt`
  from the island's slope and aspect).
- **The blockout:** `src/world/sites/malpais*.js`, plus a hook in `recipe.heightAt` for the apron and the tube
  shelter's trench. It is built from code at boot (652 triangles; the Yards' far form is 2,984 triangles and 2 draws).
- **MP0, recorded:**
  - **Rust Cone:** its top is 145 m above the sea, read as an elevation (60.5 m over the saddle toward the Yards).
  - **The apron:** 48 x 20 m at 143 m.
  - **B5 and B6:** snapped 7.37 m and 16 m onto ground that can be stood on.
  - **The tube shelter:** placed at (179.2, -16.8), since the bible gives no place.
  - **The way to the Yards:** walked in from the west along the 143 m contour. The Scar does not climb to them.
- **MP5: PASS.**
  - Two tower stubs (26 m and 22.5 m), 4 flue stacks and 3 pipe racks.
  - Four wellheads in the mesh and four in the data, 0 m apart.
- **MP9: PASS** on the walks: 0 holes on 7 of 7, and 11 of 11 goals on the Yards' walk grid.
  - Ninewalls to the Yards is 304.2 m, 60.8 s at a jog.
  - The slow-ground half (aa at x0.8) is unmeasured: locomotion does not read `groundSpeedAt` yet.
- **MP10 at 2336356:** F56 drew 71 calls and 0.36 M triangles; F57 drew 70 calls and 0.49 M. The GPU medians, at
  a45b567: F57 9.1 ms and F56 7.5 ms.
- **MP11: PASS.** 0 bytes are shipped, and 0 are in the first load.
- **A-trig-pillars: PASS.** The nearest sight ray passes 2.54 m clear.
- **A-world-size: FAIL**, the same at e18e8a3, before area A. The pooled terrain bake is not byte-identical to the
  single-thread bake.
- **F56 is not staged.** From the Scar's upper end no bearing shows the Malpais ground: at best 7 % of the frame.
- **F57:** the stacks and wellheads can be counted. The stubs still read as heavy blockout.
- **F58:** six cones and B6's post can be seen.

### Area B: the Survey Kite (Node at 2336356)

- **The seams:** the flight state on the player (`player.flight`, `player.kite`) and the flight law in
  `src/game/kite/flight.js`, which steps on area A's `liftAt`.
- **The kite:** a grey box-frame kite (`src/entities/anim/kite/greyKite.js`), 464 triangles and 1 draw, on the hang.
  The hang's bar now stands 0.32 m in front of the clothed chest (`hangPose.js`, the smallest change).
- **KF0, recorded:**
  - **T1 to the Ring:** 164.22 m. Holding the track the glide is 5.62:1, so it needs 29.22 m of height. A legal launch
    (a jump off the pillar, 14.78 m) has 9.25 m.
    - She lands 81 m from the Ring's centre.
    - Area A's lift rows agree on the landing. They read 31.7 m "needed" because they measure to the Ring's near rim.
  - **The Scar:** a drop of 99.8 m against the 74.7 m a downwind glide needs.
  - **60 m over the Pans:** reachable from T3, T4, T5 or T6. F51 is a glide off T2 at 20 s, 57.4 m up.
- **Passing rows:**
  - **KF1, the static hang:** wrists 0.327 m in front of the head plane and 0.114 m under the head bone, elbows
    0.049 m under the shoulders, the bar at 0.25 of sternum-to-chin.
  - **KF2:** still air 5:1, downwind 6.47:1, upwind 3.53:1.
  - **KF3.**
  - **KF4:** the open takes 500 ms and the fold 350 ms.
  - **KF5:** grounded in calima and squall, 0 of 10. It is brought down within 5 s from up to 80 m.
  - **KF6:** 0 damage at 3 m/s or less. She ends at or inside the 1.1 m contour.
  - **KF7:** the post counts. The caldera road streams 6 of 6.
  - **KF8.**
  - **KF9:** the budget.
- **Failing, each waiting on a ruling:**
  - KF5 from 200 m: 10.0 s against 5 s, and 13.1 s from 275 m.
  - KF7, the Organ Shelf road: 0 of 5 posts stream. No face of the shelf near T1 reaches the law's 25 deg (the steepest
    is 23 deg).
  - KF7, the Scar road: 0 of 7 posts stream. It runs straight downwind.
- **F51's cost at blockout:** median GPU 12.3 ms against the 14 ms bar, with 127 draws and 1.49 M triangles. This is
  the M0.8 back-to-back readback at 2336356, taken by the kite lane; the review read its record.
- **F52:** filmed side-on at about 4.6 m. The hips still keep the idle's turn.

### Area C: the Kiln, Spindle, Davit and Sonde (Node at 2336356)

- **The seams:** Clouded in `src/combat/status.js`, and `reseat(part)` on the hit-parts seam in
  `src/instruments/lib/kindkit.js`.
- **The forms and rules:** `src/instruments/kinds/{kiln,spindle,davit,sonde}/{form,rules,cues}.js`. They are not
  registered in the game and add nothing to the first load.
- **Rows: 10 of 10 pass.**
  - **IK1:** heights 5.50 / 3.80 / 4.20 / 3.00 m and triangles 2,932 / 2,336 / 3,536 / 1,156, read from the grey
    recipe's GLBs.
  - **IK2:** the door's stagger lasts 2.017 s. Brine on the hot door springs it 10 of 10 times, a cold door or anywhere
    else 0 of 10. The damage ratio is exactly 1, through `Machine#takeDamage`.
  - **IK3:** the Kiln stands 556.6 s plugged and turns 0 while plugged. It chooses a quenched wellhead 0 of 479 times.
    With all four quenched, 0 Kilns spawn in 24 site-clock hours.
  - **IK4:** 167 volleys, all of three shells. The shortest shadow and whistle lead is 1.418 s. 0 shells land in a
    ring or on a person.
  - **IK5:** frontal arrows deflect 10 of 10, from behind 0 of 10. Dust exposes the hub bearing for 2.017 s. The
    thrust reaches 9.0 m.
  - **IK6:** the re-seat takes 3.983 s.
  - **IK7:** the tether runs 17.95 m. A cut Sonde drifts within 1.33 deg of downwind and crashes by 50.9 s.
  - **IK8:** every state change carries a cue id, with 0 direct file plays. 35 ids wait for audio.
  - **Clouded.**
- **Row 0:**
  - The coupling stands 3.13-3.14 m from its wellhead at all four stands.
  - From 15, 20 and 30 m, 60 of 60 bow shots reach the tether.
  - The Sonde's mooring at the Ring is inside five accepted lenses (F02, F05, F09, F13, F24), so it must be masked by
    its swept volume.
  - Q4's default fails the encounter rule: two Kilns on one apron are at most 30 m apart.
- **The line-up page** was filmed at 2336356: six views, 0 console errors.

### Areas E and F: hour two, regions, the hitch (2336356 unless named)

- **The seams:** counted acts (`COUNTED_EVENTS`, `CountedActs` in `src/game/certs/rules.js`; 12 ranks from seam events
  alone, and 10 kills move 0 counters), `malpais` in `src/core/regions.js` (approached at 60 m on foot and 150 m in
  flight), and the save seam's `hour2` field. The runtime binds the regions tracker's mode to the flight seam.
- **HT0, at 29a32d6:** all 27 hour-two beats fail by name, from their fixtures and chained. Row 0 is recorded.
  - WALK THE LINE is offered at the start of hour two.
  - T3 is in sight from the Malpais edge and from the Yards.
  - The Gauge's tide is 600 s a period: 265 s to leave and 415 s to return.
  - The exit's two-leg launches do not fit 900 s: legs 4+5 come to 1,009 s and legs 5+6 to 1,129 s.
- **EF1 `A-region-hitch`: PASS at 29a32d6.** Holds to Malpais and Pans to Holds, each at a jog and at 10 m/s: 0 frames
  over 33 ms, and the worst is 31.8 ms.
  - The stand-in loader registers, compiles and waits before it adds.
  - The game's own region loader does not do this yet.
- **EF2, residency per place: PASS as the game runs today.** The worst place is 153.33 MiB of 175.
  - With the plan's lines added, the Kiln Yards and 60 m over the Pans come to 180.33 MiB: FAIL, until a region's
    files leave on its depart.
  - The Pan Houses atlases do not unload yet (NW11).
- **EF5:** computed masks exist for every accepted frame and the lane frames (a45b567).

### Open (why the wave-1 exit is not met)

1. EF4, the subject check before the shutter (rule 17), is not built.
2. The weather seam's `flyable()` is not committed. The flight law carries its own grounded rule.
3. The Sonde's swept-volume mask row is not written.
4. F56 is not staged on the Malpais ground.
5. Two seams of brief §3.2 have no file, because their owners were not in this wave: props in the hands (`heldNet`,
   `kiteBar`) and fauna.

### Rulings owed

1. Rust Cone's 145 m as an elevation.
2. F56's lens: move it 87 m south, or keep the Scar.
3. The T1 test flight is 20 m short with no lift on the Organ Shelf. Move the road, reshape the rim, or change the
   flight.
4. The Scar road is a downwind run, not a ridge.
5. KF5 above 80 m: 5 s plus (height - 80 m) / 24 m/s.
6. F51 at 57.4 m against 60, or a later freeze or another launch.
7. Q4: a plugged, still Kiln does not count, or the Yards have one Kiln.
8. Leg 5 against the Gauge's clock, and the exit's two-leg pairing.

## Milestone 3 wave 2: first look (Nov 20 2026)

Wave 2 of Milestone 3 ran on `r5/m3` from 034a602 (wave 1's blockout, with `r5/int` merged at 0c0ca36), beside the
Milestone 2 fix wave and exit run. Milestone 2 has not exited. The defaults of the M3 brief's open questions still
apply, and the orchestrator's provisional rulings R1-R8 were applied, each restated in the brief's wording with the
old text kept.

Four lanes worked in the one tree: A (the Malpais and the Kiln Yards), B (the Survey Kite), C (the four new
Instruments, forms only) and E+F (the subject checks, `flyable()`, the region loader, R8). Each had one builder
turn, one judge and one fix round. Nothing was pushed, and nothing reached `main` or `r5/int`.

The review was taken at **9d1acc3** in a clean detached worktree on port 5280. Chrome was shared with the Milestone 2
exit run, so the work ran in separate short sessions. Every number below names its commit.

**Verdict: NOT CLEAN.** No accepted frame moved. One kept row fails (A90b; see "Kept rows"), and the wave's look
items are not met.

### Gates at 9d1acc3

- **Tier 0: PASS.**
  - Node checks: 8 of 8, with 417 tests passing and 0 failing in 75 files.
  - Boot ready in 4.3 s with 0 errors. Rendered-page name lint: 0.
  - First load: 55.95 MB of 60, with 0 Malpais bytes. `public/` is 60.95 MB. Texture ledger: 140 MB of 175.
  - The boot's own transfer reads 90.03 MB in 649 requests. That is the dev server's unbundled transfer and is not
    the first-load ledger; no earlier boot recorded it to compare.
- **`vite build`: green**, 4.38 MB of code.
- **Kept rows the wave touches: 11 of 12 pass.**
  - Passing: A1, A20b, A3 (6.75 m/s), A28 (peak 1.50 m), A44 (worst gap 0 m), A44b (0.081 m of 0.1), A46 (worst
    0.048 m of 0.08), A61 (2,720 colliders), A65 (on the runner's retry after a browser relaunch: the known flake),
    A-climb-1m and A-slide.
  - **A90b-memory-attribution FAILS** at 9d1acc3: two owners hold objects off the scene after the corpse
    lifecycle, `src/entities/machines/machine.js:965` (36 objects) and `src/entities/machines/autorig.js:341`
    (27 skinned meshes), against a bar of 20. Heap +16.3 %; 0 orphaned textures. At 034a602, the wave's base, it fails the same way (32 and 24 held, heap +14.6 %), so it is inherited and not from wave 2. Whether it came in with the `r5/int` merge or with wave 1 was not bisected.
  - They were chosen for the code the wave touched: `src/hero/sockets.js` (the `kiteBar` row), the hang's move
    into `src/entities/anim/kite/`, the terrain's per-chunk ground program, the region loader in
    `src/core/engine.js`, and the Holds' cast tied to residency. A90-memory-stability and A100-A107 were not run.
- **The slice:** **14 of 14**, stopped at the reward, after 283 s of Chrome with 0 console errors and lowest health 88.
- **Accepted frames: no change.**
  - All 16 were filmed at 9d1acc3 and compared with the wave-1 review's film (2336356) outside the computed
    masks (a45b567). Each differs by less than its own repeat noise (F08 4 px, F11 0, F13 0, F14 98, F19 3; F09,
    F10, F15, F16, F18 and F24 under their same-session repeats).
  - F02, F03 and F05 match their anchors and are closer to their references than the 2026-11-14 refilm.
- **Subject checks (rule 17) on the M3 and EF4 frames:** 27 frames were filmed and 3 refused.
  - F58: the tube shelter's mouth is behind the lens.
  - F45: tower-b is 10 % in the safe area (the floor is 60 %), and Brea 59 % (the floor is 70 %). The near form
    now stands where its lens is.
  - F39-look: the Screed is 35 px against 60, the Sickles 12-15 px against 25, Brea 15 px against 40.

### Wave 1's exit items

1. **EF4, the subject check before the shutter: built.** 70 of 70 stagings declare subjects. The filmer refuses a
   failing frame and keeps a diagnosis picture (`--diagnose-unstaged`).
2. **`flyable()` on the weather seam: built.** It is false in calima and squall, and while a fade out of either
   still has the larger part of the sky. The flight law asks the seam (606 fade steps agree; 200 of them refuse).
3. **The Sonde's swept-volume mask: written, not proven.**
   - Geometry: in the six accepted lenses that see the mooring, all 2,684 projected Sonde vertices are inside the
     mask (radius 22.43 m about the shackle).
   - Pixels: 0 of 16 frames pass strictly, and 13 of 16 within their noise. F08, F11 and F13 change 53-570 px
     outside the mask, more than their repeats do (13-141 px). The Sonde is not in the game yet, so no accepted
     frame changes today. (ad2c01a; the mask files are unchanged since.)
4. **F56 on the Malpais ground: PASS.** At the ruled lens, (250, -130) facing 160 and pitched -20, Malpais ground is
   51 % of the frame and 5 of 7 hornitos pass.
5. **The props-in-hands and fauna seams:** `kiteBar` is typed in `src/hero/sockets.js`; `heldNet` and fauna are
   still not written (their owners were not in this wave).

### Area A: the Malpais and the Kiln Yards

- **Built on approach: PASS.** The Malpais is fetched, built in 5 ms slices, registered, compiled off the frame,
  then added. It is released on depart. `A-region-hitch` at 036b486 (real build): jog 11,245 frames, 0 over 33 ms,
  worst 18.6 ms; flight 8,453 frames, 0 over 33 ms, worst 25.2 ms. It was not re-run after 1c707aa's look changes.
- **MP1, cold ground: PASS.** The ground term and the rock write no emissive. Every layer texel is at most linear
  0.30. At night, in F56's lens, the brightest ground pixel sampled is 75 of 255 against 219 in the sky.
- **MP2, two lavas: aa, pahoehoe and cinder bands are present in F56.** The 20 m tile-repeat measure is
  UNMEASURED.
- **MP3, Rust Cone: the top at 145 m (R1).** Its scree reads red, at a median hue of 8.6 deg (the band is 5-25).
  The slide on its scree is UNMEASURED.
- **MP4, steam: FAIL.** No steam source is built.
- **MP5, the Yards: PASS.** 2 stubs (26 and 22.5 m), 4 stacks, 3 racks and 4 wellheads, in the data and the mesh
  within 0 m. F57's subject check passes.
- **MP6, the shelter: UNMEASURED.** F58 cannot be staged from its lens.
- **MP7, looks against the masked crops:**
  - F56 is further from its crop. Half the frame is Rust Cone's saturated red face up close, there is no steam,
    and the light is warm.
  - F57 is closer on material, the same on silhouette and light. Its tiles show dark patches, and loose planks
    float beside the towers (also in F45).
- **MP8, computed masks: PASS** (see the accepted frames).
- **MP9: PASS.** 0 holes on 7 walks. The slow-ground half is UNMEASURED.
- **MP10, at 1c707aa:**
  - F56 drew 73 calls and 0.53 M triangles; F57 drew 95 calls and 0.77 M.
  - Median GPU: F56 10.8-12.6 ms, F57 9.6-10.6 ms. F56's end-of-run sample read 17.7-19.3 ms.
  - Terrain alone in F56: 5.75-8.05 ms against 6. **FAIL on one pass.**
- **MP11: PASS.** 1.58 MB shipped in 2 KTX2 files; about 7.03 MiB resident; 0 in the first load.

### Area B: the Survey Kite (Node at 9d1acc3)

- **The rows:** 26 PASS, 1 FAIL, 9 UNMEASURED, 3 RECORDED, 2 RULED; `flight-law.test.mjs` 29 of 29.
- **The mesh:** two box cells of cane, 2,172 triangles, 1 draw, vertex colours (0 bytes shipped). It furls to a
  0.95 x 0.12 m roll on a back mount 0.024 m or more clear of the stowed kit.
- **The arm bars: PASS.** 0 of 1,485 graded steps (open, glide, banks, fold, landing, the R5 reef, a fold at 3 m and
  the fall after it) have a wrist behind the head plane or over head height, or an elbow over its shoulder. The
  hand-back on the ground passes too (0 of 324 steps).
- **KF4, the palm bar: FAIL.** The palm is up to 0.064 m off the bar in the glide (2 of 1,364 steps) and 0.056 m in
  the reef (22 of 592), against a bar of 0.010 m.
- **The rulings:**
  - R3: the test flight lands on the marked field 10 of 10.
  - R4: both glide roads reach their last post 10 of 10; the caldera's posts stream 6 of 6.
  - R5: the fold comes on the first step. She is down in 4.91 s from 80 m, 9.9 s from 200 m and 13.0 s from 275 m.
- **On the page:**
  - F51 is staged: wrists 0.34 m in front of the head and 0.13 m under the head bone, elbows 0.11 m under the
    shoulders.
  - F52 passes its subject check, but its lens looks from behind her, not side-on.
  - The open and fold clips show the roll moving between the back mount and her hands with no hand carrying it,
    and the half-furled frame crossing her face at 0.30 of the fold.
- **Not done:** the hero-anim rule (rule 16) was not run by area B. This review's film of F08-F19 shows no change,
  but A100-A107 were not run.

### Area C: the four Instruments, forms only (Node at 9d1acc3)

- **The rows: 12 of 12 PASS.** IK1, IK1-never, IK1-read, Q4-R7, IK2-IK7, IK8-cues and Clouded.
- **The second grey line-up**, filmed at ad2c01a (the forms are unchanged at 9d1acc3):
  - The Kiln's lamp is low by the firebox door, and its stack is a bottle kiln's.
  - The Spindle's ring lies level about an upright spindle. It now reads as a "T" from the front and side.
  - The Davit's arm is a straight lattice derrick.
  - The Sonde has two pointed ends and upright fans.
- **Lamps:** the token exactly (dE 0) in calm, wary and hostile, from the front and three-quarter views. In the
  Sonde's own view, 6.5 against a bar of 3.
- **R7:** over 40 fights, at most one Kiln was awake and 0 steps broke the encounter rule (734,386 did before the
  ruling).

### Areas E and F: the subject checks, regions, flyable, R8

- **EF1: PASS.** Holds to Malpais on the real build at 036b486 (above). Pans to Holds at 79da069: 0 over 33 ms. The
  jog's one 35.3 ms frame at deb74cc is named as a compile, and the bar allows one.
- **EF2: PASS** at 9d1acc3, with the plan lines: Saltrow 112.33, Ninewalls 164.33, the Yards 128.33 and 60 m over
  the Pans 112.33 MiB, against 175. With nothing unloaded it would be 180.33.
- **EF3: PASS.** First load 55.95 MB.
- **EF4: built.** 3 refusals at 9d1acc3 (above).
- **R8, a proposal with numbers:** leg 5 290 s (327 with its boot), legs 4+5 784 s, legs 5+6 884 s, against 900. It
  is not wired: `plan.js` keeps the old budgets until the beats' owners land the route.

### Open

1. A90b fails at 9d1acc3 (see "Kept rows").
2. F58 and F45 need new lenses; F39-look's fight is too small in its lens.
3. F56 reads further from its crop: Rust Cone's face fills half the frame, there is no steam, and the light is warm.
4. No steam (MP4); the shelter (MP6); the scree slide and the slow aa (MP3, MP9).
5. KF4's palm bar; the roll's hand-off to and from the back mount; F52's lens is not side-on; rule 16 for the kite.
6. The Sonde mask's pixel proof (3 frames over their noise).
7. The Spindle's "T" reading, for the owner.
8. The region hitch was not re-run after 1c707aa's look changes; F56's terrain cost was 8.05 ms in one pass (bar 6).

## Milestone 3 wave 2b: wave 2's open look and kite items (Nov 20 2026)

Wave 2b of Milestone 3 ran on `r5/m3` from 3077689 (wave 2's head), beside the Milestone 2 exit run. Milestone 2 has
not exited. The defaults of the M3 brief's open questions and the orchestrator's provisional rulings R1-R9 still
apply. Three lanes worked in the one tree: A (the Malpais and the Kiln Yards), B (the Survey Kite) and C (the Sonde's
lamp, R8 wired, the last two seams). Nothing was pushed, and nothing reached `main` or `r5/int`.

The commits: area C 70d7c61, 39069c5, 65e5e65; area A a0ab47e, d6d482e, dde7982, 75f62d6; area B 857a2c7, 9e6c1b4.

The review was taken at **75f62d6** in a clean detached worktree on port 5280. The lance rows were also run at
3077689, in a second clean worktree, as their base. Chrome was shared with the Milestone 2 exit run, so the review used
four short sessions, about 16 minutes in all. Every number below names its commit.

**Verdict: NOT CLEAN.** No accepted frame moved, and nothing regressed. These are still open: the Yards' stack steam,
the aa tile repeat, the steam's cost per source, F56's warm light (a ruling), and KF1's reach to the back mount (a
ruling).

### Gates at 75f62d6

- **Tier 0: PASS.**
  - Node checks: 8 of 8, with 425 tests passing and 0 failing in 76 files.
  - Boot: ready in 4.3 s with 0 errors. Rendered-page name lint: 0.
  - First load: 55.97 MB of 60. `public/` is 60.95 MB. Texture ledger: 140 MB of 175.
- **`vite build`: green**, 4.4 MB of code.
- **Kept rows the wave touches: 3 of 3 pass.** A1, A20b and A-stow-clearance.
  - A-stow-clearance: sprint leg gap 0.106 m; the roll's mount beside the stowed kit.
- **Lane page rows outside the kept stack (D3 debt): A100, A101 and A103 fail at 75f62d6 and at 3077689 alike.**
  Which clause fails moves from run to run on both commits.

  | row | 75f62d6 | 3077689 |
  |---|---|---|
  | A100 | stowed lance tilt 34.9-85.0 deg in the dodge | 34.9-88.5 deg |
  | A101 | left palm 0.052 m off the haft in light-2; guard tip 0.544 m (passes) | guard tip 0.578 m |
  | A103 | blade 0.633 m short; no tip in the ground uphill | blade 0.516 m short; tip 0.047 m into the ground uphill |

  The kite's code does not run in a melee swing. A103's 0.633 m is the widest reading recorded. Earlier readings:
  0.507, 0.517, 0.522 and 0.613 m.
- **Rows the review did not re-run on the page:** A102 and A104-A107. Area B passed them at 9e6c1b4 in a clean tree,
  and the hero and kite code is the same at 75f62d6: the diff 9e6c1b4..75f62d6 under `src/entities`, `src/hero`,
  `src/game` and `src/core` is empty. A107 alone takes 1,394 s of Chrome.
- **The slice: 14 of 14**, stopped at the reward. It used 326 s of Chrome, logged 0 console errors, and its lowest
  health was 84.
- **Accepted frames: no change.**
  - All 16 were filmed at 75f62d6 and compared with wave 2's review film (9d1acc3), outside the computed masks
    (a45b567).
  - F08, F11 and F13: 0 px. F14: 98 px. F19: 19 px. F15, F16, F18, F09, F10 and F24: under their same-session
    repeats.
  - F02 (7.9 %), F03 (3.6 %), F05 (2.5 %), F20 (17.2 %) and F23-plumb (25.2 %) differ by less than the repeat floors
    wave 1's film set for them (61, 46, 36, 27 and 50 %). The differences are her cloth, grass and cloud drift.
  - F02, F03 and F05 stay closer to their references than the 2026-11-14 refilm.
- **Subject checks:** 30 of 31 frames filmed.
  - F45 is refused as at wave 2: tower-b 10 % in the safe area, Brea 59 %.
  - F56, F57 and F58 pass.

### Area A: the Malpais and the Kiln Yards (75f62d6)

- **MP4, steam.**
  - 11 plumes in 2 instanced draws, carried by the wind seam, lit, and 0 emissive.
  - In frame: 6 of 11 plumes in F56, and 4 of 4 steaming hornitos in F58. PASS.
  - **The Yards' stacks: FAIL.** In F57 the probe reads the stack plumes visible and in the frustum, but none shows
    against the sky. The cause is not found.
  - **Cost: not met as written.**
    - All plumes together cost 1.45 ms in F56 (IQR 0.35-1.7), 0.65 ms in F57 and 0.15 ms in F58. That is the
      paired toggle of the M0.8 readback, 3 pairs.
    - Spread over 11 sources this averages 0.13 ms. Most of it is the two vents 34-40 m from the lens, and no
      single source was measured.
- **MP2, tile repeat** (autocorrelation peak, bar 0.35). The review read these again in Node from area A's top-down
  captures at 75f62d6.
  - Pahoehoe 0.196, PASS.
  - Scree 0.332, PASS.
  - **aa 0.353, FAIL.** The aa peak and the scree peak both sit at 9.06 m north-south. The cause is not found.
- **R9, the tube shelter at the hornito field: PASS.**
  - A 22 m pahoehoe tube, mouth at (306, -198).
  - At least 1.5 m from every hornito's foot, and 79 m or more from the Holds' ground.
  - MP9: 0 holes on 8 of 8 walks.
- **MP6:** the shelter's Brazier, the Peg nest and the salt cache are data and grey markers only. UNMEASURED.
- **F58, written target:**
  - 7 of 7 hornitos and 4 of 4 steaming: PASS.
  - The unlit Brazier and the dormant nest: not built.
- **F57:**
  - tower-b is 85.7 % unoccluded.
  - The fallen tiles lie on the ground.
  - The dark lost-tile patches are gone.
- **MP10, from area A's attribution at 75f62d6 in a clean tree:**
  - Median GPU: F56 11 ms, F57 10.2 ms, F58 10.7 ms.
  - Draws: 81, 95 and 86.
  - **Terrain alone in F56: 4.5 ms (IQR 4.25-4.7) against 6, PASS.** At 9d1acc3 it was 5.75-8.05 ms.
  - F58's terrain reads 6.3 ms (IQR 4.15-6.3). F58 is not in MP10's bar, but it sits on the line.
  - F56's end-of-run sample reads 17.8 ms, the same pattern as wave 2.
- **EF1 `A-region-hitch` at 75f62d6** (area A, clean tree): 0 frames over 33 ms.
  - Jog: 11,485 frames, worst 26.2 ms.
  - Flight: 8,451 frames, worst 25.0 ms.
- **MP7, looks against the masked crops** (four points, against wave 2's film):
  - **F56:** silhouette closer, material closer, light the same, finish the same.
    - The spire fields stand up from the plain, and Rust Cone's face is down to about 15 % of the frame.
    - The sea and the warm sunset sky (the bible's Malpais fog) still fill the upper half, and the sun's disc is in
      the frame.
    - Rows of yellow rings mark the far plain about 200 m out.
    - The Malpais ground is 41 % of the frame (51 % at 9d1acc3).
  - **F57:** silhouette the same, material closer, light the same, finish closer. There is no stack steam.
  - **F58** (wave 2's frame was refused): silhouette closer, material the same, light the same (the lens faces the
    sun), finish further. The tube is a faceted blockout arch, and the hornitos are small behind the spires.

### Area B: the Survey Kite (Node at 75f62d6; page at 9e6c1b4, the same code)

- **The rows:** 30 PASS, 0 FAIL, 9 UNMEASURED, 4 RECORDED, 2 RULED (`tools/gates/kite/rows.mjs`).
  `flight-law.test.mjs`: 29 of 29.
- **The roll is carried by her hand:**
  - 0 steps move the roll without a hand on it.
  - The take pulls the roll at most 0.004 m off its mount.
- **The fold stays off her face:** 0 kite vertices in the column in front of her face. The nearest is 0.026 m.
- **KF4, palms on the bar: PASS.** 2,506 hand-steps, the most 0.006 m off (bar 0.010). The kite is now placed from
  her solved palms.
- **The law's times:** the open 0.6 s, the fold 0.39 s, the landing 0.55 s, all inside KF4's bars. The largest wrist
  step is 0.078 m (bar 0.08).
- **The arm bars, Node:** 0 of 2,360 steps fail on the M1.3f sweep's read.
- **KF1 as written:** 855 wrist-steps are behind a head plane, all at least 0.301 m under the head. This is the reach
  to the back mount. **A ruling is owed.**
- **The arm bars on the page:** 68 clip shots, 0 fails, and the highest elbow is -0.053 m. The review looked at 40 of
  the 68 shots:
  - no hand or arm is behind or above her head;
  - the hand carries the roll round her hip;
  - at the fold's 0.30 the roll is at her belly.
- **F52:** a profile, and its subject check passes.
  - Wrists 0.350 m in front of the head and 0.138-0.141 m under it.
  - Elbows 0.103-0.105 m under the shoulders.
- **On the page:**
  - At the end of the open and the start of the fold, the kite pitches forward. It reads as a flat box about 2 m in
    front of her.
  - In the held glide her head bows over a bar at chin height, and her legs stand as if on the ground (the page holds
    her in the air).
  - From behind, the furled roll covers the stowed bow.

### Area C (65e5e65; nothing on the page changes at 75f62d6)

- **The Sonde's lamp: PASS.** It is now an upright lantern at the gondola's port bow, dE 0 to its token in calm, wary
  and hostile in its own view. At 9d1acc3 it read 6.53 dE from calm.
  - Only the lamp's own box changed in each line-up view.
  - IK1, IK1-never and IK1-read pass.
  - The swept volume is unchanged (r 22.43 m).
- **R8 wired into `src/game/hour2/plan.js`: PASS.**
  - gauge-tide 60 s, hand-net 40 s, oro-yards 52 s, each keeping its old budget as `wave1S`.
  - Leg 5 is 290 s (327 with its boot); legs 4+5 are 784 s and legs 5+6 884 s, against 900.
  - The fishing hut stands at (-341.5, 190.7).
  - The runner at 65e5e65: 0 of 27 beats pass, as expected while the beats are unbuilt. Each names the first piece
    it is missing, with 0 console errors.
- **The seams: PASS.** `SOCKETS.heldNet` (typed, empty) and `src/world/fauna/index.js` (typed, empty).
  `seams.test.mjs` passes 3 of 3.
- **Instruments rows at 75f62d6: 12 of 12 PASS**, the same as wave 2.

### Open

1. The Yards' stack steam does not show over the sky in F57.
2. MP2: aa 0.353 against 0.35, with a 9.06 m peak shared with the scree.
3. MP4's cost per source, unmeasured. The two near vents carry most of F56's 1.45 ms.
4. F56's warm light: the Malpais fog tint is the bible's value and a kept gate, so cooling it needs a ruling.
5. KF1's literal head-plane clause against the reach to the back mount: a ruling.
6. MP6: the Brazier prop, the Peg nest and the salt cache are not built. The tube reads as blockout.
7. F45 needs a new lens.
8. A100, A101 and A103 (D3) fail at 75f62d6 and at its base.
9. The forward-pitched fold reads as a slab, and the roll covers the stowed bow from behind.
10. F58's terrain is at 6.3 ms.

## Milestone 3 wave 3: surfaces, flight on the page, the Yards quest (Nov 21 2026)

Wave 3 of Milestone 3 ran on `r5/m3` from 1141fb4 (wave 2b's head with `main` 4da6dbf merged), beside the Milestone 2
exit run. Milestone 2 has not exited. The defaults of the M3 brief's open questions and the orchestrator's provisional
rulings R1-R11 still apply. Four lanes worked in the one tree: A (the Malpais and the Kiln Yards), B (the Survey Kite),
C (the Kiln, the Davit and the Sonde) and E (hour two). Each had one builder turn; there was no judge or fix round.
Nothing was pushed, and nothing reached `main` or `r5/int`.

The commits: area E 472f4fc, 3f3c32e, 167e56c; area B 011e42c, 0ed2839, f9778c9, 9cb3f18, a562422; area C 9d06e4a,
ba28cde; area A 55126d7, 8e5c647, a1359f9, 7b06488, 4c14e00.

The review was taken at **4c14e00** in a clean detached worktree on port 5280. The accepted frames were also filmed at
1141fb4 (the wave's base) in a second clean worktree, and F08, F11, F13 and F14 at seven commits between them, each in a clean worktree. Chrome was shared with the Milestone 2 exit
run, so the review held the one Chrome slot in eight short sessions and released it between them. Every number
below names its commit.

**Verdict: NOT CLEAN.** No accepted frame moved, no kept row failed, and the slice is 14 of 14. Two Tier 0 checks now fail (a listed term in a comment; three new models with no size class), both new in this wave. Open: the Yards' stack steam, the steam's cost per plume, the rings on F56's far plain, the kite's caldera lift on the page, and both hour-two quests by input.

### Gates at 4c14e00

- **Tier 0: FAIL on two checks.**
  - **name-lint: 1 hit.** A listed term in a code comment, `src/world/sites/malpais-region.js:280` (from 8e5c647). The
    rendered page's name lint is 0.
  - **asset-budgets: 3 GLBs have no size class.** `public/models/instruments/{kiln,davit,sonde}.glb` are not in
    `tools/tier0/budgets.json` `instruments.classOf`. With the brief's classes added (kiln large, davit medium, sonde
    small; tried in the review's worktree and put back) the check passes: 22,546 of 80,000, 19,056 of 50,000 and
    13,744 of 25,000 triangles.
  - Passing: the build (4.48 MB of code); licences (311 files, 36 rows); the texture ledger (140 MB of 175); the
    import graph (0 broken); node --test 455 passing and 0 failing in 82 files.
  - First load: 56.83 MB of 60 (55.97 MB at 75f62d6). The rise is mostly the three new GLBs (0.77 MB), which the
    ledger counts in the boot set because no deferred list names them; the game itself does not load them yet. The
    margin is 3.17 MB.
  - Boot: ready in 4.5 s with 0 errors. Rendered-page name lint: 0.
- **`vite build`: green**, 4.48 MB of code.
- **Kept rows the wave touches: 12 of 12 pass.** A1, A20b, A3 (6.75 m/s), A28 (peak 1.50 m), A44 (worst gap 0 m), A44b
  (0.081 m of 0.1), A46 (worst 0.032 m of 0.08), A61 (2,720 colliders), A65 (on the runner's retry after a browser
  relaunch: the known flake), A-climb-1m, A-slide and A-stow-clearance (sprint leg gap 0.100 m). They were chosen for
  the code the wave touched: `src/entities/player.js` (the kite pilot, Space's first ask, the flight branch), the
  kite's mount, `src/game/runtime.js` (the hour-two hub), the hour-two save field and the Malpais' tube and props.
  `A-region-hitch` was not re-run (the Malpais build changed: the tube, the Brazier prop and the steam material).
- **The slice: 14 of 14**, stopped at the reward, after 287 s of Chrome with 0 console errors and lowest health 95.
- **Accepted frames:** **no change.**
  - All 16 were filmed at 4c14e00 and at 1141fb4 (the wave's base) in this review and compared outside the computed
    masks (a45b567): F08 10 px, F11 1, F13 3, F19 23, F14 16-117 (its own noise), F15 98, F16 1,681; F09, F10, F18 and
    F24 under their same-session repeats; F02, F03, F05, F20 and F23-plumb differ by cloth, grass and cloud drift only,
    under their repeat floors.
  - The review's first film at 4c14e00 showed a shimmer on the stowed lance's binding in F08, F11, F13 and F14
    (202-4,238 px). Films at 011e42c, 3f3c32e, 0ed2839, f9778c9, 9cb3f18, 167e56c, a1359f9, 7b06488 and ba28cde, and a
    second film of 4c14e00 in a fresh session, all match the base (at most 10 px). It was that session, not the code.
  - F19 differs from wave 2b's film (75f62d6) by 3.6 % (a pose phase), and the same at 1141fb4: it came in with the
    `r5/int` merge before the wave, not from wave 3.
  - F02, F03 and F05 look as at wave 2b and stay closer to their references than the 2026-11-14 refilm.
- **Subject checks:** F51, F52, F56, F57 and F58 pass. F45 is refused as before (tower-b 10 % in the safe area). F53,
  F54 and F55 have no staging yet.

### Area A: the Malpais and the Kiln Yards (4c14e00)

- **MP4, the Yards' stack steam over F57's sky: FAIL.** The steam changes 32,714 sky pixels, darker by 6.3 luma on
  average (darkest -47.3), all in the top 16 % of the frame. No plume is seen leaving a stack mouth; it reads as a
  darker cloud at the frame's top edge. At 7b06488 it was 25,329 pixels, +4.5 luma.
- **MP4, cost per source: FAIL** (bar 0.15 ms each). Area A's probe times each plume alone on the GPU (24 back-to-back
  draws of the steam only, median of 3 alternated pairs, an upper bound since nothing occludes a puff):
  - F56: hornito-2 0.28 ms, vent-5 0.23 ms, hornito-4 0.19 ms; the rest 0.02-0.10 ms; all together 0.72 ms.
  - F57: stack-4 1.62 ms, stack-20 0.18 ms; all together 1.42 ms.
  - F58: hornito-2 1.28 ms, hornito-1 0.69 ms, hornito-5 0.63 ms, hornito-4 0.59 ms; all together 1.57 ms.
  - The near, screen-filling plumes carry the cost.
- **MP2, tile repeat: PASS** (autocorrelation peak, bar 0.35, from the probe's top-down captures in this review's
  film): aa 0.253 at its true square (280, 230), pahoehoe 0.221, scree 0.325, the old cone-flank square 0.269. The old
  shared 9.06 m peak was the scree's patchwork read on Rust Cone, where wave 2b's "aa" square lay.
- **R11, F56 at 09:30:** the sun stands at bearing 126, 36 deg up, 56 deg left of the lens: out of the frame. A pale
  disc still sits on the horizon in F56 and F58 (most likely the moon, which runs the sun's arc 12.4 h behind; not
  confirmed).
- **The yellow rings on F56's far plain: found, not removed.** They are the Holds' pit-cups
  (`groundShader.js` HOLDS_TERM, the Holds' ground 130-260 m out), not the Malpais' ridge relief.
- **MP6, the tube shelter:** the tube is one welded grid in aa rock, a low rounded hump with a crust lip over its mouth;
  the settlements' Brazier stands unlit 4 m inside it. The Peg nest and the salt cache are not built. UNMEASURED as a
  row.
- **MP1:** 0 emissive Malpais materials; the only emissive materials in F56-F58 are the wellheads' caps and two
  far-field lamps. The night frame shows no ground brighter than the sky.
- **MP10, from this review's film:** F56 92 draws and 0.58 M triangles; F57 97 and 0.79 M; F58 96 and 0.67 M. GPU
  time was not re-measured.
- **MP7, looks against the masked crops, anchored on wave 2b's film:**
  - **F56:** silhouette the same, material the same, light closer (the sunset orange is gone; the sky is still paler
    than the crop's smoke), finish the same (the rings and the disc).
  - **F57:** silhouette, material, light and finish the same. No stack steam reads.
  - **F58:** silhouette closer, material closer, light closer, finish the same (an even, smooth culvert; the Brazier
    too small to read).

### Area B: the Survey Kite (Node at 4c14e00; page at 4c14e00)

- **The rows (`tools/gates/kite/rows.mjs`):** 35 PASS, 0 FAIL, 9 UNMEASURED, 4 RECORDED, 3 RULED.
  `flight-law.test.mjs` 29 of 29.
- **R10, KF1 restated (the old text kept as RULED): PASS.** In Node, 0 wrist-steps behind a head plane at or above the
  shoulder joints; every one is at least 0.19 m under them, at hip height. The arm-behind-head sweep fails 0 of 2,360.
- **The look items: PASS in Node.**
  - The kite is never flat and open at once: 0 of 1,470 steps tilted over 60 deg while more than half open.
  - The held glide: the head 8 deg under the horizontal (wave 2b: 51-54); the bar 0.133 m under the head bone.
  - The legs hang: feet pointed 58 and 47 deg (wave 2b: 8 and 8).
  - From straight behind, the furled roll hides 1.9 % of the bow (wave 2b: 13.6 %). From the page's rear lenses it
    still lies across the bow's middle.
  - KF0d: the roll clears the stowed kit by at least 0.002 m on every step of the open, fold and landing.
- **Flight on the page, by input (`tools/gates/kite/flight-page.mjs`):**
  - Launch from T1: PASS. Open at 0.465 s airborne, 4.35 m clear.
  - Glide with a bank each way: PASS (bank +1, then -1).
  - Land: PASS. On the marked field, 1 m/s down, 0 damage, 9.14 s after the open.
  - Fold at 3 m: PASS. Folded at 3.03 m over the ground, hp 100.
  - The owner's bars on every frame: 0 bad of 900 flying frames off T1 and 0 of 199 in the fold. 107 frames have a
    wrist behind a plane, none at or above the shoulders (lowest margin 0.227 m).
  - Frame time in the flight: median 16.7 ms, 1 frame over 33 ms (35.4 ms), 0 over 50.
  - **The caldera's lift: FAIL.** Off the rim the open was refused as too low (0.67 s airborne, 2.3 m clear); no later
    press opened it; she fell to the wall and lost 24 hp. The climb was not measured.
- **"A Line Over the Glass" in Node: PASS** (`glass-line.test.mjs` 5 of 5): 10 of 10 plays to the end, the stages in
  order on their own events, Flagged 10 of 10 while the Sonde is moored, the save round trip.
- **Playable by input as leg 4:** **FAIL: 6 of 10 beats** by input in the hour-two runner at 4c14e00
  (from leg 4's fixture, 399 s, 0 console errors, 1 frame over 50 ms at 51 ms).
  - PASS: weather-clears, walk-the-line, ansel-kite, wreck, cane-cord, rebuild.
  - FAIL: tether (not built: the Sonde moored at the Ring with a tether to cut); launch and kite-given (not built: the
    Survey Kite as an item); fly (driven, not reached: the stage stayed at 'tether').

### Area C: the Kiln, the Davit and the Sonde (4c14e00)

- **Surfaces on the accepted forms:** white enamel plates over gunmetal, brass hoops and rivets, pale-ice glass, one
  lamp each; the Kiln's fire behind its iron door; the shared 256 atlas and an 8 x 4 palette.
  - Triangles (Tier 0, LOD0): Kiln 22,546 of 80,000; Davit 19,056 of 50,000; Sonde 13,744 of 25,000. The art page's
    own labels read 27,790, 24,106 and 17,664 (another count; still under the caps).
  - Lamps: dE 0 to their tokens calm, wary and hostile on every turntable; the Kiln at a wellhead reads 0-2.65.
  - The never list: nothing emissive but pale-ice glass and the Kiln's fire, which sits 0.125 m behind the shut door;
    no red lamp. `art.test.mjs`, rows and seams 16 of 16; IK1-IK8 and Clouded pass at 4c14e00.
  - The look against the Instruments line-up crop (masked): the language is right (enamel, brass, rivets), but it reads
    clean and chunky, not weathered and slender. The fire behind the open door reads as a flat salmon panel.
- **Behaviour on the page (`tools/gates/instruments/m3/film-art.mjs`), all PASS:**
  - The Kiln plugged 128.5 s (bar 120), turned 0 rad while plugged.
  - It wakes: awake 1.517 s after the wake; the lamp calm, then wary, then hostile.
  - It shells: 3 shells at 31.1 m; shadow and whistle at least 1.428 s ahead of impact (bar 1.2).
  - Brine on the hot door: sprung, a stagger of 2.016 s, damage x1 in the window; a cold door and its back do nothing.
  - The Davit re-seats the Kiln's hose in 3.983 s (bar 4.0 +-0.3) after a 9.7 s walk; plates 3 to 2.
  - The Sonde sees a gliding Brea at 79.94 m against 39.96 m on foot: x2.001 (bar x2.0 +-0.05).
- **Not measured:** GPU time and memory for the three kinds (IK10, IK11).

### Area E: hour two (4c14e00)

- **"The Kiln Yards" in Node: PASS** (`kiln-yards.test.mjs` 10 of 10): offered only after "True Ground"; stages advance
  only on their own events; Brine quenches at 3 m only while a Kiln is plugged into the head or after; Q4 and R7 (never
  two awake through four quenches); four quenched, 0 Kiln spawns over 24 site-clock hours; rung 7 held at Oro's; 10
  scripted plays reach `yards-quiet`; the save round trip.
- **W3: PASS** (`writing-w3.test.mjs` 6 of 6): three quests, 8 Field Books (11-18), three cards; no card over 3 lines,
  no line over 58 characters; Nesra's first mention once, by Ansel, in the kite quest.
- **M3.7's ranks: PASS** (`hour-two-ranks.test.mjs` 7 of 7): every hour-two act a counted seam event, 10 kills move 0
  counters, health rises only through Ballast.
- **Playable by input as leg 6:** **FAIL: 0 of 11 beats** by input at 4c14e00 (from leg 6's fixture, the leg capped at
  420 s, 455 s of Chrome, 0 console errors, 0 frames over 33 ms).
  - oro-yards: not built (Benchmark 2 in the Glass); climb: not built (the Malpais as a region); plugged and quench-1:
    not built (the four wellheads seam). The other seven were not run inside the cap.
  - The beat pictures show her walk stopped against Ninewalls' outer wall from 'climb' on, as area E's own runs did.
    Some of the named needs (the wellheads seam, the Malpais region) exist in the code, so the runner's need checks
    may read them before the region is built; not confirmed.

### Open

1. Tier 0: the listed term in `src/world/sites/malpais-region.js:280`; the size classes for the Kiln, Davit and Sonde in
   `tools/tier0/budgets.json` (kiln large, davit medium, sonde small).
2. The Yards' stack steam does not read over F57's sky.
3. MP4's cost per plume: up to 1.62 ms (stack-4 in F57) and 1.28 ms (hornito-2 in F58), against 0.15 ms.
4. The rings on F56's far plain (the Holds' pit-cups) are not removed; a pale disc stands on the horizon in F56 and F58.
5. MP6: the Peg nest and the salt cache are not built; the tube reads as an even culvert.
6. The kite's caldera lift on the page: the open was refused off the rim and she fell (24 hp).
7. Leg 4 by input: the moored Sonde at the Ring and the Survey Kite as an item are missing.
8. Leg 6 by input: 0 of 11; the walk stops at Ninewalls' outer wall.
9. The three new models count in the first load (56.83 MB of 60) because no deferred list names them; IK11 wants the
   Sonde's set fetched when the kite quest is given.
10. The new kinds read clean and chunky against the line-up crop; the Kiln's fire behind the open door reads as a flat
    panel; the Davit's round front lamp may read as an eye (for the owner).
11. Not run: `A-region-hitch` after the Malpais' changes; IK10 and IK11; KF10 and KF11.
12. F45 still needs a new lens; F53-F55 are not staged.

## Milestone 3 wave 3b (Nov 21 2026, lean, no review)

Two lanes on `r5/m3`, measured by each lane from clean detached worktrees; no review agent ran.

- **The kite (e55ccb0, 7d5d0dd, 1dd8ecd).**
  - The caldera launch is one the open rule allows: it opened with 3.15 m clear (bar 3.0) and climbed 24.89 m in lift over 25.9 s, hp 100, 0 bad arm-bar frames of 4,189.
  - "A Line Over the Glass" plays 10 of 10 beats by input from its fixture (was 6 of 10). The Survey Kite is an item; a moored Sonde stand-in stands at MOORING. Worst frame 42.2 ms, 1 over 33, 0 over 50.
  - Open: the caldera flight's home leg never lands (128 m up after 40 s); the T1 open's bearing comes from her jump velocity (320.8 against the 283 track).
- **Hour two leg 6 (184e706).** "The Kiln Yards" plays 8 of 11 beats by input from its fixture (was 0 of 11): long walks routed round Ninewalls on the game's colliders at 1 m cells; the Malpais and the wellheads read where they live. At most one Kiln awake; hp 84.
  - Fail by name: tube-rest (the tube shelter's Brazier is not a rest Brazier), scar-flight (the Scar's seven line-posts are not built), rung-7-held (no driver).
  - Over budget: oro-yards 119.4 s (no Benchmark 2 shortcut), climb 95.2 s, quench-3 and quench-4 just over 42 s.
- **Look notes for the next review:** a large pink faceted flap on her wrap in two leg-6 shots, and red-brown flat panels in front of the lens in two leg-4 shots; neither identified.
- Tier 0 Node checks at 1dd8ecd: 8 of 8.

## Milestone 3 wave 3c review (covering 3b and 3c; Nov 21 2026)

Wave 3c ran on `r5/m3` from 0e002ce with three lanes in the one tree: B (the Survey Kite), C (the Kinds) and E (hour two). The commits:
- area B: 5864e91, ca864c5
- area C: 73d7e79, 17ed6fd, a525024, 0181846, ddffee4
- area E: 5eaf179, 1c6d931, bbe5fce, dbff37d, 920b283, 40a4784

The review was taken at **ddffee4** in the r5/m3 tree, which had 0 tracked files changed, on port 5280. `main` (8f7ecb6) was filmed from a clean detached worktree in the same session, which was removed afterwards. Every Chrome run took and released the machine-wide slot. Nothing was pushed, and nothing reached `main` or `r5/int`.

**Verdict: NOT CLEAN.** No accepted frame moved, Tier 0's Node checks pass 8 of 8, and the 11 kept rows run pass. Leg 4 plays 10 of 10 beats by input; leg 6 plays 9 of 11. Several beats run over budget. A cloth defect on her wrap's panels is on `main`.

### The flap on her wrap panels (on `main`)

- What it looks like: large flat, faceted panels standing out from her hips, rust-brown in warm light and pale pink under the Yards' light. The wave-3b notes (a pink flap in leg 6 at 184e706; red-brown panels in leg 4 at 7d5d0dd) are this one defect, and both show again at ddffee4 (leg 6: plugged, quench-1, quench-3, quench-4; leg 4: tether).
- **It is on `main`.** At 8f7ecb6, filmed from a clean worktree, leg 2 by input (8 of 8 beats) shows it in continued, plumb-2, barbed and stall, but not in walk. The M2 exit's chained runs at 6266bd6 (main's code) also show it in legs 1, 2 and 3.
- **When it came:** it is absent in leg 1's mise beat at 6a8496c and present from 9f8bc85 (Nov 16) in every runner film since. Between them are 39 commits. They include 4d11034 (the grid cloth on by default) and the cloth fix round 1. No frame was filmed at 4d11034, so the commit is not proven.
- **What it is: not confirmed.** Most likely it is the solved sash panels seen from their lining. In Node, the cloth bench (Starter set) keeps every panel particle within 0.67 m of the pelvis after a turn of 45, 90 or 180 deg in one frame, a 0.9 m move in one frame, a 0.5 s frame or a 5 m teleport. The rendered meshes stay within 0.99 m with the Starter, ash-1, pan-2 and pan-3 sets. The bench does not reproduce the defect. The game's fitted-over rung 2 (pan-2 over the Starter) was not probed. Staged studio frames (F08-F13) never show it.

### Gates at ddffee4

- **Tier 0 (Node): 8 of 8.**
  - Build: 4.54 MB of code; name lint: 0 hits.
  - Licences: 311 files, 36 rows. 57 GLBs, 0 over a cap.
  - Texture ledger: 140 MB of 175.
  - First load: 56.12 MB of 60. The Kinds' GLBs are now listed as loaded after control (56.83 MB at 4c14e00).
  - 0 broken imports; node --test 489 passing and 0 failing in 88 files.
  - The headless boot was not run in Tier 0; A1-boot-clean passes in the page.
- **`vite build`: green.**
- **Kept rows: 11 of 11 pass.**
  - A1, A20b, A3 (6.75 m/s), A28 (peak 1.50 m), A44 (worst gap 0 m), A46 (0 m), A61 (2,720 colliders), A65, A-climb-1m, A-slide and A-stow-clearance (sprint leg gap 0.087 m).
  - They were chosen for the wave's code: the kite's pilot and flight, the Braziers and regions, the hour-two quests and the live kinds.
  - A-single-rest-saltrow (not kept) was run for the Braziers change and fails as a stale row. It looks for a death-screen button labelled RESPAWN, which has read "RETURN TO THE LAST BRAZIER" since 7794943 (on `main`). Its cistern clauses pass.
  - A-region-hitch was not re-run.
- **The slice: NOT MEASURED.** Its kit rows run. Its new-game page then never reaches the title (stuck on the loading sheet, one animation frame). This happened 5 of 5 times today: at ddffee4 (twice in the tree, once in a clean worktree), at 0e002ce and at main 8f7ecb6, all in clean worktrees. The same code passed 14 of 14 at 06:26 UTC, so the cause is in the machine's session, not the wave. Every other boot today reached the title.
- **Accepted frames: no change.**
  - F02, F03, F05, F08-F11 and F13 were filmed at ddffee4. They were compared outside the computed masks (a45b567) against wave 3's film at 4c14e00:
    - F08 36 px, F11 142, F13 61.
    - F09 2.06 % and F10 4.40 %, under their repeat floors (6.4 and 11.8 %).
    - F02, F03 and F05 differ by grass, cloth and cloud drift only.
  - F02, F03 and F05 stay closer to their references than the 2026-11-14 refilm.
  - F08-F13 at main 8f7ecb6 are within 0.3 % of ddffee4.
- **Subject checks:** F51, F52, F56, F57 and F58 pass. F56-F58 match wave 3 apart from steam and cloud drift inside their masks. F53-F55 are not staged.

### Area B: the Survey Kite (the lane's numbers, clean worktrees)

- **The Scar road:** 7 posts (2 draws, 1,960 triangles, 0 bytes shipped). Post 1 stands on a 47 deg face.
- **Glided by input from the on-foot launch off the Yards shelf, at ca864c5:**
  - 7 of 7 posts passed, the last at 45.4 s.
  - Landed on the Scar-foot field at 1 m/s with 0 damage.
  - 0 bad arm-bar frames of 6,112; frames 1 over 33 ms.
- **Why the launch moved:** T3 cannot be reached on foot. Its top is a 6 m flat with walls of 60-78 deg. Node still flies the road from T3, 10 of 10.
- **The caldera flight lands (5864e91):** a climb of 15.17 m, then down on the caldera field at 1 m/s with 0 damage. In Node it lands up to 10.3 m from the centre of a 12 m field.
- **The T1 open:** on bearing 283.0 (bar: within 10 deg of 283).
- **Leg 4 by input at ddffee4: 10 of 10 beats.**
  - The flight landed on the test field at 1 m/s with 0 damage.
  - 0 bad arm-bar frames of 1,259; the closest wrist behind the head plane is 0.205 m under the shoulders.
  - 1 frame over 33 ms (42.5), 0 over 50.

### Area C: the Kinds (the lane's numbers at ddffee4, clean worktree)

- **The live kinds:** the Kiln, the Spindle, the Davit and the Sonde stand as live kinds, drawn from their brains, at the Yards and at MOORING.
- **Never two awake:** 0 frames with two awake out of 3,814; 4 of 4 heads quenched.
- **The Sonde:** the live Sonde is moored 0.48 m from its post, and the quest's cut goes through it.
- **The Kiln's firebox:** the coal bed replaces the flat panel and the pointed flames.
- **The Davit:** it follows about 10 m behind its Kiln (bar 20 m).
- **Not seen by the boot rows:** the kinds register on demand, so `encounterAudit` and A76 do not see them.

### Area E: hour two (at ddffee4, by input, from fixture(6))

- **Leg 6: 9 of 11 beats.** 0 console errors; 1 frame over 33 ms (33.4), 0 over 50.
- **PASS:** oro-yards, climb, plugged, quench-1 to quench-4, yards-quiet and tube-rest (hp 84 to 115, hour 12.9 to 18.7).
- **FAIL: scar-flight.**
  - The walk to the launch (336 m) and the run and jump worked.
  - Space was pressed 13 times in the air, and the kite never opened, with no refusal.
  - Leg 6's fixture sets `hour2.kite: true` but puts no `survey-kite` item in her satchel, which the pilot reads (src/hero/kiteFlight.js).
  - She fell from hp 115 to 74.
- **FAIL: rung-7-held** (not run inside the 600 s cap).
- **Over budget (wall / sim / budget, seconds):**

  | Beat | Wall | Sim | Budget |
  |---|---|---|---|
  | oro-yards | 118.9 | 113.4 | 52 |
  | climb | 93.7 | 93.1 | 75 |
  | quench-3 | 44.1 | 41.7 | 42 |
  | quench-4 | 45.8 | 44.0 | 42 |
  | tube-rest | 68.2 | 66.4 | 40 |
  | scar-flight | 186.3 | 183.3 | 70 |

  In leg 4, weather-clears ran 66.0 s against 30.

### Open

1. The cloth flap on `main`: find the cause in the page (the fitted-over rung 2 set) and confirm the commit, with 4d11034 the main suspect.
2. Leg 6's fixture: give her the `survey-kite` item, then fly scar-flight by input. Also run rung-7-held inside the cap.
3. Leg 6's budgets: oro-yards (no Benchmark 2 shortcut), climb, tube-rest and scar-flight's 336 m walk. Leg 4's weather-clears.
4. The Yards' light washes every lit thing pale; the Kiln's coal bed reads as pale lumps.
5. The Davit follows at 10 m, not 20.
6. The caldera landing's margin (10.3 m of a 12 m field); post 1 on a 47 deg face.
7. A-single-rest-saltrow's stale RESPAWN label.
9. The slice runner's new-game page stalls before the title (5 of 5 today, `main` included); re-run the slice once it is cleared.
8. Not run: A-region-hitch, IK10 and IK11. F53-F55 are not staged.

## Milestone 3 wave 4 review, areas G1 and H (Dec 3 2026)

Taken at **7145635** on r5/m3, in a clean detached worktree on port 5288. Every number is at that commit unless
another is named. Nothing was pushed.

**Verdict: NOT CLEAN.** "The Wrong Tide" plays from start to reward, and no accepted frame changed. Several rows
fail or were not measured.

### Gates

- **Tier 0 (Node): 8 of 8.** 579 tests, 0 failing. First load 56.35 of 60 MB. The headless boot was not run.
- **Kept rows (the A, C and E review, same commit): 19 of 20.** A43-corpse-lifecycle fails; its cause is not known.
- **The slice: not measured.** That review's run never reached the title. Two hit-feel kit rows also failed there.
- **Accepted frames: no change.** Against c648b24, share of pixels changed: F08 0.01 %, F11 0.07 %, F13 0.11 %,
  F05 4.4 %, F10 4.4 %, F09 5.7 %, F02 6.9 %, F03 10.4 %. Two films of this commit differ by F02 12.7 %,
  F03 20.0 % and F05 3.2 %. F10's raised right arm is a moment in her idle; r5/int shows it too.
- **Weapon rows, worn with rung 3 in the page:** A100, A103, A105, A107 and A-stow-clearance pass. A101, A102,
  A104 and A106 fail. The same four fail in the Starter outfit, so rung 3 is not the cause. A102 passed in an
  earlier review (docs/STATE.md); check it again.

### Area G1

- **PASS:** quest by input 5 of 5; save and Continue; Mist-fighter (rung 2 slowed to 0.7, rung 3 not slowed);
  the Gauge fight (4 jets, spared at 12 %); C3 1.444 of 1.46; hands 0 steps; stow 4.5 cm; kite 21 cm.
- **PASS at ec1634f (rung files unchanged since):** outline at 20 m against rung 2: 0.083 / 0.070 / 0.079, bar 0.045.
- **PASS, barely:** C2 0.0498 m/s average, bar 0.05. The peak is 1.81 m/s.
- **FAIL:** C1 as written (51 frames, 6.0 cm). The first beat (62.7 s of 60).
- **UNMEASURED:** KF4 on rung 3 in the page; Stilt Stab on the page.
- **Weak:** against rung 1 the outline differs by only 0.016-0.034 (no bar).
- **Differs from the bible:** "through one tide" is met after 8 s within 32 m. She can reach the post before
  the Gauge does.

### Area H: sound

- **PASS:** AU1 (92 voices, 62 cue ids), AU2, AU3 loudness (re-measured: -18.4, -19.1, -19.1 LUFS; peaks -1.7,
  -1.7, -3.8 dB), AU5 in Node, AU6.
- **FAIL by about 0.2 dB as written:** AU3 music under ambience (Pans 7.79 of 8); the hostile drop in hour two
  (5.83 of 6).
- **FAIL: AU4.** Brea's set was not regenerated; its 10 files date from Nov 13.
- **UNMEASURED:** AU5 on the page. The volley and the Sonde's hearing are wired since 6c6cb02.
- **Note:** the Gauge's and Screed's wind-ups are the most alike pair of two kinds (a rough spectrum measure).

### Area H: animals

- **PASS:** FA1, FA2, FA3 (0 of 62,088 legs, 0 of 108,000 places, control 823 of 823), FA4, FA5 main thread
  (0.0047 ms) and size (0.73 MB shipped, 2.02 MB resident).
- **UNMEASURED:** FA5 GPU. The lane read 0.1 ms at 0921bc5 on a busy machine.
- **Look:** F64-lizard is dark; F64-gullstand shows no shadow; F64-crab reads as white clay.

### Open

1. Merge r5/int's fixes: rung 2 draws three hats in live play (fixed in 901af1d; also on main at 8f7ecb6).
2. Rung 3's outline against rung 1; F47's lens cuts her feet.
3. AU4, the two AU3 music clauses, C1, the first beat's time, how long she follows the Gauge.
4. Measure FA5 GPU on a quiet machine, KF4 on rung 3, AU5 on the page.
5. A43, A102, and the slice's stall before the title.

## Milestone 3 wave 4 review, areas A, C and E (Dec 4 2026)

Taken at **23f4dba**, the head of r5/m3, in a clean detached worktree on port 5280. The worktree was removed
afterwards. Every number is at 23f4dba unless another commit is named. Nothing was pushed. Every Chrome run took and
released the machine-wide slot. r5/m3 has moved on since (wave 5); none of that is in this review.

Wave 4 commits reviewed here:
- area A: 59d3c24, 6aff6f8, 23cc3bf, 293cb95
- area C: 37f4c08, cec1c62, 6cd32f5, 09c6887, 0f79be4, cc2a02a, 6c6cb02, 68f94a7, 9786c7e, 7145635
- area E: 3f12f78, 726b17f, 3c79aa7, c39fbb9, c1e03c5, 5705724, 00752ba

The head also holds later G1 and H commits (93f0c5c to 23f4dba), so they were measured too.

**Verdict: NOT CLEAN.** Nothing accepted moved, Tier 0's Node checks pass and all 20 kept rows run pass. Legs 4 and 6
play every beat by input. But three beats run over budget, leg 4 has three frames over 50 ms just after CONTINUE,
and the cloth flap on her hips still shows in both legs.

### Gates

- **Tier 0 (Node): 8 of 8.**
  - 583 tests pass, 0 fail. The one known TODO, A-outfit-hide-fits (`armor-ash-1.glb`), is not counted as a failure.
  - Build: 4.72 MB of code. Name lint: 0 hits.
  - Licences: 436 files, 37 rows. 64 GLBs, 0 over a cap.
  - Textures: 140 MB of 175. First load: 56.36 MB of 60.
  - 0 broken imports.
- **Tier 0 boot: PASS.** Ready in 3.3 s, 0 errors, 94.6 MB moved on first load; 0 listed words on the page.
- **Kept rows: 20 of 20 pass.**
  - A1, A20b, A3 (6.75 m/s), A28 (peak 1.50 m), A43, A44, A44b (worst gap 0.081 m), A46 (worst 0.033 m), A48,
    A56, A58b, A61 (2,720 colliders), A65, A70, A70c, A73d, A76, A-climb-1m, A-slide, A-stow-clearance (sprint leg
    gap 0.125 m).
  - A43-corpse-lifecycle failed at 7145635. It passes here, after 93f0c5c.
- **The slice: NOT MEASURED.** It stalled again on the loading sheet before the title (one animation frame), after
  93f0c5c's one-tab change. Its kit rows ran 11 of 12: plumb-arrows failed (the bob took no tear). At 7145635 that
  row passed and the two hit-feel rows failed instead, so these rows change from run to run.
- **A-region-hitch: PASS.** Four crossings, 0 frames over 50 ms:
  - Holds to Malpais on foot: 1 over 33 ms (41.5), and the probe names its cause: shader compile.
  - Holds to Malpais by kite (max 17.2), Pans to Holds on foot (18.4) and by kite (16.6): 0 over 33.
  - Each pair runs one way only. EF1 asks for both ways.
  - The report says `clean: false` only because the run did not go through `clean-measure.sh`. The worktree had 0
    changed files.

### Accepted frames: no change

- All 16 accepted frames were filmed, plus F32. They were compared with films at 7145635 and c648b24, outside lane
  A's masks for the Scar posts. A pixel counts as changed if one colour channel moved by more than 10 of 255.
- **Small (0.65 % or less) against 7145635:** F08, F11, F13, F14, F15, F16 (1.35 %), F19, F24.
- **Inside their own repeat:** F09 1.5 % and F10 1.0 %, against two films of this commit that differ by 6.8 % and
  12.0 %. F18 2.35 % against a repeat of 2.31 %.
- **Larger, but only from movement:** F02 25.7 %, F03 27.6 %, F23-plumb 28.6 %, F20 5.0 %, F05 6.2 %. Looked at by
  eye: grass, clouds, the wind pump's rotor and her pose a moment apart. F23-plumb also moved about one pixel. No
  object was added or lost in any of them.
- **F18's skirt panel is not a regression.** Lane A saw it lie on her hip at c648b24 and stream behind her at
  293cb95. Six films (c648b24, two at 7145635, two at 23f4dba) show it in two or three places from film to film at
  the same commit. Two films of 23f4dba differ by 2.31 %, more than c648b24 against 293cb95.
- Every accepted frame still matches its anchor, so each stays closer to its reference than the 2026-11-14 refilm.

### Area A: the Malpais and the Yards

- **Subject checks: 11 of 12.** F45, F51 to F58, F57-lit and F57-rubble pass. F45-trade fails (the tower stubs
  are not found in trade weather), the same as at 7145635.
- **The white veil is gone (PASS).** F57-lit shows her in full colour at the Yards. F32 (not accepted, camera in the
  cloud layer) differs from c648b24 by 7.2 %: a slight colour shift on the terraces.
- **Rubble (PASS).** F57-rubble shows thick broken blocks, no thin planks.
- **Steam:** F58's hornito steam is white. F57's stack plumes are still dusky pink-brown against the sky, not the
  "fumarole white" MP4 asks for. Steam cost was not re-measured here (the lane's 0.0078 ms worst plume, at 293cb95).
- **F57 against the board's Kiln Yards panel:** the count fits (two tower stubs, three stacks, pipe racks, four
  glowing wellheads). It reads as a working plant, not a ruin: smooth cones and stacks with little rubble.
- **F56:** pale fog covers the upper half; the hornitos and steam read. Cold, as ruled (R11).
- **The Yards' floor and walls** show a strong swirling line pattern in every close shot.

### Area B frames (filmed for the kite lens rows)

- **F53:** her hand is below the shoulder and the furled roll is out of the case. The kite is not open in the frame,
  which the written target asks for.
- **F55:** the read-out is in form: bottom-centre, two numbers and a streamer glyph, no minimap. It read
  `WIND 045 · 4 m/s · LIFT −1.5` here and `5 m/s · LIFT −1.5` at 7145635, not the written `5 m/s · LIFT +0.8`. The
  numbers are live, so the owner should say whether the target is the form or those exact values. The card in the
  corner reads CALIMA while the staging's weather is trade.
- **F54:** five posts with streaming cloths (stand-ins: that road is not built on the page).

### Area C: the Kinds (the Yards fight on the page)

- **Never two awake: PASS.** 0 of 6,695 frames; at most 1 awake; 4 of 4 heads quenched; the Yards quiet.
- **The fight: PASS.** One volley of 3 shells (the audio counted 3), one staff thrust, one hook swing, each as
  `machine-attack-phase`. Damage: Spindle 12, Kiln shells 22 and 22, Davit 18.
- **The door's stagger: PASS,** 2.001 s (bar 2.0 ±0.2).
- **The Davit follows at 20 m: PASS.** 97.7 % of 87 samples in 20 ±3 m (bar 95 %), median 20.06 m.
- **The Spindle's thrust (7145635):** its point now comes down to her head. At 9786c7e it passed over her hat.
- **Not re-measured here:** IK10, IK11, the Sonde's hearing on the page.

### Area E: hour two, by input from the fixtures

- **Leg 4: 10 of 10. Leg 6: 11 of 11.** 0 console errors in both.
- **Over budget (seconds to the beat's event, budget):** weather-clears 66.0 / 30, tube-rest 50.4 / 40, rung-7-held
  64.3 / 45. The runner prints PASS for these; only reaching the beat is graded.
- **In budget:** walk-the-line 47.3 / 65, wreck 34.8 / 50, rebuild 36.3 / 50, launch 31.2 / 40, fly 8.8 / 40,
  kite-given 21.3 / 35; oro-yards 34.3 / 52, climb 66.6 / 75, plugged 23.0 / 50, quench-1 to quench-4 16.8, 23.6,
  27.1 and 26.0 / 42.
- **scar-flight: PASS by the ruling.** 98.2 s from the kite's open (110). 7 of 7 posts, the last at 53.4 s; then she
  circled for 34.9 s. Landed at 1 m/s, 0 damage, near the Scar-foot field but not on it.
- **Arm bars in flight: PASS.** 0 bad frames of 11,957 (scar flight) and 0 of 1,266 (leg 4's flight).
- **Frames over 50 ms:**
  - Leg 4 FAILS: 3 frames (297.6, 240.8, 76.5 ms) at 2.8-3.1 s after CONTINUE, in the Malpais at (134, 96), before
    any travel. At 7145635 the same place gave one frame of 1,066.6 ms. At ddffee4 leg 4 had none.
  - Leg 6: 0 over 50, 3 over 33 (worst 33.9).
- **Health:** she reached quench-4 with 12 hp, below HT4's floor of 25 at each wellhead (a Node bar).
- **Not run:** the chained run (leg 4's save into legs 5 and 6). Leg 5's last beat needs the fishing hut, which is not
  built (lane E).

### Look notes

- The large faceted cloth panels at her hips still show in leg 4 (walk-the-line, cane-cord, tether) and leg 6 (climb,
  quench-1, quench-4). The cloth fix on r5/int owns this.
- A flat, pale-blue dome covers each wellhead in every quench shot (also at 7145635). It looks solid, not like mist.

### Open

1. Leg 4's frames over 50 ms just after CONTINUE in the Malpais.
2. The slice's stall before the title (still there at 23f4dba); its kit rows change from run to run.
3. Budgets: weather-clears, tube-rest, rung-7-held.
4. F57's plumes are not white. F57 reads as a working plant, not a ruin.
5. F53: the kite is not open in the frame. F55: the owner to rule on the read-out's numbers.
6. The pale-blue dome on the wellheads; the swirl pattern on the Yards' floor and walls.
7. hp 12 at quench-4 on the page.
8. A-region-hitch both ways (EF1).
9. Not measured here: IK10, IK11, the steam cost, the chained run.

## Milestone 3 wave 5 check: rung 3, "The Wrong Tide", sound, animals, kept rows (Dec 4 2026)

Taken at **1a19c6c**, the head of r5/m3, in a clean detached worktree (0 changed files) on port 5288. The worktree was
removed afterwards. Every number is at 1a19c6c unless another commit is named. Nothing was pushed. Chrome took the
machine-wide slot three times, for 13.4 minutes in all: frames 116 s, quest 242 s, slice 446 s.

**Verdict: NOT CLEAN.** The quest by input and every Node number the lanes gave held up. Three claims did not:

- The slice stalled again before the title.
- Rung 3's outline against rung 1 fails one view in this film.
- The lizard's dot grid is fainter, not gone.

### Gates

- **Tier 0 (Node): 8 of 8.**
  - 583 tests pass, 0 fail. The one known to-do (an outfit built against an older body) is not counted as a failure.
  - Build green: 4.72 MB of code. Name lint: 0 hits. 0 broken imports.
  - Textures: 140 MB of 175. First load: 56.36 MB of 60.
  - The boot step was not run. The game booted in the frame film and the quest run with 0 console errors.
- **Kept rows: not re-run here.** The kept-rows lane's files agree with its claim. At 1a19c6c with 0 changed files:
  - 45 of 45 rows pass. Then 27 pass and 8 picture rows wait for a judge.
  - A43 passes 3 of 3 at 6f334a0 (8 of 8 frozen in 10.07 s, 0 left in the roster). It fails 3 of 3 at 7145635 and
    0bcfe5c.
- **The slice: NOT MEASURED.** Its 12 kit rows and the rest-refusal row passed. Then the page stood on the loading
  sheet with one animation frame. Neither bringing the tab to the front nor a reload brought it back. 0 console errors.
  - The machine's power log has the display on from 08:01 to 09:51 UTC and off after that.
  - Today's two passes (08:42 and 08:48 UTC) ran with the display on.
  - Today's two stalls (10:07, and this one at 10:51) ran with it off. The kept-rows lane wrote that the 10:07 stall
    came with the display on; the log says it was off.
  - The Dec 3 stalls also came with the display off.
  - The display cannot be the whole cause. The frame film and the quest run in this check reached the title with the
    display off.
- **Accepted frames: no change from this wave.** F02, F03, F05 and F08 to F13 were filmed. A pixel counts as changed
  if any colour channel moved by more than 10 of 255. Against the film at 23f4dba:
  - F08 0.0 %, F11 0.04 %, F13 0.04 %, F09 1.1 %, F10 4.6 %, F05 6.0 %.
  - F02 26.3 % and F03 27.3 % from moving grass and cloud. The field-note box in F03 moved 0.25 %.
  - Against their anchors they differ much more: F08 13.7 %, F11 30.7 %, F12 34.8 %, F13 35.8 %. The scarf, the
    wrap's tail and the hip panels changed in earlier waves, and the 23f4dba film shows the same.
  - By eye, every one of the nine is closer to its reference than the 2026-11-14 refilm. Those anchors are
    provisional and need a word or a re-anchor.

### Area G1: rung 3 and "The Wrong Tide"

- **The quest by input: PASS, 5 of 5 beats.** Game seconds against each budget:
  - gauge-tide 48.8 of 60 (52.3 s of real time)
  - find-b2 7.3 of 30
  - resurvey-b2 17.1 of 60
  - clock-returns 49.5 of 60
  - rung-3 24.8 of 40
- **Following the Gauge: PASS.** She followed it for 67 m of its 103 m walk. The Node test also passes: she cannot
  find the post ahead of the Gauge.
- **Frame spikes: PASS.** 17,132 frames, worst 42 ms, 1 over 33 ms, 0 over 50 ms. The lane's own run at 23f4dba had
  3 frames over 50 ms (worst 133 ms) and did not report them. This run did not repeat that.
- **Save, Mist-fighter and the Gauge fight: PASS.**
  - Save: rung 3 kept and worn after CONTINUE.
  - Mist-fighter: rung 2 slows to 0.7; rung 3 is not slowed.
  - The Gauge fight: 4 jets; it is spared at its 12 % floor and calm afterwards.
- **Stilt Stab on the page: PASS, run live with the fixed measure.** Two stabs:
  - wind-ups 0.60 and 0.61 s
  - she stood 2.71 and 2.98 m away
  - each took 13 health
  - the foot rose 0.73 m
- **Outline at 20 m, from the frozen page (this film):**
  - Against rung 2: PASS, 0.129 / 0.094 / 0.113 (bar 0.045).
  - Against rung 1: **0.075 / 0.041 / 0.074**. The three-quarter view is under the 0.045 the lane applied.
  - The lane's film of the same rung files read 0.079 / 0.049 / 0.078, so this result depends on the film.
  - Node: 0.083 / 0.051 / 0.052. From the front, 175 of the 229 added pixels are in the lowest 0.8 m of her body.
- **Rung 3 in Node: PASS, same as the lane's numbers.**
  - C1: 0 tabard frames. The Starter's belly on the same frames: 53 frames, 6.07 cm. The strap: 34 frames, 4.82 cm.
  - C2: 0.0181 m/s. C3: 1.207.
  - Hands 0 bad steps. Face 9.5 mm. Stow 1.15 cm. Kite roll 21.4 cm.
  - 0 steps with a hand behind or above her head.
- **Not re-run here: KF4 on rung 3 and the weapon rows on rung 3.**
  - The lane's KF4 file matches its claim: 0.592 and 0.589 s from open to glide, fold 0.384 s.
  - The lane ran only A100, A103, A105 and A-stow-clearance on rung 3, the four that already passed on Dec 3.
    A101, A102, A104 and A106 were not run with rung 3 on.
- **F47:** her feet are in frame, and the survey bag reads at her knee.

### Area H: sound and animals

- **Music 8 dB under its bed: PASS.** Pans 8.11. Holds, Malpais, Cloudline, Flank and Caldera 8.10. The hour-two
  walk reads 8.44. The test also fails anything more than 9 dB under.
- **Music drops when a lamp is hostile: PASS.** The drop ranges from 6.29 dB (Cloudline) to 6.46 dB (Pans), and is
  6.69 dB in the hour-two walk. The combat mix was lowered; the bar is unchanged.
- **Loudness: PASS** (the lane's own tool). Integrated loudness: slice -18.43, hour one -19.14, hour two -19.10 LUFS.
  Peaks: -1.72, -1.72 and -3.77 dB. 99 of 99 hour-two sounds are audible at their range.
- **The Gauge's and the Screed's wind-ups: PASS by a second, independent measure.** That measure is octave bands over
  four time slices plus the volume envelope.
  - Their distance went from 2.69 at d7ca4b9 to 13.44. The middle pair distance among the 8 wind-ups is 12.01.
  - The Gauge's nearest is now the Davit. For the Screed, the Gauge is third nearest.
  - Nobody has listened to them.
- **Animal rows: PASS, 28 of 28** (Node). Shadow offset 0.020 m.
- **Animal frames:** these films match the lane's f7071e3 films to within 0.0 to 0.8 % of pixels.
  - **Lizard: not as claimed.** An even grid of light dots still shows on its head. On the head patch the fine detail
    reads 6.6, against 12.9 at be3362b: about half as strong.
  - **Standing gull:** a soft patch beside the feet; no clear bird-shaped shadow.
  - **Crabs:** brown and mottled, still long in the leg.
  - **Goat:** the same as the lane's film.

### Open

1. The slice's stall before the title. Today every stall came with the display off and every pass with it on. Next,
   run the slice with the display kept awake.
2. Rung 3 against rung 1 in three-quarter view: 0.041 to 0.049 from film to film. Either make the difference larger,
   or have the owner rule on whether that comparison has a bar.
3. The lizard's dot grid.
4. A101, A102, A104 and A106 wearing rung 3. KF4 on rung 3 again at the head.
5. F08 to F13 are 6 to 36 % from their provisional anchors because of earlier cloth and wrap changes. They need the
   owner's word or a re-anchor.
6. The lane's quest run at 23f4dba had 3 frames over 50 ms; that run did not report them.

## Milestone 3 wave 6 check: the Kiln Yards' look and hour two (Dec 4 2026)

Taken at **a1645fc**, the head of r5/m3, in a clean detached worktree (0 changed files) on port 5298. Port 5288 was in
use by the wave 7 check at the same time. The worktree was removed afterwards. Every number is at a1645fc. Nothing was
pushed. Chrome took the machine-wide slot four times, about 39 minutes in all: frames 184 s, legs 4 and 6 915 s,
A-region-hitch 815 s, kept rows about 7 min.

Wave 5 commits checked:
- area A: 8e69930, d814a89, 5622f6a, 22dd9b7, 3004241, 84e681a, b962bcd, 2c12c67, 75f28d0, f81809c, fc9623a
- area E: bfa6306, e8844e9, f252541, 16bbfb2, 1614afc, 9787c69, b5cb5b7, a1645fc

**Verdict: NOT CLEAN.** Tier 0, the five kept rows this wave touches and A-region-hitch both ways all pass. Leg 4's
long frames after CONTINUE are gone. Three claims did not hold:
- The Brine mist no longer reads as a solid dome. In every quench shot on the page it still lies as a pale blue ring on
  the ground.
- F58's islet still reads as a smooth, hazy half-disc. F56's now reads as a dark hill.
- The runner says the Scar flight lands on the Scar-foot field. The game's own landing event says `field: false`.

Still failing, as the lanes reported: F57's stack steam fades into the dusk clouds, and three beats run over budget.

### Gates

- **Tier 0 (Node): 8 of 8.**
  - 589 tests pass, 0 fail. The known to-do (an outfit built against an older body) is not counted.
  - Build 4.73 MB of code. Name lint: 0 hits. 0 broken imports.
  - Textures: 140 MB of 175. First load: 56.37 MB of 60.
  - Tier 0's own boot step was not run; A1-boot-clean ran in the page.
- **Kept rows touched (save, boot, regions): 5 of 5.** A1-boot-clean, A20b-no-system-errors, A65-save-restore,
  A90-memory-stability (30 cycles) and A90b-memory-attribution.
- **A-region-hitch: PASS, both ways.**
  - 8 crossings, each with its way out and its way back: 16 measured ways.
  - 0 frames over 50 ms.
  - 1 frame over 33 ms: 34.6 ms, a shader compile, on the Malpais-to-Holds jog's way out.
  - The lane's run at b5cb5b7 had 2 frames over 33 ms (43.2 and 40.3).
  - Malpais-to-Holds by kite starts with the Malpais built, because she starts inside it. Its way back releases the
    Malpais and builds it again from cold.
- **Console errors: 0** in the film, both legs and the region run.

### Area E: hour two, by input from the fixtures

- **Leg 4: 9 of 10. Leg 6: 9 of 11.** One play of each.
- **Over budget, and the runner now FAILS each by name:**
  - weather-clears 46.2 of 30
  - tube-rest 50.4 of 40
  - rung-7-held 64.2 of 45
  - These match the lane's runs to within 0.2 s.
- **In budget:**
  - Leg 4: walk-the-line 49.4 / 65, ansel-kite 0.6 / 20, wreck 35.1 / 50, cane-cord 1.8 / 30, rebuild 36.4 / 50,
    tether 17.4 / 60, launch 31.2 / 40, fly 8.8 / 40, kite-given 21.2 / 35.
  - Leg 6: oro-yards 34.5 / 52, climb 66.5 / 75, plugged 22.9 / 50, quench-1 to quench-4 16.5, 27.7, 23.7 and
    28.1 / 42.
- **Leg 4 after CONTINUE: PASS.**
  - The Malpais was ready 150 ms before the Loading sheet came down (build 926 ms; 13 programs compiled in 395 ms).
  - 0 frames over 33 ms after play began.
  - Whole leg: 31,086 frames, 1 over 33 ms (41.5, a shader compile at the Pans 184 s in), 0 over 50.
- **Leg 6 frames:** 68,816 frames, 1 over 33 ms (34.6), 0 over 50.
- **HT4 on the page: PASS.**
  - She rolled off 6 Spindle thrusts. One dash thrust still landed, 84 to 72 hp.
  - 72 hp at quench-4, against the floor of 25. Same as the lane's run at b5cb5b7.
- **HT4 in Node (`yards-hp.test.mjs`) passes, but does not separate the two cases.** Lowest hp is 84 dodged and 60
  stood still, both over 25. The row passes without the dodge. The page's number is the one that counts.
- **scar-flight: PASS by the ruling, landing disputed.**
  - 7 of 7 posts. Landed 98.3 s after the open (bar 110), at 1 m/s with 0 damage.
  - She circles for 34.9 s before landing.
  - The runner's own check puts her on the Scar-foot field: 1.5 m from its centre, radius 12 m.
  - The game's landing event reports `field: false`.
- **Arm bars in flight: PASS.** 0 bad frames of 11,927.
- **Not run:** the chained run, or a second play of each leg. a1645fc's fix (back to her stand before each Brine throw)
  answers the chained run's quench-2 (92.5 s at b5cb5b7). From the fixture, all four quenches are in budget.

### Area A: the Malpais and the Yards

- **Subject checks: 10 of 10.** F45, F53, F53-take, F55, F56, F57, F57-lit, F57-mist, F57-rubble and F58.
- **F57's cost:** 811,876 triangles and 97 draw calls, the lane's numbers exactly.
- **(a) Stack plumes white: FAIL, as the lane said.** The plume reads white where it crosses blue sky. Against the peach
  dusk clouds it is lost.
- **(b) A ruin: PASS by eye.** Notched tower rims, torn stacks, rubble, rust.
- **(c) The dome: half.**
  - F57-mist: soft and torn; the wellhead shows through.
  - In all four quench shots of leg 6 the mist lies as a pale blue ring on the ground round the wellhead.
- **(d) The swirl: PASS inside the Yards.** Plain grey cinder in F57-lit, F57-mist and the quench shots. The Malpais
  slopes outside the Yards still show the wood-grain swirl, in leg 4's CONTINUE shot.
- **(e) F53: PASS.** The whole kite is open in the frame, and both hands are on the bar at her chest.
- **(f) The horizon "sun": half.**
  - F56: the islet reads as a dark hill.
  - F58: it is still a smooth peach half-disc, only a little darker than the haze.
- **F55:** reads `WIND 045 · 4 m/s · LIFT −1.5`. The numbers are live, as ruled.

### Accepted frames

- All 16 were filmed and pass their subject checks.
- This wave's look changes are confined to the Malpais. The terrain change has a Malpais weight of 0 elsewhere (code
  read). The mist exists only when a pot is thrown.
- **Share of pixels that differ from the anchor** (a pixel counts if any channel moved by more than 10 of 255):
  - F14 1.9 %, F16 2.8 %, F18 3.2 %, F15 4.5 %, F24 5.4 %, F09 6.1 %, F19 6.6 %, F05 10.2 %
  - F10 12.6 %, F08 13.7 %, F02 24.4 %, F11 30.7 %, F13 35.8 %, F03 40.9 %, F23-plumb 52.4 %, F20 85.0 %
- **F08, F11, F13:** the same as at 1a19c6c.
- **F02, F03, F23-plumb:** the same view as their anchors. The difference is grass, cloud and F03's tutorial card text.
- **F20 no longer stands where its anchor does.** Its place (`rest`) is now in the town street; the Nov 15 anchor is in
  the grass field. This is older than this wave: at the wave 4 check, F20 was within 5 % of its film at 7145635. It
  needs a re-anchor.
- **By eye**, every accepted frame except F20 keeps its anchor's content, so each stays closer to its reference than the
  2026-11-14 refilm. F20 cannot be compared to its anchor.

### Open

1. F57's stack plumes are lost against the dusk clouds.
2. The Brine mist's pale blue ring on the ground in the quench shots.
3. F58's islet reads as a hazy half-disc.
4. The budgets of weather-clears, tube-rest and rung-7-held need a ruling. The runner now fails them by name.
5. The Scar-foot landing: the runner's field check and the game's landing event disagree. She still circles 35 s
   before landing.
6. HT4's Node row passes without the dodge.
7. F20's anchor.
8. Not measured here: the chained run, the slice, the steam's cost, IK10, IK11, F51, F52, F54.

## Milestone 3 wave 7 check: rung 3, the weapon rows, the lizard, the slice (Dec 4 2026)

Taken at **a1645fc**, the head of r5/m3, in a clean detached worktree (0 changed files) on port 5288. The worktree
was removed afterwards. Every number is at a1645fc unless another commit is named. Nothing was pushed. No code was
edited.

Chrome took the machine-wide slot six times, for 31.1 minutes in all:

- frames: 49 s and 35 s
- weapon rows: 497 s
- slice: 441 s, 421 s and 424 s

That is over the 15-minute guide, because the slice had to run 3 times. The slot was released between runs, and
other lanes ran in between.

**Verdict: the lanes' main claims held up; two new problems turned up.**

- Held up: rung 3's outline clears 0.045 against rung 1 in both films. The lizard's dot grid is gone. The slice
  reached 14 of 14 beats 3 times out of 3, with no stall, twice with the display off.
- New: A102 failed in both outfits here, where the lane had it passing. In rung 3, A104 also found the lance's haft
  0.015 m from her ponytail.
- Not reported by the slice lane: in every one of these 3 slice runs, 1 or 2 of the 12 kit rows failed.

### Gates

- **Tier 0 (Node): 8 of 8.**
  - 589 tests pass, 0 fail. The one known to-do (an outfit built against an older body) is not a failure.
  - Build green: 4.73 MB of code. Name lint: 0 hits. 0 broken imports.
  - Textures: 140 MB of 175. First load: 56.37 MB of 60.
  - The boot step was not run. The game booted in all five Chrome runs with 0 console errors.
- **Accepted frames: no change.** F02, F03 and F05 were filmed. A pixel counts as changed if any colour channel
  moved by more than 10 of 255.
  - Against the film at f7071e3: F02 7.5 %, F03 6.9 %, F05 4.7 %.
  - Two films of one commit (23f4dba) differ by 25.8 %, 26.6 % and 6.1 %, from moving grass and cloud. So these are
    inside the noise.
  - By eye, each is the same as in the wave 5 check, and closer to its reference than the 2026-11-14 refilm.

### Area G1: rung 3

- **Outline against rung 1 (bar 0.045), two separate films: PASS.**

  | film | front | three-quarter | side |
  |---|---|---|---|
  | film 1 | 0.089 | 0.057 | 0.085 |
  | film 2 | 0.088 | 0.060 | 0.086 |
  | the lane's films C and D (33fc126) | 0.088 / 0.089 | 0.066 / 0.055 | 0.089 / 0.089 |

  - The control (rung 3 off and back on) reads 0 in both films.
  - Against rung 2: 0.138 / 0.105 / 0.124 and 0.133 / 0.097 / 0.129. PASS.
  - Her hips sit 13.1 and 13.5 degrees off her heading, as the lane said.
  - The two F47 films differ by 5.8 % of pixels; the cloth hangs a little differently each time.
- **Outline in Node: PASS, as claimed.** 0.093 / 0.079 / 0.065. Swept every 5 degrees from 0 to 90, the lowest
  reading is 0.052 at 60 degrees. The lane said 0.052.
- **Rung 3 in Node: PASS, as claimed.** Hands 0 bad steps. Face 9.3 mm. Stow 1.08 cm. Kite roll 21.0 cm. 0 steps
  with a hand behind or above her head. C1 0 frames. C2 0.0182 m/s. C3 1.208.
- **F47-run: PASS, as claimed.** The near fist (left) is 0.30 m out from her midline and 0.06 m ahead of her pelvis.
  Her hips' half width is 0.108 m, so it is beside her body, not in front of her belly. The far fist is 0.24 m out
  and 0.43 m ahead (swung forward). Both films read the same.
- **Weapon rows, run once in each outfit at a1645fc.** Every one of the four fails in both outfits, so rung 3 is
  not the cause. But the reasons differ from the lane's run at b5ad7cd:

  | row | rung 3 | Starter | why it failed here |
  |---|---|---|---|
  | A101 | FAIL | FAIL | Rung 3: the click to the first swing took 0.352 and 0.351 s (design up to 0.35). The left palm was 0.038 m off the haft, not the lane's 0.060. Starter: the click took 0.351 and 0.370 s, the blade 0.300 m ahead of the hand, the ready tip at 0.576 m (bar 0.35-0.55). |
  | A102 | **FAIL** | **FAIL** | The lane had PASS in both. Here light-1 and the heavy swing count as one arc: their contact hands are 0.003 m (rung 3) and 0.092 m (Starter) apart in height, under the row's 0.10 m. In the lane's run they were 0.110 and 0.122 m apart. |
  | A104 | FAIL | FAIL | Rung 3: the forearm came within 0.096 m of the spine at the holster, **and the haft within 0.015 m of her ponytail** (the lane read 0.044 m before the new hood). Starter: forearm 0.088 m. |
  | A106 | FAIL | FAIL | A fist inside a Kind's body: rung 3 on 2 of 110 frames (the Peg); Starter on 8 of 110 (the Peg) and 4 of 110 (the Plumb). |

  - The A101 timing and the A102 arcs sit on their bars, so they pass or fail from run to run in both outfits.
  - The ponytail reading in rung 3 is from one run. The lane's rows ran at b5ad7cd, before the hood (33fc126).
- **KF4 on rung 3: not re-run here.** The lane's file at 33fc126 agrees with its claim: 0 of 5 presses under 0.35 s
  opened, 10 of 10 first presses above both limits opened, open 0.583-0.598 s, and fold 0.397-0.403 s with 5 of 10
  over 0.400 s by 1-3 ms. No press under 3 m clear was made on the page.

### Area H: the lizard

- **The even dot grid on its head: gone. PASS.**
  - Two films in one session, identical to each other and to the lane's film (0.00 % of pixels changed).
  - Measured on the head's skin (the eye and nostrils masked out): how strongly the pattern repeats at the old
    grid's 5-pixel step. 0 means no repeat.

  | film | repeat at the old grid's step | fine detail |
  |---|---|---|
  | be3362b | 0.48 | 6.7 |
  | f7071e3 (the wave 5 check) | 0.37 | 2.7 |
  | a1645fc, film 1 and film 2 | 0.09 and 0.09 | 3.2 |
  | the lane's film (9b4a058) | 0.09 | 3.2 |

  - Enlarged 4 times, the head shows uneven cells of different sizes and shades, with thin dark seams and no light
    dots. At real size it reads as a fine uneven grain.
- **Animal rows (Node): PASS, 28 of 28.** Files 0.724 MB, memory 2.02 MB, shadow offset 0.020 m, 0 textures.
- **Not measured:** the new scale shader's GPU cost.

### The slice runner

- **The slice: PASS, 3 of 3 runs at 14 of 14 beats.** Each run played in a new browser (the runner's default).

  | run | display at start | title after | retries | beats | worst frame | lowest health | kit rows failed |
  |---|---|---|---|---|---|---|---|
  | 1 | off | 3.8 s | 0 | 14 of 14 | 26.4 ms | 64 | hit-feel, hit-feel-lance |
  | 2 | off | 3.7 s | 0 | 14 of 14 | 34.5 ms | 47 | hit-feel-lance |
  | 3 | on | 4.2 s | 0 | 14 of 14 | 49.9 ms | 52 | plumb-arrows, hit-feel |

  - No run stalled, so the watchdog's restart was never needed and was not tested here.
  - 0 console errors. Save-reload, site-clock and the rest-refusal row passed in all 3.
  - 0 frames over 50 ms in any run. Runs 2 and 3 each had 1 frame over 33 ms, on the walk to the sight.
- **The kit rows are not steady.** The 12 kit rows run before the slice's beats. In these 3 runs, 1 or 2 of them
  failed each time. The lane's 7 runs at 8125216-27a3c8b also had 1 failing in 3 of them (lance-pry, vial-range,
  hit-feel-lance). The lane reported only the beats.
  - hit-feel: the struck part never settled inside the row's 400 ms (settleMs null).
  - hit-feel-lance: the arrow struck the Plumb's bob or shin, not its body, and the kick was 0.009-0.034 m.
  - plumb-arrows: both arrows struck the bob.

### Open

1. A102 passes or fails from run to run in both outfits: light-1's and the heavy's contact hands are 0.00-0.12 m
   apart against a 0.10 m line. A101's click timing sits on 0.35 s the same way.
2. A104 in rung 3: the haft came within 0.015 m of her ponytail at the holster, in one run after the new hood.
   Run it again in both outfits to see whether the hood moved the ponytail.
3. A101, A104 and A106 fail in the Starter too. They are not rung 3's, but they are still failing kept rows.
4. The slice's 12 kit rows: 1 or 2 fail in every run here (hit-feel, hit-feel-lance, plumb-arrows), and in 3 of
   the lane's 7. Where the arrow lands decides most of it.
5. The rows session (tools/gates/hero-sweep/session.mjs) kept running about 7 minutes after it had released the
   slot and closed Chrome. Then its watchdog fired and rewrote run.json with errors ['watchdog'] and 896 s of
   Chrome (the run itself took 497 s). The lane's rows run shows the same pattern (776 s, 'watchdog').
6. The lizard's new scale shader has no GPU number.

## Milestone 3 wave 9 check: distant trees and tiers (area F), the net and Dust (area D) (Dec 4 2026)

Taken at **248d3fb**, the head of r5/m3, in a clean detached worktree (0 changed files) on port 5293. The worktree
was removed afterwards. Every number is at 248d3fb unless another commit is named. Nothing was pushed. No code was
edited.

Chrome took the machine-wide slot three times, about 5.9 minutes in all:

- frames (F02, F03, F05 and the seven area D frames): 68 s
- the impostor slope and the tiers (tools/perf/impostors.mjs --tiers): 1.6 min
- seven kept rows (tools/gates.mjs --kept-stack): about 3.2 min of rows (A1-boot-clean alone 147 s)

**Verdict: the lanes' numbers held up; their two admitted gaps are real; three new points.**

- Held up: EF8's frame, atlas and outline-pop numbers; EF9's clean boots; NT1, NT3-NT7 in Node; nothing in the
  game imports the impostors; src/core/engine.js is unchanged.
- Confirmed (the lane said so): the net bundle and the Dust Pot are not drawn in her hand at the release (an empty
  fist in F62, F62-front, F62-spin and F41-dust), and no Dust cloud shows in F41-dustcloud.
- New: impostor trees cast no shadows, so a tree's shadow goes at the 120-130 m switch (the pop scan reads outlines
  only). Medium is no faster than high in flight. NT7's 97.7 % is against the 120 s budget (the baseline never
  succeeds).

### Gates

- **Tier 0 (Node): 8 of 8.**
  - 602 tests pass, 0 fail. The one known to-do (an outfit built against an older body) is not a failure.
  - Build green: 4.75 MB of code. Name lint: 0 hits. 0 broken imports.
  - Textures: 140 MB of 175. First load: 56.39 MB of 60.
  - The boot step was not run here. A1-boot-clean passed on the page (below).
- **Kept rows the area D files touch (on the page, --kept-stack): 7 of 7 PASS.** A1-boot-clean, A5-arrow-fired-event,
  A20b-no-system-errors, A44-socket-integrity, A44b-socket-vertex-integrity (worst gap 0.081 m, bar 0.1), A70-hub-tabs,
  A78-cast-states.
  - In a clean tree, gates.r5.brand.mjs, gates.r5.gates-perf.mjs and gates.r5.shell-ui.mjs fail to load: they read
    docs/ROUND5-PLAN.md and docs/ROUND5-BIBLE.md, which are not in r5/m3. None of the seven rows above is in them.
- **Node benches the area D files touch: all as before.**
  - pot bench 7/7 (KT3 release 0.533 s, Dust now 7 s). sockets-check: every socket PASS. verbs bench 5/5.
  - The handling bench: bow and lance 95 failing clauses in 23 of 26 cases, the gaff in the loop 15 in 6 of 6.
    Every case's record is identical at f863b5e (before area D) and at 248d3fb, so area D changed none of it. D3 is
    still open, which is why the net stays out of `handling.js`.
- **Accepted frames: no change.** F02, F03 and F05 were filmed.
  - Against another film of the same commit (248d3fb, filmed 2 minutes earlier by another check): 10.6 %, 13.1 % and
    3.4 % of pixels changed (a pixel counts as changed if a colour channel moved by more than 10 of 255). That is the
    noise of moving grass and cloud.
  - By eye each is the same as at the wave 7 check (a1645fc), and closer to its reference than the 2026-11-14 refilm.
  - F03's slope has no strata bands, as in the accepted frame it did. They were already gone at a1645fc (the wave 7
    sheet); this wave's lanes do not touch terrain.

### Area F: EF8, the impostor slope (lane frame F68, not in the game)

- **Atlas <= 6 MB: PASS.** 3,932,064 B with mips, BC3, sRGB (albedo 1536 px with 8 levels, 3,145,680 B; normal and
  depth 768 px with 7 levels, 786,384 B). The Node recipe bakes the same bytes; the page bakes in 1.5 s.
- **2,000 trees inside the frame bar: PASS, on this page.** Render plus a 1-pixel readback, back to back, two rounds
  (identical):

  | lens | median (ms) | p95 (ms) |
  |---|---|---|
  | F68 overview | 2.7 | 3.2 |
  | foot of the slope | 2.2 | 2.7 |
  | mid-dolly | 2.5 | 3.0 |
  | air | 2.9 | 3.5 |

  - The forest over no trees: 1.6 ms (overview), 1.8 ms (air). Every tree as mesh over the forest: 10.5 ms.
  - The page has no SMAA, GTAO or grade: these are the slope's numbers, not the game's.
- **No pop over 3 px at the switch, 10 s dolly: PASS by outline displacement, FAIL by Hausdorff.** 153 crossings
  with the tree whole on screen (170 in all), band 120-130 m.
  - Outline p95 per crossing: worst 2 px, 153 of 153 within 3 px. Outline p99: worst 4 px, 143 of 153 within 3 px.
  - Hausdorff: worst 8.5 px, median 4.2 px, 19 of 153 within 3 px. Minimum IoU 0.963.
  - The floor (the mesh against itself one dolly step earlier): Hausdorff up to 5.8 px, median 2.2 px. The lane is
    right that the strict measure cannot reach 3 px overall. But per crossing, the switch exceeds that tree's own floor
    by more than 3 px in 28 of 153 (median excess 1.9 px, worst 6.0 px).
- **F68 against F68-mesh:** 1.9 % of pixels differ. By eye the crowns match. The impostors cast **no shadow**: the
  shadows that lie across the road from trees past 130 m in F68-mesh are absent in F68. The pop scan compares
  outlines only, so a shadow that goes at the switch is not measured.

### Area F: EF9, the tiers

- **Boot clean: PASS.** 0 boot errors, 0 console errors and 0 system errors in each tier, at F57 (the Yards) and F51
  (in flight).
- **No slower than high: low PASS; medium on the line.** Render plus readback, two rounds each:

  | tier | F57 median / p95 (ms) | F51 median / p95 (ms) |
  |---|---|---|
  | high | 8.5 / 9.1, 8.5 / 9.0 | 10.4 / 11.2, 10.5 / 11.2 |
  | medium | 8.2 / 8.9, 8.2 / 8.9 | **10.7 / 11.7**, 10.2 / 10.8 |
  | low | 6.7 / 8.0, 6.6 / 7.2 | 8.5 / 9.3, 8.5 / 9.2 |

  - Medium in flight was 0.3 ms slower than high in round 1 and 0.3 ms faster in round 2: the same speed. The lane
    saw the same (its first measurement slower, its second faster). Medium draws 123 calls against high's 126 there.
  - The stills of the three tiers look nearly the same.

### Area D: the Cast Net, the Dust Pot, the Dust-Puff arrow

- **NT1 (Node): PASS.** 8 of 8 cases (idle, jog, crouch, gaff in hand, from the Windwall guard, jog started
  mid-cast, throws at 6, 8 and 10 m): 0 steps behind the head, 0 on the head plane. The left hand's highest point is
  0.21 m below her shoulders (from the guard).
- **NT2: partial, as the lane said.** Lumbar to ready 0.42 s by the cast's clock (bar 0.35-0.50); the wrist is 0.055-
  0.064 m from the ready point then (0.003 m crouched). W1-W3, W9 and the swap bars were not run for the net.
- **NT3 (Node): PASS.** Release 0.283-0.292 m below the shoulder. Lands 0.016-0.098 m from the aim at 6-10 m in the
  bench, and 10 of 10 within 0.7 m in the rows. Open 3 m across (radius 1.5). A Peg or Sickle held 5 s; a Plumb is
  not caught. A Sonde with fouled fans reaches the ground in 6 s. Taken back by walking over it.
- **NT4 (Node): PASS.** Cloud 3.5 m for 7 s, #C98B4E; Clouded blinds 6.0 s, breaks the lock, resets the alert; a
  Dust-Puff arrow does the same to the one Instrument it strikes.
- **NT5-NT7 (Node, a scenario model, 10 seeded runs each): PASS by their wording.**
  - NT5: 21.44 s to 14.02 s, 34.6 % less. The net missed in 2 of 10 runs, and those two took 22.3 and 23.4 s, longer
    than the baseline's mean.
  - NT6: 40.06 s to 5.02 s, 87.5 % less.
  - NT7: the baseline (Brine) never exposes the bearing in the model's 120 s budget, in 10 of 10 runs, so the 97.7 %
    is measured against the budget, not a time. The Dust-Puff against the Dust Pot: 5.08 s to 2.76 s, 45.7 % less.
- **KT0, the bundle at the lumbar (printed by the net bench, not graded):** 0.009 m into a belt pot (2 vertices) at
  idle, 0.018 m into the skirt panel (15 vertices) on one jog step; the stow kit and Oro's kit are clear. The commit's
  subject (f3582f0) says "clear"; it is close, not clear.
- **The frames (248d3fb):**
  - F62, F62-front, F62-spin: an empty left fist. The in-page diagnosis reads the held bundle visible, its whole
    parent chain visible (held-net < player < Scene), layer 1 against the camera's mask, scale 1.28 / 0.92, its world
    place 0.14 m from the hand bone. The belt pots, under the same parent, draw.
  - F41-dust: an empty left fist; the held pot reads the same way (visible, 0.06 m from the hand bone).
  - F62-foul: **the net shows.** A draped diamond mesh over the Sickle, easy to read.
  - F41-dustcloud: the Plumb in clear air; **no cloud is drawn.** The subject check passed "the dust cloud", so it
    passes an object that is not drawn.
  - F63: the Spindle; no dust or other sign of the hit is visible.
  - The subject checks passed on all ten frames; 0 console errors.
- **"Hands read" (the owner's bar for this area): not met.** No filmed frame shows the net or the pot in her hand.

### Open

1. The held net bundle and the held Dust Pot do not draw at the release (four frames). The page reads them visible,
   in the scene under her model, about 0.14 m from the hand bone; the belt pots under the same parent draw.
2. The Dust cloud does not draw in F41-dustcloud, and the subject check passes it anyway.
3. Impostor trees cast no shadow: a tree's shadow goes at the 120-130 m switch. Neither the pop scan nor EF8's
   wording covers it; the Cloudline (M4.1) will see it.
4. EF8's pop line passes only by outline displacement: by Hausdorff, 28 of 153 crossings exceed the tree's own floor
   by more than 3 px. The row needs a ruling on which measure it means.
5. Medium is no faster than high in flight (10.7 / 10.2 against 10.4 / 10.5 ms).
6. NT7's baseline never succeeds in the 120 s model; the row's percentage is against the budget.
7. NT2's handling rows for the net (W1-W3, W9, swaps) are not run; the handling bench still fails 95 + 15 clauses
   (D3 open, unchanged by area D).
8. The KT0 lumbar bundle overlaps the skirt panel by 0.018 m on one jog step and a belt pot by 0.009 m.
9. The diagnosis lines in tools/frames/stagings/nets.mjs are still in; remove them once item 1 is fixed.
10. gates.r5.brand.mjs, gates.r5.gates-perf.mjs and gates.r5.shell-ui.mjs do not load in a clean r5/m3 tree (they read
    two docs that are not in the branch).

## Milestone 3 wave 8 check: the Yards' look fixes and hour two (Dec 4 2026)

Taken at **248d3fb**, the head of r5/m3 when the check began, in a clean detached worktree (0 changed files) on port
5298. The worktree was removed afterwards. Every number is at 248d3fb unless another commit is named. Nothing was
pushed. No code was edited. The branch moved on to 7e31b86 during the check; that commit is not covered here.

Chrome took the machine-wide slot five times, for 31.2 minutes in all:

- frames: 40 s
- chained run: leg 4 303 s, leg 5 190 s, leg 6 664 s
- leg 6 from its fixture: 675 s

That is over the 15-minute guide, because the chained run alone takes about 19 minutes. The slot was released
between legs.

**Verdict: not clean.**

- **Held up:** all three look fixes (area A), and area E's landing record and its approach with no orbit.
- **Did not hold up:** the quench walk's detour (d28570e).
  - In 3 of 3 leg 6 plays at d28570e or later, one quench went over its 42 s budget.
  - In the chained run, that pushed leg 6 past its 600 s cap, so rung-7-held never ran.

### Gates

- **Tier 0 (Node): 8 of 8.**
  - 602 tests pass and 0 fail. The one known to-do (an outfit built against an older body) is not a failure.
  - The build is green, with 4.75 MB of code. Name lint finds 0 hits, and there are 0 broken imports.
  - Textures: 140 MB of 175. First load: 56.39 MB of 60.
  - The boot step was not run. The game booted in all five Chrome runs with 0 console errors.
- **Frame time:** no leg had a frame over 50 ms. Frames over 33 ms:

  | leg | frames over 33 ms |
  |---|---|
  | leg 4 | 1 (42.4 ms, a shader compile) |
  | leg 5 | 0 |
  | leg 6, chained | 2 (worst 33.6 ms) |
  | leg 6, from its fixture | 1 (34.7 ms) |
- **Accepted frames: no change.** A pixel counts as changed if any colour channel moved by more than 10 of 255.

  | frame | changed pixels against its anchor at 248d3fb | at a1645fc |
  |---|---|---|
  | F02 | 24.5 % | 24.4 % |
  | F03 | 40.1 % | 40.9 % |
  | F05 | 10.2 % | 10.2 % |

  - All three pass their subject checks.
  - What differs is moving grass, moving cloud and F03's card text.
  - By eye, each is closer to its reference than the 2026-11-14 refilm.

### Area A: the Yards' look

- **F57's steam against the dusk clouds: PASS, with one caveat.**

  | sample | colour | brightness | colour spread |
  |---|---|---|---|
  | left plume | (220, 199, 179) | 202 | 42 |
  | lit peach cloud | (226, 178, 147) | 186 | 80 |
  | right plume | (190, 172, 154) | 174 | 37 |
  | the cloud beside the right plume | | 172 | 73 |

  - The left plume matches the lane's (219, 197, 176).
  - Caveat: the right plume is only as bright as the cloud beside it. It stands out by colour alone.
- **The Brine mist's ring: PASS.**
  - There is no ring and no hard edge in any of the 8 quench shots (four from each leg 6 play), or in F57-mist.
  - Across the mist's outline in F57-mist, brightness rises from 75 to 138 over about 50 px. No 6 px step is larger
    than 13.
  - 8371b24 changed no mist lines in `src/combat/pots.js` after af34c9d.
- **F58's islet: PASS.**
  - The islet measures (153, 123, 101) at brightness 128. The haze beside it is at 165, so the islet is 0.78 of the haze.
    The lane read 0.77.
  - Close up, it is a dull faceted rock.
  - Its outline is still a smooth dome.

### Area E: hour two

- **The chained run** (`runs/20261204T173709Z-248d3fb-chk-w8-chain`): **24 of 27**.
  - Leg 4: 10 of 10. weather-clears took 46.2 s against 51.
  - Leg 5: 5 of 6. hand-net fails because the fishing hut is not built.
  - Leg 6: 9 of 11.
    - quench-4 took 153.4 s against 42. The detour fired 47.9 s into the beat.
    - rung-7-held was not run, because the leg hit its 600 s cap. The scar-flight beat ended at 631 s.
    - Lowest health was 103.
- **Leg 6 from its fixture** (`runs/20261204T180910Z-248d3fb-chk-w8-leg6`): **10 of 11**.
  - quench-3 took 75.6 s against 42. The detour fired 48.6 s into the beat.
  - tube-rest took 50.5 s against 55.
  - rung-7-held took 64.5 s against 71, but it ended 641.3 s into the leg, past the 600 s cap.
  - Lowest health was 72.
- **The quench detour (d28570e): FAIL.**

  | run | commit | slow quench | time against 42 s | detour fired |
  |---|---|---|---|---|
  | the lane's run C | d28570e | quench-2 | 70.1 s | at 47.6 s |
  | the chained run | 248d3fb | quench-4 | 153.4 s | at 47.9 s |
  | leg 6 from its fixture | 248d3fb | quench-3 | 75.6 s | at 48.6 s |

  - In every leg 6 play at d28570e or later, the detour fired once and that quench went over budget.
  - The lane played leg 6 three times at f32c092, before the detour. Twice, every quench took 16-29 s. Once, she got
    stuck at quench-4.
  - d28570e also cut the first straight walk from 40 s to 25 s, and the walks before each throw from 20 s to 15 s.
    Whether those cuts cause the slow quenches is not measured.
- **The landing record: PASS.**
  - Both Scar flights logged `field: true, near: 'scar-foot'`, 4.3 m and 7.7 m from the centre (radius 12).
  - Both landed at 1 m/s with 0 damage.
  - Leg 4's test flight logged `field: true, testField: true`.
- **No orbit: PASS.**

  | | chained run | from its fixture |
  |---|---|---|
  | orbit | 0 s | 0 s |
  | out leg | 20.1 s | 20.8 s |
  | final | 25.9 s | 24.1 s |
  | net turn | 175 deg | 181 deg |
  | landing after the kite opens (bar 110 s) | 98.3 s | 98.3 s |

- **Arm bars in the Scar flight: PASS.** 0 bad frames out of 11,954 and out of 11,947.
- **Not checked:** area D (the net and the Dust Pot) and area F (the impostors). Their claims were not part of this
  check, but their files are inside the Tier 0 result above.

### Open

1. The quench detour (d28570e) makes one quench go over budget in every run so far (3 of 3).
2. Leg 6 does not fit its 600 s cap.
   - In the chained run, rung-7-held never ran.
   - From its fixture, rung-7-held ended 641 s into the leg.
3. F57's right plume is only as bright as the cloud beside it (174 against 172).
4. F58's islet is now dark, but its outline is still a smooth dome.
5. Not measured: the GPU cost of the new steam, mist and islet shaders.

## Milestone 3 wave 10 check: the held net and pot, Dust on screen (area D); medium tier and impostor shadows (area F) (Dec 4 2026)

Measured at **c573e47**, the head of r5/m3, in a clean detached worktree (0 changed files) on port 5293. The worktree
was removed afterwards. Every number here is at c573e47 unless another commit is named. Nothing was pushed, and no code
was edited.

Chrome took the machine-wide slot three times, about 5 minutes in all:

- frames (F02, F03, F05 and the ten area D frames): 81 s, 0 console errors
- the impostor slope, shadow cards and tiers (tools/perf/impostors.mjs --tiers): 2.8 min, 0 console errors
- nine kept rows (tools/gates.mjs --kept-stack --only ...): about 1 min (58 s of rows)

**Verdict: both lanes' claims held up. I tried to refute each claim and could not. Three new look points.**

- Held up: the held net and the held Dust Pot draw in her left fist (7 frames). The Dust Pot's cloud and the Dust-Puff's
  cloud show on screen. Medium renders at DPR 1.0 and is about 2 ms faster than high. Impostor shadow cards match the
  all-mesh shadows at a cost of 0.0-0.1 ms. The impostor numbers match the lane's to the last digit, and F68 is
  pixel-identical to the lane's F68 at 728fe1d.
- New: the held net reads as a smooth tan sack, not as a net. The Dust Pot's cloud does not reach the Plumb's lamp it
  blinds. The closed Windwall on her left forearm reaches into her shoulder when that arm is out (already there at
  248d3fb). Medium's gain is partly from the size cull: at DPR 1.0 medium draws low's triangle count at F57.

### Gates

- **Tier 0 (Node, --no-boot): 8 of 8.**
  - 602 tests pass, 0 fail, in 102 files. The one known to-do (an outfit built against an older body) is not a failure.
  - Build green at c573e47 (4.75 MB of code). This also covers 952ffbe and c573e47, which the lane did not build. Name
    lint: 0 hits. 0 broken imports.
  - Textures: 140 MB of 175. First load: 56.39 MB of 60.
  - The boot step was not run here. A1-boot-clean passed on the page (below).
- **Kept rows the wave's files touch (on the page, --kept-stack): 9 of 9 PASS.**
  - Area D (net.js, pots.js, dust.js): A1-boot-clean, A5-arrow-fired-event, A20b-no-system-errors, A44-socket-integrity,
    A44b-socket-vertex-integrity (worst gap 0.081 m, bar 0.1), A70-hub-tabs, A78-cast-states.
  - Area F, the tier table in engine.js: A20b (it switches tiers), A22-msaa (the shipped tier: high, SMAA only),
    A81-canon-speed-bands (it walks every tier).
  - gates.r5.brand.mjs, gates.r5.gates-perf.mjs and gates.r5.shell-ui.mjs still fail to load in a clean r5/m3 tree. They
    read docs/ROUND5-PLAN.md and docs/ROUND5-BIBLE.md, which are not in the branch. None of the nine rows is in them.
- **Node benches the area D files touch: all as at 248d3fb.**
  - Net bench 8/8 cases, 0 failing clauses. Pot bench 7/7. tools/gates/combat/m3/rows.test.mjs with
    src/combat/kit-m2.test.mjs: 18/18 (both NT4 rows pass). Sockets check: 10 PASS, 0 FAIL. Verbs bench: every case
    PASS. Impostor tests 5/5.
  - Handling bench: bow and lance 95 failing clauses in 23 of 26 cases, gaff in the loop 15 in 6 of 6. This is the same
    as at 248d3fb (D3 open, not touched by this wave).
- **Accepted frames: no change by eye.** F02, F03 and F05 were filmed.
  - Each looks the same as at the wave 9 check (248d3fb), and closer to its reference than the 2026-11-14 refilm.
  - A pixel comparison was not possible: the wave 9 check kept only 800 × 450 JPEG copies.
  - F03's slope still has no strata bands, as at the wave 7 and wave 9 checks.

### Area D: the held net, the held pot, Dust

- **"Hands read": PASS on film.**
  - The net bundle is in her left fist in F62, F62-front, F62-spin, F62-close and F62-relclose.
  - The Dust Pot (orange) is in her left fist in F41-dust and F41-dustclose.
  - Every subject check passed.
- **Look note (new): the held bundle does not read as a net.** It is a smooth tan cone held by its neck, with no cord or
  mesh visible even in the close frames. The net reads as a net only once it opens (F62-foul: a clear diamond mesh over
  the Sickle).
- **The owner's bars: PASS.**
  - By eye: the left hand is at her hip (spin) or in front at belt height (release). No hand is above her shoulder, behind
    her head or on her head plane.
  - NT1 (Node), 8/8 cases: 0 steps behind the head, 0 steps on the head plane. The left hand's highest point is 0.21 m
    below her shoulders (from the guard).
- **NT3: PASS.** Release 0.283-0.292 m below the shoulder. Lands 0.016-0.098 m from the aim at 6-10 m. Opens 1.5 m in
  radius.
- **NT4: PASS in Node, and the cloud now shows.**
  - F41-dustcloud: a thick tan haze covers the Plumb's legs and body.
  - Look note (new): the cloud's dome (3.5 m across, drawn at 0.8 of its height) does not reach the Plumb's lamp. The lamp
    stands in clear air above it, though the rules blind it.
  - F63: a smaller tan haze hangs about the Spindle's legs and lower body. It is visible but faint.
- **The Dust-Puff cloud is a look only: confirmed in the code.**
  - Its field is `lookOnly`: it skips `_affect`.
  - Unlike `_land`, `puffOn` adds no perception dust cloud, so it cuts no sightline.
- **"The Brine mist's numbers are unchanged": confirmed in the code, not filmed.**
  - The Brine path still takes the old defaults (k 0.35, fall 1.2, floor 0.45, opacity 0.30).
  - The new alpha cap (0.8) is above the Brine mist's peak (0.6).
- **NT5-NT7: unchanged.** 34.6 %, 87.5 %, 97.7 % (45.7 % against the pot). NT7 is still measured against the 120 s budget:
  the baseline never succeeds.
- **KT0: unchanged.** 0.009 m into a belt pot (2 vertices) at idle, and 0.018 m into the skirt panel (15 vertices) on one
  jog step.
- **Look note, not caused by this wave:** when the left arm is out (F62, F62-front, F41-dust, F41-dustclose), the upper
  end of the closed Windwall on her left forearm reaches into her shoulder. It is in the wave 9 frames too.

### Area F: EF9, the tiers

- **Medium at DPR 1.0: PASS.**
  - Medium reads pixel ratio 1.0 and a 1600 × 900 canvas.
  - High reads 1.25 and 2000 × 1125. Low reads 1.0.
- **Boot clean: PASS.** 0 system errors in all 6 boots (3 tiers × 2 rounds, interleaved high, medium, low, then low,
  medium, high). 0 console errors.
- **No slower than high: PASS for medium and low.** Render plus a 1-pixel readback, back to back. Medians of the rounds:

  | tier | F57 median / p95 (ms) | F51 median / p95 (ms) |
  |---|---|---|
  | high | 8.5 / 9.15 | 10.6 / 11.3 |
  | medium | 6.55 / 7.2 (−1.95) | 8.35 / 9.0 (−2.25) |
  | low | 6.4 / 7.0 (−2.1) | 8.1 / 8.9 (−2.5) |

  - New: medium draws 768,078 triangles at F57, the same as low. High draws 800,492, and medium drew 800,490 at
    248d3fb. The size cull (sizeCullPx 9) counts screen pixels, so at DPR 1.0 more small objects drop out.
  - Stills: medium against high, 6.6 % of pixels changed at F57. Low against medium: 1.0 %. By eye they are nearly the
    same.

### Area F: impostor shadow cards (the slope page, lane frame F68, not in the game)

- **Cost: PASS.** Cards on against off, 6 pairs:
  - F68 overview: +0.0 ms (2.7 against 2.7).
  - mid-dolly: +0.0 ms (2.5 against 2.5).
  - air: +0.1 ms (3.0 against 2.9).
- **Shadows match all-mesh: PASS.** Measured on the ground and its shadows only:
  - F68 overview: 2.3 % of the shadow missed, 0.8 % added, IoU 0.969. Without the cards: IoU 0.596.
  - air: IoU 0.966. Without the cards: 0.487.
  - mid-dolly: IoU 1.000. Without the cards: 0.999.
- **By eye:** in F68 the tree shadows lie across the road past the switch, as in F68-mesh. F68-nocards has none there.
  F68 is pixel-identical (0.0 % changed) to the lane's F68 at 728fe1d.
- **Limits:**
  - One sun direction was tested (the sun behind the lens).
  - No file in src imports src/world/impostors, so the game does not use the impostors or their cards yet.
- **Slope numbers unchanged from wave 9:**
  - Frames: 2.7 / 2.2 / 2.5 / 2.9-3.0 ms.
  - Atlas: 3,932,064 B.
  - Pop: outline p95 within 3 px on 153 of 153 crossings (worst 2 px). This is a PASS by the ruling that grades the pop on
    p95. By Hausdorff the worst is 8.5 px.

### Open

1. The held net bundle reads as a smooth sack. No cord or mesh is visible in hand, even in the close frames.
2. The Dust Pot's cloud does not reach the lamp it blinds (F41-dustcloud). The Dust-Puff's cloud on the Spindle is faint
   (F63).
3. The closed Windwall on her left forearm reaches into her shoulder when the arm is out (net and pot throws; at 248d3fb
   too).
4. Medium's speed-up includes more size culling at DPR 1.0 (low's triangle count at F57). Whether medium should keep
   those small objects is not graded by any row.
5. Shadow cards were measured at one sun direction on the slope page only. The game does not use the impostors yet.
6. KT0: the lumbar bundle still overlaps the skirt panel by 0.018 m on one jog step and a belt pot by 0.009 m.
7. NT2's handling rows for the net (W1-W3, W9, swaps) are still not run. The handling bench still fails 95 + 15 clauses
   (D3 open).
8. NT7's baseline still never succeeds in the 120 s model.
9. gates.r5.brand.mjs, gates.r5.gates-perf.mjs and gates.r5.shell-ui.mjs still do not load in a clean r5/m3 tree.
10. A frame's subject check counts an object as present without reading its pixels. At wave 9 it passed a Dust cloud that
    was not drawn. The cloud is drawn now, but the check is unchanged.

## The Milestone 3 exit run (Dec 4 2026)

Measured at **5cdfc45**, the head of `r5/m3`: waves 1 to 10, plus main a72b3d9 merged. Everything ran from one clean
detached worktree on port 5270. It had 0 changed files at the start and at the end, and it was removed afterwards. No
code was edited, nothing was committed and nothing was pushed. Chrome ran one session at a time through the slot
queue, shared with the other lanes, from 19:28 to 23:00 UTC. In all it used about 137 minutes of Chrome over about 22
launches.

**Verdict: Milestone 3 does not exit yet.** Two exit lines fail, and one cannot be measured yet:
- `A-hour-two` reads 26/27, 26/27 and 24/27 in three chained runs. The fishing hut is not built, so `hand-net` fails
  in every run. In run 3, the quench detour came back, so leg 6 ran past its cap.
- F59, the Kiln Yards fight frame, is not staged, so the frame bar cannot be read in the fight.

Everything else on the exit list passes: the first hour (28/28), the slice (14/14), sizes, residency per place, the
flight frame bar, the region crossings, the kept stack (80 of 80) and Tier 0. The accepted frames have no regression.

### The M3 exit table

| # | exit line | result | numbers at 5cdfc45 |
|---|---|---|---|
| 1 | `A-hour-two`: 27 beats in order, by input, three chained runs | **FAIL** | 26/27, 26/27, 24/27. `hand-net` fails in all three runs: "not built: the fishing hut and its Hand Net (world, armory)". In run 3, `quench-4` took 153.2 s against 42; the detour fired 47.9 s into the beat. `scar-flight` then ended 630.5 s into leg 6, past the 600 s cap, so `rung-7-held` was not run. Lowest hp 103. |
| 2 | `A-first-hour` still 28/28 | PASS | 28/28 in one chained run (14 + 8 + 6), with the hitch preload on every leg. Lowest hp 55 (HR8 PASS). C5, measured whole: 2 frames over 33 ms in 11.18 min (1.79 per 10 min), 0 over 50, worst 41.7 ms. |
| 3 | The slice 14/14 | PASS | 14/14 as the first hour's leg 1. Lowest hp 56, at the cross. The save rows and site-clock pass. |
| 4 | Resident textures <= 175 MB at four places | PASS (Node ledger) | `tools/perf/region-hitch-resident.mjs`, in MiB: Saltrow 85.33, Ninewalls 137.33, the Kiln Yards 101.33, 60 m over the Pans 85.33. With the M3 plan lines for things not on disk: 112.33 / 164.33 / 128.33 / 112.33. The Malpais is held at its 16 MB stand-in line. The sums are read from region data, not from the page. |
| 5 | First load <= 60 MB | PASS | Measured on the built game: 52.22 MB in 367 requests. Ledger: 56.36 MB (boot set 51.41 + code 4.95). The deferred files (16.21 MB) include the Malpais, the Kiln and the fauna. Title interactive in 3.34 s cold. New Game to control in 0.144 s. |
| 6 | `public/` <= 220 MB | PASS | 67.62 MB in 436 files. |
| 7 | The frame bar in flight (F51) | PASS, headless form | GPU median 10.6 ms (bar 14). 0 frames over 33 ms. Main-thread JS p95 4.4 ms (bar 8). 127 draws, 1.50 M triangles. Frames in 30 s: 1767 against a bar of 1782. An empty WebGL page in the same Chrome also counted 1767, so the count is limited by the harness on this machine today. At the M2 exit it was 1797. |
| 8 | The frame bar in the Kiln Yards fight (F59) | **cannot be measured** | F59 is not staged. Stand-in F57 (the Yards from the apron): GPU 8.6 ms, 0 over 33 ms, JS p95 4.2 ms. Others in the same session: F02 8.2 ms, F25 11.4 ms, F39 9.7 ms. |
| 9 | No frame over 50 ms on any walk or flight between regions | PASS | `A-region-hitch`, built game: 8 crossings (Pans and Holds, Holds and Malpais, both ways, at a jog and at 10 m/s in the air). 0 frames over 50 ms in any of them. Worst 42.1 ms, a late shader compile on entering the Malpais. The three hour-two runs had no frame over 50 ms on a crossing. |
| 10 | Kept stack: 80 rows, 0 failing | PASS | 72 of 72 action rows pass, in three sessions: A1 26/26, A2 25/25, B 21/21. The 8 visual rows were judged by eye: each shows its subject, with no hand or arm behind her head. |
| 11 | The accepted frames not regressed | PASS | 15 of 16 match their anchors by eye. The changed-pixel shares are within 1 point of the wave 6 check (for example F08 13.7 %, F11 30.7 %, F13 35.8 %). Each is closer to its reference than the 2026-11-14 refilm. F20 cannot be compared to its anchor: its place moved into Saltrow's street before M3. |
| 12 | The M3 frames accepted | awaiting the owner | 97 of 106 frames were filmed. 9 were refused by their subject checks (see below). |
| 13 | Tier 0 | PASS, 10 of 10 | Build 4.72 MB of code. Name lint 0 hits. Licences: 436 files against 37 rows. Asset budgets: 0 over a cap. Texture ledger 140 MB of 175. 602 tests pass. 0 broken imports. Boot 3.3 s with 0 errors. |

### The hour-two runs

Each beat is listed with its time against its budget. The flight home is timed from `kite:open` against 110 s.

| leg | beats | run 1 | run 2 | run 3 |
|---|---|---|---|---|
| 4 | weather-clears 51, walk-the-line 65, ansel-kite 20, wreck 50, cane-cord 30, rebuild 50, tether 60, launch 40, fly 40, kite-given 35 | 10/10 in 270.5 s. Every beat within budget (weather-clears 48.2 s, the closest) | 10/10 in 268.7 s | 10/10 in 268.8 s |
| 5 | gauge-tide 60, find-b2 30, resurvey-b2 60, clock-returns 60, rung-3 40, hand-net 40 | 5/6 in 156.9 s. hand-net not built | 5/6 in 157.1 s | 5/6 in 157.7 s |
| 6 | oro-yards 52, climb 75, plugged 50, quench-1..4 42 each, yards-quiet 20, tube-rest 55, scar-flight 110 from the open, rung-7-held 71; leg cap 600 s | 11/11 in 572.5 s (quench 17.1, 27.4, 28.3, 27.3 s; tube-rest 53.5; scar-flight 98.3; rung-7-held 68.9) | 11/11 in 569.8 s | **9/11**: quench-4 153.2 s; scar-flight ended at 630.5 s; rung-7-held not run |

- **Close to budget:** tube-rest 53.3-53.6 s against 55; rung-7-held 68.9 s against 71; climb 67.5-67.6 s against 75.
- **The test flight** landed on its marked field at 1 m/s with 0 damage in all three runs.
- **The Scar flight** landed on the Scar-foot field 98.3 s after the kite opened (bar 110), with 0 damage, in all three runs.
- **Long frames:** each was a late shader compile.
  - Leg 4: one frame at the guild house during `rebuild` (x -261, z 214), 41.8 ms in run 1 and **50.4 ms in runs 2 and 3**.
  - Leg 5: 33.9-38.3 ms near the Glass.
  - Leg 6: 33.4-43.2 ms in the Yards.

  The 50.4 ms frames are not on a crossing, so exit line 9 holds. They are still frames over 50 ms in play.

### Other rows measured in this run

- **The eight kept-stack candidates (§3.5).** Six pass in Node, and two fail on the page.
  - Pass in Node: A-kite-arm-path (KF1), A-kite-glide (KF2: 5:1, downwind 6.5:1, upwind 3.5:1), A-kite-grounded
    (KF5), A-net-cast-arm-path (NT1, net bench 8/8, 0 failing clauses), A-kiln-door (IK2) and A-cold-ground (MP1).
  - Fail on the page: A-region-hitch and A-hour-two.
  - `tools/gates/kite/rows.mjs`: 40 PASS, 0 FAIL, 9 UNMEASURED.
- **A-region-hitch: FAIL, 7 of 8 crossings.**
  - Holds to Pans at a jog had one 33.9 ms frame. That is within the count allowed (at most 1 over 33 ms), but the
    probe named its cause "unattributed", and the row needs a named cause.
  - Two Malpais crossings had a frame of 33.5 or 42.1 ms. Each came from one shader linked late (35-36 ms in
    getProgramInfoLog).
- **A-late-programs: FAIL in the first hour.** At the M2 exit it passed in every launch.
  - Leg 1: the hero's shadow caster was linked in play, and its first use took 33.1 ms.
  - Legs 2-3: 13 shaders were linked in play, and 7 first uses took over 5 ms. They include the fauna pool's rock
    (34.3 ms) and a burst of unnamed ShaderMaterials about 127 s into a launch.
- **The handling bench (D3): still failing.**
  - Bow and lance: 77 failing clauses in 22 of 26 cases. The wave 10 check had 95 in 23.
  - The gaff in the loop: 15 in 6 of 6.
  - The gaff bench passes 19/19.
- **Subject checks.** 9 of 106 frames were refused: F25, F31, F38, F39, F39-people, F40-open, F45-trade, F45-transit
  and F64-cost.
  - Eight were filmed again alone (F45-transit was not), and all eight were refused again. Their stagings are at
    fault, not the order of the session.
  - The exit bar stages without the check, so its F25 and F39 numbers stand.
  - F39's lens holds 1 of its 3 Sickles.
- **F63 in the long session.** No Spindle was drawn, but its subject check passed. When F63 was filmed alone, the
  Spindle was drawn. The check reads where an object is, not whether it was drawn.

### What the next wave needs

1. **The fishing hut and its Hand Net** (world, armory). `hand-net` fails in every run without them.
2. **The quench detour** (systems; d28570e). It took one quench over 42 s in 1 of 3 runs here, and in 3 of 3 leg 6
   plays at the wave 8 check. When it fires, leg 6 passes 600 s and `rung-7-held` does not run. Either fix the
   detour, or shorten the route to keep the cap (ruling R8).
3. **Stage F59, the Kiln Yards fight.** Then read the frame bar in it.
4. **Late shaders.**
   - Warm the kite's shader at boot. It compiles at the guild house during the rebuild (41.8-50.4 ms).
   - Warm the first hour's late programs: the hero's shadow caster, the fauna pool's rock and the burst of
     ShaderMaterials.
   - Warm the Malpais shader that links on entry.
5. **A-region-hitch:** name the 33.9 ms frame on the Holds-to-Pans jog, or remove it.
6. **The 9 refused stagings.** Then make the subject check read pixels, so that a subject that was not drawn (F63 in
   a long session) cannot pass.
7. **D3:** the handling bench still fails 77 + 15 clauses.
8. **Still open from the wave checks:** the held net reads as a sack, the Dust cloud does not reach the lamp it
   blinds, and the Windwall reaches into her shoulder.
9. **The frame count.** The 1782 count cannot be read headless on this machine today: an empty page counts 1767.
   Q6's headed five minutes on the owner's Mac would close this bar.

## The Milestone 3 exit run, second try (Dec 5 2026)

Measured at **e1433ad8**, the head of `r5/m3`: the first exit run's head plus the fishing hut (23f404f-96f294a), the quench
walk fix (779f884, a744124), the late shaders, F59's staging, the pixel subject check and the restagings (879a779-e1433ad8).
Everything ran from one clean detached worktree on port 5270. It had 0 changed files at the start and at the end, and it
was removed afterwards. No code was edited, nothing was committed and nothing was pushed. Node checks ran first, with no
Chrome open. Chrome ran one session at a time through the slot queue, from 01:10 to 03:36 UTC: about 144 minutes over
about 21 launches. Owner page: `review/m3-exit/20261205T011057Z/index.html`.

**Verdict: Milestone 3 does not exit yet. It is one line short.**
- `A-first-hour` read 16/28 in run 1 and 28/28 in run 2. In run 1, leg 2's `plumb-2` failed: Tillers hit her six times
  during the terrace fight (hp 35). The runner rested her at the cistern Brazier (about 260 m from the terrace), then
  searched only within 220 m of her for 500 s ("no live plumb within 220 m", 1308 times) and never walked back. The leg
  hit its 720 s cap, so leg 3 was not run. The likely fault is the runner's, not the game's. Still, the line failed once
  in two runs.

Every other exit line passes, including the two that failed or could not be measured on the first try: `A-hour-two` reads
27/27 three times in a row, and F59 meets the frame bar.

### The M3 exit table

| # | exit line | result | numbers at e1433ad8 |
|---|---|---|---|
| 1 | `A-hour-two`: 27 beats in order, by input, three chained runs | PASS | 27/27, 27/27, 27/27. Leg 6 ended at 572.6, 571.5 and 570.4 s (cap 600). Lowest hp 91. 0 routed walks. 0 console errors in nine legs. |
| 2 | `A-first-hour` still 28/28 | **FAIL, 1 of 2** | Run 1: 16/28 (leg 1 14/14, leg 2 2/8 at `plumb-2`, leg 3 not run). Run 2: 28/28 (14 + 8 + 6), lowest hp 84, HR8 PASS. C5 measured whole in run 2: 2 frames over 33 ms in 14.1 min (1.42 per 10 min), 0 over 50. Run 1: 0 over 33 in 23.7 min. |
| 3 | The slice 14/14 | PASS | 14/14 in both runs. Run 1: one death at the cross ("KILLED BY PEG"). The death rule passed: she stood up 0 m from the cistern, with the satchel and gourd kept, on the same stage. |
| 4 | Resident textures <= 175 MB at four places | PASS (Node ledger) | In MiB: Saltrow 85.33, Ninewalls 137.33, the Kiln Yards 101.33, 60 m over the Pans 85.33. With the plan lines: 112.33 / 164.33 / 128.33 / 112.33. |
| 5 | First load <= 60 MB | PASS | 52.23 MB on the built game, in 367 requests. Ledger 56.38 MB. Title interactive in 3.42 s cold, 3.13-3.22 s warm. New Game to control in 0.107-0.121 s. |
| 6 | `public/` <= 220 MB | PASS | 67.62 MB in 436 files. |
| 7 | The frame bar in flight (F51) | PASS | GPU median 10.4 ms (bar 14). 1799 frames in 30 s (bar 1782; the empty control page also counted 1799 today, against 1767 on the first try). 0 over 33 ms. JS p95 4.3 ms (bar 8). 127 draws, 1.50 M triangles. |
| 8 | The frame bar in the Kiln Yards fight (F59) | PASS | GPU median 9.0 ms. 1799 frames in 30 s. 0 over 33 ms. JS p95 4.3 ms. 113 draws, 1.11 M triangles. Same session: F02 8.0, F25 11.2, F39 9.7, F57 8.5 ms. |
| 9 | No frame over 50 ms on any walk or flight between regions | PASS | `A-region-hitch`, built game, 8 crossings: 0 over 50 ms and 0 over 33 ms in each one. Worst 33.1 ms (Holds to Pans, jog). The first try's 42.1 ms Malpais entry is gone. |
| 9b | `A-region-hitch` as a row | PASS 8/8 | No frame over 33 ms left to name. The first try failed on one unnamed 33.9 ms frame. |
| 10 | Kept stack: 80 rows, 0 failing | PASS | 72 of 72 action rows: A1 26/26, A2 25/25, B 21/21. The 8 visual rows were judged by eye: each shows its subject, and no hand or arm is behind her head. |
| 11 | The accepted frames not regressed | PASS | 16 of 16 look the same as on the first try. Changed-pixel share against the anchor (first try in brackets): F02 24.4 (22.8), F03 38.8 (41.5), F05 6.7 (5.0), F08 13.7 (13.7), F11 30.7 (30.7), F13 35.8 (35.8), F23-plumb 51.1 (44.2: grass and sky only), F24 5.7 (5.5). F24 was refused once in the long session (plumb 64 % seen) and passed when filmed alone. |
| 12 | The M3 frames accepted | awaiting the owner | 101 of 109 filmed in one session. 8 refused. Filmed again alone, 3 passed and 5 were refused again (see below). |
| 13 | Tier 0 | PASS, 10 of 10 | Build 4.74 MB of code. Name lint 0 hits. Licences: 436 files against 37 rows. Asset budgets: 0 over a cap. Texture ledger 140 MB of 175. 610 tests pass. 0 broken imports. Boot 3.4 s with 0 errors. |

### The hour-two runs

| leg | run 1 | run 2 | run 3 |
|---|---|---|---|
| 4 | 10/10 in 268.8 s; worst frame 25.5 ms | 10/10 in 269.3 s; 18.6 ms | 10/10 in 268.7 s; 18.5 ms |
| 5 | 6/6 in 178.9 s; `hand-net` 21.4 s (bar 40); worst 41.6 ms | 6/6 in 178.6 s; `hand-net` 21.4 s; **52.0 ms** | 6/6 in 178.6 s; `hand-net` 21.4 s; **50.7 ms** |
| 6 | 11/11 in 572.6 s; quench 17.1, 28.5, 25.5, 28.5 s; worst 33.5 ms | 11/11 in 571.5 s; quench 17.4, 26.6, 29.5, 25.2 s; 33.6 ms | 11/11 in 570.4 s; quench 17.3, 27.9, 26.3, 26.0 s; 50.0 ms (not over 50) |

- **Close to budget:** tube-rest 53.0-53.5 s against 55. rung-7-held 68.7-68.9 s against 71. weather-clears 48.2-48.4 s
  against 51. climb 67.7 s against 75.
- **Flights:** the test flight and the Scar flight landed on their fields with 0 damage in every run. The Scar flight took
  98.25-98.35 s from `kite:open` (bar 110).
- **The Hand Net:** the take popup reads "TAKE THE HAND NET / FISHING HUT / HAND NET x1 / TAKEN", seen on run 1's still.
- **Long frames:** leg 5's 50.7-52.0 ms frame is at the hut (x -342, z 190), when the belt net (`Scene/player/belt-net`)
  is first drawn: its program links in play, and its first use took 36.1 ms in run 1. The guild-house kite frame of the
  first try (41.8-50.4 ms) is gone.

### Other rows measured in this run

- **A-late-programs: FAIL, but smaller.**
  - First hour, run 1: 5 entries. The Peg hull (`r5-peg-hull`) linked in leg 1 near the cross, first uses 11.7 and 12.0 ms,
    and the hero's shadow Caster linked in leg 2. Run 2: 3 entries. The Caster again, and belt-pot-2's shadow program
    (25.9 ms on first use). The first try had 14.
  - Hour two (run 1 only, under the preload): 14 links and 7 slow first uses. The slow ones: the Sonde's tether 22.4 ms,
    the belt net 36.1 ms, the Kiln hull 13.2 ms, the Kiln lamp 23.8 ms, `pot-field-brine` 19.8 / 25.6 / 25.2 ms at three
    wellheads. Links only: the Sonde's lamp, belt-pot-2's shadow, the kite's shadow (twice), two `//Mesh` ShaderMaterials
    at the guild house.
- **Node rows:** 54 of 54 candidate tests pass (instruments M3 rows, Malpais look, flight law, the Hand Net). Kite rows
  40 PASS, 0 FAIL, 9 UNMEASURED. Net bench 8/8, 0 failing clauses. Gaff bench 19/19.
- **The handling bench (D3): still failing, unchanged.** Bow and lance: 77 failing clauses in 22 of 26 cases. The gaff in
  the loop: 15 in 6 of 6.
- **Subject checks (the pixel check of 879a779).**
  - Refused in the long session: F24, F40-open, F42, F51, F52, F47-post, F41-dustcloud and F63.
  - Filmed again alone with `--shoot-unstaged`: F24, F42 and F63 pass (order effects: the plumb, the Sickle and the
    Spindle are not drawn late in the long session). F40-open, F47-post, F41-dustcloud, F51 and F52 are refused again.
  - **F51 and F52 are false refusals.** The kite is drawn in both frames, and in the exit bar's F51, but the check reports
    "0 px when drawn alone". A likely cause: the hidden boot copy of the kite (facc28a7) is the object the check measures.
  - F40-open draws no Windwall (real). F47-post shows 36 % of the post (real). F41-dustcloud reads 60 % against 70 %.
  - The 9 stagings refused on the first try now pass, except F40-open: F25, F31, F38, F39, F39-people, F45-trade,
    F45-transit and F64-cost.
- **HR8 misses deaths.** In first-hour run 1 she died at the cross, yet leg 1 reported "lowest hp 83 (0 frames under 25)".
- **Legs 1-6 end to end (§3.6) not run.** The first-hour report keeps only `endRecordAt` (where the save was), not the save,
  so `hour-two.mjs --handoff` cannot start leg 4 from it. Hour two started from `fixture(4)`, as on the first try.

### What the next wave needs

1. **The first-hour runner's `plumb-2` after a rest** (systems): walk back to the terrace before searching. It searched
   within 220 m of the cistern Brazier for 500 s. Look too at why the Tiller herd engaged her during the fight in run 1.
2. **HR8:** count the frame she dies on.
3. **The belt net's program** (engine, armory): warm it before play. The 50.7-52.0 ms frame at the hut is the only frame over
   50 ms in hour two.
4. **A-late-programs:** the Sonde's tether and lamp, the Kiln hull and lamp, `pot-field-brine`, belt-pot-2's shadow, the kite's
   shadow, the Caster, and the Peg hull.
5. **The pixel subject check:** fix its false refusal of the kite in F51 and F52.
6. **Stagings:** F40-open (no Windwall drawn), F47-post (the post 64 % hidden), F41-dustcloud (60 % against 70 %).
7. **Long-session order effects:** F24's plumb, F42's Sickle and F63's Spindle are not drawn late in the full film.
8. **D3:** the handling bench still fails 77 + 15 clauses.
9. **End to end:** first-hour.mjs keeps `endRecordFull` per leg, so hour two can take leg 3's save (`--handoff`).

## Milestone 3 exits (Dec 5 2026)

- The first-hour runner (09a7213b): after a rest in the terrace topple she walks back toward the Plumb before the search, and a "no live plumb" answer walks her back too. The chained first hour played 28/28 in 3 of 3 runs at 09a7213b (lowest hp 75, 84, 85; at most 1 frame over 33 ms per run, 0 over 50). A forced probe exercised the rest and the walk back (279 m in 52.5 s, the Plumb then toppled).
- With exit run 2 at e1433ad8 (hour two 27/27 in three chained runs, F51 and F59 frame bars, region crossings 8/8, sizes, residency, 80 kept rows, accepted frames, Tier 0 10/10), every Milestone 3 exit line passes. The M3 frames await the owner.
- Open: the Hand Net take's 50-52 ms frame (a belt-net program built on first draw); A-late-programs still lists programs linked in play; the fishing hut's look; the gourd after a probe's rest read 2; the Screed fight's fail-soft branch in some runs.
