import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { makeServer } from '../server.js';
import { DEFAULT_SETTINGS } from '../public/rules.js';

async function setup(t) {
  const server=makeServer();
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const sockets=[];
  t.after(async()=>{
    for(const s of sockets) s.terminate();
    server.close();
    await once(server,'close');
  });
  return async()=>{
    const ws=new WebSocket('ws://127.0.0.1:'+server.address().port+'/play');
    sockets.push(ws);
    const inbox=[];
    ws.on('message',data=>inbox.push(JSON.parse(data.toString())));
    await once(ws,'open');
    return {
      send:(type,args={})=>ws.send(JSON.stringify({type,...args})),
      close:()=>ws.close(),
      async next(type,filter=()=>true) {
        const end=Date.now()+4000;
        while(Date.now()<end) {
          const i=inbox.findIndex(m=>m.type===type && filter(m));
          if(i>=0) return inbox.splice(i,1)[0];
          await new Promise(r=>setTimeout(r,10));
        }
        throw Error('Timeout waiting for '+type);
      }
    };
  };
}

test('private codes stay out of the directory, public rooms appear and hosts transfer',async t=>{
  const connect=await setup(t);
  const a=await connect(), b=await connect(), c=await connect();
  a.send('create',{name:'A',private:true});
  const {code}=await a.next('room');
  b.send('browse',{active:true});
  assert.deepEqual((await b.next('rooms')).list,[]);
  b.send('join',{code:'000000'});await b.next('error');
  b.send('join',{code:code.toLowerCase(),name:'B'});
  await a.next('room',r=>r.members.length===2);
  c.send('browse',{active:true});
  assert.deepEqual((await c.next('rooms')).list,[]);
  a.send('leave');await a.next('left');
  await b.next('room',r=>r.members[0].name==='B');
  a.send('create',{name:'A',private:false});
  const listing=await c.next('rooms',r=>r.list.length===1);
  assert.equal(listing.list[0].host,'A');
  c.send('join',{code:listing.list[0].code});
  await c.next('room',r=>r.members.length===2);
});

test('five sockets, two shepherds, three masked wolves, reconnection, win and rematch',async t=>{
  const connect=await setup(t);
  const clients=await Promise.all(Array.from({length:5},connect));
  const host=clients[0];
  host.send('create',{private:false,name:'Owner'});
  const {code}=await host.next('room');
  for(const c of clients.slice(1)) c.send('join',{code,role:'shepherd'});
  const lobby=await host.next('room',m=>m.members.length===5);
  assert.ok(!lobby.role && lobby.members.every(p=>!p.role));
  host.send('start');
  const status=await Promise.all(clients.map(c=>c.next('room',r=>r.phase==='play')));
  assert.equal(status.filter(r=>r.role==='shepherd').length,2);
  assert.equal(status.filter(r=>r.role==='wolf').length,3);
  const frames=await Promise.all(clients.map(c=>c.next('frame')));
  const hunter=status.findIndex(r=>r.role==='shepherd');
  const wolf=status.findIndex(r=>r.role==='wolf');
  const frame=frames[hunter];
  assert.equal(frame.sheep,16);
  assert.equal(frame.team,undefined);
  assert.equal(frames[wolf].team.length,3);
  assert.equal(frame.units.filter(u=>u[1]==='sheep').length,19);
  assert.equal(frame.units.find(u=>u[0]===frames[wolf].you)[1],'sheep');
  assert.ok(status.every(r=>r.members.every(p=>!p.role)));
  const token=(await clients[wolf].next('identity')).token;
  clients[wolf].close();
  await clients[hunter].next('room',r=>r.members.some(p=>p.offline));
  clients[wolf]=await connect();
  clients[wolf].send('resume',{token});
  assert.equal((await clients[wolf].next('frame')).you,frames[wolf].you);
  for(const [i,c] of clients.entries()) if(status[i].role==='wolf') c.send('leave');
  const end=await clients[hunter].next('room',r=>r.phase==='end');
  assert.equal(end.result.winner,'shepherd');
  const owner=await Promise.all(clients.map(async(c,i)=>status[i].role==='shepherd'?(await c.next('identity')).id:null));
  clients[owner.indexOf(end.members[0].id)].send('again');
  const reset=await clients[hunter].next('room',r=>r.phase==='lobby' && r.members.length===2 && !r.role && r.result===null);
  assert.equal(reset.code,code);
});

