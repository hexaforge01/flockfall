import test from 'node:test';
import assert from 'node:assert/strict';
import { AI, Match } from '../game.js';
import { createSolo } from '../public/solo.js';
import { MAPS, DEFAULT_SETTINGS, LEVELS, CAPACITY, move } from '../public/rules.js';
import { deal } from '../server.js';

test('all offline counts deal balanced roles and create real sheep separately',()=>{
  for(let bots=1;bots<CAPACITY;bots++) {
    const shepherds=bots+1<=4?1:2;
    for(const difficulty of LEVELS) for(const map of Object.keys(MAPS)) {
      let frame;
      const solo=createSolo({bots,difficulty,map,settings:DEFAULT_SETTINGS},m=>frame=m);
      try {
        solo.start();
        assert.equal(solo.members.length,bots+1);
        assert.equal(solo.members.filter(p=>p.bot).length,bots);
        assert.equal(frame.map,map);
        assert.equal(frame.wolves,bots+1-shepherds);
        assert.equal(frame.sheep,12+2*(frame.wolves-1));
        assert.equal(frame.units.filter(u=>u[1]==='shepherd').length,shepherds);
        assert.equal(frame.team?.includes(frame.you)??false,solo.role==='wolf');
      } finally {solo.stop();}
    }
  }
});
test('offline setup rejects unsupported maps, counts and difficulty',()=>{
  const valid={bots:1,difficulty:'normal',map:'winter',settings:DEFAULT_SETTINGS};
  for(const invalid of [{bots:0},{bots:1.5},{bots:8},{map:'arena'},{difficulty:'fake'}])
    assert.throws(()=>createSolo({...valid,...invalid},()=>{}));
  for(const sheep of [0,1.5,33,'5',null]) {
    assert.throws(()=>createSolo({...valid,settings:{...DEFAULT_SETTINGS,sheep}},()=>{}));
  }
  for(const shotRange of [1,2.4,6.5,NaN,Infinity,'3',null]) {
    assert.throws(()=>createSolo({...valid,settings:{...DEFAULT_SETTINGS,shotRange}},()=>{}));
  }
});
test('custom flock sizes on all maps leave team sizes unchanged',()=>{
  for(const map of Object.keys(MAPS)) for(const sheep of [1,9,32]) {
    let frame;
    const solo=createSolo({bots:7,difficulty:'normal',map,settings:{...DEFAULT_SETTINGS,sheep,shotRange:5.5}},m=>frame=m);
    try {
      solo.start();
      assert.equal(frame.sheep,sheep);
      assert.equal(frame.wolves,6);
      assert.equal(frame.units.length,sheep+8);
      assert.equal(frame.units.filter(u=>u[1]==='sheep').length,sheep+6);
    } finally {solo.stop();}
  }
});
test('offline pause freezes the game and resume restarts the clock',async t=>{
  const frames=[];
  const solo=createSolo({bots:3,difficulty:'hard',map:'moon',settings:DEFAULT_SETTINGS},m=>frames.push(m));
  t.after(()=>solo.stop());
  solo.start();
  solo.pause(true);
  await new Promise(r=>setTimeout(r,130));
  assert.equal(frames.length,1);
  solo.pause(false);
  await new Promise(r=>setTimeout(r,130));
  assert.ok(frames.at(-1).time>frames[0].time);
});
test('harder shepherds act sooner and harder wolves hunt sooner',()=>{
  for(const difficulty of LEVELS) {
    const events=[];
    const game=new Match([{id:1,role:'shepherd',bot:true},{id:2,role:'wolf',bot:true}],
      m=>events.push(m),DEFAULT_SETTINGS,'farm',difficulty);
    const wolf=game.characters.get(2);
    const ai=AI[difficulty];
    assert.ok(wolf.nextBite>=ai.firstBite && wolf.nextBite<=ai.firstBite+2);
    game.time=ai.call-.075;
    game.tick(.05);
    assert.ok(!game.call);
    game.tick(.05);
    assert.equal(game.call.action,'whistle');
    assert.ok(events.some(m=>m.action==='whistle'));
    game.time=ai.aim;
    Object.assign(game.living('sheep')[0],{x:2,z:0});
    game.tick(.05);
    assert.ok(events.some(m=>m.action==='shoot'));
  }
  for(const key of ['aim','call','firstBite','wait']) {
    assert.ok(AI.easy[key]>AI.normal[key] && AI.normal[key]>AI.hard[key]);
  }
});
test('new terrain blocks movement for players and bots, with clear spawns and playable rounds',()=>{
  for(const [map,{rocks}] of Object.entries(MAPS)) {
    for(const [x,z,r] of rocks) {
      const a={x:x-r-.5,z,rocks};
      move(a,1,0,4,.1);
      assert.ok(Math.abs(a.x-(x-r-.45))<1e-6);
    }
    for(const level of LEVELS) {
      const players=deal(Array.from({length:8},(_,id)=>({id,bot:true})));
      const game=new Match(players,()=>{},{...DEFAULT_SETTINGS,round:30},map,level);
      const check=()=>{
        for(const a of game.living()) {
          assert.ok(Number.isFinite(a.x) && Number.isFinite(a.z));
          for(const [x,z,r] of rocks) assert.ok(Math.hypot(a.x-x,a.z-z)>=r+.4499);
        }
      };
      check();
      for(let i=0;i<665 && !game.winner;i++){game.tick(.05);if(i%25===0) check();}
      assert.ok(game.winner);
    }
  }
});
