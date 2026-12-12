/**
 * M1a weapons step 1 — the handling clips for `session.mjs --clips` (merged into its CLIP_DEFS). Every clip is on
 * SIMULATION time (`sim: true`: 60 frames a second of sim time, each also written at quarter speed from the same frames).
 * `lens`: riding her, `a` deg round her from her front (+ to her LEFT), `d` m out, `h` m up, aimed `look` m over her
 * feet; null = the game's own chase camera. `js` runs in the page with `C` (ctx), `p` (player) and `w(s)` (advance s
 * seconds of sim time, a frame captured each step). The grabbing hand faces the lens.
 */
const RESET = `const mel = C.combat.melee; mel.aimLock = 0; C.combat._holsterT = 0;`;
/** key 1 / key 2 as the player presses them (ui/quickslots.js select: the same calls the key handler makes) */
const K1 = `C.quickslots.select(1);`, K2 = `C.quickslots.select(2);`;
export const CLIPS = {
  // 1. the bow off her back and back on (the 8 s timer's stow, its calm tempo): left-rear three-quarter
  hBow: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 140, d: 2.3, h: 1.25, look: 1.0, fov: 40 },
    js: `${RESET} await w(0.3); ${K1} await w(1.3); C.combat._holsterT = 0.001; await w(1.3);` },
  // 2. the lance drawn (key 2) and put back (B): left-front three-quarter
  hLance: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 50, d: 2.6, h: 1.25, look: 1.0, fov: 40 },
    js: `${RESET} await w(0.3); ${K2} await w(1.4); mel.holsterLance(); await w(1.2);` },
  // 3. the swaps: bow out, key 2, then key 1: her left side
  hSwap: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 2.7, h: 1.2, look: 1.0, fov: 40 },
    js: `${RESET} ${K1} await w(1.0); ${K2} await w(1.4); ${K1} await w(1.6);` },
  // 4. RMB from stowed into a full draw and the loose: the existing draw lens
  hAim: { sim: true, frame: 'F16', pose: 'idle', aimLens: true, lens: { a: -50, d: 2.5, h: 1.35, look: 1.2, fov: 40 },
    js: `${RESET} await w(0.2); C.input.mouse.buttons |= 4; await w(0.6); C.input.mouse.buttons |= 1; await w(1.4); C.input.mouse.buttons &= ~1; await w(0.5); C.input.mouse.buttons &= ~4; await w(0.4);` },
  /* 4a. (M4 w18 grab, the blind judge's FIX LIST 4) the draw hand at her cheek, CLOSE: hAim's RMB + a full draw held, the lens
   *     0.8 m off her face at its height, side-on from her right (the draw hand toward the lens) and three-quarter front from
   *     her right; the anchor's 1 cm (draw-face.mjs) does not show at hAim's 2.5 m. Read at full draw: the glove outside her
   *     skin and her wrap, the string in front of the wrap */
  hDrawAnchorSide: { sim: true, frame: 'F16', pose: 'idle', aimLens: true, lens: { a: -90, d: 0.8, h: 1.58, look: 1.55, fov: 40 },
    js: `${RESET} await w(0.2); C.input.mouse.buttons |= 4; await w(0.6); C.input.mouse.buttons |= 1; await w(1.2); C.input.mouse.buttons &= ~1; await w(0.3); C.input.mouse.buttons &= ~4; await w(0.2);` },
  hDrawAnchor3q: { sim: true, frame: 'F16', pose: 'idle', aimLens: true, lens: { a: -40, d: 0.8, h: 1.6, look: 1.55, fov: 40 },
    js: `${RESET} await w(0.2); C.input.mouse.buttons |= 4; await w(0.6); C.input.mouse.buttons |= 1; await w(1.2); C.input.mouse.buttons &= ~1; await w(0.3); C.input.mouse.buttons &= ~4; await w(0.2);` },
  /* 4b. (M4 w0f, R-M4-7) RMB from stowed at the steep aim (camera pitch -1.15, the clamp): side-on from her right, the draw
   *     arm toward the lens. The bow comes round her hip to the ready, then rises to the aim; a full draw and the loose */
  hSteepAim: { sim: true, frame: 'F16', pose: 'idle', aimLens: true, aimPitch: -1.15, lens: { a: -90, d: 2.6, h: 1.2, look: 1.1, fov: 44 },
    js: `${RESET} await w(0.2); C.input.mouse.buttons |= 4; await w(0.9); C.input.mouse.buttons |= 1; await w(1.2); C.input.mouse.buttons &= ~1; await w(0.4); C.input.mouse.buttons &= ~4; await w(0.5);` },
  // 5. a click from holstered into light 1
  hClick: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 60, d: 2.8, h: 1.2, look: 1.0, fov: 42 },
    js: `${RESET} await w(0.3); C.input.mouse.buttons |= 1; await w(0.1); C.input.mouse.buttons &= ~1; await w(1.3);` },
  // 6. the hand, close (0.8 m): the grab at the bow's limb, then at the lance's haft
  hHandBow: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 150, d: 0.85, h: 1.05, look: 0.98, fov: 45 },
    js: `${RESET} await w(0.2); ${K1} await w(0.7); C.combat._holsterT = 0.001; await w(0.8);` },
  /* 6b. (M1a weapons round 3, the wave 3 ruling) the bow's reverse take at the small of her back, from behind her left
   *     (close), then the two-hand regrip in front of her hip from her front-left (close): key 1 out, the timer's stow
   *     back. The hands toward the lens in each */
  hTakeRev: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 165, d: 1.0, h: 1.05, look: 0.98, fov: 45 },
    js: `${RESET} await w(0.2); ${K1} await w(0.8); C.combat._holsterT = 0.001; await w(1.0);` },
  hRegrip: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 25, d: 1.15, h: 1.05, look: 0.98, fov: 45 },
    js: `${RESET} await w(0.2); ${K1} await w(0.8); C.combat._holsterT = 0.001; await w(1.0);` },
  hHandLance: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 115, d: 0.9, h: 0.95, look: 0.9, fov: 45 },
    js: `${RESET} await w(0.2); ${K2} await w(0.7); mel.holsterLance(); await w(0.8);` },
  // 7. all six transitions from behind her (M1a weapons fix 1, the judge: the staged game camera showed her in profile,
  //    "brief ruling 2 is not met"; a lens riding her from straight behind at the chase camera's height and distance)
  hChase: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 180, d: 3.4, h: 1.7, look: 1.15, fov: 50 },
    js: `${RESET} await w(0.3); ${K1} await w(1.0); C.combat._holsterT = 0.001; await w(0.9); ${K2} await w(1.0); mel.holsterLance(); await w(0.9); ${K1} await w(0.9); ${K2} await w(1.2); ${K1} await w(1.3);` },
  // 8. at a jog: both swaps, a sprint stow, and each held carry at a run
  hJog: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 'side', d: 3.0, h: 1.1, look: 0.95, fov: 42 },
    js: `${RESET} C.input.keys.add('KeyW'); await w(0.6); ${K1} await w(1.2); ${K2} await w(1.4); ${K1} await w(2.2); ${K2} await w(1.0); C.input.keys.add('ShiftLeft'); await w(2.0);` },
  /* 8b. (M1a weapons fix 1, the judge: "the required five seconds of each held carry at a run were not filmed") the bow
   *     held at a run for five seconds (key 1, the timer kept up), then the lance held at a run for five (key 2 held) */
  hHeld: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 'side', d: 3.0, h: 1.1, look: 0.95, fov: 42 },
    js: `${RESET} C.input.keys.add('KeyW'); await w(0.6); ${K1} for (let i = 0; i < 10; i++) { C.combat.noteCombatAction?.(); await w(0.5); } ${K2} mel.drawLance(30); await w(5.5);` },
  /* 10. (M1a weapons round 2) the interrupts, close on the hands from her left front (1.9 m): a stow asked mid-draw (the
   *     draw holds its course to the guard, then stows), the draw asked again mid-stow (it turns back at the point of
   *     the draw that holds the lance where the stow had it), then the bow asked mid-stow of the lance (key 1) */
  hIntr: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 45, d: 1.9, h: 1.2, look: 1.0, fov: 42 },
    js: `${RESET} await w(0.3); ${K2} await w(0.15); mel.holsterLance(); await w(0.9); mel.drawLance(); await w(0.9); mel.holsterLance(); await w(0.18); ${K1} await w(1.4);` },
  /* 9. a roll during each draw, once before the grip and once after: the bow (key 1, the roll at 0.08 s and at 0.30 s)
   *    and the lance (key 2, at 0.03 s and at 0.20 s); her left side */
  hRoll: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 3.4, h: 1.2, look: 0.9, fov: 46 },
    js: `${RESET} await w(0.3); ${K1} await w(0.08); p.dodge(); await w(1.4); C.combat._holsterT = 0.001; await w(1.2); ${K1} await w(0.30); p.dodge(); await w(1.4); C.combat._holsterT = 0.001; await w(1.2); ${K2} await w(0.03); p.dodge(); await w(1.4); mel.holsterLance(); await w(1.0); ${K2} await w(0.20); p.dodge(); await w(1.4); mel.holsterLance(); await w(1.0);` },
  /* 11. (M2 polish) the lance's pull, close from her front-right: the right fist takes the haft from the left in front of
   *     her left hip and carries it round her front to the guard (PULL_FRONT), twice */
  hPull: { sim: true, frame: 'F16', pose: 'idle', lens: { a: -35, d: 1.7, h: 1.15, look: 1.0, fov: 44 },
    js: `${RESET} await w(0.3); ${K2} await w(1.2); mel.holsterLance(); await w(1.1); ${K2} await w(1.2); mel.holsterLance(); await w(1.0);` },
  /* 13. (M2 fix wave 4, the new lance choreography: the haft slides through her left fist, the right takes the butt in front
   *     of her belly) close enough that the hands read: the draw (key 2) and the asked stow (B) from her front-left
   *     three-quarter at 1.7 m; the same from behind her left (the left fist's take at the keeper and the seat); the swaps
   *     from her left front at 2.0 m; the draw and the stow at a jog from her side at 2.3 m */
  hLanceNear: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 35, d: 1.7, h: 1.15, look: 1.0, fov: 44 },
    js: `${RESET} await w(0.3); ${K2} await w(1.3); mel.holsterLance(); await w(1.2);` },
  hLanceBack: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 150, d: 1.8, h: 1.2, look: 1.0, fov: 44 },
    js: `${RESET} await w(0.3); ${K2} await w(1.3); mel.holsterLance(); await w(1.2);` },
  hSwapNear: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 55, d: 2.0, h: 1.15, look: 1.0, fov: 44 },
    js: `${RESET} ${K1} await w(1.0); ${K2} await w(1.6); ${K1} await w(1.8);` },
  hJogDraw: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 'side', d: 2.3, h: 1.1, look: 0.95, fov: 42 },
    js: `${RESET} C.input.keys.add('KeyW'); await w(0.8); ${K2} await w(1.4); mel.holsterLance(); await w(1.4);` },
  /* 14. (M4 wave 0, D3) the draws crouched, from her left side at 2.3 m: key 1 (the bow off her back), the timer's stow,
   *     key 2 (the lance), B (the lance back) */
  hCrouchDraws: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 2.3, h: 0.9, look: 0.75, fov: 44 },
    js: `${RESET} p.setCrouch(true); await w(0.6); ${K1} await w(1.1); C.combat._holsterT = 0.001; await w(1.1); ${K2} await w(1.3); mel.holsterLance(); await w(1.2); p.setCrouch(false); await w(0.3);` },
  /* 15. (M4 wave 0, D3) the draws at a jog, from her side at 2.5 m: key 1 (the bow), key 2 (the swap to the lance), B */
  hJogDraws: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 'side', d: 2.5, h: 1.1, look: 0.95, fov: 42 },
    js: `${RESET} C.input.keys.add('KeyW'); await w(0.8); ${K1} await w(1.2); ${K2} await w(1.4); mel.holsterLance(); await w(1.2);` },
  /* (M4 w0e, ruling R-M4-7) the quick draw from her back at the steep down-aim (lens pitch -1.15): RMB from stowed, the
   *  draw, the loose; seen from behind her right shoulder, where an arm behind her head would show */
  hSteepAim: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 200, d: 2.4, h: 1.55, look: 1.15, fov: 44 },
    js: `${RESET} p.camPitch = -1.15; await w(0.2); C.input.mouse.buttons |= 4; await w(0.9); C.input.mouse.buttons |= 1; await w(1.1); C.input.mouse.buttons &= ~1; await w(0.4); C.input.mouse.buttons &= ~4; p.camPitch = 0; await w(0.3);` },
  /* 16. (M4 w0d, ruling R-M4-4) the dodge roll with all her kit on her back, side-on from her left at 3.4 m: a roll from a
   *     stand, then one from a jog. The roll goes over her left shoulder; the kit must stay on or over the ground */
  hRollKit: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 3.4, h: 1.0, look: 0.7, fov: 46 },
    js: `${RESET} await w(0.4); p.dodge(); await w(1.5); C.input.keys.add('KeyW'); await w(0.8); p.dodge(); await w(1.2); C.input.keys.delete('KeyW'); await w(0.6);` },
  /* 12. (M2 polish) the gaff in the loop, from her front: the hand-over (the gaff only), key 1 (the bow out), key 3 (the
   *     bow back on her back, then the gaff drawn by her right hand), key 1 (the gaff back on its hanger, then the bow),
   *     key 3 again, then the gaff stowed. Last of the clips: the kit stays granted in the page */
  hGaffBow: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 15, d: 2.5, h: 1.15, look: 0.95, fov: 42 },
    js: `${RESET} await p.hero?.grantOroKit?.({ gaff: true, windwall: false, pots: 0 }); await w(0.4); ${K1} await w(1.0); C.quickslots.select(3); await w(1.3); ${K1} await w(1.4); C.quickslots.select(3); await w(1.3); C.combat.gaff?.stow?.(); await w(1.0);` },
  /* 15. (M4 w0g) side-on, to judge by eye: a click from holstered into light 1 (the draw and the first swing), and the
   *     three lights and the heavy with the lance already in hand (the left palm should stay on the haft every frame) */
  hClickSide: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 2.8, h: 1.15, look: 1.0, fov: 42 },
    js: `${RESET} await w(0.3); C.input.mouse.buttons |= 1; await w(0.1); C.input.mouse.buttons &= ~1; await w(1.4);` },
  // (R-M4-19) the same click at a jog, from her right side (the drawing arm toward the lens)
  hClickJogSide: { sim: true, frame: 'F16', pose: 'idle', lens: { a: -90, d: 2.8, h: 1.15, look: 1.0, fov: 42 },
    js: `${RESET} C.input.keys.add('KeyW'); await w(0.8); C.input.mouse.buttons |= 1; await w(0.1); C.input.mouse.buttons &= ~1; await w(1.2); C.input.keys.delete('KeyW');` },
  /* (R-M4-19 eye round: the judge could not see the drawing hand from her left, and asked for the draw from behind, from her
   *  right at a stand, and at a sprint) a click from holstered: at a stand from her right; at a stand and at a jog from behind
   *  her right shoulder (three-quarter back); at a sprint from her right and from straight behind */
  hClickRight: { sim: true, frame: 'F16', pose: 'idle', lens: { a: -90, d: 2.8, h: 1.15, look: 1.0, fov: 42 },
    js: `${RESET} await w(0.3); C.input.mouse.buttons |= 1; await w(0.1); C.input.mouse.buttons &= ~1; await w(1.0);` },
  hClickBack: { sim: true, frame: 'F16', pose: 'idle', lens: { a: -150, d: 2.6, h: 1.4, look: 1.05, fov: 44 },
    js: `${RESET} await w(0.3); C.input.mouse.buttons |= 1; await w(0.1); C.input.mouse.buttons &= ~1; await w(1.0);` },
  hClickJogBack: { sim: true, frame: 'F16', pose: 'idle', lens: { a: -150, d: 2.8, h: 1.4, look: 1.05, fov: 44 },
    js: `${RESET} C.input.keys.add('KeyW'); await w(0.8); C.input.mouse.buttons |= 1; await w(0.1); C.input.mouse.buttons &= ~1; await w(0.9); C.input.keys.delete('KeyW');` },
  hClickSprintSide: { sim: true, frame: 'F16', pose: 'idle', lens: { a: -90, d: 3.0, h: 1.15, look: 1.0, fov: 44 },
    js: `${RESET} C.input.keys.add('KeyW'); C.input.keys.add('ShiftLeft'); await w(1.0); C.input.mouse.buttons |= 1; await w(0.1); C.input.mouse.buttons &= ~1; await w(0.9); C.input.keys.delete('ShiftLeft'); C.input.keys.delete('KeyW');` },
  hClickSprintBack: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 180, d: 3.0, h: 1.5, look: 1.05, fov: 46 },
    js: `${RESET} C.input.keys.add('KeyW'); C.input.keys.add('ShiftLeft'); await w(1.0); C.input.mouse.buttons |= 1; await w(0.1); C.input.mouse.buttons &= ~1; await w(0.9); C.input.keys.delete('ShiftLeft'); C.input.keys.delete('KeyW');` },
  hLightsSide: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 3.0, h: 1.15, look: 1.0, fov: 44 },
    js: `${RESET} mel.drawLance(30); await w(1.0); for (let i = 0; i < 3; i++) { C.input.mouse.buttons |= 1; await w(0.08); C.input.mouse.buttons &= ~1; await w(0.85); } C.input.mouse.buttons |= 1; await w(0.9); C.input.mouse.buttons &= ~1; await w(1.4);` },
  /* M4 w15 (hero-anim): the grab and the put-away from her back, close enough to read the hand on the grip, the weapon
   *  clearing her head, wrap and shoulders, and the cloth. Bow out (key 1), held, put back (the timer); lance out (key 2),
   *  held, put back (B). Side (her left) and three-quarter back (her left rear) */
  hBowGrabSide: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 1.9, h: 1.3, look: 1.15, fov: 44 },
    js: `${RESET} await w(0.2); ${K1} await w(1.0); C.combat._holsterT = 0.001; await w(1.0);` },
  hBowGrab3qb: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 135, d: 1.9, h: 1.4, look: 1.15, fov: 44 },
    js: `${RESET} await w(0.2); ${K1} await w(1.0); C.combat._holsterT = 0.001; await w(1.0);` },
  hLanceGrabSide: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 2.2, h: 1.3, look: 1.1, fov: 44 },
    js: `${RESET} await w(0.2); ${K2} await w(1.0); mel.holsterLance(); await w(1.0);` },
  hLanceGrab3qb: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 135, d: 2.2, h: 1.4, look: 1.1, fov: 44 },
    js: `${RESET} await w(0.2); ${K2} await w(1.0); mel.holsterLance(); await w(1.0);` },
  /* M4 w15 fix round (the blind judge's FIX LIST 5): the stowed bow against her head wrap as the lance comes off her back
   *  (hLanceGrabSide 0.73-1.20 s), close: from her left side at head height, and from above behind her left shoulder */
  hLanceGrabHead: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 1.1, h: 1.6, look: 1.45, fov: 40 },
    js: `${RESET} await w(0.2); ${K2} await w(1.0); mel.holsterLance(); await w(1.0);` },
  hLanceGrabTop: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 150, d: 0.8, h: 2.5, look: 1.4, fov: 44 },
    js: `${RESET} await w(0.2); ${K2} await w(1.0); mel.holsterLance(); await w(1.0);` },
  /* M4 w15 bench audit (R-M4-54): the handling bench's failing cases that no clip films as the bench runs them. Each band
   *  the audit keeps or re-derives cites a frame of these (or of the clips above).
   *  hbLanceFull: her whole body from her front-left: key 2 and 1.2 s in the guard (the bench's lanceDraw: the feet after
   *  the hand-over), B (lanceStowAsk: the head at the stow's first step), key 2 again, then the guard's own timer
   *  (lanceStowTimer) */
  hbLanceFull: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 35, d: 2.9, h: 1.1, look: 0.9, fov: 44 },
    js: `${RESET} await w(0.2); ${K2} await w(1.6); mel.holsterLance(); await w(1.0); ${K2} await w(1.2); mel._readyT = 1e-4; await w(1.2);` },
  // hbHeadStow: close on her head and shoulders from her front-left: the lance drawn, then put back (B): the head's turn
  hbHeadStow: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 30, d: 1.2, h: 1.5, look: 1.4, fov: 40 },
    js: `${RESET} await w(0.2); ${K2} await w(1.2); mel.holsterLance(); await w(0.8);` },
  // hbWalkDraws: at a walk (Alt) from her side: key 2 (lanceDrawWalk), B, then key 1 (bowUnstowWalk)
  hbWalkDraws: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 'side', d: 2.8, h: 1.1, look: 0.9, fov: 44 },
    js: `${RESET} C.input.keys.add('KeyW'); C.input.keys.add('AltLeft'); await w(0.8); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.3); C.input.keys.delete('AltLeft'); C.input.keys.delete('KeyW');` },
  // hbBowSprint: the bow held at a sprint (heldBowSprint), her right (free) arm toward the lens
  hbBowSprint: { sim: true, frame: 'F15', pose: 'idle', lens: { a: -90, d: 3.0, h: 1.15, look: 1.0, fov: 44 },
    js: `${RESET} C.input.keys.add('KeyW'); await w(0.5); ${K1} await w(1.0); C.input.keys.add('ShiftLeft'); for (let i = 0; i < 5; i++) { C.combat.noteCombatAction?.(); await w(0.4); } C.input.keys.delete('ShiftLeft'); C.input.keys.delete('KeyW');` },
  // hbKey1MidDraw: key 1 nine steps into the lance's draw (key1MidLanceDraw), from her front-left
  hbKey1MidDraw: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 35, d: 2.2, h: 1.25, look: 1.1, fov: 44 },
    js: `${RESET} await w(0.2); ${K2} await w(0.15); ${K1} await w(1.7);` },
  /* hbGaffJog: the gaff in the loop at a jog from her right (swapBowToGaffJog, swapGaffToBowJog): key 1, key 3, key 1.
   *  The kit stays granted in the page: film it last */
  hbGaffJog: { sim: true, frame: 'F15', pose: 'idle', lens: { a: -90, d: 2.6, h: 1.2, look: 1.05, fov: 44 },
    js: `${RESET} await p.hero?.grantOroKit?.({ gaff: true, windwall: false, pots: 0 }); C.input.keys.add('KeyW'); await w(0.6); ${K1} await w(1.2); C.quickslots.select(3); await w(1.3); ${K1} await w(1.4); C.input.keys.delete('KeyW');` },
  /* ---- (M4 w15 bench fix round) the blind judge's FIX LIST, a SECOND LENS on each motion the first lens judged from one
   *  side only, so the face window's numbers can be checked against the film (handling-bench lanceFaceLat / bowFaceLat /
   *  tailFaceLat) */
  // hcStowFront / hcStowTop: the bow's asked stow (key 1, then key 2: swap12's first half) from her front and from above
  // behind her: does the upper tip pass in front of her face (hSwapNear 1.30 s, a profile lens) or 0.6 m out to her left?
  hcStowFront: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 0, d: 2.4, h: 1.5, look: 1.35, fov: 44 },
    js: `${RESET} ${K1} await w(1.0); ${K2} await w(1.2);` },
  hcStowTop: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 180, d: 1.1, h: 2.75, look: 1.4, fov: 50 },
    js: `${RESET} ${K1} await w(1.0); ${K2} await w(1.2);` },
  // hcWalkDrawFront / hcWalkDrawTop: the lance drawn at a walk (lanceDrawWalk; hbWalkDraws 1.07 s) from her front and from
  // above behind her: the shaft's path past her head, and the wrap's tails
  hcWalkDrawFront: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 0, d: 2.6, h: 1.5, look: 1.3, fov: 44 },
    js: `${RESET} C.input.keys.add('KeyW'); C.input.keys.add('AltLeft'); await w(0.8); ${K2} await w(1.3); C.input.keys.delete('AltLeft'); C.input.keys.delete('KeyW');` },
  hcWalkDrawTop: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 1.1, h: 2.75, look: 1.4, fov: 50 },
    js: `${RESET} C.input.keys.add('KeyW'); C.input.keys.add('AltLeft'); await w(0.8); ${K2} await w(1.3); C.input.keys.delete('AltLeft'); C.input.keys.delete('KeyW');` },
  // hcLanceJogHead: the lance drawn and held at a jog, close on her face from her front-left (heldLanceRun's tails 0.022 m)
  hcLanceJogHead: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 35, d: 1.4, h: 1.6, look: 1.45, fov: 40 },
    js: `${RESET} C.input.keys.add('KeyW'); await w(0.6); ${K2} await w(2.6); C.input.keys.delete('KeyW');` },
  // hcCrouchBowFront: the bow drawn crouched and held (bowUnstowCrouch: the stave 0.064 m off her face's middle line)
  hcCrouchBowFront: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 0, d: 2.0, h: 0.95, look: 0.8, fov: 44 },
    js: `${RESET} p.setCrouch(true); await w(0.6); ${K1} await w(1.4); p.setCrouch(false); await w(0.2);` },
  // hcAimHip: RMB and LMB together from stowed (rmbFromStowed at the page's lens), close on her left hip and hands
  hcAimHip: { sim: true, frame: 'F16', pose: 'idle', aimLens: true, lens: { a: 45, d: 1.5, h: 1.05, look: 0.95, fov: 46 },
    js: `${RESET} await w(0.2); C.input.mouse.buttons |= 5; await w(1.6); C.input.mouse.buttons &= ~5; await w(0.4);` },
  /* M4 w20 (the owner: "weapon grab/unsheathe animations ... need to be improved a lot"): the lance and the bow taken off
   *  her back and put back while she moves, at a walk (Alt) and at a sprint (Shift), from straight behind her and from her
   *  left rear three-quarter (the side both takes start on: the left fist on the lance's haft, the left hand on the bow).
   *  Key 2 (the lance), B, then key 1 (the bow) and the timer's stow; each clip 4.9 s of sim time */
  // (M4 w20 kit fix round, the kit judge's FIX LIST 6; the kit lane's one clip in this file) THE VEIL CROUCHED, from
  // behind: row A100's own sequence on her (the Veil put on at the clip's start, so her coat's shell builds a few triangles
  // a frame and takes over at the sprint, as on a fresh page), then held crouched 3 s: the stowed lance and bow apart
  kVeilCrouchBack: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 2.3, h: 1.55, look: 1.0, fov: 46 },
    js: `${RESET} const L = C.player.hero.loadout, was = L.armorId; await L.equipArmor('pan-4'); p.hero.update?.(0); await w(0.4); mel.holsterLance(); await w(1.0); C.input.keys.add('KeyW'); await w(1.67); C.input.keys.add('ShiftLeft'); await w(1.83); C.input.keys.clear(); await w(0.5); p.setCrouch ? p.setCrouch(true) : (p.crouching = true); await w(3.0); p.setCrouch ? p.setCrouch(false) : (p.crouching = false); await w(0.4); await L.equipArmor(was || 'pan-1'); p.hero.update?.(0);` },
  // (M4 w21 kit lane, the kit lane's two clips in this file: the stowed kit against her clothes from straight behind, the
  //  weapons left on her back) the Starter at a jog 3.5 s; the Veil put on, stood 4.5 s (her coat's shell is whole some 5 s
  //  after an outfit goes on) and walked 4 s, then the Starter put back
  kStarterJogBack: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 2.8, h: 1.45, look: 1.05, fov: 46 },
    js: `${RESET} mel.holsterLance(); await w(0.6); C.input.keys.add('KeyW'); await w(3.5); C.input.keys.clear(); await w(0.6);` },
  // (M4 w23 kit lane: kStarterJogBack with the back panel against her legs read every step in the page, rung4/jog-panel-page.mjs)
  kpStarterJogBack: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 2.8, h: 1.45, look: 1.05, fov: 46 },
    js: `${RESET} const __JP = await (await import('/tools/gates/rung4/jog-panel-page.mjs')).install(C, { dump: [200, 230, 255, 258, 260, 262, 264] }); mel.holsterLance(); await w(0.6); C.input.keys.add('KeyW'); await w(3.5); C.input.keys.clear(); await w(0.6); return __JP.done();` },
  // (M4 w24 kit lane fix round, the panel judge's FIX LIST 3: kStarterJogBack's lens and slate, other ways into and out of
  //  the run, as rung4/jog-panel.mjs --variant sprint, walk, roll, crouch and stand1 read them in Node)
  kStarterSprintStopBack: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 2.8, h: 1.45, look: 1.05, fov: 46 },
    js: `${RESET} mel.holsterLance(); await w(0.6); C.input.keys.add('KeyW'); C.input.keys.add('ShiftLeft'); await w(3.5); C.input.keys.clear(); await w(0.8);` },
  kStarterWalkStopBack: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 2.8, h: 1.45, look: 1.05, fov: 46 },
    js: `${RESET} mel.holsterLance(); await w(0.6); C.input.keys.add('KeyW'); C.input.keys.add('AltLeft'); await w(3.5); C.input.keys.clear(); await w(0.8);` },
  kStarterRollJogBack: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 2.8, h: 1.45, look: 1.05, fov: 46 },
    js: `${RESET} mel.holsterLance(); await w(0.6); p.dodge(); await w(0.82); C.input.keys.add('KeyW'); await w(3.0); C.input.keys.clear(); await w(0.6);` },
  kStarterCrouchJogBack: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 2.8, h: 1.45, look: 1.05, fov: 46 },
    js: `${RESET} mel.holsterLance(); await w(0.6); p.setCrouch(true); await w(1.0); p.setCrouch(false); C.input.keys.add('KeyW'); await w(3.0); C.input.keys.clear(); await w(0.6);` },
  kStarterStand1JogBack: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 2.8, h: 1.45, look: 1.05, fov: 46 },
    js: `${RESET} mel.holsterLance(); await w(1.0); C.input.keys.add('KeyW'); await w(3.5); C.input.keys.clear(); await w(0.6);` },
  // (...and kStarterJogBack itself under three more names, so one session films it four times, as R-M4-96's rows are filmed)
  kStarterJogBack2: null, kStarterJogBack3: null, kStarterJogBack4: null,
  kVeilWalkBack: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 2.6, h: 1.5, look: 1.1, fov: 46 },
    js: `${RESET} const L = C.player.hero.loadout, was = L.armorId; await L.equipArmor('pan-4'); p.hero.update?.(0); await w(0.4); mel.holsterLance(); await w(4.5); C.input.keys.add('KeyW'); C.input.keys.add('AltLeft'); await w(4.0); C.input.keys.clear(); await w(0.6); await L.equipArmor(was || 'pan-1'); p.hero.update?.(0);` },
  gWalkBack: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 2.6, h: 1.5, look: 1.1, fov: 46 },
    js: `${RESET} C.input.keys.add('KeyW'); C.input.keys.add('AltLeft'); await w(0.5); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9);` },
  gWalk3q: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 135, d: 2.2, h: 1.45, look: 1.1, fov: 46 },
    js: `${RESET} C.input.keys.add('KeyW'); C.input.keys.add('AltLeft'); await w(0.5); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9);` },
  gSprintBack: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 3.0, h: 1.55, look: 1.1, fov: 46 },
    js: `${RESET} C.input.keys.add('KeyW'); C.input.keys.add('ShiftLeft'); await w(0.5); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9);` },
  gSprint3q: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 135, d: 2.6, h: 1.5, look: 1.1, fov: 46 },
    js: `${RESET} C.input.keys.add('KeyW'); C.input.keys.add('ShiftLeft'); await w(0.5); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9);` },
  /* M4 w21 (hero-anim, the owner: "weapon grab/unsheathe animations ... need to be improved a lot"): the same four takes
   *  (key 2, B, key 1, the timer's stow) standing, from straight behind, her left rear three-quarter and her left side; and
   *  at a walk and a sprint from her left side (the side lens rides her). With gWalk*, gSprint* above: three gaits x three
   *  lenses. Each 4.6-5.1 s of sim time */
  gStandBack: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 180, d: 2.6, h: 1.5, look: 1.1, fov: 46 },
    js: `${RESET} await w(0.4); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9);` },
  gStand3q: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 135, d: 2.2, h: 1.45, look: 1.1, fov: 46 },
    js: `${RESET} await w(0.4); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9);` },
  gStandSide: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 2.4, h: 1.35, look: 1.1, fov: 46 },
    js: `${RESET} await w(0.4); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9);` },
  gWalkSide: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 90, d: 2.6, h: 1.35, look: 1.1, fov: 46 },
    js: `${RESET} C.input.keys.add('KeyW'); C.input.keys.add('AltLeft'); await w(0.5); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9);` },
  gSprintSide: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 90, d: 3.0, h: 1.35, look: 1.1, fov: 46 },
    js: `${RESET} C.input.keys.add('KeyW'); C.input.keys.add('ShiftLeft'); await w(0.5); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9);` },
  /* M4 w23 hand lane (R-M4-90: "film every draw and stow from behind, side and three-quarter"): the same four takes at a jog
   *  (W alone) and crouched, from straight behind, her left rear three-quarter and her left side; and the bow's draw to the
   *  cheek (RMB from stowed, a full draw held, the loose) from the same three lenses */
  gJogBack: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 180, d: 2.8, h: 1.5, look: 1.1, fov: 46 },
    js: `${RESET} C.input.keys.add('KeyW'); await w(0.5); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9); C.input.keys.clear();` },
  gJog3q: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 135, d: 2.4, h: 1.45, look: 1.1, fov: 46 },
    js: `${RESET} C.input.keys.add('KeyW'); await w(0.5); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9); C.input.keys.clear();` },
  gJogSide: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 90, d: 2.7, h: 1.35, look: 1.1, fov: 46 },
    js: `${RESET} C.input.keys.add('KeyW'); await w(0.5); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9); C.input.keys.clear();` },
  gCrouchBack: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 180, d: 2.8, h: 1.25, look: 0.8, fov: 46 },
    js: `${RESET} p.setCrouch ? p.setCrouch(true) : (p.crouching = true); await w(0.6); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9); p.setCrouch ? p.setCrouch(false) : (p.crouching = false);` },
  gCrouch3q: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 135, d: 2.4, h: 1.2, look: 0.8, fov: 46 },
    js: `${RESET} p.setCrouch ? p.setCrouch(true) : (p.crouching = true); await w(0.6); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9); p.setCrouch ? p.setCrouch(false) : (p.crouching = false);` },
  gCrouchSide: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 2.7, h: 1.1, look: 0.8, fov: 46 },
    js: `${RESET} p.setCrouch ? p.setCrouch(true) : (p.crouching = true); await w(0.6); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.2); C.combat._holsterT = 0.001; await w(0.9); p.setCrouch ? p.setCrouch(false) : (p.crouching = false);` },
  aDrawBack: { sim: true, frame: 'F16', pose: 'idle', aimLens: true, lens: { a: 180, d: 2.3, h: 1.6, look: 1.35, fov: 44 },
    js: `${RESET} await w(0.2); C.input.mouse.buttons |= 4; await w(0.6); C.input.mouse.buttons |= 1; await w(1.2); C.input.mouse.buttons &= ~1; await w(0.3); C.input.mouse.buttons &= ~4; await w(0.5);` },
  aDraw3q: { sim: true, frame: 'F16', pose: 'idle', aimLens: true, lens: { a: 135, d: 2.3, h: 1.6, look: 1.35, fov: 44 },
    js: `${RESET} await w(0.2); C.input.mouse.buttons |= 4; await w(0.6); C.input.mouse.buttons |= 1; await w(1.2); C.input.mouse.buttons &= ~1; await w(0.3); C.input.mouse.buttons &= ~4; await w(0.5);` },
  aDrawSide: { sim: true, frame: 'F16', pose: 'idle', aimLens: true, lens: { a: 90, d: 2.3, h: 1.6, look: 1.35, fov: 44 },
    js: `${RESET} await w(0.2); C.input.mouse.buttons |= 4; await w(0.6); C.input.mouse.buttons |= 1; await w(1.2); C.input.mouse.buttons &= ~1; await w(0.3); C.input.mouse.buttons &= ~4; await w(0.5);` },
  /* (M4 w23 aim fix round, R-M4-90 at a DOWN aim: the same draw with the aim held at camera pitch 0.75, the lens straight
   *  behind her and over her right rear three-quarter, higher, as a player looking down at a target below sees her) */
  aDrawDownBack: { sim: true, frame: 'F16', pose: 'idle', aimLens: true, aimPitch: 0.75, lens: { a: 180, d: 2.3, h: 2.1, look: 1.3, fov: 44 },
    js: `${RESET} await w(0.2); C.input.mouse.buttons |= 4; await w(0.8); C.input.mouse.buttons |= 1; await w(1.2); C.input.mouse.buttons &= ~1; await w(0.3); C.input.mouse.buttons &= ~4; await w(0.5);` },
  aDrawDown3q: { sim: true, frame: 'F16', pose: 'idle', aimLens: true, aimPitch: 0.75, lens: { a: -135, d: 2.3, h: 2.1, look: 1.3, fov: 44 },
    js: `${RESET} await w(0.2); C.input.mouse.buttons |= 4; await w(0.8); C.input.mouse.buttons |= 1; await w(1.2); C.input.mouse.buttons &= ~1; await w(0.3); C.input.mouse.buttons &= ~4; await w(0.5);` },
};
for (const k of ['kStarterJogBack2', 'kStarterJogBack3', 'kStarterJogBack4']) CLIPS[k] = CLIPS.kStarterJogBack;
