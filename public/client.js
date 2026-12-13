import {arenaFor} from '../shared/arena.js';
import {rules,styles,RESPAWN_SECONDS} from '../shared/rules.js';
import {matchOptions,roomOptions,mapName} from './match-options.js';
import {setupMenu} from './setup.js';
import {openMatch,staticOnly} from './hosted-match.js';
import {readSettings, stick} from './preferences.js';
import {createMenus} from './menus.js';
import { Predictor } from './prediction.js';
import { dashCooldown, runSpeed, hookTarget } from '../shared/movement.js';
import { CallFeed } from './announcer.js';
import { announce, setAnnouncer, setVolume, menuSound, sound, wakeSound, thrust } from './audio.js';

const predictor = new Predictor();
const feed = new CallFeed();
const $ = (id) => document.getElementById(id);
// Snapshots arrive at 20 Hz. Keep unchanged HUD labels and their layout intact.
function label(id,value){
  const el=$(id), text=String(value);
  if(el.textContent!==text)el.textContent=text;
}
const canvas = $('world');
const weaponNames = ['', 'Sniper rifle', 'Shock rifle', 'Rocket launcher'];
const teamNames = ['Red', 'Blue'];
const movement = { KeyW: 'forward', KeyS: 'back', KeyA: 'left', KeyD: 'right' };
const keys = new Set();
const lastTap = new Map();
const view = { yaw: 0, pitch: 0, weapon: 2, zoom: false, moving: false, firing: false };
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const url = new URL(location.href);
if(staticOnly)url.searchParams.delete('room');
const validRoom=code=>/^[A-Z0-9-]{3,24}$/.test(code);
function generateCode() {
  const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), n=>alphabet[n%alphabet.length]).join('');
}
let room=url.searchParams.get('room')?.trim().toUpperCase();
if (!validRoom(room)) {
  if (url.searchParams.has('room')) $('lobby-feedback').textContent='Invalid code. A new room code is ready.';
  room=generateCode();
}
let storage, savedName;
try {
  storage=window.localStorage;
  savedName=storage.getItem('twin-spire-name');
} catch { /* Some browsers expose the storage object but block reads. */ }
const settings=readSettings(storage,motionPreference.matches);
let config=matchOptions(url,storage);
let arena=arenaFor(config.map);
const setup=setupMenu(config,selected=>{
  configure(selected);
  try{storage?.setItem('twin-spire-match',JSON.stringify(selected));}catch{}
});
function configure(options){
  const changed=config.map!==options.map;
  config=options;
  arena=arenaFor(config.map);
  setup.set(config);
  history.replaceState(null,'',roomOptions(url,config));
  if(changed)setRenderer(preferredQuality());
}
const readyLabel=staticOnly?'Play with bots':
  validRoom(room)&&url.searchParams.get('room')?.toUpperCase()===room?'Join match':'Play now';
$('room').value=room;
$('callsign').value=savedName||'Pilot';

function setLocalMatch(local) {
  $('bot-badge').hidden=$('bot-note').hidden=!local;
  $('match-status').textContent=local?'Local bots':'Match live';
  $('room-label').hidden=local;
  $('room-code').textContent=local?'Local bots':room;
  document.querySelector('.room-panel').hidden=local;
  $('room').disabled=$('new-room').disabled=local;
  for(const button of document.querySelectorAll('[data-invite]')){
    button.hidden=button.disabled=local;
  }
  $('join').style.width=local?'100%':'';
}
setLocalMatch(staticOnly);

function acceptSetup(leaving=false) {
  const code=$('room').value.trim().toUpperCase();
  if (!validRoom(code)&&!leaving) {
    $('lobby-feedback').textContent='Enter 3–24 letters, digits or hyphens for the room code.';
    $('room').focus();
    return false;
  }
  if (validRoom(code)) room=code;
  $('room').value=room;
  roomOptions(url,config);
  if(!staticOnly){
    $('room-code').textContent=room;
    url.searchParams.set('room',room);
  }
  history.replaceState(null,'',url);
  const name=$('callsign').value.trim()||'Pilot';
  $('profile').querySelector('span').textContent=$('callsign').value=name;
  try { storage?.setItem('twin-spire-name',name); } catch { /* Session only */ }
  return true;
}
acceptSetup();
$('new-room').onclick=()=>{
  $('room').value=generateCode();
  $('lobby-feedback').textContent='';
  acceptSetup();
};
$('room').oninput=()=>{
  $('lobby-feedback').textContent='';
  const code=$('room').value.trim().toUpperCase();
  if(validRoom(code)) $('room-code').textContent=code;
};

let inviteOrigin = location.origin;
if (!staticOnly && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  fetch('/network.json').then(response => response.ok ? response.json() : null).then(config => {
    if (config?.lanOrigin) inviteOrigin = new URL(config.lanOrigin).origin;
  }).catch(() => {});
}
function invite() {
  const link=new URL(location.pathname,inviteOrigin);
  link.searchParams.set('room',room);
  return roomOptions(link,config).href;
}

