import {cues} from './cues.js';

let context, master, jet, thrusting;
let enabled = true;
const bytes = fetch('/sounds.mp3').then(r => r.arrayBuffer()).catch(() => null);
let bank;

export function setSound(value) {
  enabled = value;
  if (master) master.gain.setTargetAtTime(enabled ? .68 : 0, context.currentTime, .02);
}

export function wakeSound() {
  if (!enabled) return;
  try {
    if (!context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      context = new Context();
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -9;
      limiter.attack.value = .002;
      master = context.createGain();
      master.gain.value = .68;
      const output = context.createGain();
      output.gain.value = .59;
      master.connect(limiter).connect(output).connect(context.destination);
      bank = bytes.then(data => data && context.decodeAudioData(data)).catch(() => null);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch { /* Audio may be unavailable. */ }
}

export async function sound(kind, volume = 1, pan = 0) {
  if (!bank || !enabled || !cues[kind]) return;
  const buffer = await bank;
  if (!buffer || !enabled || (kind==='jet' && (jet || !thrusting))) return;
  const [offset, duration] = cues[kind];
  const source = context.createBufferSource();
  source.buffer = buffer;
  const gain = context.createGain();
  gain.gain.value = volume;
  const output = context.createStereoPanner();
  output.pan.value = pan;
  source.connect(gain).connect(output).connect(master);
  if (kind === 'jet') {
    jet = {source, gain};
    source.loop = true;
    source.loopStart = offset + .25;
    source.loopEnd = offset + 1;
    source.start(context.currentTime, offset);
  } else {
    if (kind.startsWith('step') || kind === 'blast') source.playbackRate.value = .96 + Math.random()*.08;
    source.start(context.currentTime, offset, duration);
  }
}

export function thrust(active) {
  thrusting = active;
  if (active && !jet) sound('jet',.48);
  if (!active && jet) {
    jet.gain.gain.setTargetAtTime(.0001,context.currentTime,.027);
    jet.source.stop(context.currentTime+.12);
    jet=null;
  }
}
