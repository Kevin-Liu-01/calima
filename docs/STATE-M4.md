# CALIMA Milestone 4 state

Milestone 4 works on branch `r5/m4`, started from main at 3b5bb20d (all of Milestone 3). Newest entries first.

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