let world;
let displayFailed = false;
let socket = null;
let connectTimer;
let id = null;
let state = null;
// Match round numbers are local to one room. Keep a separate sequence for
// transient lights, particles, animations and decals in the cached renderer.
let sceneRound=0, sceneState=null;
let self = null;
let buttons = { fire: false, alt: false };
const pulseUntil = { fire: 0, alt: 0 };
let jump = false;
let dodge = null;
let tabHeld = false;
let fireUntil = 0;
let hitUntil = 0;
let stepDistance = 0, stride = 0, moveUntil = 0, pickupUntil = 0;
let fpsTime = 0, frames = 0;
function movementCue(label, kind) {
  $('move-event').textContent = label;
  moveUntil = performance.now() + 530;
  sound(kind,.76);
}
let dashUntil = 0;
let damageUntil = 0;
let noticeUntil = 0;
let boardKey = '';
let weaponShown = 0;
let lastWheelAt = -Infinity;
let padPlaying=false, boardOpen=false;
// Keep physical devices independent. Releasing or unplugging a pad must
// not cancel a key, mouse button or scoreboard held on another device.
const neutralPad={forward:0,strafe:0,jet:false,grapple:false,fire:false,alt:false,board:false};
const analog={...neutralPad};
const mouseLocked=()=>document.pointerLockElement===canvas;
const locked=()=>mouseLocked()||padPlaying;
const controlling = () => loadedMap===config.map && locked() && state?.phase === 'playing' && self?.alive;

function sendInput() {
  if (socket?.readyState !== 1 || !self?.alive || state?.phase !== 'playing' || state.countdown) {
    // Held movement can start with the round. Discard expired button edges.
    jump=false;dodge=null;
    pulseUntil.fire=pulseUntil.alt=0;
    return;
  }
  const active = controlling();
  const now = performance.now();
  const input = {
    type: 'input',
    forward: active ? analog.forward || Number(keys.has('KeyW')) - Number(keys.has('KeyS')) : 0,
    strafe: active ? analog.strafe || Number(keys.has('KeyD')) - Number(keys.has('KeyA')) : 0,
    yaw: view.yaw, pitch: view.pitch, weapon: view.weapon,
    fire: active && (buttons.fire || analog.fire || now < pulseUntil.fire),
    alt: active && (buttons.alt || analog.alt || now < pulseUntil.alt),
    jet: active && (keys.has('KeyE') || analog.jet), grapple: active && (keys.has('KeyQ') || analog.grapple),
    jump: active && jump, dodge: active ? dodge : null,
  };
  predictor.record(input, now);
  socket.send(JSON.stringify(input));
  jump = false;
  dodge = null;
}
setInterval(() => { if (controlling()) sendInput(); }, 1000 / 30);

function clearControls(keepScores=false) {
  const held=keepScores && analog.board;
  thrust(false);
  Object.assign(analog,neutralPad);
  keys.clear();
  lastTap.clear();
  buttons = { fire: false, alt: false };
  pulseUntil.fire = 0;
  pulseUntil.alt = 0;
  jump = false;
  dodge = null;
  if(!keepScores) tabHeld = false;
  analog.board=held;
  view.zoom = false;
  view.moving = false;
  view.firing = false;
  sendInput();
}

function requestMouse() {
  const message = 'Click Resume to capture the mouse. Your browser may request permission.';
  $('lock-feedback').textContent = '';
  if (!canvas.requestPointerLock) {
    $('lock-feedback').textContent = 'This browser needs desktop pointer lock to play. Open the room in a desktop browser.';
    return;
  }
  try { canvas.requestPointerLock()?.catch(() => { $('lock-feedback').textContent = message; }); }
  catch { $('lock-feedback').textContent = message; }
}
document.addEventListener('pointerlockerror', () => {
  $('lock-feedback').textContent = 'Mouse capture was interrupted. Click Resume to try again.';
});
document.addEventListener('pointerlockchange',()=>{
  if (!locked()) clearControls();
  updatePanels();
});
function pause() {
  padPlaying=false;
  clearControls();
  if (mouseLocked()) document.exitPointerLock();
  updatePanels();
}
window.addEventListener('blur',pause);
function resume(pad) {
  wakeSound();
  if (pad) {
    padPlaying=true;
    updatePanels();
  } else requestMouse();
}