test('only the lobby host may save valid settings and they persist for the room',async t=>{
  const connect=await setup(t);
  const [host,guest,other]=await Promise.all([connect(),connect(),connect()]);
  host.send('create',{private:false,name:'Host'});
  const {code,settings:defaults}=await host.next('room');
  assert.deepEqual(defaults,DEFAULT_SETTINGS);
  assert.equal(defaults.shotRange,3.5);
  guest.send('join',{code,name:'Guest'});
  await host.next('room',r=>r.members.length===2);
  const custom={round:30,whistle:1,dog:900,shoot:4,miss:6,eat:8,sheep:21,shotRange:2.5};
  guest.send('settings',{settings:custom});
  assert.match((await guest.next('error')).message,/host/);
  for(const invalid of [null,{}, {...custom,round:29}, {...custom,round:1801}, {...custom,dog:0},
    {...custom,sheep:0}, {...custom,sheep:33}, {...custom,sheep:1.2}, {...custom,sheep:'8'}, {...custom,sheep:null},
    {...custom,shotRange:1}, {...custom,shotRange:6.5}, {...custom,shotRange:2.25},
    {...custom,shotRange:'4'}, {...custom,shotRange:null},
    {...custom,shoot:901}, {...custom,miss:1.5}, {...custom,eat:'3'}, {...custom,extra:1}]) {
    host.send('settings',{settings:invalid});
    assert.match((await host.next('error')).message,/round time/);
  }
  other.send('browse',{active:true});
  assert.equal((await other.next('rooms')).list[0].round,300);
  host.send('settings',{settings:custom});
  await host.next('settingsSaved');
  for(const c of [host,guest]) {
    const changed=await c.next('room',r=>r.settings.round===30);
    assert.deepEqual(changed.settings,custom);
  }
  await other.next('rooms',r=>r.list[0]?.round===30);
  other.send('create',{private:true});
  assert.deepEqual((await other.next('room')).settings,defaults);
  host.send('start');
  const start=await guest.next('room',r=>r.phase==='play');
  assert.deepEqual(start.settings,custom);
  const frame=await guest.next('frame');
  assert.equal(frame.secondsLeft,30);
  assert.equal(frame.sheep,21);
  assert.equal((await host.next('frame')).sheep,21);
  host.send('settings',{settings:defaults});
  assert.match((await host.next('error')).message,/lobby/);
  host.send('leave');
  await guest.next('room',r=>r.phase==='end');
  guest.send('again');
  const lobby=await guest.next('room',r=>r.phase==='lobby' && r.members.length===1);
  assert.deepEqual(lobby.settings,custom);
  guest.send('settings',{settings:defaults});
  await guest.next('settingsSaved');
  guest.send('start');
  const practice=await guest.next('room',r=>r.phase==='play');
  assert.ok(practice.practice);
  assert.deepEqual(practice.settings,defaults);
  assert.equal((await guest.next('frame',m=>m.sheep===12)).sheep,12);
});

test('only the host can switch the map, shared by the directory, game and rematch',async t=>{
  const connect=await setup(t);
  const host=await connect(), guest=await connect(), other=await connect();
  host.send('create',{private:false});
  const {map,code}=await host.next('room');
  assert.equal(map,'meadow');
  guest.send('join',{code});
  await guest.next('room');
  other.send('browse',{active:true});
  guest.send('map',{map:'farm'});
  assert.match((await guest.next('error')).message,/host/);
  for(const invalid of ['bogus','constructor', ['moon']]) {
    host.send('map',{map:invalid});
    assert.match((await host.next('error')).message,/Unknown/);
  }
  for(const selected of ['winter','farm','moon']) {
    host.send('map',{map:selected});
    await other.next('rooms',r=>r.list[0]?.map===selected);
    for(const c of [host,guest]) await c.next('room',r=>r.map===selected);
  }
  host.send('start');
  for(const c of [host,guest]) {
    assert.equal((await c.next('room',r=>r.phase==='play')).map,'moon');
    assert.equal((await c.next('frame')).map,'moon');
  }
  host.send('map',{map:'farm'});
  assert.match((await host.next('error')).message,/lobby/);
  guest.send('leave');
  await host.next('room',r=>r.phase==='end');
  host.send('again');
  await host.next('room',r=>r.phase==='lobby' && r.map==='moon');
});
