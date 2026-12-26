// Original Web Audio effects. One noise bed, different slices and tuning per gesture.
let ctx: AudioContext | undefined;
let master: GainNode, mix: WaveShaperNode, noise: AudioBuffer;
let active = false, muted = false;
const sources = new Set<AudioScheduledSourceNode>();
const last = new Map<string, number>();

// Start and resume from a gesture, including after a mobile audio interruption.
export function initAudio() {
  active = true;
  if (muted || typeof AudioContext === 'undefined') return;
  if (!ctx || ctx.state === 'closed') {
    try { ctx = new AudioContext(); } catch { return; }
    mix = ctx.createWaveShaper();
    // Smooth knee for simultaneous hits. Even the ends of the curve stay below -3 dBFS.
    mix.curve = Float32Array.from({ length: 2049 }, (_, i) => 0.76 * Math.tanh(1.65 * (i / 1024 - 1)));
    master = ctx.createGain();
    mix.connect(master).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
  }
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setValueAtTime(1, ctx.currentTime);
  retryAudio();
}

export function retryAudio() {
  if (active && !muted && ctx && ctx.state !== 'running') void ctx.resume().catch(() => {});
}

function cutTails() {
  if (!ctx) return;
  const now = ctx.currentTime;
  const end = now + (ctx.state === 'running' ? 0.008 : 0);
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(0, end);
  for (const src of sources) src.stop(end);
  sources.clear();
  last.clear();
}

export function pauseAudio() {
  active = false;
  cutTails();
}

export function toggleMute() {
  muted = !muted;
  if (muted) cutTails();
  else if (active) initAudio();
}

type Layer = (from: number, to: number, gain: number, seconds: number, delay?: number, attack?: number) => void;
type Sound = (tone: Layer, dust: Layer) => void;

// A single clock and pan per event. Coalesce horde feedback before creating nodes.
function play(sound: Sound, pan = 0, group = '', gap = 0.05) {
  if (!active || muted || !ctx || ctx.state !== 'running') return;
  const ac = ctx, now = ac.currentTime;
  if (group) {
    if (now - (last.get(group) ?? -Infinity) < gap) return;
    last.set(group, now);
  }
  const bus = ac.createStereoPanner();
  bus.pan.value = pan;
  bus.connect(mix);
  const pitch = 0.95 + 0.1 * Math.random();
  function layer(noisy: boolean): Layer {
    return (from, to, gain, seconds, delay = 0, attack = 0.002) => {
      const t = now + delay, end = t + seconds;
      const envelope = ac.createGain();
      const g = envelope.gain;
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(gain, t + attack);
      g.exponentialRampToValueAtTime(gain * 0.004, end - 0.004);
      g.linearRampToValueAtTime(0, end);
      envelope.connect(bus);
      const node = noisy ? ac.createBiquadFilter() : ac.createOscillator();
      node.frequency.setValueAtTime(from * pitch, t);
      node.frequency.exponentialRampToValueAtTime(to * pitch, end);
      node.connect(envelope);
      let source: AudioScheduledSourceNode;
      if (node instanceof BiquadFilterNode) {
        node.type = 'bandpass';
        node.Q.value = 0.85;
        const src = ac.createBufferSource();
        src.buffer = noise;
        src.connect(node);
        src.start(t, Math.random() * (1 - seconds));
        source = src;
      } else {
        node.start(t);
        source = node;
      }
      sources.add(source);
      source.onended = () => sources.delete(source);
      source.stop(end);
    };
  }
  sound(layer(false), layer(true));
}

// A little metal latch, shared by the magazine, the shotgun pump and ammo tins.
function latch(tone: Layer, dust: Layer, at: number, f: number) {
  dust(3600, 1100, 0.31, 0.068, at);
  tone(f, f * 0.76, 0.14, 0.065, at);
  tone(f * 2.7, f * 2.6, 0.056, 0.09, at + 0.005);
}

