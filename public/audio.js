import {cues, calls} from './cues.js';
import {Announcer} from './announcer.js';

let context, master, combat, duck, presence, jet, thrusting;
let enabled = true, level = .86;
const load = path => fetch(path).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
const bytes = load('/sounds.mp3');
const voiceBytes = load('/announcer.mp3');
let bank, voices, currentVoice;

function compress(threshold,ratio,release) {
  const node = context.createDynamicsCompressor();
  node.threshold.value = threshold;
  node.knee.value = 5;
  node.ratio.value = ratio;
  node.attack.value = .003;
  node.release.value = release;
  return node;
}

function setDucking(active) {
  // Pull down broad combat levels and leave a deeper notch for consonants.
  const now = context.currentTime;
  const rate = active ? .009 : .088;
  duck.gain.setTargetAtTime(active ? .55 : 1, now, rate);
  presence.gain.setTargetAtTime(active ? -4 : 0, now, rate);
}

const caption = document.getElementById('callout');
const announcer = new Announcer(async (key, done) => {
  const buffer = await voices;
  if (!buffer || !enabled || document.hidden || announcer.mode === 'Off' || !calls[key]) return done();
  const [offset,duration,text] = calls[key];
  const source = context.createBufferSource();
  currentVoice = source;
  source.buffer = buffer;
  source.connect(master);
  setDucking(true);
  caption.textContent = text;
  source.onended = () => {
    source.disconnect();
    currentVoice = null;
    caption.textContent = '';
    if (!announcer.pending.length) setDucking(false);
    done();
  };
  source.start(context.currentTime + .038, offset, duration);
});

export function setAnnouncer(mode) {
  announcer.setMode(mode);
  if (mode === 'Off') currentVoice?.stop();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) announcer.clearPending();
});

export function announce(keys, reset = false, now) {
  if (reset) announcer.clearPending();
  if (enabled && voices && !document.hidden) announcer.enqueue(keys, now);
}

export function setVolume(percent) {
  level = .86 * percent / 100;
  enabled = level > 0;
  if (!enabled) announcer.clearPending();
  if (master) master.gain.setTargetAtTime(level, context.currentTime, .02);
}

export function wakeSound() {
  if (!enabled) return;
  try {
    if (!context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      context = new Context();
      master = context.createGain();
      master.gain.value = level;
      const trim = context.createGain();
      trim.gain.value = .84;
      master.connect(compress(-5,16,.14)).connect(trim).connect(context.destination);
      combat = compress(-14,4,.16);
      duck = context.createGain();
      presence = context.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2250;
      presence.Q.value = .85;
      combat.connect(presence).connect(duck).connect(master);
      const decode = data => data && context.decodeAudioData(data);
      bank = bytes.then(decode).catch(() => null);
      voices = voiceBytes.then(decode).catch(() => null);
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
  source.connect(gain).connect(output).connect(combat);
  if (kind === 'jet') {
    jet = {source, gain};
    source.loop = true;
    source.loopStart = offset + .34;
    source.loopEnd = offset + 1.54;
    source.start(context.currentTime, offset);
  } else {
    const vary = kind.startsWith('step') || ['blast','beam','arc','ricochet','hurtOther'].includes(kind);
    if (vary) source.playbackRate.value = .96 + Math.random()*.08;
    source.start(context.currentTime, offset, duration);
  }
}

export function thrust(active) {
  thrusting = active;
  if (active && !jet) sound('jet',.56);
  if (!active && jet) {
    sound('jetOff',.38);
    jet.gain.gain.setTargetAtTime(.0001,context.currentTime,.027);
    jet.source.stop(context.currentTime+.12);
    jet=null;
  }
}

// Short descending metal ticks, independent of the combat ducking bus.
const ticks = {hover:[740,420,.046,.045], select:[400,115,.11,.115],
  open:[180,480,.15,.08], back:[320,82,.15,.09]};
let lastTick = -Infinity;
export function menuSound(key) {
  if (!enabled) return;
  if (key !== 'hover') wakeSound();
  if (!context || (key==='hover' && context.state!=='running')) return;
  const now=context.currentTime;
  if (key==='hover' && now-lastTick<.065) return;
  lastTick=now;
  const [from,to,duration,level]=ticks[key];
  for (const multiple of [1,2.71]) {
    const tone=context.createOscillator(), gain=context.createGain();
    tone.type='triangle';
    tone.frequency.setValueAtTime(from*multiple,now);
    tone.frequency.exponentialRampToValueAtTime(to*multiple,now+duration);
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(level/multiple,now+.003);
    gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    tone.connect(gain).connect(master);
    tone.start(now);
    tone.stop(now+duration);
  }
}
