import { title, icon } from './icons.js';
import { CAPACITY, DEFAULT_SETTINGS, COOLDOWN_LIMITS, ROUND_LIMITS, validSettings } from './rules.js';
import * as audio from './sound.js';

const $ = selector => document.querySelector(selector);
const dialog = $('#modal'), menu = $('#menu'), field = $('#field');
const pick = a => a[Math.floor(Math.random()*a.length)];
const nickname = localStorage.getItem('ff-name') || pick(['Woolly','Clover','Mochi','Biscuit','Pebble','Mallow']) + Math.floor(10+Math.random()*90);
const escaped = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const cap = s => s[0].toUpperCase() + s.slice(1);
const format = n => Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const button = (label, action, color='', symbol='', disabled=false) =>
  `<button type="button" data-action="${action}" class="chunk ${color}" ${disabled?'disabled':''}>${symbol?icon(symbol):''}<span>${label}</span></button>`;
const disk = (name, label, symbol=name) =>
  `<button type="button" data-action="${name}" class="disk" aria-label="${label}" title="${label}">${icon(symbol)}</button>`;

menu.innerHTML = `${title()}
  <label class="nickname"><span>${icon('sheep')}</span><input id="name" aria-label="Player name" value="${escaped(nickname)}" placeholder="Your name" maxlength="18" spellcheck="false" autocomplete="off">${icon('pencil')}</label>
  ${button('Create Room','create','yellow','create')}
  ${button('Join Room','join','blue','join')}
  ${button('How to Play','help','how','help')}`;
$('#name').addEventListener('focus', e => e.target.select());
$('#name').addEventListener('input', e => localStorage.setItem('ff-name', e.target.value.trim()));
$('#name').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });

let ws, room, me, frame, privacy='public', view, active='', online=false;
let invite = new URLSearchParams(location.search).get('room')?.slice(0,6).toUpperCase() || '';
let announceUntil=0, timer, previousTick, previousPhase, viewPromise;
const held = new Set();
let sequence=0;
function setText(node,value) {
  if (node.textContent!==String(value)) node.textContent=value;
}
const isHost = () => room?.members[0].id===me;
const rules = () => room?.settings ?? DEFAULT_SETTINGS;
const playing = () => room?.phase==='play';
const paused = () => !online || room?.members.some(p => p.offline);

function tools() {
  const full = document.fullscreenElement;
  $('#tools').innerHTML = disk('sound',audio.enabled?'Mute sounds':'Enable sounds',audio.enabled?'sound':'mute')+
    disk('full',full?'Exit fullscreen':'Fullscreen',full?'exitfull':'full')+
    (playing()?disk('menu','Game menu'):'');
}
tools();
document.addEventListener('fullscreenchange', tools);
function toast(text) {
  clearTimeout(timer);
  const field = dialog.open ? $('#error') : $('#toast');
  if (!field) return;
  field.textContent = text;
  timer = setTimeout(()=>field.textContent='',3200);
}
function announce(text,seconds=2) {
  setText($('#announce'),text);
  announceUntil = Date.now()+seconds*1000;
}
function send(type, values={}) {
  if (ws?.readyState !== WebSocket.OPEN) return toast('Connecting to the meadow…');
  ws.send(JSON.stringify({type,...values}));
}
function connect(){
  ws = new WebSocket((location.protocol==='https:'?'wss://':'ws://') + location.host + '/play');
  ws.onopen = () => {
    online = true;
    $('#connection').className='online';
    $('#connection').textContent='Online';
    const token = sessionStorage.getItem('ff-token');
    if (token) send('resume',{token});
    else if (active==='join') send('browse',{active:true});
    else if (invite) showJoin();
  };
  ws.onclose = () => {
    online=false;
    $('#connection').className='';
    $('#connection').textContent='Reconnecting';
    if (playing()) {
      held.clear();
      view?.pause();
      announce('Reconnecting…',60);
    }
    else if(dialog.open) toast('Reconnecting…');
    setTimeout(connect,1300);
  };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.type==='identity') {
      me=m.id;
      sessionStorage.setItem('ff-token',m.token);
      if (invite) {
        history.replaceState(null,'',location.pathname);
        invite='';
      }
    } else if(m.type==='rooms') renderRooms(m.list);
    else if(m.type==='error') toast(m.message);
    else if(m.type==='settingsSaved') {
      if (active==='settings' && room?.phase==='lobby') lobby();
    } else if(m.type==='left') {
      room=frame=me=previousPhase=null;
      sessionStorage.removeItem('ff-token');
      endField();
      closeModal();
      if(invite) showJoin();
    } else if(m.type==='room') {
      const wasHost=isHost();
      room=m;
      if(m.phase==='lobby') {
        endField();
        if(active==='settings') {
          // Keep unsaved edits intact when players arrive, leave or reconnect.
          if (!isHost() || !wasHost) showSettings();
        } else lobby();
        prepareView();
      } else if(m.phase==='play') {
        if(previousPhase!=='play') beginField();
        if(paused()) { held.clear(); movement(); announce('Paused · Waiting for a friend to reconnect',60); }
        else { announce('',0); movement(); }
      } else if(m.phase==='end') {
        if(previousPhase!=='end') audio.play(m.result.winner===room.role?'won':'lost');
        result();
      }
      previousPhase=m.phase;
    } else if(m.type==='frame') {
      frame=m;
      if(m.time<0) announce(room.role==='wolf'?'Eat the flock or survive until time runs out!':'Find every wolf before time runs out!',1.4);
      if (playing()) { view?.update(m); updateHud(); }
    } else if(m.type==='effect') {
      audio.play(m.action);
      view?.effect(m);
      const wolf=room.role==='wolf';
      if(m.action==='whistle') announce(wolf?'Whistle! Follow the flock to the shepherd.':'Whistle! Watch who comes running.',3);
      if(m.action==='dog') announce(wolf?'Bark! Run away from the dog.':'The dog is scattering the flock!',3);
      if(m.action==='eat') announce('A sheep disappeared!');
      if(m.action==='shoot') announce(m.wolf?'A wolf was caught!':'That was a real sheep!');
    }
  };
}
connect();