function showLobby(message = '') {
  announce([], true);
  boardOpen=padPlaying=false;
  $('feed').replaceChildren();
  const previousSocket = socket;
  socket = null;
  clearTimeout(connectTimer);
  state = sceneState = null;
  $('loading-arena').hidden=true;
  self = null;
  id = null;
  weaponShown = 0;
  boardKey = '';
  fireUntil = 0;
  damageUntil = 0;
  noticeUntil = 0;
  $('announcement').textContent = '';
  $('objective').textContent = '';
  $('damage').style.opacity = '0';
  clearControls();
  if (locked()) document.exitPointerLock();
  previousSocket?.close();
  setLocalMatch(staticOnly);
  $('callsign').disabled = false;
  ready(true,message?'Retry':readyLabel);
  $('lobby-feedback').textContent = message;
  updatePanels();
}
function ready(enabled,label) {
  for(const id of ['play','join']) {
    $(id).disabled=!enabled;
    $(id).querySelector('span').textContent=label;
  }
}
function start(pad) {
  if (displayFailed) { location.reload(); return; }
  if (socket||!world||loadedMap!==config.map||!acceptSetup()) return;
  const name=$('callsign').value;
  wakeSound();
  $('lobby-feedback').textContent='';
  $('callsign').disabled=true;
  ready(false,staticOnly?'Starting…':'Joining…');

  const endpoint = new URL('/socket', location.href);
  endpoint.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  endpoint.searchParams.set('room', room);
  endpoint.searchParams.set('name', name);
  roomOptions(endpoint,config).searchParams.set('style',config.style);
  const connection=openMatch(endpoint);
  socket = connection;
  resume(pad);
  connectTimer = setTimeout(() => {
    if (socket === connection && !self) showLobby('The arena did not load. Retry to start the match.');
  }, 16000);
  connection.addEventListener('message', ({ data }) => {
    if (connection !== socket) return;
    const packet = JSON.parse(data);
    if (packet.type === 'error') { showLobby(packet.message || 'Unable to join this room.'); return; }
    if (packet.type === 'welcome') {
      id = packet.id;
      room = packet.room;
      setLocalMatch(connection.local);
      if(connection.local)url.searchParams.delete('room');
      else url.searchParams.set('room', room);
      history.replaceState(null, '', url);
    }
    if (packet.type === 'state' && id !== null) receiveState(packet.state);
  });
  connection.addEventListener('close', () => { if (connection === socket) showLobby('Disconnected from the room. Retry to rejoin the match.'); });
  connection.addEventListener('error', () => {
    if (connection === socket) showLobby(connection.local?
      'Local match unavailable. Open the game in a desktop browser and retry.':
      'Could not reach the room. Check the server and retry.');
  });
}

function showWeapon() {
  if (weaponShown === view.weapon) return;
  weaponShown = view.weapon;
  $('alternate').textContent = ['', 'Scope', 'Shock orb', 'Triple salvo'][view.weapon];
  $('weapon-name').textContent = weaponNames[view.weapon];
  for (const element of document.querySelectorAll('[data-slot]')) {
    element.classList.toggle('selected', Number(element.dataset.slot) === view.weapon);
  }
}

function selectWeapon(number) {
  if (!self.inventory.includes(number)) {
    showNotice('Find the ' + weaponNames[number]);
    return;
  }
  if (number !== view.weapon) {
    sound('switch', .42);
    pulseUntil.fire = 0;
    pulseUntil.alt = 0;
  }
  view.weapon = number;
  updateScope();
  showWeapon();
  sendInput();
}

document.addEventListener('keydown', event => {
  if (!locked() || !self || event.defaultPrevented || state.phase==='results') return;
  if (event.code==='Escape') {
    if (tabHeld || analog.board) {
      tabHeld=analog.board=false;
      updatePanels();
      event.preventDefault();
      return;
    }
    event.preventDefault();
    pause();
    return;
  }
  if (event.code === 'Tab') {
    event.preventDefault();
    tabHeld = true;
    updatePanels();
    return;
  }
  if (!controlling()) return;
  if (event.code === 'KeyE' || event.code === 'KeyQ') {
    event.preventDefault();
    if (!event.repeat) { keys.add(event.code); sendInput(); }
  } else if (movement[event.code]) {
    event.preventDefault();
    if (event.repeat || keys.has(event.code)) return;
    const now = performance.now();
    const earlier = lastTap.get(event.code);
    if (earlier !== undefined && now - earlier <= 260) {
      dodge = movement[event.code];
      lastTap.delete(event.code);
    } else lastTap.set(event.code, now);
    keys.add(event.code);
    sendInput();
  } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
    event.preventDefault();
    if (!event.repeat) { dodge = 'dash'; sendInput(); }
  } else if (event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat) { jump = true; sendInput(); }
  } else if (/^(Digit|Numpad)[123]$/.test(event.code)) {
    event.preventDefault();
    if (!event.repeat) selectWeapon(Number(event.code.at(-1)));
  }
});
document.addEventListener('keyup', event => {
  if (event.code === 'Tab' && tabHeld) {
    event.preventDefault();
    tabHeld = false;
    updatePanels();
  }
  if (keys.delete(event.code)) sendInput();
});
document.addEventListener('mousemove', event => {
  if (!mouseLocked() || !controlling()) return;
  const sensitivity=(view.zoom ? .00072 : .0022)*settings.sensitivity/100;
  view.yaw -= event.movementX * sensitivity;
  view.pitch = Math.max(-1.48, Math.min(1.48, view.pitch - event.movementY * sensitivity));
});
function updateScope() {
  view.zoom = Boolean(controlling() && view.weapon === 1 && (buttons.alt || analog.alt));
  $('scope').toggleAttribute('hidden',!view.zoom);
}

function trigger(device,key,pressed) {
  if (device[key] === pressed) return;
  device[key] = pressed;
  // Keep a short click alive across a simulation tick. Scope follows the button itself.
  if (pressed && (key === 'fire' || view.weapon !== 1)) pulseUntil[key] = performance.now() + 35;
  if (key==='alt') updateScope();
}

