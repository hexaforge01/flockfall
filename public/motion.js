import { FIELD, SPEED, movePlayer, MAPS, clearRocks } from './rules.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const maxLead=500;

// Keep the local player responsive between snapshots. Only directions go
// over the wire. The server owns collisions, cooldowns and actual positions.
export class PlayerMotion {
  constructor() {
    this.reset();
  }

  reset() {
    this.history=[{seq:0,x:0,z:0,at:0}];
    this.pose=null;
    this.live=false;
    this.last=this.received=0;
    this.errorX=this.errorZ=0;
  }

  input(x,z,seq,now) {
    this.advance(now);
    this.history.push({x,z,seq,at:now});
    if(this.history.length>64) this.history.shift();
  }

  advance(now) {
    if(!this.live || now<=this.last) return;
    const until=Math.min(now,this.received+maxLead);
    if(until<=this.last) return;
    const dt=(until-this.last)/1000;
    const input=this.history.at(-1);
    movePlayer(this.pose,input.x,input.z,this.speed,dt);
    const fraction=1-Math.exp(-dt*16);
    this.pose.x=clamp(this.pose.x+this.errorX*fraction,-FIELD.x,FIELD.x);
    this.pose.z=clamp(this.pose.z+this.errorZ*fraction,-FIELD.z,FIELD.z);
    if(this.pose.rocks?.length) clearRocks(this.pose);
    this.errorX*=1-fraction;
    this.errorZ*=1-fraction;
    this.last=until;
  }

  receive(frame,unit,now) {
    if(!unit) { this.reset(); return; }
    const [,type,x,z,angle]=unit;
    const actual={x,z,angle,rocks:MAPS[frame.map]?.rocks};
    this.speed=type==='shepherd'?SPEED.shepherd:SPEED.wolf;
    this.advance(now);
    const index=this.history.findIndex(change=>change.seq===frame.ack);
    if(index>0) this.history.splice(0,index);
    if(!this.live || frame.time<0 || now-this.received>1000) {
      this.pose=actual;
      this.errorX=this.errorZ=0;
      this.live=frame.time>=0;
      // Held keys during the opening countdown start on the first live tick.
      for(const change of this.history) change.at=now;
    } else {
      // Replay only motion that isn't present in the server's position yet.
      // The acknowledged direction's age is measured by the server, so the
      // two devices never need synchronized clocks or a fixed ping estimate.
      const earliest=now-maxLead;
      for(let i=0;i<this.history.length;i++) {
        const change=this.history[i];
        const from=change.at+(i===0 && index>=0 ? frame.heldMs : 0);
        const cursor=Math.max(earliest,from);
        const until=this.history[i+1]?.at ?? now;
        if(until>cursor) movePlayer(actual,change.x,change.z,this.speed,(until-cursor)/1000);
      }
      this.errorX=actual.x-this.pose.x;
      this.errorZ=actual.z-this.pose.z;
      if(Math.hypot(this.errorX,this.errorZ)>2.5) {
        this.pose=actual;
        this.errorX=this.errorZ=0;
      }
      if(!this.history.at(-1).x && !this.history.at(-1).z) this.pose.angle=actual.angle;
    }
    this.received=this.last=now;
  }
}

// A single playback timeline keeps remote players and AI moving together.
// Advance at real speed and adjust gradually for delivery jitter.
export class FlockClock {
  constructor() { this.reset(); }
  reset() { this.latest=this.playhead=null; this.jitter=0; }
  receive(time,now) {
    if(this.latest===null || time-this.latest>.45 || time<this.latest) {
      this.playhead=time-.075;
      this.jitter=0;
    } else {
      const variation=Math.abs((now-this.received)/1000-(time-this.latest));
      this.jitter+=.08*(Math.min(.1,variation)-this.jitter);
    }
    this.latest=time;
    this.received=now;
  }
  step(dt) {
    if(this.latest===null) return 0;
    const goal=this.latest-.075-Math.min(.075,this.jitter*1.5);
    const rate=1+clamp((goal-this.playhead)*2,-.12,.12);
    this.playhead=clamp(this.playhead+dt*rate,this.latest-.2,this.latest+.045);
    return this.playhead;
  }
}

export class Track {
  constructor() { this.frames=[]; }
  push(time,x,z,angle) {
    const frames=this.frames;
    if(frames.length && frames.at(-1).time>=time) frames.length=0;
    frames.push({time,x,z,angle});
    if(frames.length>12) frames.shift();
  }
  sample(time,pose) {
    const list=this.frames;
    while(list.length>2 && list[1].time<=time) list.shift();
    const a=list[0], b=list[1];
    if(!b || time<=a.time) {
      pose.x=a.x;pose.z=a.z;pose.angle=a.angle;
      return;
    }
    const ratio=clamp((time-a.time)/(b.time-a.time),0,1.8);
    pose.x=clamp(a.x+(b.x-a.x)*ratio,-FIELD.x,FIELD.x);
    pose.z=clamp(a.z+(b.z-a.z)*ratio,-FIELD.z,FIELD.z);
    const arc=b.angle-a.angle;
    pose.angle=a.angle+Math.atan2(Math.sin(arc),Math.cos(arc))*Math.min(1,ratio);
  }
}
