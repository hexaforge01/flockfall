import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../game.js';
import { deal } from '../server.js';
import { CAPACITY, COUNTDOWN, DELAY, ROUND_SECONDS, SHOT_RANGE, OUT_OF_RANGE, teamSizes, DEFAULT_SETTINGS } from '../public/rules.js';

const setup = (roles=['shepherd','wolf']) => {
  const game=new Match(roles.map((role,id)=>({role,id})),()=>{});
  game.time=0;
  return game;
};

test('role previews and random deals match the 30/70 split at every room size',()=>{
  const expected=[[1,1],[1,2],[1,3],[2,3],[2,4],[2,5],[2,6]];
  assert.deepEqual(teamSizes(1),{shepherds:1,wolves:1}); // practice
  assert.equal(expected.length,CAPACITY-1);
  for(let n=2;n<=CAPACITY;n++){
    const [shepherds,wolves]=expected[n-2];
    assert.deepEqual(teamSizes(n),{shepherds,wolves});
    const group=Array.from({length:n},(_,i)=>({id:i}));
    for(let i=0;i<20;i++){
      const draw=deal(group);
      assert.equal(draw.filter(p=>p.role==='shepherd').length,shepherds);
      assert.equal(draw.filter(p=>p.role==='wolf').length,wolves);
      assert.equal(new Set(draw.map(p=>p.id)).size,n);
    }
  }
});

test('dogs scatter the flock, have a 15-second cooldown and do not move wolves',()=>{
  const game=setup();
  const wolf=game.characters.get(1);
  const sheep=game.living('sheep')[0];
  Object.assign(sheep,{x:2,z:0});
  Object.assign(wolf,{x:-9,z:2});
  for(const s of game.living('sheep').slice(1)) Object.assign(s,{x:-4,z:0});
  game.action(0,'dog');
  assert.equal(game.snapshot(0).remaining.dog,15);
  sheep.offset={x:0,z:0};
  sheep.delay=0;
  game.tick(.05);
  assert.ok(sheep.x>2);
  assert.equal(wolf.x,-9);
  game.time=14.99;game.tick(.009);
  assert.equal(game.snapshot(0).remaining.dog,1);
  game.action(0,'dog');
  assert.equal(game.dog,null);
  game.time=15;game.action(0,'dog');
  assert.ok(game.dog);
  assert.equal(game.snapshot(0).remaining.dog,15);
});

test('both teams get five full minutes, separate from the opening countdown',()=>{
  const game=new Match([{id:0,role:'shepherd'},{id:1,role:'wolf'}],()=>{});
  assert.equal(ROUND_SECONDS,300);
  assert.equal(game.snapshot(0).secondsLeft,300);
  game.tick(COUNTDOWN);
  assert.equal(game.snapshot(1).secondsLeft,300);
  game.tick(1);
  assert.equal(game.snapshot(0).secondsLeft,299);
  assert.equal(game.snapshot(1).secondsLeft,299);
  assert.equal(game.winner,null);
});

test('one surviving wolf wins at zero, even with real sheep left',()=>{
  const game=setup(['shepherd','wolf','wolf']);
  const results=[];
  game.emit=msg=>{if(msg.type==='end') results.push(msg);};
  const [one,two]=game.living('wolf');
  Object.assign(one,{x:2,z:0});
  game.action(0,'shoot',one.id);
  game.time=299.99;
  assert.equal(game.snapshot(2).secondsLeft,1);
  assert.equal(game.winner,null);
  game.tick(.05);
  assert.equal(game.snapshot(0).secondsLeft,0);
  assert.equal(game.winner,'wolf');
  assert.equal(results[0].time,300);
  assert.equal(results[0].wolves,1);
  assert.ok(results[0].sheep>0);
  game.action(0,'shoot',two.id);
  game.tick(.05);
  assert.ok(two.alive);
  assert.equal(results.length,1);
});

