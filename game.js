import { FIELD, BITE_RANGE, DEFAULT_SETTINGS, COUNTDOWN, SPEED, move, movePlayer, MAPS, clearRocks, withinShot, OUT_OF_RANGE, flockSize } from './public/rules.js';

// The offline client runs the same simulation as a multiplayer room.
const id = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), n=>n.toString(16).padStart(2,'0')).join('');
export const AI = {
  easy:   {firstBite:10, wait:4, hunt:2.1, mimic:.47, call:10, callGap:22, aim:22, accuracy:.43, patrol:1.45},
  normal: {firstBite: 6, wait:1, hunt:2.7, mimic:.82, call: 6, callGap:16, aim:15, accuracy:.76, patrol:1.8},
  hard:   {firstBite: 3, wait:0, hunt:3.3, mimic:1,   call: 3, callGap:11, aim: 9, accuracy:1,   patrol:2.4}
};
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
  // Slide around the near edge of scenery instead of walking into its center.
  for (const [x,z,r] of a.rocks??[]) {
    const dx=x-a.x, dz=z-a.z, dist=Math.hypot(dx,dz);
    const forward=dx*d.x+dz*d.z;
    if(dist>r+1.15 || forward<=0) continue;
    const side=dx*d.z-dz*d.x;
    if(Math.abs(side)<(r+.47)*Math.hypot(d.x,d.z)) {
      const sign=side<0?-1:1;
      d.x=-sign*dz;
      d.z=sign*dx;
      break;
    }
  }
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
  constructor(players, emit, settings = DEFAULT_SETTINGS, map='meadow', difficulty='normal') {
    this.map=map;
    this.rocks=MAPS[map].rocks;
    this.ai=AI[difficulty];
    this.emit = emit;
    this.settings = Object.freeze({...DEFAULT_SETTINGS,...settings});
    this.time = -COUNTDOWN;
    this.units = [];
    this.characters = new Map();
    this.winner = null;
    this.dog = null;
    this.call = null;
    const wolves = players.filter(p => p.role === 'wolf').length;
    const shepherds = players.length - wolves;
    const count = flockSize(this.settings,wolves);
    const spots = [];
    for (let i = 0; i < count + wolves; i++) {
      let spot = this.point();
      for (let n = 0; n < 80 && (Math.hypot(spot.x, spot.z) < 2 ||
        spots.some(s => distance(s, spot) < 1.75)); n++) spot = this.point();
      spots.push(spot);
    }
    let index = 0;
    for (const p of players) {
      const loc = p.role === 'wolf' ? spots.pop() : {x: (index++ - (shepherds - 1)/2) * 1.7, z: 0};
      const avatar = unit(p.role, loc, p.id);
      avatar.bot = p.bot;
      if (p.bot) {
        avatar.nextBite=this.ai.firstBite+Math.random()*2;
        avatar.mimic=true;
      }
      avatar.angle = p.role === 'shepherd' ? .25 : avatar.angle;
      this.characters.set(p.id, avatar);
      this.units.push(avatar);
    }
    for (const spot of spots) this.units.push(unit('sheep', spot));
    for(const a of this.units) a.rocks=this.rocks;
    // The public list, spawn positions, coats and IDs must never encode wolf identity.
    for (let i = this.units.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.units[i], this.units[j]] = [this.units[j], this.units[i]];
    }
    this.nextCall=this.ai.call;
    this.nextShot=this.ai.aim;
    this.useDog=false;
    this.shooter=0;
  }

  point() {
    return clearRocks({...point(),rocks:this.rocks});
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
      if (at>cursor) movePlayer(a,...a.input,SPEED[a.type],at-cursor);
      a.input=[change.x,change.z];
      a.ack=change.seq;
      a.since=at;
      cursor=at;
    }
    a.changes.length=0;
    if (this.time>cursor) movePlayer(a,...a.input,SPEED[a.type],this.time-cursor);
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
          this.dog.rocks=this.rocks;
          this.dog.target = pick(this.living('sheep'));
        }
        for (const b of this.living()) {
          b.dest = null;
          b.rest = 0;
          b.delay = this.time + Math.random() * .55;
          b.offset = {x: random(2), z: random(2)};
          if (b.bot && b.type==='wolf') b.mimic=Math.random()<this.ai.mimic;
        }
        this.emit({type:'effect', action, x:a.x, z:a.z});
      } else if (action === 'shoot') {
        const b = this.units.find(u => u.id === target && u.alive && u.type !== 'shepherd');
        if (!b) return 'Aim at a sheep.';
        if (!withinShot(a,b,this.settings.shotRange)) return OUT_OF_RANGE;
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
    if (this.call && a.mimic!==false && this.time >= a.delay) {
      const {source, action} = this.call;
      if (action === 'whistle') {
        const goal = clearRocks({x:source.x + a.offset.x, z:source.z + a.offset.z,rocks:this.rocks});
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
      a.dest = clearRocks({x:limit(a.x + random(4), FIELD.x), z:limit(a.z + random(3), FIELD.z), rocks:this.rocks});
      a.speed = 1.2 + Math.random() * 1.75;
    }
  }

  bot(a, dt) {
    const ai=this.ai;
    if (a.type==='wolf') {
      if ((this.call && a.mimic) || this.time<a.nextBite) return this.roam(a,dt);
      const prey=this.living('sheep').sort(byDistance(a))[0];
      if (!prey) return;
      if (distance(a,prey)>BITE_RANGE) return walk(a,prey,ai.hunt,dt);
      this.action(a.owner,'eat');
      a.nextBite=a.cooldown.eat+ai.wait+Math.random()*.75;
      return;
    }
    if (!a.dest || distance(a,a.dest)<.2) a.dest=this.point();
    walk(a,a.dest,ai.patrol,dt);
    if (this.time>=this.nextCall && !this.call) {
      const call=this.useDog?'dog':'whistle';
      if (a.cooldown[call]<=this.time) {
        this.action(a.owner,call);
        this.nextCall=this.time+ai.callGap;
        this.useDog=!this.useDog;
      }
    }
    if (this.time<this.nextShot || a.cooldown.shoot>this.time) return;
    // Stagger the team's shots. A bot sees evidence around a disappearance
    // and missed calls, never the hidden identities of its targets.
    const hunters=this.living('shepherd').filter(b=>b.bot);
    if (hunters[this.shooter%hunters.length]!==a) return;
    const flock=this.living().filter(b=>b.type!=='shepherd');
    const nearby=flock.filter(b=>withinShot(a,b,this.settings.shotRange));
    if(!nearby.length) {
      // Close the gap without wasting the team's next shot.
      a.dest=flock.sort(byDistance(a))[0];
      return;
    }
    const best=Math.max(...nearby.map(b=>b.suspicion||0));
    const pool=Math.random()<ai.accuracy ? nearby.filter(b=>(b.suspicion||0)===best) : nearby;
    this.action(a.owner,'shoot',pick(pool).id);
    a.dest=null;
    this.shooter++;
    this.nextShot=this.time+ai.aim/Math.sqrt(hunters.length);
    for(const b of flock) b.suspicion=(b.suspicion||0)*.45;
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
      if (this.units.some(a=>a.bot && a.type==='shepherd')) {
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
    if(this.rocks.length) for(const a of all) clearRocks(a);
  }

  snapshot(player) {
    const you = this.characters.get(player);
    const remaining = {};
    for (const [key, t] of Object.entries(you.cooldown)) remaining[key] = Math.ceil(Math.max(0, t - Math.max(0, this.time)));
    const all = this.living();
    if (this.dog) all.push(this.dog);
    return {
      type:'frame', map:this.map, time:round(this.time), secondsLeft:Math.ceil(this.settings.round - Math.max(0, this.time)),
      you:you.id, ack:you.ack, heldMs:Math.max(0,Math.round((this.time-you.since)*1000)),
      sheep:this.living('sheep').length,
      wolves:this.living('wolf').length, call:this.call?.action, remaining,
      team:you.type === 'wolf' ? this.living('wolf').map(b => b.id) : undefined,
      units:all.map(a => [a.id, a.type === 'wolf' ? 'sheep' : a.type,
        round(a.x), round(a.z), round(a.angle), a.coat])
    };
  }
}
