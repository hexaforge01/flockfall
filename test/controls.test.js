import test from 'node:test';
import assert from 'node:assert/strict';
import { stickVector, toWorld, bindStick, keyboardAction } from '../public/controls.js';
import { PlayerMotion } from '../public/motion.js';
import { Match } from '../game.js';
import { SPEED } from '../public/rules.js';

test('E is role-specific, F calls the dog and Q is unbound',()=>{
  assert.equal(keyboardAction('shepherd','KeyE'),'whistle');
  assert.equal(keyboardAction('shepherd','KeyF'),'dog');
  assert.equal(keyboardAction('wolf','KeyE'),'eat');
  assert.equal(keyboardAction('wolf','KeyF'),undefined);
  for(const role of ['wolf','shepherd']) assert.equal(keyboardAction(role,'KeyQ'),undefined);
});

test('joystick has a dead zone, supports partial speed and clamps drags',()=>{
  assert.deepEqual(stickVector(1,-1,32),{x:0,z:0});
  assert.deepEqual(stickVector(57,0,100),{x:.5,z:0});
  assert.deepEqual(stickVector(0,270,35),{x:0,z:1});
  assert.deepEqual(stickVector(30,-40,30),{x:.6,z:-.8});
  assert.deepEqual(toWorld(.6,-.8,false),{x:.6,z:-.8});
  assert.deepEqual(toWorld(.6,-.8,true),{x:-.8,z:-.6});
});

test('joystick steering belongs to a single finger and cancellation clears pending input',async()=>{
  const events={}, log=[];
  const pad={
    addEventListener:(type,f)=>events[type]=f,
    firstElementChild:{style:{}},
    getBoundingClientRect:()=>({left:0,top:0,width:100,height:100}),
    setPointerCapture(id){this.captured=id;},
    hasPointerCapture(id){return this.captured===id;},
    releasePointerCapture(){this.captured=null;},
    classList:{add(){},remove(){}}
  };
  const state=bindStick(pad,()=>true,()=>log.push([state.x,state.z]));
  const pointer=(id,x,y)=>({button:0,pointerId:id,clientX:x,clientY:y,preventDefault(){}});
  for(const reason of ['pointercancel','pointerup','lostpointercapture']) {
    log.length=0;
    events.pointerdown(pointer(7,98,50));
    events.pointerdown(pointer(8,10,10));
    events.pointerup(pointer(8,10,10));
    assert.equal(state.x,1);
    events.pointermove(pointer(7,50,98));
    events[reason](pointer(7,50,98));
    await new Promise(r=>setTimeout(r,50));
    assert.deepEqual(log.at(-1),[0,0]);
    assert.equal(pad.captured,null);
    assert.equal(pad.firstElementChild.style.transform,'');
  }
});

test('server and local prediction agree on partial deflection and full diagonals',()=>{
  for(const [dx,dz] of [[.3,.4],[1,1],[-.75,0]]) {
    const game=new Match([{id:1,role:'shepherd'},{id:2,role:'wolf'}],()=>{});
    game.time=0;
    const player=game.characters.get(1);
    const motion=new PlayerMotion();
    motion.receive(game.snapshot(1),[player.id,'shepherd',0,0,0],0);
    motion.input(dx,dz,1,0);
    game.steer(1,dx,dz,1,0);
    game.tick(.05);
    motion.advance(50);
    assert.equal(motion.pose.x,player.x);
    assert.equal(motion.pose.z,player.z);
    const speed=Math.hypot(player.x,player.z)/.05;
    assert.ok(Math.abs(speed-SPEED.shepherd*Math.min(1,Math.hypot(dx,dz)))<1e-6);
  }
});
