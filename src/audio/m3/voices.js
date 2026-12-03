/**
 * THE INSTRUMENT VOICES (Milestone 3, area H, row AU1): at least six for each of the ten kinds, as data for
 * ./voicegen.js. Nothing here is code that makes sound: a voice is a length and a list of parts, and a part names one of
 * the six generators (chime, ratchet, escapement, whine, clink, rattle).
 *
 * Every kind shares a small grammar, so a player can learn it once:
 *   notice   rises (it has seen or heard something)        alarm   repeats (it is hostile)
 *   ease     falls (it has given up)                        windup  speeds up (a blow is coming: a tell)
 *   hurt     loose parts                                    down    runs down and stops
 * What changes from kind to kind is the pitch and the material: that is how they are told apart.
 *
 *   Peg      small, dry brass ticks (2.9 kHz)               Plumb    bells and a gyro (880 Hz, 612 Hz)
 *   Tiller   a seed drill's low motor and tin (240 Hz)      Gauge    slow low brass, a pump's beat (330 Hz)
 *   Sickle   pairs of scissor blades (3.6 kHz)              Spindle  one singing wheel (392 Hz) and a long staff
 *   Davit    a winch's pawl (2.5 kHz), a hook block (470 Hz)      Sonde    two airy fans and thin tiles (1040 Hz, 5.2 kHz)
 *   Screed   heavy plates on a low pump (150 Hz)            Kiln     dead ceramic knocks (620 Hz) over a low draught (90 Hz)
 *
 * Row fields (beside `sec` and `parts`): range (m it must carry), loop, tell (a warning: loaded before control), on.
 */

/** Where each kind lives: the bed its voices are heard over, and the region whose pack carries them. */
export const KIND_HOME = Object.freeze({
  peg: ['pans', 'pans'], plumb: ['pans', 'pans'], gauge: ['pans', 'pans'], sonde: ['pans', 'pans'],
  tiller: ['holds', 'holds'], sickle: ['holds', 'holds'], screed: ['ninewalls', 'holds'],
  kiln: ['malpais', 'malpais'], spindle: ['malpais', 'malpais'], davit: ['malpais', 'malpais'],
});
export const KINDS = Object.freeze(Object.keys(KIND_HOME));

const UP = [[0, 0], [0.08, 1], [0.8, 1], [1, 0]];
const SWELL = [[0, 0], [0.45, 1], [1, 0]];
const FADE = [[0, 1], [0.2, 0.8], [1, 0]];