function mouseButton(event, pressed) {
  if (event.button===3 && pressed && controlling()) { pause(); return; }
  if ((!controlling() && pressed) || ![0, 2].includes(event.button)) return;
  if (pressed) event.preventDefault();
  const key = event.button === 0 ? 'fire' : 'alt';
  if (buttons[key] === pressed) return;
  trigger(buttons,key,pressed);
  sendInput();
}
document.addEventListener('mousedown', event => mouseButton(event, true));
document.addEventListener('mouseup', event => mouseButton(event, false));
document.addEventListener('contextmenu', event => { if (locked()) event.preventDefault(); });
document.addEventListener('wheel', event => {
  if (!controlling() || !event.deltaY) return;
  event.preventDefault();
  const now = performance.now();
  if (now - lastWheelAt < 130) return;
  lastWheelAt = now;
  const slots = [...self.inventory].sort();
  const index = slots.indexOf(view.weapon) + (event.deltaY > 0 ? 1 : -1);
  selectWeapon(slots[(index + slots.length) % slots.length]);
}, { passive: false });

function showNotice(text, kind) {
  $('announcement').textContent = text;
  noticeUntil = performance.now() + 1850;
  if (kind) sound(kind);
}

function playAction(action, kind, local, muzzle) {
  if (document.hidden) return;
  const mine = action.owner === id;
  if (muzzle && mine) fireUntil = performance.now() + 95;
  const dx = action.x - local.x;
  const dz = action.z - local.z;
  const distance = Math.hypot(dx, action.y - local.y, dz);
  if (!mine && distance > 63) return;
  const volume = mine ? .95 : .37 * Math.max(.04, 1 - distance / 64);
  const pan = mine ? 0 : Math.max(-1, Math.min(1, (dx * Math.cos(view.yaw) - dz * Math.sin(view.yaw)) / Math.max(8, distance)));
  sound(kind, volume, pan);
}

function badge(p) {
  // Solo opponents all wear enemy paint. Keep our personal menu portrait.
  const variant=state.mode==='dm'?(p.id===id?'':'-0'):'-'+p.team;
  return 'art/baked/pilot'+p.style+variant+'.webp';
}