function closeModal(){
  if(active==='join' && online && !room) send('browse',{active:false});
  active='';
  dialog.close();
}
function modal(key, heading, content, close=true) {
  if (active==='join' && key!=='join' && !room && online) send('browse',{active:false});
  active=key;
  dialog.innerHTML = `${close?disk('close','Close'):''}<h2 id="heading">${heading}</h2>${content}<p id="error" class="error" role="alert"></p>`;
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
  dialog.querySelector(':focus')?.blur();
}
function dismiss() {
  if (active==='lobby' || active==='end') return;
  if (active==='settings') return lobby();
  if (active==='help' && playing()) return gameMenu();
  closeModal();
}
dialog.oncancel=e=>{e.preventDefault();dismiss();};
dialog.addEventListener('click', e=>{
  if(e.target!==dialog) return;
  const rect=dialog.getBoundingClientRect();
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom) dismiss();
});
const option = (type, label, picture, selected, detail='') =>
  `<button class="option" data-action="${type}" aria-pressed="${selected}">${icon(picture)}${label}${detail?'<small>'+detail+'</small>':''}</button>`;
function showCreate() {
  modal('create','Create Room',`
    <h3>Who can join?</h3>
    <div class="choices">${option('public','Public','globe',privacy==='public','Listed for everyone')}
      ${option('private','Private','lock',privacy==='private','By code only')}</div>
    <p class="footnote">Roles are drawn at the start of each round.</p>
    <div class="actions">${button('Create Room','host','yellow','create')}</div>
    <p class="footnote">Invite friends or practice with a bot in the lobby.</p>`);
}
function showJoin(){
  modal('join','Join Room',`
    <form class="codeform" id="entry">
    <input id="code" placeholder="Enter room code" aria-label="Room code" value="${escaped(invite)}" maxlength="6" autocomplete="off" spellcheck="false">
    <button class="chunk yellow">Join</button></form>
    <h3>Public rooms</h3>
    <div id="rooms" class="list"><p>Looking for rooms…</p></div>
    <p class="footnote">You’ll get your role when the round starts.</p>`);
  $('#entry').onsubmit = e=>{
    e.preventDefault();
    const code = $('#code').value.toUpperCase().trim();
    if(!/^[A-Z2-9]{6}$/.test(code)) return toast('Enter a six-character room code.');
    enter('join',code);
  };
  if(online) send('browse',{active:true});
}
function renderRooms(list) {
  if(active!=='join') return;
  $('#rooms').innerHTML = list.map(r=>`<button class="item" data-action="room" data-code="${r.code}">
    ${icon('globe')}<strong>${escaped(r.host)}’s room</strong><small>${format(r.round ?? DEFAULT_SETTINGS.round)} · ${r.count}/${CAPACITY}</small>${icon('join')}</button>`).join('') ||
    `<div class="subpanel center"><p>No public rooms yet.</p><button class="minor" data-action="create">Create the first room</button></div>`;
}
function enter(type,code) {
  const name = $('#name').value.trim() || nickname;
  localStorage.setItem('ff-name',name);
  $('#name').value = name;
  send(type,{name, code, private:privacy==='private'});
}
function lobby() {
  const group=room.members, alone=group.length===1;
  const ready = !group.some(p=>p.offline);
  const custom=Object.keys(DEFAULT_SETTINGS).some(k=>rules()[k]!==DEFAULT_SETTINGS[k]);
  modal('lobby',room.private?'Private Room':'Public Room',`
    <button class="codebox" data-action="copy" title="Copy room code"><span>Room code</span><b id="roomcode">${room.code}</b>${icon('copy')}</button>
    <div class="split">${icon('shepherd')}${Math.max(1,Math.floor(group.length/2))} ${group.length>=4?'shepherds':'shepherd'}
    <i></i>${icon('wolf')}${Math.ceil(group.length/2)} ${group.length>2?'wolves':'wolf'}</div>
    <p>Roles are drawn in secret.</p>
    <button class="room-settings" data-action="settings">
      ${icon('clock')}<span>Round Settings</span>${custom?'<small>Custom</small>':''}
      <b>${format(rules().round)}</b>${icon(isHost()?'pencil':'help')}
    </button>
    <h3>Players · ${group.length}/${CAPACITY}</h3>
    <div class="list">${group.map((p,i)=>`<div class="item ${p.id===me?'self':''}">
    ${icon('sheep')}<strong>${escaped(p.name)}${p.id===me?' (you)':''}</strong>
    ${!i?icon('crown'):''}<small>${p.offline?'Reconnecting…':i===0?'Host':'Ready'}</small></div>`).join('')}</div>
    <p class="footnote">${alone?'Share the code with friends or play solo.':!isHost()?'Waiting for the host to start…':'Ready when you are!'}</p>
    <div class="actions">${button('Leave','leave')}${isHost()?button(alone?'Practice':'Start Game','start','yellow','play',!ready):''}</div>
    <button class="minor" data-action="invite">${icon('copy')}Copy invite link</button>`,false);
}

