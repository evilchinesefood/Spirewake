// Resolve team-specific text once on receipt. A player's frag medals stay local.
export function lineFor(call, player) {
  if (call.player != null && call.player !== player.id) return null;
  if (call.flag != null) return (call.flag === player.team ? 'our' : 'their') + call.kind;
  if (call.leader != null) {
    if (call.kind === 'result') return call.leader === player.id ? 'win' : 'loss';
    if (call.kind === 'leadChange') {
      if (call.leader === player.id) return 'lead';
      return call.overtaken.includes(player.id) ? 'behind' : null;
    }
  }
  if (call.kind === 'leadChange') return call.team === player.team ? 'lead' : 'behind';
  if (call.kind === 'result') return call.team === player.team ? 'win' : 'loss';
  return call.kind;
}

export class CallFeed {
  last = 0;

  read(state, player, joining = false) {
    if (joining) this.last = 0;
    const lines = [];
    for (const call of state.calls) {
      if (call.id <= this.last) continue;
      this.last = call.id;
      // Late joiners hear the current countdown digit, never past kills or scores.
      if (joining && (call.kind !== ['start','one','two','three'][Math.ceil(state.countdown)]
          || state.time - call.at > (state.countdown ? .96 : .18))) continue;
      const line = lineFor(call, player);
      if (line) lines.push(line);
    }
    return lines;
  }
}

function priority(key) {
  if (['win','loss','start','three','two','one','overtime'].includes(key)) return 6;
  if (['minute','thirty','ten','blood'].includes(key)) return 5;
  if (['spree','rampage','dominating','unstoppable'].includes(key)) return 4;
  if (key.endsWith('Kill') || key === 'annihilation') return 3;
  if (key === 'headshot') return 2;
  return 1; // Keep flags and lead changes in chronological order.
}

// Key calls use match time, so a stalled tab never wakes up to a string of
// overdue reports. The HUD and the underlying event feed stay at full detail.
const decisive = ['win','loss','overtime','start','ourCaptured','theirCaptured','ten'];
const highlights = ['blood','unstoppable','dominating','rampage','spree',
  'annihilation','pentaKill','quadKill','tripleKill','doubleKill','ourTaken','headshot','lead'];
const repeatDelay = {ourTaken: 18, headshot: 15, lead: 20};

class KeyCalls {
  takenAt = null;
  quietUntil = 0;
  repeatAt = new Map();

  select(keys, now) {
    // The flag icon and warning sound are immediate. Only speak if the
    // carrier gets away, cancelling even a same-packet drop or return.
    for (const key of keys) {
      if (key === 'ourTaken') this.takenAt = now;
      if (key === 'ourDropped' || key === 'ourReturned' || key === 'ourCaptured') this.takenAt = null;
    }
    const theft = this.takenAt != null && now - this.takenAt >= .8;
    if (!keys.length && !theft) return;
    const warn = theft && now - this.takenAt < 2;
    if (theft) this.takenAt = null;

    // One line per burst. A final score gets just the result, and a spree
    // wins over a simultaneous headshot and lead change.
    let key = decisive.find(k => keys.includes(k));
    if (!key && now >= this.quietUntil) {
      key = highlights.find(k => (k === 'ourTaken' ? warn : keys.includes(k)) &&
        now >= (this.repeatAt.get(k) ?? 0));
    }
    if (!key) return;
    this.quietUntil = now + (key === 'start' ? 1.5 : 7);
    if (repeatDelay[key]) this.repeatAt.set(key, now + repeatDelay[key]);
    return key;
  }
}

// A single consumer. The Web Audio source's ended event releases the slot,
// even if the browser was suspended or the main thread missed a frame.
export class Announcer {
  pending = [];
  busy = false;
  mode = 'Key calls';
  highlights = new KeyCalls();

  constructor(play) {
    this.play = play;
  }

  clearPending() {
    this.pending.length = 0;
    this.highlights = new KeyCalls();
  }

  setMode(mode) {
    if (mode === this.mode) return;
    this.clearPending();
    this.mode = mode;
  }

  enqueue(keys, now = performance.now() / 1000) {
    if (this.mode === 'Off') return;
    if (this.mode === 'Key calls') {
      const key = this.highlights.select(keys, now);
      if (!key) return;
      // Never build a backlog. Finish the current line, then play only
      // the most recent important event.
      this.pending.length = 0;
      this.pending.push({key});
      this.advance();
      return;
    }
    if (!keys.length) return;
    const finalScore = keys.includes('win') || keys.includes('loss');
    // Full can have several reports waiting in a hectic CTF match. Never
    // read an old score or flag position over the results screen.
    if (finalScore) this.pending.length = 0;
    for (const key of keys) {
      if (finalScore && key !== 'win' && key !== 'loss' && !key.endsWith('Captured')) continue;
      const rank = finalScore && key.endsWith('Captured') ? 6 : priority(key);
      this.pending.push({key,rank});
    }
    this.pending.sort((a,b)=>b.rank-a.rank);
    this.advance();
  }

  advance() {
    if (this.busy || !this.pending.length) return;
    this.busy = true;
    this.play(this.pending.shift().key, () => {
      this.busy = false;
      this.advance();
    });
  }
}
