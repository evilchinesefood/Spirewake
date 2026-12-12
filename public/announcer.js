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

// A single consumer. The Web Audio source's ended event releases the slot,
// even if the browser was suspended or the main thread missed a frame.
export class Announcer {
  pending = [];
  busy = false;

  constructor(play) {
    this.play = play;
  }

  clearPending() {
    this.pending.length = 0;
  }

  enqueue(keys) {
    if (!keys.length) return;
    const finalScore = keys.includes('win') || keys.includes('loss');
    for (const key of keys) {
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