function receiveState(next) {
  const previous = state;
  const oldSelf = self;
  state = next;
  self = state.players.find(player => player.id === id);
  if (!self) return;
  clearTimeout(connectTimer);
  const freshRound = !previous || previous.round !== state.round;
  const solo=state.mode==='dm',capture=state.mode==='ctf';
  if(freshRound)sceneRound++;
  sceneState={...state,round:sceneRound};
  if(freshRound){
    configure({map:state.map,mode:state.mode,difficulty:state.difficulty??'hard',style:self.style});
    document.body.dataset.match=state.mode;
    $('pilot-badge').src=badge(self);
    $('pilot-badge').alt=styles[self.style];
    document.querySelector('.goal span').textContent='First to '+state.limit;
    for(const [i,el] of document.querySelectorAll('.team-score').entries()){
      el.querySelector('b').textContent=solo?(i?'Rival':'You'):teamNames[i];
      el.querySelector('use').setAttribute('href',capture?'#i-flag':'#i-kill');
    }
  }
  announce(feed.read(state, self, !previous), freshRound, state.time);
  const seconds = Math.max(0, Math.ceil(state.clock - 1e-8));
  const clock = $('clock');
  const digits = state.overtime ? 'OT' : Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0');
  if (clock.textContent !== digits) clock.textContent = digits;
  clock.classList.toggle('urgent', seconds <= 30);
  label('count',state.countdown ? Math.ceil(state.countdown) : '');
  if (freshRound) $('feed').replaceChildren();
  label('pause-timer',digits);
  const spawned = freshRound || (!oldSelf?.alive && self.alive);
  predictor.sync(self, performance.now(), spawned || !self.alive);
  if (spawned) {
    if(freshRound) frames=fpsTime=0;
    dashUntil = hitUntil = damageUntil = 0;
    $('damage').style.opacity = '0';
    view.yaw = self.yaw;
    view.pitch = self.pitch;
    view.weapon = self.weapon;
    fireUntil = 0;
    clearControls(!freshRound);
    moveUntil = pickupUntil = stepDistance = 0;
    if (!previous && socket.local && !staticOnly) showNotice('Room unavailable  ·  Playing with local bots','spawn');
    else if (freshRound) showNotice(solo?'Free for all  ·  First to '+state.limit:
      teamNames[self.team]+' team  ·  '+(capture?'Capture the flag':'First to '+state.limit+' frags'), 'spawn');
    else sound('spawn');
  }
  if (oldSelf && !freshRound) {
    if (oldSelf.alive && !self.alive) {
      clearControls(true);
      sound('eliminated');
    } else if (self.hp < oldSelf.hp && self.alive) {
      damageUntil = performance.now() + 230;
      sound(oldSelf.hp-self.hp >= 45 ? 'hurt' : 'hit');
    }
    if (self.nextDodge > oldSelf.nextDodge) {
      dashUntil = performance.now() + 245;
      movementCue('Dash','dash');
    }
    if (self.jumpAt > oldSelf.jumpAt) movementCue(self.airJump?'Jump':'Double jump',self.airJump?'jump':'double');
    if (self.wallReady > oldSelf.wallReady) movementCue('Wall bounce','bounce');
    if (self.hookReady > oldSelf.hookReady) movementCue('Grapple','hook');
    if (self.jet && !oldSelf.jet) movementCue('Jetpack');
    if (self.alive && oldSelf.alive && self.grounded && oldSelf.grounded) {
      stepDistance += Math.hypot(self.x-oldSelf.x,self.z-oldSelf.z);
      if (stepDistance>3.15) {
        sound('step'+(stride++%4),.32);
        stepDistance=0;
      }
    }
    for (const item of state.pickups) {
      if (item.available && !previous.pickups[item.id].available) playAction(item, 'resupply', self, false);
    }
    if (!oldSelf.grounded && self.grounded && oldSelf.vy < -4) sound('land', .6);
    for (const flag of state.flags) {
      const oldFlag = previous.flags.find(other => other.team === flag.team);
      if (!oldFlag || (oldFlag.state === flag.state && oldFlag.carrier === flag.carrier)) continue;
      if (flag.carrier === id) showNotice('You have the ' + teamNames[flag.team] + ' flag', 'flag');
      else if (flag.team === self.team && flag.state === 'carried') showNotice('Your flag was taken', 'flag');
      else if (flag.team === self.team && flag.state === 'home') showNotice('Your flag is home', 'flag');
    }
    if(capture)state.score.forEach((score, team) => { if (score > previous.score[team]) showNotice(teamNames[team] + ' team captured', 'score'); });
    const knownEffects = new Set(previous.effects.map(fx => fx.id));
    const fallen=new Set();
    for (const fx of state.effects) if (!knownEffects.has(fx.id)) {
      if (fx.kind === 'pickup') {
        if (fx.owner === id) {
          $('pickup-event').textContent = fx.item === 'health' ? '+' + fx.gain + ' Health' : fx.item === 'rocket' ? 'Rocket Launcher acquired' : 'Sniper Rifle acquired';
          pickupUntil = performance.now()+1300;
        }
        playAction(fx,fx.item === 'health' ? 'health' : 'weapon',self,false);
      } else if (fx.kind === 'impact') {
        if (fx.lethal) {
          fallen.add(fx.victim);
          elimination(state.players[fx.owner], state.players[fx.victim]);
        }
        if (fx.victim !== id) playAction({...fx, owner:fx.victim}, fx.lethal ? 'eliminated' : 'hurtOther', self, false);
        if (fx.owner === id && fx.victim !== id) {
          hitUntil = performance.now() + (fx.lethal ? 350 : 180);
          $('hit-marker').classList.toggle('lethal', fx.lethal);
          $('hit-number').textContent = fx.amount;
          if (!fx.lethal) sound('confirm');
          else if (settings.feed==='On') sound('frag');
          else showNotice('Eliminated  /  ' + state.players[fx.victim].name, 'frag');
        }
      } else {
        playAction(fx, fx.orb ? 'orbBlast' : fx.kind, self, fx.kind !== 'blast' && fx.kind !== 'combo');
        if ((fx.kind==='beam' || fx.kind==='sniper') && fx.solid) {
          playAction({x:fx.ex,y:fx.ey,z:fx.ez},fx.kind==='beam'?'arc':'ricochet',self,false);
        }
      }
    }
    for(const p of state.players) {
      if(previous.players[p.id]?.alive && !p.alive && !fallen.has(p.id)) elimination(null,p);
    }
  }
  if (state.phase === 'results' && previous?.phase !== 'results') clearControls();
  thrust(self.jet && self.alive && state.phase==='playing' && locked());
  for (const slot of document.querySelectorAll('[data-slot]')) {
    slot.classList.toggle('locked',!self.inventory.includes(Number(slot.dataset.slot)));
  }
  if(solo){
    const rival=Math.max(...state.score.filter((_,i)=>i!==id));
    label('red-score',self.kills);
    label('blue-score',rival);
    label('red-flag','Rank '+standing(self.kills));
    label('blue-flag','Best');
  }else{
    label('red-score',state.score[0]);
    label('blue-score',state.score[1]);
    if(capture)for(const flag of state.flags)
      label(flag.team?'blue-flag':'red-flag',{home:'Home',dropped:'Dropped',carried:'Taken'}[flag.state]);
    else if(freshRound){
      label('red-flag','Frags');
      label('blue-flag','Frags');
    }
  }
  if(freshRound){
    label('allegiance',solo?styles[self.style]:teamNames[self.team]+' team');
    $('vitals').className=solo?'solo':self.team?'blue':'red';
  }
  if(freshRound || self.hp!==oldSelf?.hp){
    const hp = Math.max(0, Math.ceil(self.hp));
    label('hp',hp);
    $('vitals').classList.toggle('critical',hp<=30);
    const track = document.querySelector('.health-track');
    track.setAttribute('aria-valuenow', hp);
    track.firstElementChild.style.width = Math.min(100, hp) + '%';
  }
  const carrying = state.flags.some(flag => flag.carrier === id);
  const ownFlag = state.flags.find(flag => flag.team === self.team);
  const shield = self.botGraceUntil - state.time;
  const protectedFromBots = self.alive && !state.countdown && shield > 1e-8 && state.players.some(p => p.bot);
  label('objective',carrying ? (ownFlag?.state === 'home' ? 'Bring the flag to your stand' : 'Recover your flag to score')
    : protectedFromBots ? 'Bot shield · ' + (Math.ceil(shield * 10 - 1e-8) / 10).toFixed(1) + 's' : '');
  if (!self.alive) {
    label('respawn-time','Back in ' + Math.max(1, Math.ceil(self.respawn - 1e-8)) + 's');
    $('respawn-fill').style.transform='scaleX('+Math.max(0,1-self.respawn/RESPAWN_SECONDS)+')';
  }
  showWeapon();
  updatePanels();
}

