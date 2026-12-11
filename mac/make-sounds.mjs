// Dynadoro sound design. Synthesises every cue offline, then encodes to AAC (.m4a) with macOS afconvert.
//
// Each pack has four cues, written as a small musical gesture in D major pentatonic:
//   focus  — moving INTO focus: falls and settles, low and grounding
//   break  — coming OUT of focus: rises and opens, airy
//   done   — the whole thing is finished: a short resolving phrase
//   warn   — one minute left: barely there, so it never breaks concentration
//   win    — a step checked off while it ran: small and bright, a little lift (confetti-sized moments get `done`)
// Plus three seamless ambience loops for focus blocks (brown noise, rain, waves).
//
// Usage: node mac/make-sounds.mjs [outDir]
import { writeFileSync, mkdirSync, rmSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const OUT = process.argv[2] || 'web/sounds';
const TMP = mkdtempSync(join(tmpdir(), 'dynadoro-snd-'));
mkdirSync(OUT, { recursive: true });

const SR = 44100;
let seed = 0x2f6b9a1;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const buf = (sec, sr = SR) => new Float32Array(Math.ceil(sec * sr));
const TAU = Math.PI * 2;

// ───────────── Voices ─────────────
// Additive strike: each partial = [ratio, amplitude, decay multiplier]
function strike(b, t0, f, { amp = 1, decay = 3, partials = [[1, 1, 1]], attack = 0.004, beat = 0 } = {}) {
  const s0 = Math.floor(t0 * SR);
  for (const [ratio, a, dm] of partials) {
    const fr = f * ratio, d = decay * dm, len = Math.min(b.length - s0, Math.ceil(d * 7 * SR));
    const ph = rnd() * TAU;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const env = Math.min(1, t / attack) * Math.exp(-t / d);
      let v = Math.sin(TAU * fr * t + ph);
      if (beat) v = 0.5 * (v + Math.sin(TAU * (fr + beat * ratio) * t + ph * 1.3));
      b[s0 + i] += amp * a * env * v;
    }
  }
}
const BOWL = [[1, 1, 1], [2.76, 0.42, 0.55], [5.4, 0.18, 0.3], [8.93, 0.07, 0.17]];
const KALIMBA = [[1, 1, 1], [2, 0.06, 0.5], [5.93, 0.2, 0.12], [11.3, 0.05, 0.05]];

const bowl = (b, t, n, amp = 1, decay = 3.6) => strike(b, t, midi(n), { amp, decay, partials: BOWL, attack: 0.012, beat: 0.75 });
function kalimba(b, t, n, amp = 1) {
  strike(b, t, midi(n), { amp, decay: 1.15, partials: KALIMBA, attack: 0.0015 });
  // tiny tine "thunk" so it reads as plucked
  const s0 = Math.floor(t * SR); let lp = 0;
  for (let i = 0; i < SR * 0.012 && s0 + i < b.length; i++) { lp += 0.25 * ((rnd() * 2 - 1) - lp); b[s0 + i] += amp * 0.18 * lp * Math.exp(-i / (SR * 0.003)); }
}
// FM bell with an inharmonic ratio: glassy, clear, short
function glass(b, t0, n, amp = 1, decay = 2.3) {
  const f = midi(n), s0 = Math.floor(t0 * SR), len = Math.min(b.length - s0, Math.ceil(decay * 7 * SR));
  for (let i = 0; i < len; i++) {
    const t = i / SR, env = Math.min(1, t / 0.0025) * Math.exp(-t / decay);
    const I = 2.1 * Math.exp(-t / (decay * 0.3));
    const v = Math.sin(TAU * f * t + I * Math.sin(TAU * f * 1.4 * t)) + 0.22 * Math.sin(TAU * f * 2 * t) * Math.exp(-t / (decay * 0.45));
    b[s0 + i] += amp * env * v;
  }
}
// Soft pad: detuned sines with a raised-cosine swell
function pad(b, t0, notes, { amp = 1, attack = 0.9, hold = 0.5, release = 2, bright = 0 } = {}) {
  const s0 = Math.floor(t0 * SR), total = attack + hold + release * 5, len = Math.min(b.length - s0, Math.ceil(total * SR));
  const voices = notes.map((n) => ({ f: midi(n), ph: [rnd() * TAU, rnd() * TAU, rnd() * TAU] }));
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = t < attack ? 0.5 - 0.5 * Math.cos(Math.PI * t / attack) : t < attack + hold ? 1 : Math.exp(-(t - attack - hold) / release);
    let v = 0;
    for (const { f, ph } of voices) {
      v += Math.sin(TAU * f * 0.9985 * t + ph[0]) + Math.sin(TAU * f * 1.0015 * t + ph[1]) + 0.6 * Math.sin(TAU * f * t + ph[2]);
      if (bright) v += bright * Math.sin(TAU * f * 2 * t + ph[1]) * (0.6 + 0.4 * Math.sin(TAU * 0.7 * t));
    }
    b[s0 + i] += amp * env * v / (notes.length * 2.6);
  }
}