export const sfx = {
  pistol: () => play((tone, dust) => {
    tone(205, 49, 0.44, 0.18);
    dust(3100, 480, 0.61, 0.15);
    dust(950, 350, 0.36, 0.23, 0.012);
    tone(950, 620, 0.07, 0.055, 0.058);
  }),
  shotgun: () => play((tone, dust) => {
    tone(123, 38, 0.54, 0.4);
    dust(2600, 420, 0.8, 0.25);
    dust(920, 230, 0.77, 0.44, 0.016);
    dust(650, 3000, 0.27, 0.18, 0.28, 0.06);
    latch(tone, dust, 0.43, 385);
  }),
  smg: () => play((tone, dust) => {
    tone(260, 80, 0.29, 0.086);
    dust(2750, 1050, 0.39, 0.086);
    tone(690, 425, 0.09, 0.044, 0.023);
  }),
  rifle: () => play((tone, dust) => {
    dust(4400, 1500, 0.7, 0.095);
    tone(156, 41, 0.53, 0.31);
    tone(1530, 420, 0.12, 0.19, 0.013);
    dust(1600, 320, 0.48, 0.43, 0.085);
    dust(1200, 410, 0.22, 0.32, 0.21);
  }),
  mercun: () => play((tone, dust) => {
    tone(240, 55, 0.41, 0.15);
    dust(1200, 500, 0.48, 0.16);
    tone(104, 35, 0.59, 0.59, 0.05);
    dust(1810, 240, 0.88, 0.58, 0.05);
    // Firecrackers chase the coloured sparks.
    for (const t of [0.12, 0.17, 0.26, 0.29, 0.41]) {
      dust(3700, 990, 0.45 - t * 0.6, 0.066, t);
      tone(480 + Math.random() * 300, 190, 0.12, 0.065, t);
    }
  }),
  hit: (head = false) => play((tone, dust) => {
    dust(1900, 450, 0.38, 0.12, 0.03);
    tone(380, 108, 0.23, 0.11, 0.03);
    if (head) tone(1650, 1500, 0.14, 0.155, 0.05);
  }, 0, 'hit'),
  splat: () => play((tone, dust) => {
    dust(940, 300, 0.56, 0.27, 0.04);
    tone(296, 64, 0.32, 0.19, 0.04);
    tone(430, 1040, 0.18, 0.105, 0.105);
    tone(720, 1340, 0.12, 0.09, 0.185);
  }, 0, 'splat'),
  hurt: (pan = 0) => play((tone, dust) => {
    dust(1900, 240, 0.43, 0.18);
    tone(119, 45, 0.48, 0.3);
    tone(330, 74, 0.24, 0.31, 0.014);
    tone(355, 83, 0.19, 0.27, 0.014);
  }, pan * 0.55, 'hurt', 0.13),
  empty: () => play((tone, dust) => latch(tone, dust, 0, 1230)),
  swap: () => play((tone, dust) => {
    dust(450, 2100, 0.28, 0.21, 0, 0.065);
    latch(tone, dust, 0.105, 460);
  }, 0.22, 'swap', 0.12),
  reload: () => play((tone, dust) => {
    latch(tone, dust, 0, 760);
    dust(1700, 430, 0.32, 0.25, 0.07, 0.045);
  }, 0.18, 'reload'),
  ready: () => play((tone, dust) => {
    latch(tone, dust, 0, 350);
    latch(tone, dust, 0.066, 895);
  }, 0.18),
  groan: (pan: number, distance: number, runner: boolean) => play((tone, dust) => {
    const f = runner ? 157 : 92, len = runner ? 0.42 : 0.74;
    const level = 0.14 / (1 + distance * 0.14);
    // A crooked stack of partials gives the walkers a throaty wobble.
    for (const n of [1, 2, 3.06, 4.96]) {
      tone(f * n, f * n * (runner ? 1.6 : 0.62), level / Math.sqrt(n), len, 0, len * 0.26);
    }
    dust(860, 340, level * 1.6, len, 0, len * 0.22);
  }, pan),
  pickup: (kind: 'health' | 'ammo') => play((tone, dust) => {
    if (kind === 'ammo') {
      latch(tone, dust, 0, 830);
      latch(tone, dust, 0.08, 1250);
      tone(1760, 1750, 0.12, 0.24, 0.13);
    } else {
      tone(390, 770, 0.19, 0.18);
      tone(785, 1120, 0.19, 0.26, 0.11);
    }
  }, 0, kind),
  step: (side = 1) => play((tone, dust) => {
    tone(132, 65, 0.113, 0.12);
    dust(1260, 410, 0.175, 0.145, 0.008);
    dust(2700, 1310, 0.068, 0.08, 0.043);
  }, side * 0.16),
  jump: () => play((tone, dust) => {
    dust(570, 1870, 0.23, 0.23, 0, 0.04);
    tone(169, 485, 0.114, 0.21);
  }),
  land: () => play((tone, dust) => {
    tone(153, 46, 0.25, 0.2);
    dust(920, 350, 0.34, 0.18);
    dust(1130, 450, 0.25, 0.15, 0.043);
  }),
  wave: () => play((tone, dust) => {
    // Two hollow stall knocks followed by a wobbling pan lid.
    for (const t of [0, 0.118]) {
      tone(290, 164, 0.25, 0.16, t);
      dust(1400, 550, 0.32, 0.074, t);
    }
    tone(458, 414, 0.22, 0.63, 0.25);
    tone(691, 647, 0.12, 0.5, 0.25);
    tone(1120, 1090, 0.08, 0.26, 0.25);
  }),
  clear: () => play((tone, dust) => {
    dust(790, 4300, 0.18, 0.4, 0, 0.11);
    tone(660, 670, 0.19, 0.35, 0.09);
    tone(995, 1005, 0.17, 0.52, 0.22);
    tone(1680, 1660, 0.08, 0.35, 0.22);
  }),
  over: () => play((tone, dust) => {
    tone(350, 61, 0.29, 0.85, 0.095, 0.05);
    tone(365, 56, 0.16, 0.81, 0.095, 0.05);
    tone(157, 43, 0.33, 0.35, 0.57);
    dust(810, 240, 0.4, 0.25, 0.57);
  }),
};
