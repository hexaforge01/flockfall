import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../game.js';
import { PlayerMotion, FlockClock, Track } from '../public/motion.js';
import { FIELD, SPEED } from '../public/rules.js';

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);

test('the server counts a tap shorter than one tick, and acknowledges it only to the sender',()=>{
  const match=new Match([{id:1,role:'shepherd'},{id:2,role:'wolf'}],()=>{});
  match.time=0;
  match.steer(1,1,0,7,.013);
  match.steer(1,0,0,8,.023);
  match.tick(.05);
  const player=match.characters.get(1);
  near(player.x,.01*SPEED.shepherd);
  assert.equal(match.snapshot(1).ack,8);
  assert.equal(match.snapshot(1).heldMs,27);
  assert.equal(match.snapshot(2).ack,0);
  match.tick(.05);
  near(player.x,.01*SPEED.shepherd);
  match.steer(1,-1,0,9,.02);
  match.resetInputs();
  match.tick(.05);
  near(player.x,.01*SPEED.shepherd);
  assert.equal(match.snapshot(1).ack,0);
});

for(const role of ['shepherd','wolf']) {
  test(role+' moves immediately, turns and stops while server frames trail by 150 ms',()=>{
    const motion=new PlayerMotion(), speed=SPEED[role];
    const receive=(now,ack,heldMs,x,z=0)=>motion.receive({time:1,ack,heldMs},
      ['me',role==='wolf'?'sheep':role,x,z,0],now);
    receive(0,0,0,0);
    motion.input(1,0,1,10);
    motion.advance(26);
    near(motion.pose.x,.016*speed);
    receive(100,0,100,0);
    motion.input(0,-1,2,110);
    receive(190,1,30,.03*speed);
    near(motion.pose.x,.1*speed);
    near(motion.pose.z,-.08*speed);
    motion.input(0,0,3,210);
    receive(240,1,80,.08*speed);
    receive(300,2,40,.1*speed,-.04*speed);
    receive(400,3,40,.1*speed,-.1*speed);
    motion.advance(480);
    near(motion.pose.x,.1*speed);
    near(motion.pose.z,-.1*speed);
    assert.equal(motion.history.length,1);
  });
}

test('countdown, diagonal speed, field bounds, stalled updates and removal',()=>{
  const motion=new PlayerMotion();
  const unit=['me','shepherd',FIELD.x-.1,0,0];
  motion.receive({time:-1,ack:0,heldMs:0},unit,0);
  motion.input(1,1,1,10);
  motion.advance(100);
  near(motion.pose.z,0);
  motion.receive({time:0,ack:1,heldMs:0},unit,100);
  motion.advance(1100);
  near(motion.pose.x,FIELD.x);
  near(motion.pose.z,SPEED.shepherd*.5/Math.SQRT2);
  motion.receive({time:1},undefined,1100);
  assert.equal(motion.pose,null);
  motion.receive({time:2,ack:0,heldMs:0},unit,1300);
  motion.advance(1400);
  near(motion.pose.z,0);
});

test('the flock moves between uneven 20 Hz packets, without running away on a stall',()=>{
  const clock=new FlockClock(), track=new Track(), pose={};
  let last=0, frames=0, packet=0;
  const jitter=[0,15,-10,5,-5];
  for(let ms=0;ms<1500;ms+=10) {
    while(ms>=packet*50+jitter[packet%5]) {
      const time=packet++*.05;
      clock.receive(time,ms);
      track.push(time,time,0,0);
    }
    track.sample(clock.step(.01),pose);
    if(ms>=200) {
      near(pose.x-last,.01,.002);
      frames++;
    }
    last=pose.x;
  }
  assert.equal(frames,130);
  track.sample(clock.step(1),pose);
  assert.ok(pose.x>=last && pose.x<=clock.latest+.045);
  clock.reset();
  assert.equal(clock.latest,null);
});

test('interpolation crosses the angle seam in the short direction',()=>{
  const track=new Track(), pose={};
  track.push(1,2,1,Math.PI-.1);
  track.push(1.05,4,1,-Math.PI+.1);
  track.sample(1.025,pose);
  near(pose.x,3);
  near(pose.angle,Math.PI);
});
