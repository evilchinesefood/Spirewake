import { Predictor } from './prediction.js';
import { dashCooldown, runSpeed } from '../shared/movement.js';
import { setSound, sound, wakeSound } from './audio.js';

const predictor = new Predictor();
const $ = (id) => document.getElementById(id);
const canvas = $('world');
const weaponNames = ['', 'Sniper rifle', 'Shock rifle', 'Rocket launcher'];
const teamNames = ['Red', 'Blue'];
const movement = { KeyW: 'forward', KeyS: 'back', KeyA: 'left', KeyD: 'right' };
const keys = new Set();
const lastTap = new Map();
const view = { yaw: 0, pitch: 0, weapon: 2, zoom: false, moving: false, firing: false };
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const url = new URL(location.href);
let room = url.searchParams.get('room')?.trim().toUpperCase();
if (!/^[A-Z0-9-]{3,24}$/.test(room || '')) {
  if (url.searchParams.has('room')) $('lobby-feedback').textContent = 'That room code is invalid. Play to start a new room.';
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  room = Array.from(crypto.getRandomValues(new Uint8Array(6)), n => alphabet[n % alphabet.length]).join('');
}
url.searchParams.set('room', room);
history.replaceState(null, '', url);
$('room-code').textContent = room;

function preference(key, fallback) {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}

function savePreference(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Private sessions can still play. */ }
}

$('callsign').value = preference('twin-spire-name', 'Pilot');
let audible = preference('twin-spire-sound', 'on') === 'on';
function updateSound() {
  setSound(audible);
  $('audio-toggle').setAttribute('aria-pressed', String(audible));
  $('audio-toggle').querySelector('use').setAttribute('href', audible ? '#sound' : '#mute');
  $('audio-toggle').querySelector('span').textContent = audible ? 'Sound on' : 'Sound off';
}
updateSound();
$('audio-toggle').addEventListener('click', () => {
  audible = !audible;
  savePreference('twin-spire-sound', audible ? 'on' : 'off');
  updateSound();
  wakeSound();
  if (audible) sound('flag', .55);
});

let inviteOrigin = location.origin;
if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  fetch('/network.json').then(response => response.ok ? response.json() : null).then(config => {
    if (config?.lanOrigin) inviteOrigin = new URL(config.lanOrigin).origin;
  }).catch(() => {});
}
let inviteReset;
$('invite').addEventListener('click', async () => {
  const link = new URL(location.pathname, inviteOrigin);
  link.searchParams.set('room', room);
  try {
    await navigator.clipboard.writeText(link.href);
    $('invite').querySelector('span').textContent = 'Invite copied';
    clearTimeout(inviteReset);
    inviteReset = setTimeout(() => { $('invite').querySelector('span').textContent = 'Copy invite'; }, 2000);
  } catch {
    $('invite-link').value = link.href;
    $('invite-dialog').showModal();
    $('invite-link').select();
  }
});
$('controls-open').addEventListener('click', () => $('controls-dialog').showModal());
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
    }
  });
}

let world;
let displayFailed = false;
let socket = null;
let connectTimer;
let id = null;
let state = null;
let self = null;
let buttons = { fire: false, alt: false };
const pulseUntil = { fire: 0, alt: 0 };
let jump = false;
let dodge = null;
let tabHeld = false;
let fireUntil = 0;
let hitUntil = 0;
let dashUntil = 0;
let damageUntil = 0;
let noticeUntil = 0;
let boardKey = '';
let weaponShown = 0;
let lastWheelAt = -Infinity;
const locked = () => document.pointerLockElement === canvas;
const controlling = () => locked() && state?.phase === 'playing' && self?.alive;

function sendInput() {
  if (socket?.readyState !== WebSocket.OPEN || !self?.alive || state?.phase !== 'playing') return;
  const active = controlling();
  const now = performance.now();
  const input = {
    type: 'input',
    forward: active ? Number(keys.has('KeyW')) - Number(keys.has('KeyS')) : 0,
    strafe: active ? Number(keys.has('KeyD')) - Number(keys.has('KeyA')) : 0,
    yaw: view.yaw, pitch: view.pitch, weapon: view.weapon,
    fire: active && (buttons.fire || now < pulseUntil.fire),
    alt: active && (buttons.alt || now < pulseUntil.alt),
    jump: active && jump, dodge: active ? dodge : null,
  };
  predictor.record(input, now);
  socket.send(JSON.stringify(input));
  jump = false;
  dodge = null;
}
setInterval(() => { if (controlling()) sendInput(); }, 1000 / 30);

