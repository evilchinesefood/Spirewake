const sounds = {
  join: [['sine', 320, 480, .13], ['sine', 480, 720, .16, .09]],
  sniper: [['triangle', 480, 84, .15], ['sawtooth', 145, 36, .1]],
  beam: [['sawtooth', 295, 72, .16]],
  orb: [['sine', 170, 510, .16], ['triangle', 210, 90, .17]],
  rocket: [['sawtooth', 120, 47, .24]],
  blast: [['sawtooth', 84, 27, .28], ['triangle', 111, 35, .25]],
  combo: [['sawtooth', 190, 32, .32], ['triangle', 370, 49, .29]],
  hit: [['sine', 116, 58, .12]],
  flag: [['triangle', 420, 590, .09], ['sine', 590, 660, .12, .08]],
  score: [['sine', 370, 460, .16], ['sine', 550, 740, .18, .15]],
  eliminated: [['triangle', 270, 90, .25]],
  frag: [['sine', 640, 920, .07], ['sine', 800, 670, .08, .07]],
};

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
      master.connect(context.destination);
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
    const tone = context.createOscillator();
    const gain = context.createGain();
    const at = start + delay;
    tone.type = type;
    tone.frequency.setValueAtTime(from, at);
    tone.frequency.exponentialRampToValueAtTime(to, at + duration);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002, volume * .25), at + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    tone.connect(gain).connect(output);
    tone.start(at);
    tone.stop(at + duration + .01);
    tone.onended = () => {
      tone.disconnect();
      gain.disconnect();
      if (--pending === 0) output.disconnect();
    };
  }
}
