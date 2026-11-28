/* global OfflineAudioContext, btoa -- a browser module, imported by reel.html */
/**
 * The reel's score, synthesised offline (OfflineAudioContext, 48 kHz stereo, a fixed seed), so it is
 * identical on every render: a cosy toy-shop music box, 45 s at 120 BPM in F major, F – Dm – B♭ – C,
 * a chord a bar (22 bars), resolving to F on the final hit at 44.0 and silent by 45.0.
 *
 *   music  a music-box celesta (sine + 2× / 3× partials, fast decay) on the off-beats; warm marimba plucks
 *          under the catalog and the services; a pizzicato bass, root–fifth; a brushed shaker and a light
 *          woodblock on 2 and 4 (a soft round kick on 1 and 3 when the kit is full); a low-passed saw pad
 *          only under the services, the testimonials and the end card.
 *   form   bar 1 keys + paw pops, no drums; 2–9 s the groove comes in; 9–18 s marimba and paper flicks;
 *          18–27 s the full kit with the warm pad; 27–37.4 s half-time over a soft bed; 37.4–41 s a trot
 *          groove; 41–44 s drums out, the keys and pad resolve, the final hit.
 *
 * Every sound effect sits on a picture event, and every event time comes from timeline.mjs (with the
 * site's own maths from lib/paw.js): paw pops on the title's toes and every burst, bubble plinks rising
 * in pitch, two-tone wood trots for the scroll pup, the paw trail, the parade and the footer runner,
 * heart and star chimes, an envelope rustle with a small mail chime (no "sent" sting, no fanfare that
 * claims delivery), soft instrumental "z" flutes, page-turn flicks for the FLIPs, confetti shimmer, and a
 * whoosh per transition whose gain follows the derivative of the transition's own curve, so it swells
 * exactly into the rush (the paw's 52 %, an iris's 58.3 %). A soft tick on every press, a softer one per
 * keystroke. The music ducks 4 dB for 120 ms under each effect; a small room (0.8 s); a tanh soft clip.
 *
 * renderScore() resolves to a base64 16-bit stereo WAV at 48 kHz, normalised to −14 LUFS integrated
 * (ITU-R BS.1770, measured here) under a −3 dBFS brickwall (AAC adds up to ~1.5 dB of true peak).
 */
import * as TL from "../timeline.mjs";
import { cover, whooshGain, pawSize, invertEasing, EASE_OUT } from "./paw.js";

const SR = 48000;
const LEN = TL.DURATION;
const BEAT = TL.BEAT;
const BAR = TL.BAR;
const TARGET_LUFS = -14;
const CEILING_DB = -3.0;

// F major: F – Dm – B♭ – C, a chord a bar
const N = (semitonesFromA4) => 440 * Math.pow(2, semitonesFromA4 / 12);
const CHORDS = {
  F: { root: N(-28), fifth: N(-21), box: [N(8), N(12), N(15), N(20)], arp: [N(-4), N(0), N(3), N(8), N(12)], pad: [N(-16), N(-9), N(-4), N(0)] },
  Dm: { root: N(-31), fifth: N(-24), box: [N(5), N(8), N(12), N(17)], arp: [N(-7), N(-4), N(0), N(5), N(8)], pad: [N(-19), N(-12), N(-7), N(-4)] },
  Bb: { root: N(-35), fifth: N(-28), box: [N(1), N(5), N(8), N(13)], arp: [N(-11), N(-7), N(-4), N(1), N(5)], pad: [N(-23), N(-16), N(-11), N(-7)] },
  C: { root: N(-33), fifth: N(-26), box: [N(3), N(7), N(10), N(15)], arp: [N(-9), N(-5), N(-2), N(3), N(7)], pad: [N(-21), N(-14), N(-9), N(-5)] },
};
const PROGRESSION = ["F", "Dm", "Bb", "C"];
/** The last two bars resolve: B♭ (40–42), C (42–44), then F on the final hit. */
const chordAt = (bar) => (bar === 20 ? "Bb" : bar === 21 ? "C" : bar >= 22 ? "F" : PROGRESSION[bar % 4]);

/** Every event the score places, for the sync checks (verify.mjs). */
export const CUES = { presses: [], keys: [], whooshes: [], hits: [], pops: [], plinks: [], trots: [], chimes: [], flicks: [], shimmers: [] };

