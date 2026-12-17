import { randomBytes } from 'node:crypto';
import { FIELD, BITE_RANGE, DEFAULT_SETTINGS, COUNTDOWN, SPEED, move } from './public/rules.js';

const id = () => randomBytes(6).toString('hex');
const random = (r) => (2 * Math.random() - 1) * r;
const pick = items => items[Math.floor(Math.random() * items.length)];
const limit = (n, max) => Math.min(max, Math.max(-max, n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const point = () => ({x: random(FIELD.x - .4), z: random(FIELD.z - .4)});
const byDistance = a => (b, c) => distance(a, b) - distance(a, c);
const round = n => Math.round(n * 100) / 100;
const towards = (a, b) => ({ x: b.x - a.x, z: b.z - a.z });

function walk(a, dest, speed, dt) {
  const d = towards(a, dest);
  move(a, d.x, d.z, Math.min(speed, Math.hypot(d.x, d.z) / dt), dt);
}

function unit(type, at, owner) {
  return {
    id: id(), type, ...at, owner, alive: true, angle: random(Math.PI),
    coat: pick([0, 0, 0, 1, 1, 2, 3]), rest: Math.random() * 2,
    input: [0, 0], changes: [], ack: 0, since: 0,
    cooldown: {shoot: 0, dog: 0, whistle: 0, eat: 0}
  };
}

export class Match {
  constructor(players, emit, settings = DEFAULT_SETTINGS) {
    this.emit = emit;
    this.settings = Object.freeze({...settings});
    this.time = -COUNTDOWN;
    this.units = [];
    this.characters = new Map();
    this.winner = null;
    this.dog = null;
    this.call = null;
    const wolves = players.filter(p => p.role === 'wolf').length;
    const shepherds = players.length - wolves;
    const count = 12 + 2 * (wolves - 1);
    const spots = [];
    for (let i = 0; i < count + wolves; i++) {
      let spot = point();
      for (let n = 0; n < 80 && (Math.hypot(spot.x, spot.z) < 2 ||
        spots.some(s => distance(s, spot) < 1.75)); n++) spot = point();
      spots.push(spot);
    }
    let index = 0;
    for (const p of players) {
      const loc = p.role === 'wolf' ? spots.pop() : {x: (index++ - (shepherds - 1)/2) * 1.7, z: 0};
      const avatar = unit(p.role, loc, p.id);
      avatar.bot = p.bot;
      avatar.angle = p.role === 'shepherd' ? .25 : avatar.angle;
      this.characters.set(p.id, avatar);
      this.units.push(avatar);
    }
    for (const spot of spots) this.units.push(unit('sheep', spot));
    // The public list, spawn positions, coats and IDs must never encode wolf identity.
    for (let i = this.units.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.units[i], this.units[j]] = [this.units[j], this.units[i]];
    }
    this.nextCall = 6;
    this.nextShot = 18;
    this.nextDog = 25;
  }

  living(type) {
    return this.units.filter(u => u.alive && (!type || u.type === type));
  }

  end(winner, reason) {
    if (this.winner) return;
    this.winner = winner;
    this.emit({type: 'end', winner, reason, time: Math.floor(Math.max(0, this.time)),
      sheep: this.living('sheep').length, wolves: this.living('wolf').length});
  }

  check() {
    if (!this.living('wolf').length) this.end('shepherd', 'All disguised wolves are out.');
    else if (!this.living('shepherd').length) this.end('wolf', 'The last shepherd left the meadow.');
    else if (!this.living('sheep').length) this.end('wolf', 'The last sheep is gone.');
    else if (this.time >= this.settings.round) this.end('wolf', 'Time’s up! A wolf survived.');
  }

  leave(player) {
    const u = this.characters.get(player);
    if (!u) return;
    u.alive = false;
    this.characters.delete(player);
    this.check();
  }

  // Record transitions at server receipt time so even taps shorter than one
  // simulation step count. Clients supply direction and a receipt ID only.
  steer(player, x, z, seq, offset) {
    const a=this.characters.get(player);
    if (!a?.alive || this.winner) return;
    a.changes.push({x,z,seq,offset});
  }

  resetInputs() {
    for (const a of this.characters.values()) {
      a.changes.length=0;
      a.input=[0,0];
      a.ack=0;
      a.since=Math.max(0,this.time);
    }
  }

  advancePlayer(a,dt) {
    const start=this.time-dt;
    let cursor=Math.max(0,start);
    for (const change of a.changes) {
      const at=Math.max(cursor, Math.min(this.time,start+change.offset));
      if (at>cursor) move(a,...a.input,SPEED[a.type],at-cursor);
      a.input=[change.x,change.z];
      a.ack=change.seq;
      a.since=at;
      cursor=at;
    }
    a.changes.length=0;
    if (this.time>cursor) move(a,...a.input,SPEED[a.type],this.time-cursor);
  }

  action(player, action, target) {
    const a = this.characters.get(player);
    if (this.winner || !a?.alive || this.time < 0) return;
    if (a.cooldown[action] > this.time) return;
    if (a.type === 'shepherd') {
      if (action === 'whistle' || action === 'dog') {
        if (this.call) return 'Wait for the flock to settle.';
        a.cooldown[action] = this.time + this.settings[action];
        this.call = {action, source: a, until: this.time + Math.min(5, this.settings[action])};
        if (action === 'dog') {
          this.dog = unit('dog', {x: a.x, z: a.z + .45});
          this.dog.target = pick(this.living('sheep'));
        }
        for (const b of this.living()) {
          b.dest = null;
          b.rest = 0;
          b.delay = this.time + Math.random() * .55;
          b.offset = {x: random(2), z: random(2)};
        }
        this.emit({type:'effect', action, x:a.x, z:a.z});
      } else if (action === 'shoot') {
        const b = this.units.find(u => u.id === target && u.alive && u.type !== 'shepherd');
        if (!b) return 'Aim at a sheep.';
        a.angle = Math.atan2(b.x - a.x, b.z - a.z);
        a.cooldown.shoot = this.time + (b.type === 'wolf' ? this.settings.shoot : this.settings.miss);
        b.alive = false;
        this.emit({type:'effect', action, x:b.x, z:b.z, from:[a.x, a.z], wolf:b.type === 'wolf'});
        this.check();
      }
    } else if (a.type === 'wolf' && action === 'eat') {
      const b = this.living('sheep').sort(byDistance(a))[0];
      if (!b || distance(a, b) > BITE_RANGE) return 'Get closer to a sheep.';
      a.cooldown.eat = this.time + this.settings.eat;
      for (const u of this.living()) if (u !== b && distance(u, b) < 2.1) u.suspicion = (u.suspicion || 0) + 1;
      b.alive = false;
      this.emit({type:'effect', action, x:b.x, z:b.z});
      this.check();
    }
  }

  roam(a, dt) {
    if (this.call && this.time >= a.delay) {
      const {source, action} = this.call;
      if (action === 'whistle') {
        const goal = {x:source.x + a.offset.x, z:source.z + a.offset.z};
        if (distance(a, goal) > .22) walk(a, goal, SPEED.wolf, dt);
      } else {
        const d = towards(this.dog, a);
        move(a, d.x + a.offset.x, d.z + a.offset.z, SPEED.wolf, dt);
      }
    } else if (a.dest) {
      walk(a, a.dest, a.speed, dt);
      if (distance(a, a.dest) < .1) {
        a.dest = null;
        a.rest = .4 + Math.random() * 2.5;
      }
    } else if ((a.rest -= dt) <= 0) {
      a.dest = {x:limit(a.x + random(4), FIELD.x), z:limit(a.z + random(3), FIELD.z)};
      a.speed = 1.2 + Math.random() * 1.75;
    }
  }

  bot(a, dt) {
    if (a.type === 'wolf') {
      if (this.call || this.time < a.cooldown.eat - 2 || this.time < 5) return this.roam(a, dt);
      const target = this.living('sheep').sort(byDistance(a))[0];
      if (!target) return;
      if (distance(a, target) > 1.15) walk(a, target, 2.6, dt);
      this.action(a.owner, 'eat');
    } else {
      if (!a.dest || distance(a, a.dest) < .2) a.dest = point();
      walk(a, a.dest, 1.7, dt);
      if (this.time >= this.nextDog && !this.call) {
        this.action(a.owner, 'dog');
        this.nextDog = a.cooldown.dog;
      } else if (this.time >= this.nextCall && !this.call) {
        this.action(a.owner, 'whistle');
        this.nextCall = Math.max(a.cooldown.whistle, this.time + 16);
      }
      if (this.time >= this.nextShot) {
        // The practice shepherd suspects animals ignoring its call and sheep near a disappearance.
        const flock = this.living().filter(b => b.type !== 'shepherd');
        const target = flock.sort((b, c) => (c.suspicion || 0) - (b.suspicion || 0))[0];
        if (target) this.action(a.owner, 'shoot', target.id);
        this.nextShot = Math.max(a.cooldown.shoot, this.time + 15);
        for (const b of flock) b.suspicion = 0;
      }
    }
  }

  tick(dt) {
    if (this.winner) return;
    this.time = Math.min(this.settings.round, this.time + dt);
    if (this.time < 0) {
      for (const a of this.characters.values()) if (a.changes.length) this.advancePlayer(a,dt);
      return;
    }
    // Resolve survival before a bot or any other action can change the result.
    if (this.time >= this.settings.round) return this.check();
    if (this.call && this.time >= this.call.until) {
      if (this.call.source.bot) {
        for (const b of this.living()) {
          const far = distance(b, this.dog || this.call.source) > (this.dog ? 3 : 4);
          if (far !== !!this.dog) b.suspicion = (b.suspicion || 0) + 3;
        }
      }
      this.call = this.dog = null;
    }
    if (this.dog) {
      if (!this.dog.target?.alive || distance(this.dog, this.dog.target) < .8)
        this.dog.target = pick(this.living('sheep'));
      if (this.dog.target) walk(this.dog, this.dog.target, 4, dt);
    }
    const all = this.living();
    for (const a of all) {
      if (!a.alive || this.winner) continue;
      if (a.bot) this.bot(a, dt);
      else if (a.type === 'sheep') this.roam(a, dt);
      else this.advancePlayer(a,dt);
    }
    // Gentle separation keeps the flock targetable, including during a whistle.
    for (let i = 0; i < all.length; i++) {
      const a = all[i];
      for (const b of all.slice(i + 1)) {
        const d = distance(a, b);
        if (d >= 1.13) continue;
        // Flocking must not push a stationary shepherd across the meadow.
        const share = (a.type === 'shepherd') === (b.type === 'shepherd') ? .5 :
          (a.type === 'shepherd' ? 0 : 1);
        const k = (1.13 - d) * .96;
        const x = d ? (a.x - b.x) / d * k : k;
        const z = d ? (a.z - b.z) / d * k : 0;
        a.x = limit(a.x + x * share, FIELD.x);
        a.z = limit(a.z + z * share, FIELD.z);
        b.x = limit(b.x - x * (1 - share), FIELD.x);
        b.z = limit(b.z - z * (1 - share), FIELD.z);
      }
    }
  }

  snapshot(player) {
    const you = this.characters.get(player);
    const remaining = {};
    for (const [key, t] of Object.entries(you.cooldown)) remaining[key] = Math.ceil(Math.max(0, t - Math.max(0, this.time)));
    const all = this.living();
    if (this.dog) all.push(this.dog);
    return {
      type:'frame', time:round(this.time), secondsLeft:Math.ceil(this.settings.round - Math.max(0, this.time)),
      you:you.id, ack:you.ack, heldMs:Math.max(0,Math.round((this.time-you.since)*1000)),
      sheep:this.living('sheep').length,
      wolves:this.living('wolf').length, call:this.call?.action, remaining,
      team:you.type === 'wolf' ? this.living('wolf').map(b => b.id) : undefined,
      units:all.map(a => [a.id, a.type === 'wolf' ? 'sheep' : a.type,
        round(a.x), round(a.z), round(a.angle), a.coat])
    };
  }
}