const cooldownRows = [
  ['whistle','Whistle','whistle'],
  ['dog','Call dog','dog'],
  ['shoot','Reload after wolf hit','shoot'],
  ['miss','Reload after sheep hit','sheep'],
  ['eat','Wolf bite','eat']
];

function showSettings(values=rules()) {
  const edit=isHost();
  const {min,max}=COOLDOWN_LIMITS;
  const input=(name,label,value,lo,hi)=>
    `<input type="number" required name="${name}" aria-label="${label}" min="${lo}" max="${hi}" step="1" value="${value}" autocomplete="off">`;
  const step=(key,label,dir)=>`<button type="button" class="step" data-action="adjust" data-key="${key}" data-dir="${dir}"
    aria-label="${dir<0?'Decrease':'Increase'} ${label}">${dir<0?'−':'+'}</button>`;
  const range=format(ROUND_LIMITS.min)+' to '+format(ROUND_LIMITS.max);
  modal('settings','Round Settings',`
    <form id="timings">
      <div class="duration">
        ${icon('clock')}<div>Round time${edit?'<small>'+range+'</small>':''}</div>
        ${edit?`<label>${input('minutes','Round minutes',Math.floor(values.round/60),0,Math.floor(ROUND_LIMITS.max/60))} min</label>
          <label>${input('seconds','Round seconds',values.round%60,0,59)} sec</label>`:`<b>${format(values.round)}</b>`}
      </div>
      <h3>Cooldowns ${edit?`<small>${min}–${max} seconds</small>`:''}</h3>
      <div class="cooldowns">${cooldownRows.map(([key,label,symbol])=>
        `<div class="timing">${icon(symbol)}<span>${label}</span>
        ${edit?`<div class="stepper">${step(key,label,-1)}${input(key,label,values[key],min,max)}${step(key,label,1)}</div>`:`<b>${values[key]}s</b>`}</div>`
      ).join('')}</div>
      ${edit?`<div class="actions">${button('Cancel','close')}<button type="submit" class="chunk yellow">${icon('check')}Save Settings</button></div>
        <button type="button" class="minor" data-action="defaults">Restore defaults</button>`:
        `<p class="footnote">Only the host can change these settings.</p><div class="actions">${button('Back to Lobby','close','yellow','back')}</div>`}
    </form>`);
  if (!edit) return;
  const form=$('#timings');
  form.onsubmit=e=>{
    e.preventDefault();
    const read=key=>form.elements.namedItem(key).valueAsNumber;
    const settings={round:read('minutes')*60+read('seconds')};
    for(const [key] of cooldownRows) settings[key]=read(key);
    if(!validSettings(settings)) return toast('Round time must be '+range+'.');
    send('settings',{settings});
  };
}