// A tie goes to overtime. Deaths only stabilize row order.
function standing(kills) {
  return 1+state.score.filter(n=>n>kills).length;
}

function updateBoard(results) {
  const solo=state.mode==='dm',capture=state.mode==='ctf';
  const roster=results?state.finalStandings:state.players;
  const champion=solo?roster.find(p=>p.id===state.winner)?.name:teamNames[state.winner]+' team';
  const title=results&&state.winner!=null?champion+' wins':'Scoreboard';
  $('board-title').textContent = title;
  $('board-kicker').textContent=mapName(state.map)+'  /  '+rules[state.mode].name+'  /  First to '+state.limit;
  $('board-clock').textContent=results ? 'Final' : $('clock').textContent;
  $('board-footer').textContent=results ? 'Next round in '+Math.max(1,Math.ceil(state.remaining))+'s' :
    boardOpen?'Match live':analog.board?'Release View to close':'Release Tab to close';
  // Retain mouse capture when play continues automatically across rounds.
  if (results && mouseLocked()) $('board-footer').textContent+='   ·   Esc to release mouse';
  $('board-back').hidden=!(boardOpen || (results && !mouseLocked()));
  $('board-back').querySelector('span').textContent=results?'Leave match':'Back';
  const key = JSON.stringify([state.mode, results, state.score, id, roster.map(p => [p.id, p.team, p.style, p.name, p.bot, p.captures, p.kills, p.deaths])]);
  if (boardKey === key) return;
  boardKey = key;
  for (let team = 0; team < 2; team++) {
    const name = team ? 'blue' : 'red';
    const body=$('board-'+name), panel=body.closest('section');
    panel.hidden=solo&&team===1;
    if(panel.hidden){body.replaceChildren();continue;}
    panel.querySelector('header strong').textContent=solo?'Free for all':teamNames[team]+' team';
    panel.querySelector('table').setAttribute('aria-label',solo?'Free for all':teamNames[team]+' team');
    panel.querySelector('header use').setAttribute('href',capture?'#i-flag':'#i-kill');
    const second=panel.querySelector('th:nth-child(2) abbr');
    second.textContent=capture?'Cap':'K/D';
    second.title=capture?'Captures':'Kills per death';
    $('board-'+name+'-score').textContent=solo?Math.max(...state.score):state.score[team];
    const rows=roster.filter(p=>solo||p.team===team).sort((a,b)=>b.captures-a.captures||
      b.kills-a.kills||a.deaths-b.deaths||a.id-b.id).map(p=>{

      const row = document.createElement('tr');
      const isSelf = p.id === id && (!results || (!p.bot && p.name===self.name));
      row.classList.toggle('self', isSelf);
      const playerName = row.insertCell();
      const name=document.createElement('span');
      name.textContent=p.name;
      const portrait=document.createElement('img');
      portrait.src=badge(p);
      portrait.alt=styles[p.style];
      if(solo)playerName.append(String(standing(p.kills)).padStart(2,'0')+' ');
      playerName.append(portrait,name);
      playerName.title = p.name+' · '+styles[p.style];
      if (p.bot || isSelf) {
        const tag = document.createElement('small');
        tag.textContent = isSelf ? 'YOU' : 'BOT';
        playerName.append(tag);
      }
      for (const value of [capture?p.captures:(p.kills/Math.max(1,p.deaths)).toFixed(1),p.kills,p.deaths]) row.insertCell().textContent = value;
      return row;
    });
    $('board-' + name).replaceChildren(...rows);
  }
}

function elimination(killer,victim) {
  if (settings.feed==='Off') return;
  const row=document.createElement('li');
  function player(p) {
    const child=document.createElement('span');
    child.className=state.mode==='dm'?(p.id===id?'solo':'red'):p.team?'blue':'red';
    child.textContent=p.id===id?'You':p.name;
    row.append(child);
  }
  if(killer && killer!==victim) player(killer);
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('class','icon');
  icon.innerHTML='<use href="#i-kill"/>';
  row.append(icon);
  player(victim);
  row.classList.toggle('personal',killer?.id===id||victim.id===id);
  const list=$('feed');
  list.prepend(row);
  if(list.childElementCount>3) list.lastElementChild.remove();
  setTimeout(()=>row.remove(),4700);
}

function closeBoard() {
  if (state?.phase==='results') {
    if (mouseLocked()) document.exitPointerLock();
    else showLobby();
    return;
  }
  boardOpen=tabHeld=analog.board=false;
  updatePanels();
  if (!locked()) $('view-scores').focus({preventScroll:true});
}

