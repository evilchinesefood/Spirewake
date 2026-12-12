const sounds = {
  join: [['sine', 320, 480, .13], ['sine', 480, 720, .16, .09]],
  sniper: [['noise', 9800, 470, .32], ['sine', 201, 45, .36], ['triangle', 1800, 540, .12], ['noise', 3800, 500, .1, .18]],
  beam: [['sawtooth', 610, 88, .16], ['sine', 220, 48, .23], ['noise', 6200, 800, .11]],
  orb: [['sine', 170, 510, .26], ['triangle', 390, 64, .28], ['noise', 4900, 1320, .22]],
  rocket: [['noise', 3250, 320, .43], ['triangle', 152, 35, .31], ['sine', 124, 42, .4]],
  salvo: [['noise', 4200, 250, .51], ['sine', 180, 29, .42], ['noise', 3200, 770, .19, .06], ['triangle', 149, 36, .29, .08]],
  blast: [['noise', 2800, 90, .62], ['triangle', 133, 24, .46], ['sine', 98, 29, .54]],
  combo: [['noise', 7600, 250, .66], ['sine', 170, 32, .62], ['triangle', 960, 79, .43]],
  jump: [['noise', 230, 2300, .2], ['sine', 120, 245, .13]],
  land: [['noise', 1150, 130, .16], ['sine', 97, 45, .18]],
  dash: [['noise', 520, 5300, .19], ['noise', 3100, 260, .33, .085], ['sine', 168, 49, .25]],
  confirm: [['triangle', 1320, 810, .071], ['noise', 6800, 2100, .058]],
  hit: [['sine', 116, 58, .12]],
  flag: [['triangle', 420, 590, .09], ['sine', 590, 660, .12, .08]],
  score: [['sine', 370, 460, .16], ['sine', 550, 740, .18, .15]],
  eliminated: [['triangle', 270, 90, .25]],
  frag: [['sine', 640, 920, .07], ['sine', 800, 670, .08, .07]],
};

let noise;
let context;
let master;
let enabled = true;

export function setSound(enabledNow) {
  enabled = enabledNow;
  if (master) master.gain.setTargetAtTime(enabled ? .22 : 0, context.currentTime, .02);
}

export function wakeSound() {
  if (!enabled) return;
  try {
    if (!context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      context = new Context();
      master = context.createGain();
      master.gain.value = .22;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.attack.value = .002;
      master.connect(limiter).connect(context.destination);
      noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i=0;i<samples.length;i++) samples[i] = Math.random()*2-1;
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch { /* Some browser settings disable audio entirely. */ }
}

export function sound(kind, volume = 1, pan = 0) {
  if (!enabled || context?.state !== 'running' || !sounds[kind]) return;
  const start = context.currentTime;
  const output = context.createStereoPanner ? context.createStereoPanner() : context.createGain();
  if (output.pan) output.pan.value = pan;
  output.connect(master);
  let pending = sounds[kind].length;
  for (const [type, from, to, duration, delay = 0] of sounds[kind]) {
    const hiss = type === 'noise';
    const tone = hiss ? context.createBufferSource() : context.createOscillator();
    const source = hiss ? context.createBiquadFilter() : tone;
    if (hiss) {
      tone.buffer = noise;
      source.type = 'lowpass';
      tone.connect(source);
    } else tone.type = type;
    const gain = context.createGain();
    const at = start + delay;
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(to, at + duration);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002, volume * (hiss ? 1.65 : .65)), at + .003);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    source.connect(gain).connect(output);
    if (hiss) tone.start(at, Math.random()*.25);
    else tone.start(at);
    tone.stop(at + duration + .01);
    tone.onended = () => {
      if (hiss) source.disconnect();
      tone.disconnect();
      gain.disconnect();
      if (--pending === 0) output.disconnect();
    };
  }
}