function help(){
  const times=rules();
  modal('help','How to Play',`
   <p style="margin-bottom:14px">Roles are random. Half the players are shepherds, rounded down. Everyone else is a wolf disguised among computer-controlled sheep.</p>
   <div class="subpanel"><h3>${icon('shepherd')}Shepherd</h3><p>Catch every wolf before time runs out (${format(times.round)}). Click to shoot. Reloading takes ${times.shoot}s after hitting a wolf and ${times.miss}s after hitting a sheep.</p>
   <p class="footnote"><kbd>Q</kbd> Whistle to gather the flock (${times.whistle}s). <kbd>F</kbd> Call the dog to scatter it (${times.dog}s). Watch for sheep that react differently.</p></div>
   <div class="subpanel"><h3>${icon('wolf')}Wolf</h3><p>Follow whistles and run from the dog. Get close and press <kbd>E</kbd> to eat a sheep (${times.eat}s cooldown). Eat the whole flock or keep one wolf alive until time runs out to win.</p></div>
   ${room?'':'<p class="footnote">These are the defaults. Hosts can change timings in Round Settings.</p>'}
   <p class="footnote">Move with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys. The gold marker is you. Press <kbd>Esc</kbd> for the menu.</p>
   <div class="actions">${button('Got it','close','yellow','check')}</div>`);
}
function gameMenu(){
  held.clear();movement();
  modal('gameMenu','Game Menu',`<p>The round continues while this menu is open.</p>
    <div class="actions">${button('Resume','close','yellow','play')}</div>
    <div class="actions">${button('How to Play','help')}${button('Leave Room','leave','red')}</div>`);
}
function result(){
  const {winner,reason,time,sheep}=room.result;
  if ($('#timeLeft') && time >= rules().round) $('#timeLeft').textContent='0:00';
  modal('end',winner==='wolf'?'Wolves Win!':'Shepherds Win!',`
   <div class="subpanel center"><h3 style="justify-content:center">${icon(winner)}${winner===room.role?'Victory!':'Defeat'}</h3>
   <p>${escaped(reason)}</p><p class="footnote">${format(time)} played · ${sheep} sheep left</p></div>
   ${!isHost()?'<p class="footnote">Waiting for the host to return to the lobby…</p>':''}
   <div class="actions">${button('Leave','leave')}${isHost()?button('Back to Lobby','again','yellow'):''}</div>`,false);
}