export async function renderScore() {
  for (const k of Object.keys(CUES)) CUES[k] = [];
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: Math.round(SR * LEN), sampleRate: SR });
  let seed = 0x9e7a15;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  const noise = ctx.createBuffer(2, SR * 4, SR);
  for (let c = 0; c < 2; c++) {
    const d = noise.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
  }

  // ── buses ──
  const master = ctx.createGain();
  master.gain.value = 0.7;
  const soft = ctx.createWaveShaper();
  const curve = new Float32Array(4096);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(1.2 * x) / Math.tanh(1.2);
  }
  soft.curve = curve;
  soft.oversample = "4x";
  master.connect(soft).connect(ctx.destination);

  // a small room: a 0.8 s noise impulse response with an early, fast decay
  const room = ctx.createConvolver();
  const ir = ctx.createBuffer(2, Math.round(SR * 0.8), SR);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / d.length, 2) * Math.exp(-i / (SR * 0.15));
  }
  room.buffer = ir;
  const roomOut = ctx.createGain();
  roomOut.gain.value = 0.2;
  room.connect(roomOut).connect(master);

  const music = ctx.createGain(); // keys, bass, pad, plucks: ducked under every effect
  music.connect(master);
  const drums = ctx.createGain();
  drums.gain.value = 0.9;
  drums.connect(master);
  const fx = ctx.createGain();
  fx.gain.value = 0.9;
  fx.connect(master);

  const send = (node, amount) => {
    const g = ctx.createGain();
    g.gain.value = amount;
    node.connect(g).connect(room);
  };
  const noiseAt = (t, dur, dest) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.connect(dest);
    s.start(Math.max(0, t), rnd() * 3, dur);
    return s;
  };
  const biquad = (type, f, q = 0.7) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const env = (t, attack, peak, decay, hold = 0) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, Math.max(0, t));
    g.gain.linearRampToValueAtTime(peak, t + attack);
    if (hold) g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.setTargetAtTime(0, t + attack + hold, decay);
    return g;
  };
  const panner = (p) => {
    const s = ctx.createStereoPanner();
    s.pan.value = Math.max(-1, Math.min(1, p));
    return s;
  };
  const osc = (type, f, t, stop) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.start(Math.max(0, t));
    o.stop(stop);
    return o;
  };
  const sfxTimes = [];

  // ── instruments ──
  /** Music-box celesta: a sine with 2× and 3× partials that decay faster than the fundamental. */
  function celesta(t, f, v = 1, pan = 0, dest = music, len = 0.5) {
    const p = panner(pan);
    p.connect(dest);
    send(p, 0.3);
    [[1, 1, len * 0.55], [2, 0.32, len * 0.22], [3, 0.12, len * 0.12]].forEach(([ratio, gain, decay]) => {
      const o = osc("sine", f * ratio, t, t + len * 3 + 0.2);
      o.connect(env(t, 0.002, 0.07 * gain * v, decay)).connect(p);
    });
  }
  function marimba(t, f, v = 1, pan = 0) {
    const p = panner(pan);
    p.connect(music);
    send(p, 0.18);
    osc("sine", f, t, t + 0.9).connect(env(t, 0.002, 0.1 * v, 0.11)).connect(p);
    osc("sine", f * 4, t, t + 0.3).connect(env(t, 0.001, 0.025 * v, 0.02)).connect(p);
  }
  /** Pizzicato bass: a plucked triangle + sine, low-passed, a short bloom then gone. */
  function pizz(t, f, v = 1) {
    const lp = biquad("lowpass", 900, 0.7);
    const g = env(t, 0.004, 0.3 * v, 0.12);
    lp.connect(g).connect(music);
    osc("triangle", f, t, t + 0.9).connect(lp);
    const s = osc("sine", f, t, t + 0.9);
    const sg = ctx.createGain();
    sg.gain.value = 0.7;
    s.connect(sg).connect(lp);
  }
  function kick(t, v = 1) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(105, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
    o.connect(env(t, 0.004, 0.55 * v, 0.08)).connect(drums);
    o.start(t);
    o.stop(t + 0.6);
  }
  /** A brushed shaker: high-passed noise with a soft swell. */
  function shaker(t, v = 1, pan = -0.15) {
    const hp = biquad("highpass", 6000);
    noiseAt(t, 0.09, hp);
    hp.connect(env(t, 0.012, 0.055 * v, 0.025)).connect(panner(pan)).connect(drums);
  }
  /** Two-tone woodblock: a light knock (on 2 and 4) and the trot for paws. */
  function woodblock(t, v = 1, high = false, pan = 0.12, dest = drums) {
    const p = panner(pan);
    p.connect(dest);
    send(p, 0.12);
    const f = high ? 1650 : 1180;
    osc("sine", f, t, t + 0.12).connect(env(t, 0.0008, 0.16 * v, 0.016)).connect(p);
    osc("sine", f * 2.7, t, t + 0.06).connect(env(t, 0.0005, 0.05 * v, 0.006)).connect(p);
    const bp = biquad("bandpass", 2600, 1.4);
    noiseAt(t, 0.01, bp);
    bp.connect(env(t, 0.0003, 0.07 * v, 0.002)).connect(p);
  }
  function pad(t0, t1, freqs, v = 1) {
    const lp = biquad("lowpass", 700, 0.9);
    lp.frequency.setValueAtTime(480, t0);
    lp.frequency.linearRampToValueAtTime(1200, (t0 + t1) / 2);
    lp.frequency.linearRampToValueAtTime(760, t1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.026 * v, t0 + 0.8);
    g.gain.setValueAtTime(0.026 * v, Math.max(t0 + 0.8, t1 - 0.5));
    g.gain.linearRampToValueAtTime(0, t1);
    freqs.forEach((f, i) => {
      for (const detune of [-7, 6]) {
        const o = osc("sawtooth", f, t0, t1 + 0.1);
        o.detune.value = detune + i;
        o.connect(panner((detune < 0 ? -0.3 : 0.3) * (i % 2 ? 1 : 0.6))).connect(lp);
      }
    });
    lp.connect(g).connect(music);
    send(g, 0.45);
  }

  // ── sound design ──
  /** A whoosh shaped by the transition itself: gain ∝ the rate of its curve (peaking on its rush), the band follows its size, the pan its travel. */
  function whoosh(t0, dur, rush, dir = 1, v = 1, kind = "paw") {
    const n = 160;
    const gain = new Float32Array(n), freq = new Float32Array(n), pan = new Float32Array(n);
    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, whooshGain(i / (n - 1), rush));
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      gain[i] = (0.2 * v * whooshGain(u, rush)) / peak;
      const size = kind === "paw" ? Math.log(pawSize(u, 19.2) / 2) / Math.log(6528 / 2) : cover(u);
      freq[i] = 320 + 3600 * Math.max(0, Math.min(1, size));
      pan[i] = 0.6 * dir * (2 * u - 1);
    }
    const bp = biquad("bandpass", 600, 1.1);
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setValueCurveAtTime(gain, t0, dur);
    bp.frequency.setValueCurveAtTime(freq, t0, dur);
    const p = ctx.createStereoPanner();
    p.pan.setValueCurveAtTime(pan, t0, dur);
    noiseAt(t0, dur + 0.05, bp);
    bp.connect(g).connect(p).connect(fx);
    send(g, 0.25);
    CUES.whooshes.push({ start: t0, dur, rush, peak: t0 + rush * dur });
    sfxTimes.push(t0 + rush * dur);
  }
  /** Paw pop: a sine boop with a short downward bend and a click. */
  function pawPop(t, v = 1, f = 760, pan = 0) {
    const p = panner(pan);
    p.connect(fx);
    send(p, 0.18);
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.62, t + 0.07);
    o.connect(env(t, 0.002, 0.2 * v, 0.045)).connect(p);
    o.start(t);
    o.stop(t + 0.4);
    const hp = biquad("highpass", 3000);
    noiseAt(t, 0.008, hp);
    hp.connect(env(t, 0.0003, 0.05 * v, 0.002)).connect(p);
    CUES.pops.push(t);
    sfxTimes.push(t);
  }
  /** Bubble plink: a sine with an upward bend and a 120 ms decay. */
  function plink(t, f = 1200, v = 1, pan = 0) {
    const p = panner(pan);
    p.connect(fx);
    send(p, 0.3);
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.45, t + 0.03);
    o.connect(env(t, 0.002, 0.11 * v, 0.045)).connect(p);
    o.start(t);
    o.stop(t + 0.5);
    CUES.plinks.push(t);
  }
  function trot(t, v = 1, high = false, pan = 0) {
    woodblock(t, 0.55 * v, high, pan, fx);
    CUES.trots.push(t);
  }
  /** Heart chime: three inharmonic sine partials. */
  function heartChime(t, v = 1, pan = 0) {
    const p = panner(pan);
    p.connect(fx);
    send(p, 0.35);
    [[1, 1, 0.22], [1.62, 0.5, 0.12], [2.63, 0.3, 0.07]].forEach(([r, a, d]) => osc("sine", 1320 * r, t, t + 1.2).connect(env(t, 0.002, 0.06 * a * v, d)).connect(p));
    CUES.chimes.push(t);
    sfxTimes.push(t);
  }
  /** Envelope rustle: a band-passed noise swell, then a small two-note mail chime (no fanfare: nothing is sent). */
  function rustle(t, v = 1) {
    const bp = biquad("bandpass", 2400, 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.07 * v, t + 0.14);
    g.gain.linearRampToValueAtTime(0, t + 0.36);
    noiseAt(t, 0.4, bp);
    bp.connect(g).connect(panner(0.2)).connect(fx);
    celesta(t + 0.16, N(12), 0.55 * v, 0.2, fx, 0.35);
    celesta(t + 0.27, N(17), 0.5 * v, 0.25, fx, 0.45);
    sfxTimes.push(t);
  }
  /** A soft, rounded "z": a sine with a slow downward bend and a breathy attack (instrumental, never a voice). */
  function snooze(t, v = 1, f = 520) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.86, t + 0.32);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05 * v, t + 0.08);
    g.gain.linearRampToValueAtTime(0, t + 0.36);
    const p = panner(-0.2);
    o.connect(g).connect(p).connect(fx);
    send(p, 0.4);
    o.start(t);
    o.stop(t + 0.5);
  }
  /** Page-turn flick: 25 ms of high-passed noise. */
  function flick(t, v = 1, pan = 0) {
    const hp = biquad("highpass", 3400, 0.8);
    noiseAt(t, 0.03, hp);
    hp.connect(env(t, 0.001, 0.06 * v, 0.008)).connect(panner(pan)).connect(fx);
    CUES.flicks.push(t);
  }
  /** Confetti shimmer: fast tremolo bells. */
  function shimmer(t, dur = 0.9, v = 1) {
    const trem = ctx.createGain();
    trem.gain.value = 0.5;
    const lfo = osc("sine", 15, t, t + dur + 0.6);
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth).connect(trem.gain);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + 0.03);
    g.gain.setTargetAtTime(0, t + dur * 0.35, dur * 0.3);
    trem.connect(g).connect(fx);
    send(g, 0.45);
    [N(20), N(24), N(27), N(32)].forEach((f, i) => {
      const p = panner((i - 1.5) * 0.35);
      osc("sine", f, t + i * 0.025, t + dur + 0.4).connect(env(t + i * 0.025, 0.003, 0.035 * v, dur * 0.45)).connect(p).connect(trem);
    });
    CUES.shimmers.push(t);
    sfxTimes.push(t);
  }
  /** A tiny synthesised pup chirp: two quick upward sine sweeps. */
  function chirp(t, v = 1) {
    for (const [dt, f0, f1] of [[0, 900, 1600], [0.075, 1100, 1900]]) {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(f0, t + dt);
      o.frequency.exponentialRampToValueAtTime(f1, t + dt + 0.05);
      o.connect(env(t + dt, 0.003, 0.045 * v, 0.02)).connect(panner(0.05)).connect(fx);
      o.start(t + dt);
      o.stop(t + dt + 0.2);
    }
  }
  /** A soft rubbery "boing" for the field shake: a sine whose pitch wobbles and sags. */
  function boing(t, v = 1) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(330, t);
    o.frequency.exponentialRampToValueAtTime(190, t + 0.5);
    const lfo = osc("sine", 9, t, t + 0.7);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(28, t);
    depth.gain.linearRampToValueAtTime(0, t + 0.6);
    lfo.connect(depth).connect(o.frequency);
    o.connect(env(t, 0.006, 0.12 * v, 0.16)).connect(fx);
    o.start(t);
    o.stop(t + 0.9);
    sfxTimes.push(t);
  }
  /** Glass clink (the fishbowl, the bubble iris): inharmonic partials. */
  function clink(t, v = 1, pan = 0) {
    const p = panner(pan);
    p.connect(fx);
    send(p, 0.35);
    [[1, 1, 0.5], [2.76, 0.45, 0.25], [5.4, 0.22, 0.12]].forEach(([r, a, d]) => osc("sine", 2100 * r, t, t + d * 3).connect(env(t, 0.0015, 0.045 * a * v, d / 3)).connect(p));
    sfxTimes.push(t);
  }
  function splash(t, v = 1) {
    const lp = biquad("lowpass", 1800, 0.6);
    noiseAt(t, 0.35, lp);
    lp.connect(env(t, 0.008, 0.09 * v, 0.09)).connect(panner(0.1)).connect(fx);
    sfxTimes.push(t);
  }
  function ballBounce(t, v = 1) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(130, t + 0.06);
    o.connect(env(t, 0.002, 0.12 * v, 0.03)).connect(panner(0.1)).connect(fx);
    o.start(t);
    o.stop(t + 0.3);
  }
  function tick(t, v = 1, pan = 0, list = CUES.presses) {
    const p = panner(pan);
    osc("sine", 2900, t, t + 0.05).connect(env(t, 0.0006, 0.045 * v, 0.004)).connect(p);
    const hp = biquad("highpass", 5000);
    noiseAt(t, 0.012, hp);
    hp.connect(env(t, 0.0003, 0.028 * v, 0.002)).connect(p);
    p.connect(fx);
    list.push(t);
  }
  /** A warm toy hit on every cut: a round thump with a short padded noise. */
  function hit(t, v = 1, tail = 0.3) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(96, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.28);
    o.connect(env(t, 0.004, 0.55 * v, tail)).connect(drums);
    o.start(t);
    o.stop(t + tail * 6);
    const lp = biquad("lowpass", 1400, 0.7);
    noiseAt(t, 0.4, lp);
    const g = env(t, 0.002, 0.16 * v, 0.07);
    lp.connect(g).connect(fx);
    send(g, 0.5);
    CUES.hits.push(t);
    sfxTimes.push(t);
  }

  // ── the music ──
  const section = (t) => ({
    intro: t < 2,
    groove: t >= 2 && t < 9,
    catalog: t >= 9 && t < 18,
    full: t >= 18 && t < 27,
    half: t >= 27 && t < 37.4,
    trotting: t >= 37.4 && t < 41,
    end: t >= 41,
  });
  for (let bar = 0; bar < 22; bar++) {
    const t0 = bar * BAR;
    const ch = CHORDS[chordAt(bar)];
    for (let b = 0; b < 4; b++) {
      const t = t0 + b * BEAT;
      const s = section(t);
      const kit = s.groove || s.catalog || s.full || s.trotting;
      // drums: a soft kick on 1 and 3 (the full kit), the shaker in eighths, the woodblock on 2 and 4
      if (s.full && (b === 0 || b === 2)) kick(t, b === 0 ? 0.8 : 0.6);
      if ((s.groove || s.catalog || s.trotting) && b === 0) kick(t, 0.5);
      if (s.half && b === 0) kick(t, 0.55);
      if (kit && (b === 1 || b === 3)) woodblock(t, s.full ? 0.9 : 0.75, b === 3);
      if (s.half && b === 2) woodblock(t, 0.7, true);
      if (kit || s.half) for (let k = 0; k < 2; k++) shaker(t + k * (BEAT / 2) + (k ? 0.02 : 0), (k ? 0.6 : 0.9) * (s.half ? 0.7 : 1));
      if (s.full) shaker(t + BEAT * 0.25, 0.4, 0.2), shaker(t + BEAT * 0.75 + 0.015, 0.35, 0.2);
      if (s.trotting) woodblock(t + BEAT * 0.75, 0.4, false, -0.2);
      // the pizzicato bass, root–fifth
      if (kit) pizz(t, b % 2 ? ch.fifth : ch.root, 0.9);
      if (s.half && (b === 0 || b === 2)) pizz(t, b ? ch.fifth : ch.root, 0.8);
      // the music box on the off-beats
      if (!s.end) celesta(t + BEAT / 2, ch.box[[0, 1, 2, 1][b]], s.intro ? 0.9 : s.half ? 0.7 : 0.8, (b % 2 ? 0.25 : -0.25));
    }
    // marimba plucks under the catalog and the services
    const s0 = section(t0);
    if (s0.catalog || (t0 >= 18 && t0 < 22)) {
      for (let k = 0; k < 8; k++) marimba(t0 + k * (BAR / 8), ch.arp[[0, 2, 4, 2, 1, 3, 4, 3][k]], k % 4 === 0 ? 0.7 : 0.5, k % 2 ? 0.25 : -0.25);
    }
  }
  // the intro bar: keys only
  [0, 0.25, 0.5, 0.75].forEach((dt, i) => celesta(0.04 + dt, CHORDS.F.box[i], 0.7, -0.2 + i * 0.13));
  // the pad: under the services, the testimonials and the end card only
  pad(18.0, 22.0, CHORDS.Bb.pad, 1);
  pad(26.0, 30.0, CHORDS.F.pad, 0.9);
  pad(41.0, 44.9, CHORDS.Bb.pad, 1.1);
  // the end: drums out, keys and pad resolve to F, the final hit
  [41.0, 41.5, 42.0, 42.5, 43.0, 43.5].forEach((t, i) => celesta(t, (i < 2 ? CHORDS.Bb : CHORDS.C).box[i % 4], 0.7, (i % 2 ? 0.2 : -0.2)));
  pizz(42.0, CHORDS.C.root, 0.8);
  CHORDS.F.box.forEach((f, i) => celesta(TL.T.finalHit + i * 0.04, f, 1.0, (i - 1.5) * 0.25, music, 1.2));
  pizz(TL.T.finalHit, CHORDS.F.root, 1);

  // ── picture events ──
  // a soft tick on every press (the press goes down PRESS_S before the release the timeline holds)
  for (const list of Object.values(TL.CLICKS)) for (const up of list) {
    tick(up - TL.PRESS_S, 0.9, 0);
    sfxTimes.push(up - TL.PRESS_S);
  }
  // a softer tick per keystroke (Enter on a form, firmer)
  for (const list of Object.values(TL.KEYS)) for (const k of list) tick(k.at, k.submit ? 0.9 : k.key ? 0.4 : 0.28, -0.15, CUES.keys);

  // TITLE: a soft hit, the pad then a pop per toe, a knock per word, the pup's boop
  hit(0.0, 0.45, 0.25);
  pawPop(TL.T.titlePaw + 0.06, 0.9, 640, 0.3);
  TL.T.titleToes.forEach((t, i) => pawPop(t + 0.04, 0.8, 820 + i * 90, 0.3));
  TL.T.titleWords.forEach((t) => woodblock(t, 0.6, false, -0.3, fx));
  tick(TL.T.titleRule, 0.5, -0.3, []);
  pawPop(TL.T.titleBlink, 0.9, 1250, 0.2);

  // the cuts: a whoosh per drawn transition and per filmed paw view transition, a hit on every rush
  for (const c of TL.CUTS) {
    const rush = c.kind === "paw" || c.kind === "parade" ? TL.PAW_RUSH : TL.IRIS_RUSH;
    if (c.kind !== "deal") whoosh(c.at, c.dur, rush, c.dir ?? 1, c.id === "T10" ? 0.5 : c.kind === "paw" ? 1 : 0.75, c.kind === "paw" ? "paw" : "cover");
    hit(TL.rushOf(c), c.id === "T1" || c.id === "T3" || c.id === "T9" ? 1 : c.id === "T10" ? 0.45 : 0.65);
  }
  for (const w of TL.APP_PAWS) {
    whoosh(w.at, w.dur, TL.PAW_RUSH, 1, 0.9, "paw");
    hit(w.beat, 0.65);
  }

  // H: the paw trail as the cursor comes in, the hops (a pop cluster and a chirp each), the egg's shimmer, the marquee
  {
    const [c0, c1] = TL.T.heroCursorIn;
    for (let i = 0; i < 6; i++) trot(c0 + 0.06 + ((c1 - c0 - 0.1) * i) / 5, 0.45, i % 2 === 1, 0.5 - i * 0.1);
    TL.CLICKS.H.forEach((up, i) => {
      if (i < 4) {
        pawPop(up + 0.01, 0.75, 700 + i * 40, 0);
        pawPop(up + 0.09, 0.45, 980 + i * 40, 0.2);
        chirp(up + 0.12, 0.9);
      } else {
        pawPop(up + 0.01, 1, 620, 0);
        shimmer(up + 0.02, 1.3, 1.1);
      }
    });
    const [s0, s1] = TL.T.heroScroll;
    whoosh(s0, s1 - s0 + 0.22, 0.5, -1, 0.35, "cover");
  }
  // T2: bubble plinks rising in pitch (the drawn bubbles pop off the iris's edge), a clink on the rush
  {
    const c = TL.CUTS.find((x) => x.kind === "bubbles");
    for (let i = 0; i < 7; i++) plink(c.at + c.dur * (0.04 + i * 0.07) + 0.03, 900 * Math.pow(2, (i * 2) / 12), 0.8, -0.4 + i * 0.13);
    clink(TL.rushOf(c), 0.9, 0);
  }
  // P: a page-turn flick per FLIP, the heart pop and chime, the badge bump, a flick per keystroke, the snooze "z", the reset
  {
    const T = TL.T;
    for (const t of [T.cats, T.favourites, T.all, T.reset]) flick(t + TL.PRESS_S + 0.02, 0.9, 0.1);
    pawPop(T.siameseHeart + TL.PRESS_S + 0.005, 0.9, 1100, 0.1);
    heartChime(T.siameseHeart + TL.PRESS_S + 0.04, 0.9, 0.1);
    pawPop(T.siameseHeart + TL.PRESS_S + 0.17, 0.4, 1500, 0.5);
    for (const k of TL.KEYS.P) if (k.text) flick(k.at + 0.012, 0.45, 0);
    snooze(T.zzz + 0.05, 1, 560);
    snooze(T.zzz + 0.45, 0.7, 500);
    pawPop(T.reset + TL.PRESS_S + 0.01, 0.6, 880, 0);
  }
  // T3: a flick per shape in and out
  {
    const c = TL.CUTS.find((x) => x.kind === "deal");
    for (let i = 0; i < 14; i++) {
      const along = 0.12 + ((i * 0.618034) % 1) * 0.76;
      const xin = [-0.2, along, 1.2, along][i % 4], xout = [1.2, 1 - along, -0.2, 1 - along][i % 4];
      flick(c.at + i * 0.04, 0.7, (xin - 0.5) * 1.6);
      flick(c.cover + i * 0.03, 0.5, (xout - 0.5) * 1.6);
    }
  }
  // SAT — services: a paw step as each service lands, water plinks as the bath bubbles drift, a soft splash at the aquarium
  {
    for (const t of [19.2, 20.2, 21.3]) trot(t, 0.6, false, 0.2);
    for (let i = 0; i < 4; i++) plink(19.32 + i * 0.12, 1400 + i * 120, 0.45, 0.3);
    splash(21.34, 0.6);
    plink(21.4, 1700, 0.4, 0.3);
    // about: page-turn flicks as it scrolls, the bunny's boop
    for (const t of [22.9, 24.2, 24.85]) flick(t, 0.6, 0);
    pawPop(TL.T.aboutPeek, 0.7, 1200, 0.4);
    // testimonials: one star chime per star (the site's 140 ms stagger after a 250 ms delay), the buddy's hearts
    for (let i = 0; i < 5; i++) celesta(TL.T.starsLit + 0.25 + i * 0.14, [N(15), N(17), N(20), N(22), N(24)][i], 0.75, -0.3 + i * 0.15, fx, 0.45);
    for (let i = 0; i < 4; i++) heartChime(TL.T.testimonialsNav + 0.83 + i * 1.1, 0.45, 0.35);
  }
  // T6: the fish's splash and drops
  {
    const c = TL.CUTS.find((x) => x.kind === "bowl");
    plink(c.at + c.dur * 0.15, 1000, 0.7, -0.2);
    splash(c.at + c.dur * 0.78, 0.8);
    for (let i = 0; i < 3; i++) plink(c.at + c.dur * 0.8 + i * 0.05, 1500 + i * 220, 0.6, 0.2 + i * 0.1);
    clink(TL.rushOf(c), 0.8, 0);
  }
  // C: the shake's boing, the envelope rustle and its small mail chime, the confetti's shimmer
  {
    boing(TL.T.contactSubmitEmpty + 0.02, 1);
    rustle(TL.T.contactSubmit + 0.02, 1);
    shimmer(TL.T.contactSubmit + 0.04, 1.2, 0.9);
  }
  // T8: a trot per parade print
  {
    const c = TL.CUTS.find((x) => x.kind === "parade");
    for (let i = 0; i < 7; i++) trot(c.at + c.dur * (0.02 + i * 0.062) + 0.03, 0.85, i % 2 === 1, -0.6 + i * 0.2);
  }
  // F: the runner's trot (its bob, 300 ms), the ball's bounces, the sleeper's z's, the tap's hearts, the ball launch
  {
    const { inView, start } = TL.T.footerClock;
    const reelOf = (v) => TL.SEGMENTS.F.from + (v - start);
    for (let v = inView + 0.3; reelOf(v) < 40.6; v += 0.3) if (reelOf(v) > 37.5) trot(reelOf(v), 0.32, Math.round((v - inView) / 0.3) % 2 === 0, 0.1);
    for (let v = inView + 0.52; reelOf(v) < 40.6; v += 1.04) if (reelOf(v) > 37.3) ballBounce(reelOf(v), 0.8);
    for (const d of [0, 0.6, 1.2]) for (let v = inView + d + 0.78; reelOf(v) < 40.6; v += 2.6) if (reelOf(v) > 37.3) snooze(reelOf(v), 0.55, 600 - d * 60);
    const tap = TL.CLICKS.F[0];
    for (let i = 0; i < 3; i++) pawPop(tap + 0.01 + i * 0.05, 0.6, 900 + i * 160, 0.2);
    heartChime(tap + 0.06, 0.6, 0.2);
    const launch = TL.CLICKS.F[1];
    pawPop(launch + 0.01, 0.7, 520, 0.5);
    whoosh(launch + 0.05, 0.58, 0.5, -1, 0.45, "cover");
  }
  // E: the end card's lockup ticks, the confetti's shimmer, the final hit
  {
    woodblock(TL.T.endKicker, 0.5, false, -0.3, fx);
    woodblock(TL.T.endUrl, 0.5, true, -0.3, fx);
    pawPop(TL.T.endConfetti + 0.01, 0.8, 700, 0);
    shimmer(TL.T.endConfetti + 0.02, 1.3, 1.0);
    hit(TL.T.finalHit, 1.1, 0.5);
  }

  // ── the mix: the music bus dips 4 dB for 120 ms under each effect ──
  const dips = [...new Set(sfxTimes.map((t) => Math.round(t * 1000) / 1000))].sort((a, b) => a - b);
  music.gain.setValueAtTime(1, 0);
  for (const t of dips) {
    music.gain.setValueAtTime(1, Math.max(0, t - 0.003));
    music.gain.linearRampToValueAtTime(0.63, t + 0.01);
    music.gain.setTargetAtTime(1, t + 0.01, 0.12 / 2.5);
  }
  // silence by 45.0: the tail fades over the last 0.6 s, so the file loops clean
  master.gain.setValueAtTime(0.7, LEN - 0.75);
  master.gain.linearRampToValueAtTime(0, LEN - 0.05);

  const buf = await ctx.startRendering();
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  const stats = normalise(L, R);
  window.__score = { cues: CUES, ...stats };
  return toWav(L, R);
}