export const VOICES = {
  /* ---------------------------------------------------------------- 1. Peg: small dry brass ticks */
  peg: {
    notice: { sec: 0.42, range: 30, on: 'its lamp turns wary', parts: [
      ['escapement', { rate: [[0, 12], [1, 22]], f: 2700, decay: 0.012, dur: 0.3 }], ['clink', { at: 0.28, f: 3500, body: 'bar', decay: 0.03 }]] },
    alarm: { sec: 0.6, range: 40, on: 'its lamp turns hostile', parts: [
      ['ratchet', { rate: 34, f: 2900, dur: 0.16 }], ['ratchet', { at: 0.2, rate: 34, f: 2900, dur: 0.16 }], ['ratchet', { at: 0.4, rate: 38, f: 3300, dur: 0.18 }]] },
    ease: { sec: 0.5, range: 25, on: 'its lamp goes back to calm', parts: [
      ['escapement', { rate: [[0, 14], [1, 5]], f: 2500, decay: 0.014, level: FADE }]] },
    windup: { sec: 0.45, range: 30, tell: true, on: 'an attack winds up', parts: [
      ['ratchet', { rate: [[0, 18], [1, 60]], f: 2300, rise: 0.4, decay: 0.008 }], ['whine', { f: [[0, 600], [1, 1500]], h: [1, 0.2], air: 0.1, g: 0.22, env: UP }]] },
    hurt: { sec: 0.4, range: 30, on: 'knocked off its feet', parts: [
      ['clink', { f: 2600, n: 4, span: 0.12, decay: 0.05 }], ['rattle', { f: 3600, density: 240, span: 0.2, g: 0.7, dens: FADE }]] },
    down: { sec: 0.9, range: 40, on: 'stopped for good', parts: [
      ['escapement', { rate: [[0, 18], [1, 2.4]], f: 2800, decay: 0.014, level: [[0, 1], [1, 0.4]] }], ['clink', { at: 0.72, f: 1900, body: 'bar', decay: 0.05, g: 0.7 }]] },
  },
  /* ---------------------------------------------------------------- 2. Plumb: bells and a gyro */
  plumb: {
    notice: { sec: 1.0, range: 40, on: 'its lamp turns wary', parts: [
      ['whine', { f: [[0, 560], [1, 700]], beat: 5, air: 0.15, dur: 0.5, g: 0.35, env: SWELL }], ['chime', { at: 0.12, f: [880, 1108.7], gap: 0.17, decay: 0.5, g: 0.8 }]] },
    alarm: { sec: 1.4, range: 80, on: 'its lamp turns hostile', parts: [
      ['chime', { f: [1318.5, 1318.5, 1318.5, 1318.5], gap: 0.2, decay: 0.4, fall: 1 }], ['ratchet', { rate: 26, f: 2100, dur: 0.8, g: 0.3 }]] },
    ease: { sec: 1.1, range: 35, on: 'its lamp goes back to calm', parts: [
      ['chime', { f: [1108.7, 880], gap: 0.2, decay: 0.6 }], ['whine', { at: 0.1, f: [[0, 660], [1, 610]], beat: 5, air: 0.1, dur: 0.8, g: 0.2, env: SWELL }]] },
    windup: { sec: 0.6, range: 40, tell: true, on: 'an attack winds up', parts: [
      ['whine', { f: [[0, 500], [1, 1250]], beat: 7, air: 0.15, g: 0.6, env: UP }], ['escapement', { rate: [[0, 10], [1, 32]], f: 1900, g: 0.6 }]] },
    hurt: { sec: 0.7, range: 40, on: 'knocked off its feet', parts: [
      ['whine', { f: [[0, 640], [0.4, 520], [1, 600]], beat: 18, trem: 0.7, tremHz: 13, air: 0.1, g: 0.6, env: FADE }], ['clink', { f: 1700, n: 3, span: 0.1, decay: 0.09 }]] },
    down: { sec: 2.0, range: 60, on: 'stopped for good', parts: [
      ['whine', { f: [[0, 612], [1, 70]], beat: 4, air: 0.2, dur: 1.7, g: 0.6, env: FADE }], ['chime', { at: 0.9, f: [880, 659.3, 440], gap: 0.26, decay: 0.7, g: 0.55 }], ['rattle', { at: 0.2, dur: 0.6, f: 2900, density: 70, g: 0.4 }]] },
  },
  /* ---------------------------------------------------------------- 3. Tiller: a seed drill's motor and tin */
  tiller: {
    notice: { sec: 0.9, range: 35, on: 'its lamp turns wary', parts: [
      ['whine', { f: [[0, 230], [1, 340]], h: [1, 0.5, 0.25], air: 0.15, g: 0.6, env: SWELL }], ['clink', { at: 0.3, f: 1150, n: 2, span: 0.16, decay: 0.08, g: 0.8 }]] },
    alarm: { sec: 1.1, range: 60, on: 'its lamp turns hostile', parts: [
      ['ratchet', { rate: 15, f: 1500, decay: 0.014 }], ['clink', { f: 900, n: 5, span: 0.9, decay: 0.12, fall: 0 }], ['whine', { f: 310, h: [1, 0.5, 0.3], trem: 0.6, tremHz: 5, g: 0.4 }]] },
    ease: { sec: 1.0, range: 30, on: 'its lamp goes back to calm', parts: [
      ['whine', { f: [[0, 330], [1, 225]], h: [1, 0.5, 0.25], air: 0.15, g: 0.6, env: SWELL }], ['escapement', { at: 0.3, rate: 7, f: 1900, g: 0.45 }]] },
    windup: { sec: 0.6, range: 40, tell: true, on: 'a close attack winds up', parts: [
      ['ratchet', { rate: [[0, 12], [1, 44]], f: 1700, decay: 0.01 }], ['whine', { f: [[0, 260], [1, 620]], h: [1, 0.4, 0.2], air: 0.1, g: 0.5, env: UP }]] },
    hurt: { sec: 0.7, range: 40, on: 'knocked off its feet', parts: [
      ['clink', { f: 800, n: 5, span: 0.22, decay: 0.12 }], ['rattle', { f: 1700, density: 260, span: 0.4, g: 0.8, dens: FADE }]] },
    down: { sec: 1.9, range: 60, on: 'stopped for good', parts: [
      ['whine', { f: [[0, 250], [1, 40]], h: [1, 0.5, 0.3], air: 0.2, g: 0.6, env: FADE }], ['escapement', { rate: [[0, 8], [1, 1.3]], f: 1800, g: 0.7 }], ['clink', { at: 1.3, f: 620, n: 3, span: 0.3, decay: 0.14, g: 0.7 }]] },
  },
  /* ---------------------------------------------------------------- 4. Gauge: slow low brass and a pump's beat */
  gauge: {
    notice: { sec: 1.4, range: 45, on: 'its lamp turns wary', parts: [
      ['chime', { f: [330, 440], gap: 0.34, body: 'bar', decay: 0.7 }], ['rattle', { at: 0.1, dur: 0.5, f: 2000, density: 40, g: 0.5 }]] },
    alarm: { sec: 1.9, range: 80, on: 'its lamp turns hostile', parts: [
      ['chime', { f: [330, 311.1, 330, 311.1], gap: 0.4, body: 'bell', decay: 0.6, fall: 1 }], ['escapement', { rate: 5, f: 1250, g: 0.45 }]] },
    ease: { sec: 1.5, range: 40, on: 'its lamp goes back to calm', parts: [
      ['chime', { f: [440, 330], gap: 0.36, body: 'bar', decay: 0.8 }], ['escapement', { at: 0.7, rate: 1.6, f: 900, g: 0.5 }]] },
    windup: { sec: 0.9, range: 45, tell: true, on: 'an attack winds up', parts: [
      ['chime', { f: [330, 440, 523.3, 659.3], gap: 0.19, body: 'bar', decay: 0.4, fall: 1, bright: 0.8 }], ['escapement', { rate: [[0, 4], [1, 13]], f: 1250, lift: 1.5, decay: 0.03, g: 0.7, level: [[0, 0.6], [1, 1]] }], ['whine', { f: [[0, 700], [1, 1400]], h: [1, 0.15], air: 0.5, g: 0.25, env: UP }]] },
    hurt: { sec: 0.9, range: 45, on: 'knocked off its feet', parts: [
      ['clink', { f: 520, n: 3, span: 0.2, decay: 0.22, body: 'bar' }], ['rattle', { f: 2100, density: 150, span: 0.5, g: 0.7, dens: FADE }]] },
    down: { sec: 2.6, range: 70, on: 'stopped for good', parts: [
      ['escapement', { rate: [[0, 4], [1, 0.8]], f: 1100, decay: 0.03 }], ['chime', { at: 0.3, f: [330, 261.6, 220, 164.8], gap: 0.5, body: 'bell', decay: 0.9, g: 0.7 }], ['whine', { f: [[0, 180], [1, 45]], h: [1, 0.5, 0.2], air: 0.3, g: 0.35, env: FADE }]] },
  },
  /* ---------------------------------------------------------------- 5. Sickle: pairs of scissor blades */
  sickle: {
    idle: { sec: 3.0, loop: true, range: 25, on: 'idle bed: the hub turning over, the blades ticking shut', parts: [
      ['whine', { f: 480, h: [1, 0.3], beat: 3, air: 0.25, g: 0.4 }], ['clink', { at: 0.2, f: 3600, n: 2, span: 0.07, decay: 0.05, spread: 0.02, g: 0.7 }], ['clink', { at: 1.75, f: 4300, n: 2, span: 0.06, decay: 0.05, spread: 0.02, g: 0.55 }]] },
    notice: { sec: 0.6, range: 35, on: 'its lamp turns wary', parts: [
      ['clink', { f: 3600, n: 2, span: 0.07, decay: 0.07, spread: 0.02 }], ['whine', { f: [[0, 600], [1, 1100]], h: [1, 0.25], air: 0.3, g: 0.45, env: SWELL }]] },
    alarm: { sec: 0.9, range: 50, on: 'its lamp turns hostile', parts: [
      ['clink', { f: 3600, n: 2, span: 0.06, decay: 0.09, spread: 0.02 }], ['clink', { at: 0.24, f: 4100, n: 2, span: 0.06, decay: 0.09, spread: 0.02 }], ['clink', { at: 0.48, f: 4600, n: 2, span: 0.06, decay: 0.12, spread: 0.02 }], ['whine', { f: 1300, h: [1, 0.3], air: 0.3, g: 0.3, env: UP }]] },
    ease: { sec: 0.8, range: 30, on: 'its lamp goes back to calm', parts: [
      ['whine', { f: [[0, 1050], [1, 490]], h: [1, 0.25], air: 0.3, g: 0.45, env: SWELL }], ['clink', { at: 0.5, f: 3300, n: 2, span: 0.1, decay: 0.05, g: 0.6 }]] },
    clearcut: { sec: 0.65, range: 40, tell: true, on: 'the Clearcut winds up: the hub spins up, blades out', parts: [
      ['whine', { f: [[0, 500], [1, 1900]], h: [1, 0.4, 0.2], beat: 6, air: 0.3, g: 0.8, env: UP }], ['ratchet', { rate: [[0, 20], [1, 70]], f: 3000, decay: 0.006, g: 0.6 }], ['clink', { f: 3900, n: 1, decay: 0.09 }]] },
    lunge: { sec: 0.5, range: 40, tell: true, on: 'the Scissor Lunge winds up: the blades cock open', parts: [
      ['ratchet', { rate: [[0, 40], [1, 80]], f: 3400, decay: 0.006, dur: 0.3 }], ['clink', { at: 0.3, f: 4300, n: 2, span: 0.05, decay: 0.12, spread: 0.02 }]] },
    hurt: { sec: 0.5, range: 40, on: 'knocked off its feet', parts: [
      ['clink', { f: 2900, n: 4, span: 0.14, decay: 0.08 }], ['rattle', { f: 4200, density: 300, span: 0.22, g: 0.7, dens: FADE }]] },
    down: { sec: 1.5, range: 50, on: 'stopped for good', parts: [
      ['whine', { f: [[0, 900], [1, 60]], h: [1, 0.3], beat: 4, air: 0.3, g: 0.6, env: FADE }], ['clink', { at: 0.5, f: 3600, n: 5, span: 0.7, decay: 0.07, spread: 0.06 }]] },
  },
  /* ---------------------------------------------------------------- 6. Spindle: one singing wheel and a long staff */
  spindle: {
    'ring-spin': { sec: 4.0, loop: true, range: 35, on: 'idle bed: the ring spinning (it deflects arrows)', parts: [
      ['whine', { f: 392, h: [1, 0.55, 0.3, 0.12], beat: 1.5, air: 0.12, g: 0.7 }], ['whine', { f: 588, h: [1, 0.2], beat: 2, air: 0, g: 0.3 }], ['escapement', { rate: 6, f: 2200, g: 0.16 }]] },
    'ring-drag': { sec: 1.5, range: 40, on: 'Brine slows the ring', parts: [
      ['whine', { f: [[0, 392], [1, 196]], h: [1, 0.55, 0.3], beat: 6, trem: 0.5, tremHz: 9, air: 0.2, g: 0.7, env: FADE }], ['rattle', { f: 3800, density: 90, g: 0.5 }]] },
    'ring-stop': { sec: 1.6, range: 45, on: 'Dust stops the ring', parts: [
      ['whine', { f: [[0, 392], [1, 60]], h: [1, 0.5, 0.3], beat: 8, air: 0.3, dur: 0.8, g: 0.8, env: FADE }], ['ratchet', { rate: [[0, 40], [1, 4]], f: 1500, dur: 0.9, level: [[0, 1], [1, 0.5]] }], ['clink', { at: 0.85, f: 700, n: 1, decay: 0.35, body: 'plate' }]] },
    'thrust-windup': { sec: 0.7, range: 40, tell: true, on: 'the staff thrust winds up', parts: [
      ['rattle', { f: 2100, density: 120, shake: 14, g: 0.8 }], ['ratchet', { rate: [[0, 14], [1, 46]], f: 1800, g: 0.8 }], ['whine', { f: [[0, 392], [1, 784]], h: [1, 0.4], air: 0.1, g: 0.5, env: UP }]] },
    thrust: { sec: 0.6, range: 45, on: 'the dash: the staff driven home', parts: [
      ['whine', { f: [[0, 1200], [1, 380]], h: [1, 0.3], air: 0.5, dur: 0.35, g: 0.6, env: FADE }], ['clink', { at: 0.12, f: 980, n: 2, span: 0.05, decay: 0.16, body: 'bar' }], ['rattle', { at: 0.15, f: 2000, density: 160, span: 0.3, g: 0.6 }]] },
    'thrust-recover': { sec: 0.8, range: 30, on: 'the staff drawn back', parts: [
      ['ratchet', { rate: 16, f: 1600, dur: 0.55, g: 0.8 }], ['rattle', { f: 2300, density: 70, g: 0.6 }], ['clink', { at: 0.6, f: 1300, body: 'bar', decay: 0.1 }]] },
    deflect: { sec: 0.6, range: 40, on: 'an arrow glances off the ring', parts: [
      ['clink', { f: 1560, body: 'bar', decay: 0.3, bright: 1 }], ['whine', { f: [[0, 420], [1, 392]], h: [1, 0.5, 0.3], beat: 11, air: 0, g: 0.5, env: FADE }]] },
    bearing: { sec: 1.0, range: 35, on: 'the hub bearing shows (the ring has stopped)', parts: [
      ['escapement', { rate: [[0, 3], [1, 3]], f: 660, decay: 0.05, lift: 0.84 }], ['clink', { f: 460, decay: 0.3, body: 'bar', g: 0.8 }]] },
    notice: { sec: 0.9, range: 40, on: 'its lamp turns wary', parts: [
      ['whine', { f: [[0, 392], [1, 523]], h: [1, 0.5, 0.3], beat: 2, air: 0.1, g: 0.7, env: SWELL }], ['rattle', { at: 0.3, f: 2200, density: 60, g: 0.6 }]] },
    alarm: { sec: 1.2, range: 60, on: 'its lamp turns hostile', parts: [
      ['whine', { f: [[0, 523], [0.3, 523], [0.34, 392], [0.64, 392], [0.68, 523], [1, 523]], h: [1, 0.5, 0.3], beat: 2, air: 0.1, g: 0.8, env: UP }], ['clink', { f: 1100, n: 3, span: 0.8, decay: 0.1, fall: 0, body: 'bar' }]] },
    ease: { sec: 1.1, range: 30, on: 'its lamp goes back to calm', parts: [
      ['whine', { f: [[0, 523], [1, 392]], h: [1, 0.5, 0.3], beat: 2, air: 0.1, g: 0.7, env: SWELL }]] },
    hurt: { sec: 0.7, range: 40, on: 'knocked off its feet', parts: [
      ['clink', { f: 1100, n: 3, span: 0.16, decay: 0.16, body: 'bar' }], ['rattle', { f: 2200, density: 260, span: 0.4, g: 0.8, dens: FADE }]] },
    down: { sec: 2.2, range: 60, on: 'stopped for good', parts: [
      ['whine', { f: [[0, 392], [1, 40]], h: [1, 0.55, 0.3], beat: 2, air: 0.2, g: 0.8, env: FADE }], ['rattle', { at: 1.1, f: 1900, density: 160, span: 0.7, g: 0.8, dens: FADE }], ['clink', { at: 1.15, f: 620, n: 3, span: 0.4, decay: 0.25, body: 'bar' }]] },
  },
  /* ---------------------------------------------------------------- 7. Davit: a winch's pawl and a hook block */
  davit: {
    idle: { sec: 4.0, loop: true, range: 25, on: 'idle bed: the winch ticking over, the hooks swaying', parts: [
      ['ratchet', { at: 0.3, dur: 0.7, rate: 8, f: 1500, g: 0.7 }], ['clink', { at: 1.7, f: 720, n: 2, span: 0.2, decay: 0.14, body: 'bar', g: 0.6 }], ['ratchet', { at: 2.5, dur: 0.6, rate: 7, f: 1450, g: 0.6 }], ['whine', { f: 210, h: [1, 0.4, 0.2], air: 0.12, g: 0.25 }]] },
    winch: { sec: 4.0, range: 45, on: 'the re-seat: four seconds of winding', parts: [
      ['ratchet', { rate: 13, f: 1500, decay: 0.012 }], ['whine', { f: [[0, 240], [0.1, 420], [0.9, 420], [1, 260]], h: [1, 0.4, 0.2], air: 0.15, g: 0.45 }], ['clink', { at: 3.7, f: 900, decay: 0.12, g: 0.9 }]] },
    'crane-swing': { sec: 1.4, range: 40, on: 'it starts a repair: the arm swings round', parts: [
      ['whine', { f: [[0, 160], [0.5, 330], [1, 180]], h: [1, 0.5, 0.3], air: 0.2, g: 0.6, env: SWELL }], ['clink', { at: 0.8, f: 700, n: 3, span: 0.4, decay: 0.18, body: 'bar' }]] },
    reseat: { sec: 0.9, range: 50, on: 'a tool is back on', parts: [
      ['clink', { f: 620, decay: 0.3, body: 'plate' }], ['ratchet', { at: 0.16, rate: [[0, 30], [1, 12]], f: 1700, dur: 0.4 }], ['clink', { at: 0.6, f: 1240, decay: 0.14 }]] },
    'plate-off': { sec: 0.9, range: 45, on: 'a spare plate shot off its rack', parts: [
      ['clink', { f: 1450, n: 4, span: 0.5, decay: 0.16, bias: 0.7 }], ['rattle', { f: 3000, density: 90, span: 0.4, g: 0.5 }]] },
    'winch-break': { sec: 1.6, range: 50, on: 'the winch drum is torn off: no more repairs', parts: [
      ['ratchet', { rate: [[0, 10], [0.5, 80], [1, 80]], f: 1500, dur: 0.8, level: [[0, 1], [1, 0.3]] }], ['whine', { f: [[0, 420], [1, 1400]], h: [1, 0.4], air: 0.3, dur: 0.8, g: 0.5, env: UP }], ['clink', { at: 0.82, f: 520, n: 4, span: 0.5, decay: 0.25, body: 'bar' }]] },
    windup: { sec: 0.6, range: 40, tell: true, on: 'a hook attack winds up', parts: [
      ['ratchet', { rate: [[0, 16], [1, 50]], f: 1500 }], ['clink', { at: 0.05, f: 720, n: 2, span: 0.3, decay: 0.14, body: 'bar', g: 0.8 }], ['whine', { f: [[0, 240], [1, 560]], h: [1, 0.4], air: 0.1, g: 0.4, env: UP }]] },
    notice: { sec: 0.8, range: 35, on: 'its lamp turns wary', parts: [
      ['ratchet', { rate: [[0, 8], [1, 22]], f: 2500, low: 0.8, dur: 0.5 }], ['clink', { at: 0.45, f: 470, body: 'plate', decay: 0.2 }]] },
    alarm: { sec: 1.2, range: 50, on: 'its lamp turns hostile', parts: [
      ['clink', { f: 470, n: 4, span: 0.9, decay: 0.16, body: 'plate', fall: 0, spread: 0.02 }], ['ratchet', { rate: 18, f: 2500, low: 0.7, g: 1 }]] },
    ease: { sec: 0.9, range: 30, on: 'its lamp goes back to calm', parts: [
      ['ratchet', { rate: [[0, 20], [1, 6]], f: 1400 }], ['clink', { at: 0.7, f: 660, body: 'bar', decay: 0.14, g: 0.7 }]] },
    hurt: { sec: 0.7, range: 40, on: 'knocked off its feet', parts: [
      ['clink', { f: 700, n: 4, span: 0.24, decay: 0.18, body: 'bar' }], ['rattle', { f: 2500, density: 200, span: 0.4, g: 0.7, dens: FADE }]] },
    down: { sec: 2.0, range: 60, on: 'stopped for good', parts: [
      ['ratchet', { rate: [[0, 40], [1, 3]], f: 1500, dur: 1.5 }], ['clink', { at: 1.1, f: 560, n: 4, span: 0.7, decay: 0.25, body: 'bar' }], ['whine', { f: [[0, 400], [1, 50]], h: [1, 0.4], air: 0.2, g: 0.4, env: FADE }]] },
  },
  /* ---------------------------------------------------------------- 8. Sonde: two airy fans and thin tiles */
  sonde: {
    fans: { sec: 4.0, loop: true, range: 40, on: 'idle bed: its two fans', parts: [
      ['whine', { f: 1040, h: [0.5, 0.2], beat: 6, air: 0.9, g: 0.5 }], ['whine', { f: 260, h: [1, 0.3], beat: 2, air: 0.3, g: 0.25 }], ['clink', { at: 1.3, f: 5200, n: 2, span: 0.4, decay: 0.05, body: 'glass', g: 0.3 }]] },
    adrift: { sec: 2.2, range: 60, on: 'cut loose: the fans race with nothing to hold them', parts: [
      ['whine', { f: [[0, 1040], [0.4, 1560], [1, 1250]], h: [0.6, 0.2], beat: 14, trem: 0.4, tremHz: 4, air: 0.8, g: 0.8, env: UP }], ['rattle', { f: 4700, density: 60, g: 0.4 }]] },
    'fans-foul': { sec: 1.6, range: 50, on: 'a net fouls the fans', parts: [
      ['ratchet', { rate: [[0, 60], [1, 5]], f: 2400, decay: 0.007 }], ['whine', { f: [[0, 1040], [1, 180]], h: [0.6, 0.2], beat: 9, trem: 0.8, tremHz: 17, air: 0.6, g: 0.6, env: FADE }]] },
    fall: { sec: 2.4, range: 60, on: 'it falls', parts: [
      ['whine', { f: [[0, 1000], [1, 240]], h: [0.6, 0.25], beat: 5, air: 1, g: 0.7, env: UP }], ['clink', { f: 5000, n: 9, span: 2.1, decay: 0.06, body: 'glass', fall: 0, g: 0.5 }]] },
    'tether-snap': { sec: 1.2, range: 60, on: 'the tether parts', parts: [
      ['clink', { f: 1900, body: 'bar', decay: 0.08, strike: 1 }], ['whine', { f: [[0, 700], [0.15, 260], [1, 180]], h: [1, 0.5, 0.3], air: 0.2, g: 0.7, env: FADE }], ['rattle', { at: 0.1, f: 2600, density: 80, span: 0.5, g: 0.5, dens: FADE }]] },
    puncture: { sec: 1.2, range: 45, on: 'the envelope is holed', parts: [
      ['clink', { f: 5200, n: 3, span: 0.06, decay: 0.07, body: 'glass' }], ['whine', { at: 0.03, f: [[0, 3200], [1, 1900]], h: [0.25], air: 1.4, g: 0.7, env: FADE }]] },
    'envelope-tear': { sec: 2.0, range: 60, on: 'the envelope gives way', parts: [
      ['rattle', { f: 5200, density: 420, span: 0.9, decay: 0.002, g: 0.9, dens: FADE }], ['whine', { f: [[0, 2600], [1, 500]], h: [0.3], air: 1.4, g: 0.8, env: FADE }], ['clink', { f: 4600, n: 8, span: 1.1, decay: 0.07, body: 'glass', g: 0.7 }]] },
    flare: { sec: 1.3, range: 60, on: 'it drops a flare', parts: [
      ['clink', { f: 1568, body: 'bar', decay: 0.1 }], ['whine', { at: 0.06, f: [[0, 900], [0.3, 2600], [1, 2100]], h: [0.5, 0.15], air: 0.9, g: 0.7, env: FADE }]] },
    notice: { sec: 1.0, range: 45, on: 'its lamp turns wary', parts: [
      ['whine', { f: [[0, 1040], [1, 1400]], h: [0.6, 0.2], beat: 6, air: 0.6, g: 0.6, env: SWELL }], ['chime', { at: 0.35, f: [1568], body: 'glass', decay: 0.4, g: 0.6 }]] },
    alarm: { sec: 1.2, range: 60, on: 'its lamp turns hostile', parts: [
      ['chime', { f: [2093, 1568, 2093, 1568], gap: 0.2, body: 'glass', decay: 0.3, fall: 1 }], ['whine', { f: 1500, h: [0.5, 0.2], beat: 9, air: 0.7, g: 0.4, env: UP }]] },
    ease: { sec: 1.1, range: 35, on: 'its lamp goes back to calm', parts: [
      ['whine', { f: [[0, 1400], [1, 1040]], h: [0.6, 0.2], beat: 6, air: 0.6, g: 0.6, env: SWELL }], ['chime', { at: 0.4, f: [1175], body: 'glass', decay: 0.5, g: 0.5 }]] },
  },
  /* ---------------------------------------------------------------- 9. Screed: heavy plates on a low pump */
  screed: {
    notice: { sec: 1.3, range: 50, on: 'its lamp turns wary', parts: [
      ['whine', { f: [[0, 130], [1, 220]], h: [1, 0.7, 0.45, 0.3], air: 0.2, g: 0.7, env: SWELL }], ['clink', { at: 0.5, f: 300, n: 2, span: 0.3, decay: 0.25, body: 'plate' }]] },
    alarm: { sec: 1.8, range: 90, on: 'its lamp turns hostile', parts: [
      ['clink', { f: 260, n: 4, span: 1.3, decay: 0.35, fall: 0, spread: 0.02, bright: 0.9 }], ['ratchet', { rate: 12, f: 1100, decay: 0.016, g: 0.7 }], ['whine', { f: 240, h: [1, 0.7, 0.4], trem: 0.5, tremHz: 3.1, g: 0.5 }]] },
    ease: { sec: 1.6, range: 45, on: 'its lamp goes back to calm', parts: [
      ['whine', { f: [[0, 230], [1, 135]], h: [1, 0.7, 0.45, 0.3], air: 0.2, g: 0.7, env: SWELL }], ['clink', { at: 1.0, f: 240, decay: 0.3, g: 0.7 }]] },
    windup: { sec: 0.9, range: 60, tell: true, on: 'a close attack winds up', parts: [
      ['clink', { f: 260, n: 5, span: 0.78, bias: 0.6, decay: 0.16, spread: 0.06, fall: -0.4, bright: 0.9, strike: 0.6 }], ['whine', { f: [[0, 95], [1, 185]], h: [1, 0.8, 0.5, 0.3], air: 0.15, trem: [[0, 0.3], [1, 0.8]], tremHz: 14, g: 0.8, env: UP }], ['rattle', { f: 700, density: 170, decay: 0.012, spread: 0.6, g: 0.5, dens: [[0, 0.15], [1, 1]] }]] },
    hurt: { sec: 1.0, range: 60, on: 'knocked off its feet', parts: [
      ['clink', { f: 300, n: 5, span: 0.35, decay: 0.28 }], ['rattle', { f: 1200, density: 240, span: 0.6, g: 0.9, dens: FADE }]] },
    down: { sec: 2.8, range: 90, on: 'stopped for good', parts: [
      ['whine', { f: [[0, 200], [1, 30]], h: [1, 0.7, 0.4, 0.3], air: 0.3, g: 0.8, env: FADE }], ['ratchet', { rate: [[0, 22], [1, 1.5]], f: 1000, decay: 0.018, dur: 2.2, g: 0.8 }], ['clink', { at: 1.9, f: 230, n: 3, span: 0.5, decay: 0.4 }]] },
  },
  /* ---------------------------------------------------------------- 10. Kiln: dead ceramic knocks over a low draught */
  kiln: {
    idle: { sec: 5.0, loop: true, range: 45, on: 'idle bed: the draught, tiles ticking as they warm', parts: [
      ['whine', { f: 92, h: [1, 0.8, 0.5, 0.3, 0.2], beat: 1.2, air: 0.9, g: 0.5 }], ['clink', { at: 0.6, f: 900, body: 'clay', decay: 0.03, g: 0.7 }], ['clink', { at: 2.1, f: 1250, n: 2, span: 0.3, body: 'clay', decay: 0.025, g: 0.6 }], ['clink', { at: 4.0, f: 780, body: 'clay', decay: 0.03, g: 0.7 }], ['rattle', { f: 1500, density: 8, decay: 0.006, g: 0.4 }]] },
    plugged: { sec: 5.0, loop: true, range: 45, on: 'plugged in: steam drawn up the hose on a slow valve', parts: [
      ['whine', { f: 138, h: [1, 0.6, 0.4, 0.2], beat: 0.8, air: 1.3, g: 0.5 }], ['escapement', { rate: 0.8, f: 480, decay: 0.05, lift: 0.8, body: 'clay', g: 0.9 }]] },
    couple: { sec: 1.8, range: 50, on: 'it squares up to a wellhead', parts: [
      ['ratchet', { rate: 9, f: 720, decay: 0.02, body: 'clay', dur: 1.2 }], ['clink', { at: 1.3, f: 620, n: 2, span: 0.2, body: 'clay', decay: 0.07 }], ['whine', { f: [[0, 90], [1, 150]], h: [1, 0.6, 0.3], air: 0.5, g: 0.5, env: SWELL }]] },
    'hose-lock': { sec: 1.0, range: 50, on: 'the hose locks on', parts: [
      ['clink', { f: 480, body: 'bar', decay: 0.18 }], ['ratchet', { at: 0.14, rate: 18, f: 1000, dur: 0.3 }], ['clink', { at: 0.5, f: 620, body: 'clay', decay: 0.08 }], ['whine', { at: 0.5, f: [[0, 400], [1, 138]], h: [1, 0.4], air: 1.2, g: 0.5, env: FADE }]] },
    'hose-free': { sec: 1.2, range: 50, on: 'the hose comes off', parts: [
      ['ratchet', { rate: [[0, 24], [1, 8]], f: 950, dur: 0.4 }], ['clink', { at: 0.38, f: 520, body: 'bar', decay: 0.16 }], ['whine', { at: 0.38, f: [[0, 900], [1, 300]], h: [0.4], air: 1.4, g: 0.6, env: FADE }]] },
    uncouple: { sec: 1.6, range: 50, on: 'it starts to unplug', parts: [
      ['escapement', { rate: [[0, 1.5], [1, 6]], f: 480, decay: 0.05, lift: 0.8, body: 'clay' }], ['whine', { f: [[0, 138], [1, 92]], h: [1, 0.7, 0.4], air: 0.7, g: 0.5, env: SWELL }]] },
    wake: { sec: 2.2, range: 70, on: 'awake and unplugged', parts: [
      ['whine', { f: [[0, 70], [0.6, 150], [1, 120]], h: [1, 0.8, 0.5, 0.3], air: 0.7, g: 0.8, env: SWELL }], ['ratchet', { at: 0.6, rate: 10, f: 480, decay: 0.03, dur: 1.2 }], ['clink', { at: 0.2, f: 700, n: 6, span: 1.4, body: 'clay', decay: 0.05, fall: 0 }]] },
    'wake-held': { sec: 1.4, range: 45, on: 'it would wake, but holds (another is awake)', parts: [
      ['whine', { f: [[0, 80], [0.5, 120], [1, 80]], h: [1, 0.7, 0.4], air: 0.6, g: 0.7, env: SWELL }], ['clink', { at: 0.8, f: 620, body: 'clay', decay: 0.06 }]] },
    'door-spring': { sec: 1.4, range: 60, on: 'Brine on the hot door: it springs open', parts: [
      ['clink', { f: 2100, n: 8, span: 0.18, body: 'clay', decay: 0.02, g: 0.8 }], ['clink', { at: 0.16, f: 430, body: 'plate', decay: 0.35 }], ['rattle', { at: 0.2, f: 1600, density: 160, span: 0.6, g: 0.7, dens: FADE }], ['whine', { at: 0.16, f: [[0, 1500], [1, 300]], h: [0.3], air: 1.4, g: 0.5, env: FADE }]] },
    'door-shut': { sec: 1.1, range: 50, on: 'the door swings shut', parts: [
      ['rattle', { f: 900, density: 60, span: 0.5, g: 0.5 }], ['clink', { at: 0.5, f: 400, body: 'plate', decay: 0.22 }], ['clink', { at: 0.6, f: 620, body: 'clay', decay: 0.06, g: 0.7 }]] },
    mortar: { sec: 1.3, range: 120, tell: true, on: 'a shell leaves the stack', parts: [
      ['clink', { f: 150, body: 'clay', decay: 0.12, strike: 1 }], ['clink', { at: 0.004, f: 310, body: 'plate', decay: 0.2, g: 0.6 }], ['whine', { f: [[0, 220], [1, 60]], h: [1, 0.5, 0.3], air: 1.3, dur: 0.8, g: 0.8, env: FADE }], ['rattle', { at: 0.1, f: 1300, density: 120, span: 0.6, g: 0.5, dens: FADE }]] },
    'mortar-hold': { sec: 0.9, range: 45, on: 'it holds its fire', parts: [
      ['ratchet', { rate: [[0, 14], [1, 5]], f: 480, decay: 0.03 }], ['clink', { at: 0.6, f: 620, body: 'clay', decay: 0.06 }]] },
    whistle: { sec: 1.8, range: 60, tell: true, on: 'a shell coming down: from the top of its arc to where it lands', parts: [
      ['whine', { f: [[0, 3700], [0.7, 2300], [1, 1300]], h: [1, 0.18, 0.06], beat: 9, air: 0.25, g: 0.9, env: [[0, 0.9], [1, 1]] }], ['whine', { f: [[0, 1850], [0.7, 1150], [1, 650]], h: [1], air: 0, g: 0.3 }]] },
    notice: { sec: 1.2, range: 45, on: 'its lamp turns wary', parts: [
      ['clink', { f: 620, n: 3, span: 0.5, body: 'clay', decay: 0.07, fall: 0 }], ['whine', { f: [[0, 90], [1, 160]], h: [1, 0.7, 0.4], air: 0.5, g: 0.6, env: SWELL }]] },
    alarm: { sec: 1.8, range: 80, on: 'its lamp turns hostile', parts: [
      ['clink', { f: 480, n: 6, span: 1.3, body: 'clay', decay: 0.1, fall: 0, spread: 0.03 }], ['ratchet', { rate: 11, f: 480, decay: 0.03, g: 0.7 }], ['whine', { f: [[0, 130], [1, 190]], h: [1, 0.7, 0.4], trem: 0.5, tremHz: 4, air: 0.4, g: 0.6 }]] },
    ease: { sec: 1.5, range: 40, on: 'its lamp goes back to calm', parts: [
      ['whine', { f: [[0, 170], [1, 92]], h: [1, 0.7, 0.4], air: 0.6, g: 0.7, env: SWELL }], ['clink', { at: 0.9, f: 560, n: 2, span: 0.3, body: 'clay', decay: 0.07 }]] },
    hurt: { sec: 1.0, range: 60, on: 'knocked off its feet', parts: [
      ['clink', { f: 560, n: 7, span: 0.4, body: 'clay', decay: 0.07 }], ['rattle', { f: 1400, density: 280, span: 0.6, g: 0.9, dens: FADE }]] },
    down: { sec: 2.8, range: 90, on: 'stopped for good', parts: [
      ['whine', { f: [[0, 140], [1, 28]], h: [1, 0.8, 0.5, 0.3], air: 0.9, g: 0.8, env: FADE }], ['clink', { at: 0.5, f: 620, n: 10, span: 1.8, body: 'clay', decay: 0.07, fall: 0.3 }], ['ratchet', { at: 0.2, rate: [[0, 12], [1, 1.5]], f: 480, decay: 0.03, dur: 2, g: 0.6 }]] },
  },
};

/** Every voice: [set id, kind, name, data], in table order. */
export const VOICE_LIST = KINDS.flatMap((kind) => Object.entries(VOICES[kind]).map(([name, v]) => [`${kind}/${name}`, kind, name, v]));
