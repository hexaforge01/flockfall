import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../game.js';
import { deal } from '../server.js';
import { CAPACITY, DELAY } from '../public/rules.js';

const setup = (roles=['shepherd','wolf']) => {
  const game=new Match(roles.map((role,id)=>({role,id})),()=>{});
  game.time=0;
  return game;
};

test('every room size deals half the players as shepherds, rounded down',()=>{
  for(let n=2;n<=CAPACITY;n++){
    const group=Array.from({length:n},(_,i)=>({id:i}));
    for(let i=0;i<20;i++){
      const draw=deal(group);
      assert.equal(draw.filter(p=>p.role==='shepherd').length,Math.floor(n/2));
      assert.equal(draw.filter(p=>p.role==='wolf').length,Math.ceil(n/2));
      assert.equal(new Set(draw.map(p=>p.id)).size,n);
    }
  }
});

test('dogs scatter the flock, have a 900-second cooldown and do not move wolves',()=>{
  const game=setup();
  const wolf=game.characters.get(1);
  const sheep=game.living('sheep')[0];
  Object.assign(sheep,{x:2,z:0});
  Object.assign(wolf,{x:-9,z:2});
  for(const s of game.living('sheep').slice(1)) Object.assign(s,{x:-4,z:0});
  game.action(0,'dog');
  assert.equal(game.snapshot(0).remaining.dog,900);
  sheep.offset={x:0,z:0};
  sheep.delay=0;
  game.tick(.05);
  assert.ok(sheep.x>2);
  assert.equal(wolf.x,-9);
  game.time=899;game.tick(.05);
  game.action(0,'dog');
  assert.equal(game.dog,null);
  game.time=900;game.action(0,'dog');
  assert.ok(game.dog);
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

test('wrong shots cost sheep and time, and all wolves must be hit',()=>{
  const game=setup(['shepherd','wolf','wolf']);
  const [one,two]=game.living('wolf');
  const first=game.living('sheep')[0];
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