function updatePanels() {
  const results=state?.phase==='results';
  const mode=!self?'lobby':results?'results':locked()?'playing':'pause';
  const oldMode=document.body.dataset.screen;
  if (mode!==oldMode) {
    document.body.dataset.screen=mode;
    boardOpen=false;
    menus.mode(mode);
    if (mode==='pause') menuSound('back');
  }
  const board=results || boardOpen || (mode==='playing'&&(tabHeld||analog.board));
  const opened=board && $('scores').hidden;
  document.body.toggleAttribute('data-board',board);
  $('scores').toggleAttribute('hidden',!board);
  $('hud').toggleAttribute('hidden',mode!=='playing'||board);
  $('hud').classList.toggle('eliminated',!self?.alive);
  $('respawn-panel').toggleAttribute('hidden',mode!=='playing'||self?.alive||board);
  $('crosshair').toggleAttribute('hidden',!self?.alive);
  $('scope').toggleAttribute('hidden',!controlling()||!view.zoom);
  if(board) {
    updateBoard(results);
    if((opened||mode!==oldMode||document.activeElement===document.body)&&!$('board-back').hidden) $('board-back').focus({preventScroll:true});
  }
}

let previousButtons=[], lastDirection='', repeatAt=0, padsAvailable=true;
function pollController(now,dt) {
  if (!padsAvailable) return;
  let pad;
  try {
    pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected);
  } catch {
    // Embedded previews may deny gamepad access. Keep the keyboard and mouse live.
    padsAvailable=false;
  }
  if (!pad) {
    if (padPlaying) pause();
    else if (previousButtons.length) {
      Object.assign(analog,neutralPad);
      updateScope();
      updatePanels();
      sendInput();
    }
    if (previousButtons.length) menus.device(false);
    previousButtons=[];
    return;
  }
  const pressed=pad.buttons.map(b=>b.pressed||b.value>.5);
  const down=i=>pressed[i]&&!previousButtons[i];
  const x=stick(pad.axes[0]),y=stick(pad.axes[1]);
  const dir=pressed[12]||y<-.36?'up':pressed[13]||y>.36?'down':
    pressed[14]||x<-.36?'left':pressed[15]||x>.36?'right':'';
  if (state?.phase==='playing' && locked()) {
    if(down(9)) pause();
    else if (padPlaying||analog.forward||analog.strafe||previousButtons.some(Boolean)||x||y||pressed.some(Boolean)||stick(pad.axes[2])||stick(pad.axes[3])) {
      menus.device(true);
      if(analog.board!==Boolean(pressed[8])) {analog.board=Boolean(pressed[8]); updatePanels();}
      analog.forward=-y;
      analog.strafe=x;
      if(controlling()) {
        const speed=Math.min(.05,dt)*3.5*settings.stick/100*(view.zoom ? .35 : 1);
        view.yaw-=stick(pad.axes[2])*speed;
        view.pitch=Math.max(-1.48,Math.min(1.48,view.pitch-stick(pad.axes[3])*speed));
        if(down(3)) {
          const slots=self.inventory;
          selectWeapon(slots[(slots.indexOf(view.weapon)+1)%slots.length]);
        }
        if(down(0)) jump=true;
        if(down(1)) dodge='dash';
        analog.jet=Boolean(pressed[4]);
        analog.grapple=Boolean(pressed[5]);
        trigger(analog,'alt',Boolean(pressed[6]));
        trigger(analog,'fire',Boolean(pressed[7]));
        if(jump||dodge||pressed.some((v,i)=>v!==previousButtons[i])) sendInput();
      }
    }
  } else {
    const command=down(1)?'cancel':down(0)?'select':down(9)?'start':down(2)?'erase':'';
    if(command) menus.command(command);
    else if (dir&&(dir!==lastDirection||now>=repeatAt)) {
      menus.command(dir);
      repeatAt=now+(dir===lastDirection?125:335);
    }
  }
  lastDirection=dir;
  previousButtons=pressed;
}

let lastFrame = performance.now();
function draw(now) {
  const dt = Math.max(0, (now - lastFrame) / 1000);
  lastFrame = now;
  pollController(now,dt);
  view.moving = Boolean(controlling() && (analog.forward||analog.strafe||keys.has('KeyW')!==keys.has('KeyS')||keys.has('KeyA')!==keys.has('KeyD')));
  view.firing = Boolean(controlling() && now < fireUntil);
  if (noticeUntil && now >= noticeUntil) { $('announcement').textContent = ''; noticeUntil = 0; }
  if (damageUntil) {
    $('damage').style.opacity = Math.max(0, (damageUntil - now) / 230);
    if (damageUntil <= now) damageUntil = 0;
  }
  view.reduceMotion = settings.motion==='On';
  view.body = controlling() ? predictor.predict(self, state.time, now, arena) : self;
  if (self) {
    if (!fpsTime) fpsTime=now;
    else frames++;
    if (now-fpsTime>=1000) {
      $('frame-rate').textContent=Math.round(frames*1000/(now-fpsTime))+' FPS';
      frames=0; fpsTime=now;
    }
    const body=view.body;
    const ready=body.hookReady<=state.time;
    $('hook').classList.toggle('ready',ready);
    $('hook').classList.toggle('target',ready && Boolean(hookTarget(body,view.yaw,view.pitch,arena)));
    $('fuel').style.transform='scaleX('+body.fuel+')';
    $('move-event').toggleAttribute('hidden',now>=moveUntil);
    $('pickup-event').toggleAttribute('hidden',now>=pickupUntil);
    const speed = Math.hypot(view.body.vx, view.body.vz);
    const velocity = String(Math.round(speed));
    if ($('velocity').textContent !== velocity) $('velocity').textContent = velocity;
    const charge = Math.min(1, Math.max(0, 1 - (self.nextDodge - state.time) / dashCooldown));
    $('dash-fill').style.transform = 'scaleX(' + charge + ')';
    $('mobility').classList.toggle('ready', charge === 1 && self.airDash);
    $('mobility').classList.toggle('boost', speed > runSpeed + .5);
    const status = body.hook?'Grapple':body.jet?'Jetpack':now < dashUntil ? 'Dashing' : !self.grounded ? (self.airJump ? 'Airborne' : 'Double jump') : 'Dash';
    if ($('dash-state').textContent !== status) $('dash-state').textContent = status;
    $('rush').style.opacity = view.reduceMotion ? 0 : Math.max(0, (dashUntil - now) / 245);
    $('hit-marker').toggleAttribute('hidden',now >= hitUntil);
    $('crosshair').classList.toggle('fired', view.firing);
  }
  if (state && world && loadedMap===state.map) {
    world.draw(sceneState,id,view,dt);
    if (world.overBudget && automatic) {
      $('saved').textContent='Frame rate low · Using Fast';
      setRenderer('fast');
    }
  }
  requestAnimationFrame(draw);
}