const prog = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

// ── loudness: ITU-R BS.1770-4 integrated loudness (K-weighting, 400 ms blocks, gating) ──
function iir(x, b0, b1, b2, a1, a2) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    y[i] = v;
  }
  return y;
}
function kWeight(x) {
  const s = iir(x, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585);
  return iir(s, 1.0, -2.0, 1.0, -1.99004745483398, 0.99007225036621);
}
export function integratedLoudness(L, R) {
  const kl = kWeight(L), kr = kWeight(R);
  const block = Math.round(0.4 * SR), hop = Math.round(0.1 * SR);
  const powers = [];
  for (let s = 0; s + block <= kl.length; s += hop) {
    let sum = 0;
    for (let i = s; i < s + block; i++) sum += kl[i] * kl[i] + kr[i] * kr[i];
    powers.push(sum / block);
  }
  const lufs = (p) => -0.691 + 10 * Math.log10(p);
  const abs = [];
  for (const p of powers) if (lufs(p) > -70) abs.push(p);
  const mean = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const rel = lufs(mean(abs)) - 10;
  const gated = [];
  for (const p of abs) if (lufs(p) > rel) gated.push(p);
  return lufs(mean(gated));
}
/** −14 LUFS under a −3 dBFS brickwall (2 ms look-ahead, 60 ms release), measured and applied in place. */
function normalise(L, R) {
  let gain = 1;
  let lufs = integratedLoudness(L, R);
  const ceiling = Math.pow(10, CEILING_DB / 20);
  for (let pass = 0; pass < 5; pass++) {
    const g = Math.pow(10, (TARGET_LUFS - lufs) / 20);
    gain *= g;
    for (let i = 0; i < L.length; i++) {
      L[i] *= g;
      R[i] *= g;
    }
    limit(L, R, ceiling);
    lufs = integratedLoudness(L, R);
    if (Math.abs(lufs - TARGET_LUFS) < 0.05) break;
  }
  let peak = 0;
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  return { lufs: Math.round(lufs * 100) / 100, samplePeakDb: Math.round(20 * Math.log10(peak) * 100) / 100, gainDb: Math.round(20 * Math.log10(gain) * 100) / 100 };
}
function limit(L, R, ceiling) {
  const n = L.length;
  const look = Math.round(0.002 * SR), release = Math.exp(-1 / (0.06 * SR));
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    need[i] = p > ceiling ? ceiling / p : 1;
  }
  const g1 = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let m = need[i];
    for (let k = 1; k <= look && i + k < n; k++) if (need[i + k] < m) m = need[i + k];
    g1[i] = m;
  }
  let sum = 0;
  let level = 1;
  for (let i = 0; i < n; i++) {
    sum += g1[i];
    if (i >= look) sum -= g1[i - look];
    const g2 = sum / Math.min(i + 1, look);
    level = Math.min(g2, 1 - (1 - level) * release);
    L[i] *= level;
    R[i] *= level;
  }
}
function toWav(L, R) {
  const frames = L.length, bytes = 44 + frames * 4;
  const dv = new DataView(new ArrayBuffer(bytes));
  const str = (o, s) => [...s].forEach((ch, i) => dv.setUint8(o + i, ch.charCodeAt(0)));
  str(0, "RIFF");
  dv.setUint32(4, bytes - 8, true);
  str(8, "WAVE");
  str(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 2, true);
  dv.setUint32(24, SR, true);
  dv.setUint32(28, SR * 4, true);
  dv.setUint16(32, 4, true);
  dv.setUint16(34, 16, true);
  str(36, "data");
  dv.setUint32(40, frames * 4, true);
  for (let i = 0, o = 44; i < frames; i++, o += 4) {
    dv.setInt16(o, Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), true);
    dv.setInt16(o + 2, Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), true);
  }
  const u8 = new Uint8Array(dv.buffer);
  let bin = "";
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(bin);
}