// ───────────── Space ─────────────
// Small Schroeder/Freeverb-style room so every cue sits in the same soft space.
function reverb(x, { mix = 0.28, room = 0.86, damp = 0.35 } = {}) {
  const combs = [1557, 1617, 1491, 1422, 1277, 1356].map((d) => ({ b: new Float32Array(d), i: 0, f: 0 }));
  const aps = [556, 441, 341, 225].map((d) => ({ b: new Float32Array(d), i: 0 }));
  const wet = new Float32Array(x.length);
  for (let n = 0; n < x.length; n++) {
    let s = 0;
    for (const c of combs) { const o = c.b[c.i]; c.f = o * (1 - damp) + c.f * damp; c.b[c.i] = x[n] + c.f * room; c.i = (c.i + 1) % c.b.length; s += o; }
    for (const a of aps) { const o = a.b[a.i]; const y = -s + o; a.b[a.i] = s + o * 0.5; a.i = (a.i + 1) % a.b.length; s = y; }
    wet[n] = s;
  }
  const k = peak(x) / (peak(wet) || 1);
  for (let n = 0; n < x.length; n++) x[n] += mix * k * wet[n];
  return x;
}
const peak = (x) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); return p; };
function finish(x, target, sr = SR) {
  const k = target / (peak(x) || 1), fade = Math.floor(sr * 0.25);
  for (let i = 0; i < x.length; i++) x[i] *= k * (i > x.length - fade ? (x.length - i) / fade : 1);
  return x;
}

// ───────────── Output ─────────────
function write(name, x, sr = SR) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  const wav = join(TMP, name + '.wav');
  writeFileSync(wav, b);
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', String(sr >= 44100 ? 128000 : 64000), wav, join(OUT, name + '.m4a')]);
}
function cue(name, sec, draw, target = 0.72) {
  const x = buf(sec); draw(x); reverb(x); write(name, finish(x, target));
}

// Note names (MIDI)
const D3 = 50, A3 = 57, B3 = 59, D4 = 62, E4 = 64, Fs4 = 66, G3 = 55, A4 = 69, B4 = 71, D5 = 74, E5 = 76, Fs5 = 78, Gs5 = 80, A5 = 81, B5 = 83, E6 = 88, D6 = 86, Gs4 = 68;

// ── Singing bowl: grounding, meditative
cue('bowl-focus', 8, (x) => { bowl(x, 0, D3, 1, 4.2); bowl(x, 0.02, A3, 0.22, 3); });
cue('bowl-break', 7, (x) => { bowl(x, 0, A3, 0.8); bowl(x, 0.5, D4, 1, 3.2); });
cue('bowl-done', 8, (x) => { bowl(x, 0, D4, 0.9); bowl(x, 0.38, Fs4, 0.8); bowl(x, 0.76, A4, 0.8); bowl(x, 1.2, D5, 0.9, 4); });
cue('bowl-warn', 4, (x) => { bowl(x, 0, D5, 1, 1.6); }, 0.3);

// ── Kalimba: warm, playful, small
cue('kalimba-focus', 4, (x) => { kalimba(x, 0, A4); kalimba(x, 0.22, Fs4, 0.9); kalimba(x, 0.46, D4, 1); });
cue('kalimba-break', 4, (x) => { kalimba(x, 0, D4, 0.85); kalimba(x, 0.15, Fs4, 0.85); kalimba(x, 0.3, A4, 0.9); kalimba(x, 0.48, D5, 1); });
cue('kalimba-done', 5, (x) => { [D4, Fs4, A4, B4, D5, Fs5].forEach((n, i) => kalimba(x, i * 0.11, n, 0.8)); kalimba(x, 0.95, D5, 0.9); kalimba(x, 0.95, A5, 0.7); });
cue('kalimba-warn', 2.5, (x) => { kalimba(x, 0, A5, 1); }, 0.3);

// ── Glass: crisp, bright, clear
cue('glass-focus', 4.5, (x) => { glass(x, 0, E5, 0.9); glass(x, 0.42, B4, 1, 2.6); });
cue('glass-break', 4.5, (x) => { glass(x, 0, B4, 0.8); glass(x, 0.24, E5, 0.85); glass(x, 0.48, Gs5, 0.9); });
cue('glass-done', 5.5, (x) => { [E5, Gs5, B5, E6].forEach((n, i) => glass(x, i * 0.17, n, 0.85)); glass(x, 0.9, Gs4, 0.5, 3); glass(x, 0.9, B4, 0.5, 3); });
cue('glass-warn', 3, (x) => { glass(x, 0, E6, 1, 1.3); }, 0.26);