test('catching the final wolf just before zero still wins for the shepherd',()=>{
  const game=setup();
  game.time=299.99;
  Object.assign(game.characters.get(1),{x:0,z:2});
  game.action(0,'shoot',game.living('wolf')[0].id);
  game.tick(.05);
  assert.equal(game.winner,'shepherd');
});

test('whistling gathers AI sheep while a wolf must move manually',()=>{
  const game=setup();
  const wolf=game.characters.get(1);
  Object.assign(wolf,{x:-10,z:-5});
  const flock=game.living('sheep');
  for(const s of flock) Object.assign(s,{x:8,z:3});
  game.action(0,'whistle');
  for(let i=0;i<90;i++) game.tick(.05);
  assert.equal(game.characters.get(0).x,0);
  assert.equal(game.characters.get(0).z,0);
  assert.ok(flock.every(s=>Math.hypot(s.x,s.z)<5));
  assert.equal(wolf.x,-10);
  wolf.input=[1,1];game.tick(.1);
  assert.ok(wolf.x>-10 && wolf.z>-5);
});

test('shooting is radial from each shepherd and rejects distant targets without a reload',()=>{
  const game=setup(['shepherd','shepherd','wolf']);
  const events=[];
  game.emit=m=>events.push(m);
  const [a,b,wolf]=[...game.characters.values()];
  const sheep=game.living('sheep')[0];
  Object.assign(a,{x:-3,z:-1});
  Object.assign(b,{x:4,z:2});
  Object.assign(sheep,{x:a.x+SHOT_RANGE*.8,z:a.z+SHOT_RANGE*.8});
  Object.assign(wolf,{x:b.x+SHOT_RANGE,z:b.z});
  for(const target of [wolf,sheep]) assert.equal(game.action(0,'shoot',target.id),OUT_OF_RANGE);
  assert.equal(game.snapshot(0).remaining.shoot,0);
  assert.ok(wolf.alive && sheep.alive);
  assert.deepEqual(events,[]);
  Object.assign(sheep,{x:a.x,z:a.z-SHOT_RANGE-.001});
  assert.equal(game.action(0,'shoot',sheep.id),OUT_OF_RANGE);
  sheep.z=a.z-SHOT_RANGE;
  game.action(0,'shoot',sheep.id);
  assert.equal(game.snapshot(0).remaining.shoot,DELAY.miss);
  assert.ok(!sheep.alive);
  game.action(1,'shoot',wolf.id);
  assert.equal(game.winner,'shepherd');
});

test('each round uses its own radius at the boundary and leaves bite distance alone',()=>{
  const players=[{id:0,role:'shepherd'},{id:1,role:'wolf'}];
  for(const radius of [1.5,2,4.5,6]){
    const settings={...DEFAULT_SETTINGS,shotRange:radius};
    const game=new Match(players,()=>{},settings);
    settings.shotRange=3.5;
    game.time=0;
    const wolf=game.characters.get(1);
    Object.assign(wolf,{x:radius+.01,z:0});
    assert.equal(game.action(0,'shoot',wolf.id),OUT_OF_RANGE);
    assert.equal(game.snapshot(0).remaining.shoot,0);
    wolf.x=radius;
    for(const sheep of game.living('sheep')) Object.assign(sheep,{x:radius+2,z:0});
    assert.match(game.action(1,'eat'),/closer/);
    game.action(0,'shoot',wolf.id);
    assert.equal(game.winner,'shepherd');
  }
});

test('bot shepherds close the distance before firing at the configured radius',()=>{
  const game=new Match([{id:0,role:'shepherd'},{id:1,role:'wolf'}],()=>{},{...DEFAULT_SETTINGS,shotRange:2});
  game.time=0;
  const bot=game.characters.get(0);
  bot.bot=true;
  for(const u of game.living()) if(u!==bot) Object.assign(u,{x:9,z:0,rest:30});
  bot.dest={x:1,z:0};
  game.nextShot=0;
  game.nextCall=60;
  game.bot(bot,.05);
  assert.equal(game.shooter,0);
  assert.equal(bot.cooldown.shoot,0);
  for(let i=0;i<160 && !game.shooter;i++) game.bot(bot,.05);
  assert.equal(game.shooter,1);
  assert.ok(bot.x>=9-2);
});