let software;
let automatic=false, renderer='', loadedMap, layer, generation=0;
function softwareOnly() {
  const probe=document.createElement('canvas').getContext('webgl2');
  if (!probe) return true;
  const info=probe.getExtension('WEBGL_debug_renderer_info');
  const name=info?probe.getParameter(info.UNMASKED_RENDERER_WEBGL):probe.getParameter(probe.RENDERER);
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|software|softpipe/i.test(name);
}


// Keep the pointer lock target stable across live renderer changes.
async function setRenderer(requested) {
  const token=++generation;
  automatic=false;
  const fast=requested==='fast'||(requested!=='native'&&(software??=softwareOnly()));
  if (fast && requested==='high') $('saved').textContent='Hardware WebGL unavailable · Using Fast';
  const next=fast?'fast':'high';
  const map=config.map;
  if(next===renderer&&loadedMap===map) {
    automatic=requested!=='native'&&!fast;
    displayFailed=false;
    $('loading-arena').hidden=true;
    if(!socket)ready(true,readyLabel);
    return;
  }
  if(loadedMap!==map){
    if(!socket)ready(false,'Loading…');
    else {
      $('loading-arena').textContent='Loading '+mapName(map)+'…';
      $('loading-arena').hidden=false;
    }
  }
  const replacement=document.createElement('canvas');
  replacement.className='render-layer';
  replacement.setAttribute('aria-hidden','true');
  try {
    const module=fast?await import('./fast.js'):await import('./world.js');
    if(token!==generation) return;
    const fresh=await module.createWorld(replacement,map);
    if(token!==generation) {fresh.dispose?.();return;}
    if(!socket)fresh.prepare?.(innerWidth/Math.max(1,innerHeight));
    layer?.remove();
    world?.dispose?.();
    replacement.id=fast?'fast-layer':'high-layer';
    canvas.after(replacement);
    layer=replacement;
    world=fresh;
    renderer=next;loadedMap=map;
    automatic=requested!=='native'&&!fast;
    displayFailed=false;
    $('loading-arena').hidden=true;
    if (!socket) ready(true,readyLabel);
    if (!self && !document.body.dataset.page && !document.activeElement.matches('input')) menus.show();
  } catch (error) {
    if(token!==generation) return;
    console.warn('Display unavailable',error);
    if (!fast) {
      $('saved').textContent='High unavailable · Using Fast';
      return setRenderer('fast');
    }
    if(!world||loadedMap!==map) {
      if(socket)showLobby('Arena unavailable. Reload to retry.');
      displayFailed=true;
      ready(true,'Retry');
      $('lobby-feedback').textContent='Arena unavailable. Reload to retry.';
    }
  }
}

function apply(key) {
  setVolume(settings.volume);
  setAnnouncer(settings.announcer);
  $('frame-rate').hidden=settings.fps==='Off';
  $('feed').hidden=settings.feed==='Off';
  if ($('feed').hidden) $('feed').replaceChildren();
  document.body.classList.toggle('still',settings.motion==='On');
  document.documentElement.style.setProperty('--hud-scale',({Small:.85,Normal:1,Large:1.18})[settings.size]);
  document.documentElement.style.setProperty('--reticle',({White:'#fff',Amber:'#ffbc4b',Mint:'#56ffbd'})[settings.reticle]);
  if (key==='quality') {
    url.searchParams.delete('quality');
    history.replaceState(null,'',url);
    setRenderer(settings.quality.toLowerCase());
  }
}
const menus=createMenus(settings,{apply,start,resume,invite,acceptSetup,closeBoard,
  leave:()=>showLobby(),scores:()=>{boardOpen=true;updatePanels();}});
apply();
function preferredQuality(){
  const quality=url.searchParams.get('quality');
  return ['fast','high','native'].includes(quality)?quality:settings.quality.toLowerCase();
}
setRenderer(preferredQuality());
requestAnimationFrame(draw);