function prepareView() {
  viewPromise ||= import('./view.js').then(mod => {
    view = mod.createView(field, target=>act('shoot',target));
    if (playing()) { view.start(); if(frame) view.update(frame); movement(); }
  }).catch(e=>{ console.error(e); viewPromise=null; toast('3D graphics could not load. Enable WebGL 2 and reload.'); });
}
function beginField() {
  closeModal();
  previousTick=null;
  frame=null;
  held.clear();
  document.body.classList.add('playing');
  field.hidden=false;
  tools();
  const wolf = room.role==='wolf';
  const skill = (key, label, shortcut, color) => `<button data-action="${key}" id="${key}" class="chunk ${color}">
    ${icon(key)}<span data-text="${label}">${label}</span>${shortcut?'<kbd>'+shortcut+'</kbd>':''}</button>`;
  $('#hud').innerHTML = `<div class="stats"><span class="job">${icon(room.role)}${cap(room.role)}</span>
    <span>${icon('sheep')}<b id="sheep">–</b> ${icon('wolf')}<b id="wolves">–</b></span>
    <span class="round-clock" role="timer" aria-label="Time left" title="Wolves win if any survive until zero">${icon('clock')}<b id="timeLeft">${format(rules().round)}</b></span></div>
    <div class="controls"><span class="hint"><kbd>W A S D</kbd> Move</span>${wolf?
      skill('eat','Eat sheep','E','yellow'):
      skill('whistle','Whistle','Q','blue')+skill('dog','Call dog','F','')+
      '<span class="hint" id="shoot">'+icon('shoot')+'<span>Click to shoot</span></span>'}</div>`;
  if (view) view.start();
  else prepareView();
}
function endField() {
  document.body.classList.remove('playing');
  field.hidden=true;
  view?.stop();
  held.clear();
  $('#countdown').textContent='';
  announce('',0);
  tools();
}
function updateHud() {
  setText($('#sheep'),frame.sheep);
  setText($('#wolves'),frame.wolves);
  const remaining=frame.secondsLeft ?? Math.ceil(rules().round-Math.max(0,frame.time));
  setText($('#timeLeft'),format(remaining));
  $('.round-clock').classList.toggle('urgent',remaining<=15);
  const tick = Math.ceil(-frame.time);
  if(tick>0 && previousTick!==tick) audio.play('tick');
  previousTick=tick;
  setText($('#countdown'),tick>0?tick:'');
  const alive = frame.units.some(a=>a[0]===frame.you);
  if(!alive) announce('Caught! Spectating your pack…',1);
  if(Date.now()>announceUntil) setText($('#announce'),'');
  for (const [key, s] of Object.entries(frame.remaining)) {
    const item=$('#'+key);
    if(!item) continue;
    const span=item.querySelector('span');
    if(key==='shoot') { setText(span,s?'Reloading '+Math.ceil(s)+'s':'Click to shoot'); continue; }
    const disabled=s>0 || !alive || tick>0 || (key!=='eat' && !!frame.call);
    if(item.disabled!==disabled) item.disabled=disabled;
    setText(span,s?(s>60?format(Math.ceil(s)):Math.ceil(s)+'s'):span.dataset.text);
  }
}
function act(action,target) {
  if(!playing() || !frame || paused() || dialog.open || frame.time<0 || frame.remaining[action]) return;
  if(action==='shoot' && room.role!=='shepherd') return;
  send('action',{action,target});
}
function movement() {
  if(!playing() || !online) return;
  if(paused()) { held.clear(); view?.pause(); return; }
  const down = (a,b) => Number(held.has(a)||held.has(b));
  const x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
  const z=down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
  const seq=++sequence;
  view?.input(x,z,seq);
  send('move',{x,z,seq});
}
const arrows = ['KeyW','KeyA','KeyS','KeyD','ArrowRight','ArrowLeft','ArrowUp','ArrowDown'];
window.addEventListener('keydown', e=>{
  if(!playing() || dialog.open || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if(e.code==='Escape') { e.preventDefault(); return gameMenu(); }
  if(paused()) return;
  if(arrows.includes(e.code)) { e.preventDefault(); held.add(e.code); movement(); }
  const action={KeyQ:'whistle',KeyF:'dog',KeyE:'eat'}[e.code];
  if(action && $('#'+action)) act(action);
});
window.addEventListener('keyup',e=>{ if(held.delete(e.code)) movement(); });
window.addEventListener('blur',()=>{ held.clear();movement(); });
document.addEventListener('click', async e=>{
  const el=e.target.closest('button');
  if(!el || el.disabled) return;
  const key=el.dataset.action;
  if(key!=='sound') audio.play('tap');
  switch(key) {
    case 'sound':audio.toggle(); tools(); break;
    case 'full':
      try{if(document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen();}
      catch{toast('Use your browser’s fullscreen shortcut.');}
      break;
    case 'create':showCreate(); break;
    case 'join':showJoin();break;
    case 'host':enter('create');break;
    case 'room':enter('join',el.dataset.code);break;
    case 'help':help();break;
    case 'menu':gameMenu();break;
    case 'settings':showSettings();break;
    case 'defaults':showSettings(DEFAULT_SETTINGS);break;
    case 'adjust':{
      const input=$('#timings').elements.namedItem(el.dataset.key);
      if(el.dataset.dir==='1') input.stepUp(); else input.stepDown();
      break;
    }
    case 'close':dismiss();break;
    case 'public':case 'private':privacy=key;showCreate();break;
    case 'copy':case 'invite':
      try{
        await navigator.clipboard.writeText(key==='invite'?location.origin+'/?room='+room.code:room.code);
        const old=el.innerHTML;
        el.innerHTML = icon('check')+(key==='invite'?'Link copied!':'Code copied!');
        setTimeout(()=>{el.innerHTML=old;},1400);
      }catch{toast('Share this room code · '+room.code);}
      break;
    case 'start':case 'again':case 'leave':send(key); break;
    case 'whistle':case 'dog':case 'eat':act(key);break;
  }
});