test('a custom flock counts only real sheep and losing the last one ends the round',()=>{
  for(const action of ['eat','shoot']){
    const game=new Match([{id:0,role:'shepherd'},{id:1,role:'wolf'}],()=>{},{...DEFAULT_SETTINGS,sheep:1});
    game.time=0;
    const [sheep]=game.living('sheep');
    assert.equal(game.snapshot(0).sheep,1);
    assert.equal(game.snapshot(0).units.filter(u=>u[1]==='sheep').length,2);
    Object.assign(sheep,{x:2,z:0});
    Object.assign(game.characters.get(1),{x:3.3,z:0});
    game.action(action==='eat'?1:0,action,sheep.id);
    assert.equal(game.winner,'wolf');
  }
});

test('wrong shots cost sheep and time, and all wolves must be hit',()=>{
  const game=setup(['shepherd','wolf','wolf']);
  const [one,two]=game.living('wolf');
  const first=game.living('sheep')[0];
  Object.assign(first,{x:0,z:-2});
  Object.assign(one,{x:2,z:0});
  Object.assign(two,{x:-2,z:0});
  game.action(0,'shoot',first.id);
  assert.equal(game.living('sheep').length,13);
  assert.equal(game.snapshot(0).remaining.shoot,DELAY.miss);
  game.action(0,'shoot',one.id);
  assert.ok(one.alive);
  game.time+=DELAY.miss;
  game.action(0,'shoot',one.id);
  assert.ok(!one.alive && !game.winner);
  game.time+=DELAY.shoot;
  game.action(0,'shoot',two.id);
  assert.equal(game.winner,'shepherd');
});

test('wolves eat nearby sheep one at a time and win with none left',()=>{
  const game=setup();
  const wolf=game.characters.get(1);
  Object.assign(wolf,{x:0,z:0});
  for(const u of game.living('sheep')) u.x=10;
  game.action(1,'eat');
  assert.equal(game.living('sheep').length,12);
  game.action(1,'dog');
  assert.equal(game.dog,null);
  for(let left=12;left>0;left--) {
    Object.assign(game.living('sheep')[0],{x:.2,z:.2});
    game.action(1,'eat');
    game.action(1,'eat');
    assert.equal(game.living('sheep').length,left-1);
    if(left>1) assert.equal(game.winner,null);
    game.time+=DELAY.eat;
  }
  assert.equal(game.winner,'wolf');
});

test('each match uses its own round duration and all five cooldowns',()=>{
  const settings={round:45, whistle:8, dog:2, shoot:7, miss:13, eat:3};
  const players=['shepherd','wolf','wolf'].map((role,id)=>({id,role}));
  const game=new Match(players,()=>{},settings);
  settings.round=60;
  game.time=0;
  assert.equal(game.snapshot(0).secondsLeft,45);
  game.action(0,'dog');
  assert.equal(game.snapshot(0).remaining.dog,2);
  game.time=1.99;
  game.tick(.05);
  assert.equal(game.dog,null);
  game.action(0,'whistle');
  assert.equal(game.snapshot(0).remaining.whistle,8);
  Object.assign(game.living('sheep')[0],{x:2,z:0});
  game.action(0,'shoot',game.living('sheep')[0].id);
  assert.equal(game.snapshot(0).remaining.shoot,13);
  game.time=16;
  Object.assign(game.characters.get(1),{x:0,z:2});
  game.action(0,'shoot',game.characters.get(1).id);
  assert.equal(game.snapshot(0).remaining.shoot,7);
  const wolf=game.characters.get(2);
  Object.assign(game.living('sheep')[0],{x:wolf.x,z:wolf.z});
  game.action(2,'eat');
  assert.equal(game.snapshot(2).remaining.eat,3);
  game.time=44.99;
  game.tick(.05);
  assert.equal(game.winner,'wolf');
  assert.equal(game.time,45);
  assert.equal(setup().snapshot(0).secondsLeft,300);
});
