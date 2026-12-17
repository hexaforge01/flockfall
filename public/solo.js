import { Match } from '../game.js';
import { CAPACITY, MAPS, LEVELS, dealRoles, validSettings } from './rules.js';

// Offline games have no room code, server session, or network dependencies.
export function createSolo({bots,difficulty,map,settings},receive) {
  if(!Number.isInteger(bots) || bots<1 || bots>=CAPACITY || !LEVELS.includes(difficulty) ||
     !Object.hasOwn(MAPS,map) || !validSettings(settings)) throw Error('Invalid offline game settings.');
  const members=Array.from({length:bots+1},(_,id)=>({id,bot:id!==0}));
  const players=dealRoles(members,n=>Math.floor(Math.random()*n));
  const role=players.find(p=>!p.bot).role;
  let timer, last, paused=false;
  const match=new Match(players,msg=>{
    if(msg.type==='end') clearInterval(timer);
    receive(msg);
  },settings,map,difficulty);
  function tick() {
    if(paused || match.winner) return;
    const now=performance.now();
    match.tick(Math.min((now-last)/1000,.15));
    last=now;
    if(!match.winner) receive(match.snapshot(0));
  }
  return {
    role, members,
    start() {
      last=performance.now();
      receive(match.snapshot(0));
      timer=setInterval(tick,1000/30);
    },
    pause(value) {
      if(value===paused) return;
      paused=value;
      match.resetInputs();
      last=performance.now();
    },
    stop() {clearInterval(timer);},
    input(type,data) {
      if(paused || match.winner) return;
      if(type==='move') match.steer(0,data.x,data.z,data.seq,(performance.now()-last)/1000);
      if(type==='action') {
        const message=match.action(0,data.action,data.target);
        if(message) receive({type:'error',message});
      }
    }
  };
}
