import { move } from '../shared/movement.js';

// Replay only unacknowledged input. Always start on an authoritative position,
// and bound prediction if packets stall. Never predict damage, shots or flags.
export class Predictor {
  sequence = 0;
  history = [];
  base = null;

  record(input, time) {
    input.seq = ++this.sequence;
    this.history.push({input, time});
    if (this.history.length > 60) this.history.shift();
  }

  sync(player, time, reset) {
    if (reset) {
      this.history.length = 0;
      this.base = null;
    }
    while (this.history.length && this.history[0].input.seq <= player.ack) {
      this.base = this.history.shift().input;
    }
    this.time = time;
  }

  predict(player, serverTime, now, arena) {
    if (!this.base && !this.history.length) return player;
    const body = {...player};
    let clock = Math.max(now - 160, Math.min(this.time, this.history[0]?.time ?? now));
    let held = this.base && {...this.base, jump: false, dodge: null};
    function advance(until) {
      while (clock < until) {
        const step = Math.min(until - clock, 1000 / 60);
        clock += step;
        serverTime += step / 1000;
        if (held) {
          move(body, held, serverTime, step / 1000, arena);
          held.jump = false;
          held.dodge = null;
        }
      }
    }
    for (const {time, input} of this.history) {
      advance(Math.min(time, now));
      held = {...input, jump: held?.jump || input.jump, dodge: held?.dodge || input.dodge};
    }
    advance(now);
    return body;
  }
}