function clearControls() {
  keys.clear();
  lastTap.clear();
  buttons = { fire: false, alt: false };
  pulseUntil.fire = 0;
  pulseUntil.alt = 0;
  jump = false;
  dodge = null;
  tabHeld = false;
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
document.addEventListener('pointerlockchange', () => {
  if (!locked()) clearControls();
  updatePanels();
});
window.addEventListener('blur', () => {
  clearControls();
  if (locked()) document.exitPointerLock();
});
$('resume').addEventListener('click', () => { wakeSound(); requestMouse(); });

function showLobby(message = '') {
  const previousSocket = socket;
  socket = null;
  clearTimeout(connectTimer);
  state = null;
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
  if (previousSocket && previousSocket.readyState < WebSocket.CLOSING) previousSocket.close();
  $('callsign').disabled = false;
  $('play').disabled = false;
  $('play').querySelector('span').textContent = message ? 'Retry' : 'Play';
  $('lobby-feedback').textContent = message;
  updatePanels();
}
$('leave').addEventListener('click', () => showLobby());
$('join-form').addEventListener('submit', event => {
  event.preventDefault();
  if (displayFailed) { location.reload(); return; }
  if (socket || !world) return;
  const name = $('callsign').value.trim() || 'Pilot';
  $('callsign').value = name;
  $('callsign').blur();
  savePreference('twin-spire-name', name);
  wakeSound();
  $('lobby-feedback').textContent = '';
  $('callsign').disabled = true;
  $('play').disabled = true;
  $('play').querySelector('span').textContent = 'Joining…';
  const endpoint = new URL('/socket', location.href);
  endpoint.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  endpoint.searchParams.set('room', room);
  endpoint.searchParams.set('name', name);
  let connection;
  try { connection = new WebSocket(endpoint); }
  catch { showLobby('Could not open a connection. Confirm the server is running and retry.'); return; }
  socket = connection;
  requestMouse();
  connectTimer = setTimeout(() => { if (socket === connection && !self) showLobby('The room did not answer. Check the server and retry.'); }, 12000);
  connection.addEventListener('message', ({ data }) => {
    if (connection !== socket) return;
    const packet = JSON.parse(data);
    if (packet.type === 'error') { showLobby(packet.message || 'Unable to join this room.'); return; }
    if (packet.type === 'welcome') {
      id = packet.id;
      room = packet.room;
      url.searchParams.set('room', room);
      history.replaceState(null, '', url);
      $('room-code').textContent = room;
    }
    if (packet.type === 'state' && id !== null) receiveState(packet.state);
  });
  connection.addEventListener('close', () => { if (connection === socket) showLobby('Disconnected from the room. Retry to rejoin the match.'); });
  connection.addEventListener('error', () => { if (connection === socket) showLobby('Could not reach the room. Check the server and retry.'); });
});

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
  if (number !== view.weapon) {
    pulseUntil.fire = 0;
    pulseUntil.alt = 0;
  }
  view.weapon = number;
  view.zoom = number === 1 && buttons.alt;
  $('scope').hidden = !view.zoom;
  showWeapon();
  sendInput();
}