// ── Tide: no attack at all. A breath in, a breath out.
cue('tide-focus', 7, (x) => { pad(x, 0, [D3, A3, E4, Fs4], { attack: 1.3, hold: 0.3, release: 1.4 }); });
cue('tide-break', 6.5, (x) => { pad(x, 0, [D4, Fs4, A4, E5], { attack: 0.6, hold: 0.5, release: 1.6, bright: 0.35 }); glass(x, 0.45, D6, 0.12, 2); });
cue('tide-done', 8, (x) => { pad(x, 0, [G3, D4, B4], { attack: 0.5, hold: 0.6, release: 0.6, bright: 0.2 }); pad(x, 1.3, [D4, A4, Fs5], { attack: 0.5, hold: 0.8, release: 1.8, bright: 0.3 }); });
cue('tide-warn', 3, (x) => { pad(x, 0, [A5], { attack: 0.35, hold: 0.05, release: 0.5 }); }, 0.22);

// ───────────── Ambience loops (seamless) ─────────────
const ASR = 22050, LOOP = 24, XF = 2;
function loop(name, gen) {
  const L = LOOP * ASR, F = XF * ASR, x = gen(L + F);
  const y = new Float32Array(L);
  for (let i = 0; i < L; i++) y[i] = i < F ? x[i] * Math.sqrt(i / F) + x[L + i] * Math.sqrt(1 - i / F) : x[i];
  const k = 0.5 / (peak(y) || 1);
  for (let i = 0; i < L; i++) y[i] *= k;
  write(name, y, ASR);
}
function pinkGen() { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; return () => { const w = rnd() * 2 - 1; b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; const o = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926; return o * 0.11; }; }
function brownGen() { let b = 0; return () => { b = (b + 0.02 * (rnd() * 2 - 1)) / 1.02; return b * 3.5; }; }

loop('amb-brown', (n) => { const g = brownGen(), x = new Float32Array(n); let lp = 0; for (let i = 0; i < n; i++) { lp += 0.35 * (g() - lp); x[i] = lp; } return x; });

loop('amb-rain', (n) => {
  const x = new Float32Array(n), p = pinkGen(), br = brownGen(); let lp = 0;
  for (let i = 0; i < n; i++) { const s = p(); lp += 0.08 * (s - lp); x[i] = (s - lp) * 0.55 + br() * 0.12; }
  const drop = (rate, fLo, fHi, dLo, dHi, aMax) => {
    for (let t = 0; t < n / ASR; t += -Math.log(1 - rnd()) / rate) {
      const s0 = Math.floor(t * ASR), f = fLo + rnd() * (fHi - fLo), d = dLo + rnd() * (dHi - dLo), a = aMax * (0.3 + 0.7 * rnd());
      for (let i = 0; i < d * 6 * ASR && s0 + i < n; i++) x[s0 + i] += a * Math.sin(TAU * f * (i / ASR) * (1 - i / (d * 30 * ASR))) * Math.exp(-i / (d * ASR));
    }
  };
  drop(55, 2200, 5200, 0.004, 0.012, 0.06);
  drop(5, 700, 1500, 0.015, 0.035, 0.14);
  return x;
});

loop('amb-waves', (n) => {
  const x = new Float32Array(n), p = pinkGen(), br = brownGen(); let lp = 0, lp2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / ASR;
    const swell = Math.pow(0.5 - 0.5 * Math.cos(TAU * t / 8 + 0.4), 1.7) * (0.78 + 0.22 * Math.sin(TAU * t / 12));
    const env = 0.18 + 0.82 * swell;
    lp += (0.015 + 0.2 * swell) * (p() - lp);
    lp2 += 0.3 * (lp - lp2);
    x[i] = lp2 * env * 2.2 + br() * 0.18;
  }
  return x;
});

// ── Win: a step checked off while it ran. Last, so adding them didn't change the random phases of the cues above.
cue('bowl-win', 5, (x) => { bowl(x, 0, Fs4, 0.7, 2.2); bowl(x, 0.16, A4, 0.85, 2.8); }, 0.5);
cue('kalimba-win', 3, (x) => { kalimba(x, 0, A4, 0.85); kalimba(x, 0.1, D5, 1); }, 0.5);
cue('glass-win', 3.5, (x) => { glass(x, 0, B5, 0.8, 1.5); glass(x, 0.12, E6, 0.7, 1.8); }, 0.42);
cue('tide-win', 4, (x) => { pad(x, 0, [A4, D5, Fs5], { attack: 0.25, hold: 0.15, release: 0.7, bright: 0.3 }); }, 0.4);

rmSync(TMP, { recursive: true, force: true });
console.log('sounds written to', OUT);