document.addEventListener('keydown', event => {
  if (!locked() || !self) return;
  if (event.code === 'Tab') {
    event.preventDefault();
    tabHeld = true;
    updatePanels();
    return;
  }
  if (!controlling()) return;
  if (movement[event.code]) {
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
  if (!controlling()) return;
  const sensitivity = view.zoom ? .00072 : .0022;
  view.yaw -= event.movementX * sensitivity;
  view.pitch = Math.max(-1.48, Math.min(1.48, view.pitch - event.movementY * sensitivity));
});
function mouseButton(event, pressed) {
  if ((!controlling() && pressed) || ![0, 2].includes(event.button)) return;
  if (pressed) event.preventDefault();
  const key = event.button === 0 ? 'fire' : 'alt';
  if (buttons[key] === pressed) return;
  buttons[key] = pressed;
  // Keep a short click alive across one simulation tick. Scope follows the button itself.
  if (pressed && (key === 'fire' || view.weapon !== 1)) pulseUntil[key] = performance.now() + 35;
  view.zoom = controlling() && view.weapon === 1 && buttons.alt;
  $('scope').hidden = !view.zoom;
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
  selectWeapon(1 + (view.weapon - 1 + (event.deltaY > 0 ? 1 : 2)) % 3);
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

function receiveState(next) {
  const previous = state;
  const oldSelf = self;
  state = next;
  self = state.players.find(player => player.id === id);
  if (!self) return;
  clearTimeout(connectTimer);
  const freshRound = !previous || previous.round !== state.round;
  const spawned = freshRound || (!oldSelf?.alive && self.alive);
  predictor.sync(self, performance.now(), spawned || !self.alive);
  if (spawned) {
    dashUntil = hitUntil = damageUntil = 0;
    $('damage').style.opacity = '0';
    view.yaw = self.yaw;
    view.pitch = self.pitch;
    view.weapon = self.weapon;
    fireUntil = 0;
    clearControls();
    if (freshRound) showNotice('You are on ' + teamNames[self.team] + ' team', 'join');
  }
  if (oldSelf && !freshRound) {
    if (oldSelf.alive && !self.alive) {
      clearControls();
      sound('eliminated');
    } else if (self.hp < oldSelf.hp && self.alive) {
      damageUntil = performance.now() + 230;
      sound('hit');
    }
    if (self.nextDodge > oldSelf.nextDodge) {
      dashUntil = performance.now() + 245;
      sound('dash');
    }
    if (self.vy > 7 && self.vy > oldSelf.vy + 2) sound('jump', .55);
    if (!oldSelf.grounded && self.grounded && oldSelf.vy < -4) sound('land', .6);
    for (const flag of state.flags) {
      const oldFlag = previous.flags.find(other => other.team === flag.team);
      if (!oldFlag || (oldFlag.state === flag.state && oldFlag.carrier === flag.carrier)) continue;
      if (flag.carrier === id) showNotice('You have the ' + teamNames[flag.team] + ' flag', 'flag');
      else if (flag.team === self.team && flag.state === 'carried') showNotice('Your flag was taken', 'flag');
      else if (flag.team === self.team && flag.state === 'home') showNotice('Your flag is home', 'flag');
    }
    state.score.forEach((score, team) => { if (score > previous.score[team]) showNotice(teamNames[team] + ' team captured', 'score'); });
    const knownEffects = new Set(previous.effects.map(fx => fx.id));
    for (const fx of state.effects) if (!knownEffects.has(fx.id)) {
      if (fx.kind === 'impact') {
        if (fx.owner === id && fx.victim !== id) {
          hitUntil = performance.now() + (fx.lethal ? 350 : 180);
          $('hit-marker').classList.toggle('lethal', fx.lethal);
          $('hit-number').textContent = fx.amount;
          if (fx.lethal) showNotice('Eliminated  /  ' + state.players[fx.victim].name, 'frag');
          else sound('confirm');
        }
      } else {
        playAction(fx, fx.kind, self, fx.kind !== 'blast' && fx.kind !== 'combo');
      }
    }
  }
  if (state.phase === 'results' && previous?.phase !== 'results') clearControls();
  $('red-score').textContent = state.score[0];
  $('blue-score').textContent = state.score[1];
  for (const flag of state.flags) $(flag.team ? 'blue-flag' : 'red-flag').textContent = { home: 'Home', dropped: 'Dropped', carried: 'Taken' }[flag.state];
  $('allegiance').textContent = teamNames[self.team] + ' team';
  $('vitals').className = self.team ? 'blue' : 'red';
  const hp = Math.max(0, Math.ceil(self.hp));
  $('hp').textContent = hp;
  const track = document.querySelector('.health-track');
  track.setAttribute('aria-valuenow', hp);
  track.firstElementChild.style.width = Math.min(100, hp) + '%';
  const carrying = state.flags.some(flag => flag.carrier === id);
  const ownFlag = state.flags.find(flag => flag.team === self.team);
  $('objective').textContent = carrying ? (ownFlag?.state === 'home' ? 'Bring the flag to your stand' : 'Recover your flag to score') : '';
  if (!self.alive) $('respawn-time').textContent = 'Back at base in ' + Math.max(1, Math.ceil(self.respawn)) + 's';
  showWeapon();
  updatePanels();
}

function updateBoard(results) {
  const title = results && state.winner != null ? teamNames[state.winner] + ' team wins' : 'Scoreboard';
  $('board-title').textContent = title;
  $('board-kicker').textContent = results ? 'Round complete' : 'Capture the flag';
  $('board-footer').textContent = results ? 'Next round in ' + Math.max(1, Math.ceil(state.remaining)) + 's' : 'Release Tab to close';
  const roster = results ? state.finalStandings : state.players;
  const key = JSON.stringify([results, state.score, id, roster.map(p => [p.id, p.team, p.name, p.bot, p.captures, p.kills, p.deaths])]);
  if (boardKey === key) return;
  boardKey = key;
  for (let team = 0; team < 2; team++) {
    const name = team ? 'blue' : 'red';
    $('board-' + name + '-score').textContent = state.score[team];
    const rows = roster.filter(p => p.team === team).sort((a, b) => b.captures - a.captures || b.kills - a.kills || a.deaths - b.deaths || a.id - b.id).map(p => {
      const row = document.createElement('tr');
      const isSelf = !results && p.id === id;
      row.classList.toggle('self', isSelf);
      const playerName = row.insertCell();
      playerName.textContent = p.name;
      playerName.title = p.name;
      if (p.bot || isSelf) {
        const tag = document.createElement('small');
        tag.textContent = isSelf ? 'YOU' : 'BOT';
        playerName.append(tag);
      }
      for (const value of [p.captures, p.kills, p.deaths]) row.insertCell().textContent = value;
      return row;
    });
    $('board-' + name).replaceChildren(...rows);
  }
}

function updatePanels() {
  const results = state?.phase === 'results';
  const mode = !self ? 'lobby' : results ? 'results' : locked() ? 'playing' : 'pause';
  const oldMode = document.body.dataset.screen;
  if (mode !== oldMode) {
    document.body.dataset.screen = mode;
    $('menu-location').textContent = mode === 'pause' ? 'Match menu' : 'Private lobby';
  }
  $('lobby').hidden = mode !== 'lobby';
  $('pause').hidden = mode !== 'pause';
  if (mode === 'pause' && oldMode !== mode) $('resume').focus({ preventScroll: true });
  $('hud').hidden = mode !== 'playing';
  $('scores').hidden = !(results || (mode === 'playing' && tabHeld));
  $('respawn-panel').hidden = mode !== 'playing' || self?.alive || tabHeld;
  $('crosshair').hidden = !self?.alive;
  $('scope').hidden = !controlling() || !view.zoom;
  if (!$('scores').hidden) updateBoard(results);
}

let lastFrame = performance.now();
function draw(now) {
  const dt = Math.min(.075, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  view.moving = Boolean(controlling() && keys.size);
  view.firing = Boolean(controlling() && now < fireUntil);
  if (noticeUntil && now >= noticeUntil) { $('announcement').textContent = ''; noticeUntil = 0; }
  if (damageUntil) {
    $('damage').style.opacity = Math.max(0, (damageUntil - now) / 230);
    if (damageUntil <= now) damageUntil = 0;
  }
  view.reduceMotion = motionPreference.matches;
  view.body = controlling() ? predictor.predict(self, state.time, now) : self;
  if (self) {
    const speed = Math.hypot(view.body.vx, view.body.vz);
    const velocity = String(Math.round(speed));
    if ($('velocity').textContent !== velocity) $('velocity').textContent = velocity;
    const charge = Math.min(1, Math.max(0, 1 - (self.nextDodge - state.time) / dashCooldown));
    $('dash-fill').style.transform = 'scaleX(' + charge + ')';
    $('mobility').classList.toggle('ready', charge === 1 && self.airDash);
    $('mobility').classList.toggle('boost', speed > runSpeed + .5);
    const status = now < dashUntil ? 'Dashing' : !self.grounded ? (self.airJump ? 'Airborne' : 'Double jump') : 'Dash';
    if ($('dash-state').textContent !== status) $('dash-state').textContent = status;
    $('rush').style.opacity = motionPreference.matches ? 0 : Math.max(0, (dashUntil - now) / 245);
    $('hit-marker').hidden = now >= hitUntil;
    $('crosshair').classList.toggle('fired', view.firing);
  }
  world.draw(state, id, view, !state && motionPreference.matches ? 0 : dt);
  requestAnimationFrame(draw);
}

async function startDisplay() {
  try {
    const { createWorld } = await import('./world.js');
    world = createWorld(canvas);
    world.draw(null, null, view, 0);
    $('play').disabled = false;
    requestAnimationFrame(draw);
  } catch (error) {
    console.error('Arena display could not start', error);
    displayFailed = true;
    $('play').disabled = false;
    $('play').querySelector('span').textContent = 'Retry';
    $('lobby-feedback').textContent = 'The arena display could not start. Enable WebGL in a desktop browser, then retry.';
  }
}
startDisplay();
