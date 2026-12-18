import { bindStick, toWorld, keyboardAction, SHORTCUTS } from './controls.js';
import { title, icon, mapArt, abilityIcon } from './icons.js';
import { MAPS, LEVELS, teamSizes, CAPACITY, DEFAULT_SETTINGS, COOLDOWN_LIMITS, ROUND_LIMITS, validSettings,
  flockSize, SHEEP_LIMITS, SHOT_LIMITS, OUT_OF_RANGE } from './rules.js';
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
  ${button('Play Offline','offline','mint','offline')}
  ${button('How to Play','help','how','help')}`;
$('#name').addEventListener('focus', e => e.target.select());
$('#name').addEventListener('input', e => localStorage.setItem('ff-name', e.target.value.trim()));
$('#name').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });

let ws, room, me, frame, privacy='public', view, active='', online=false;
let invite = new URLSearchParams(location.search).get('room')?.slice(0,6).toUpperCase() || '';
let announceUntil=0, timer, previousTick, previousPhase, viewPromise;
const held = new Set();
const smallScreen=matchMedia('(any-pointer: coarse), (max-width: 640px), (max-width: 960px) and (max-height: 500px)');
function setLayout(){
  const touch=smallScreen.matches || navigator.maxTouchPoints>0;
  document.documentElement.classList.toggle('touch',touch);
  document.documentElement.classList.toggle('upright',touch && innerHeight>innerWidth);
}
setLayout();
const touchUI=()=>document.documentElement.classList.contains('touch');
const stick=bindStick($('#joystick'),()=>playing() && !paused() && !dialog.open, movement);
function clearControls(){
  held.clear();
  stick.reset();
}
window.addEventListener('resize',()=>{
  setLayout();
  if(playing()) { clearControls(); movement(); }
});
let sequence=0, solo=null, reconnectTimer;
const offlineSetup={bots:3, difficulty:'normal', map:'meadow', settings:DEFAULT_SETTINGS};
const offline=()=>!!room?.local;
const cacheStatus=$('#saved');
if('serviceWorker' in navigator) {
  cacheStatus.textContent='Saving for offline play…';
  navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'})
    .then(()=>navigator.serviceWorker.ready)
    .then(()=>{cacheStatus.textContent='Offline ready';})
    .catch(()=>{cacheStatus.textContent='Offline cache unavailable';});
} else cacheStatus.textContent='Keep this tab open for offline play';
function setText(node,value) {
  if (node.textContent!==String(value)) node.textContent=value;
}
const isHost = () => room?.members[0].id===me;
const rules = () => room?.settings ?? DEFAULT_SETTINGS;
const playing = () => room?.phase==='play';
const paused = () => offline() ? dialog.open || document.hidden : !online || room?.members.some(p => p.offline);

function tools() {
  const full = document.fullscreenElement;
  $('#tools').innerHTML = disk('sound',audio.enabled?'Mute sounds':'Enable sounds',audio.enabled?'sound':'mute')+
    (document.fullscreenEnabled?disk('full',full?'Exit fullscreen':'Fullscreen',full?'exitfull':'full'):'')+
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
  if(offline()) {
    switch(type) {
      case 'move':case 'action':return solo?.input(type,values);
      case 'settings':
        offlineSetup.settings=values.settings;
        room.settings=values.settings;
        return lobby();
      case 'start':return startSolo();
      case 'leave':return leaveSolo();
      case 'again':return resetSolo();
    }
    return;
  }
  if (ws?.readyState !== WebSocket.OPEN) return toast(navigator.onLine?'Connecting to the meadow…':'Connect to the internet or choose Play Offline.');
  ws.send(JSON.stringify({type,...values}));
}
function connect(){
  clearTimeout(reconnectTimer);
  if(offline() || ws?.readyState===WebSocket.OPEN || ws?.readyState===WebSocket.CONNECTING) return;
  if(navigator.onLine===false) {
    $('#connection').textContent='Offline';
    return;
  }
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
    $('#connection').textContent=navigator.onLine?'Reconnecting':'Offline';
    if (playing()) {
      clearControls();
      view?.pause();
      announce('Reconnecting…',60);
    }
    else if(dialog.open) toast('Reconnecting…');
    reconnectTimer=setTimeout(connect,2200);
  };
  ws.onmessage = e => receive(JSON.parse(e.data));
}
function receive(m) {
  if(m.type==='end' && offline()) {
    room.phase='end';
    room.result=m;
    audio.play(m.winner===room.role?'won':'lost');
    return result();
  }
  if (m.type==='identity') {
    me=m.id;
    sessionStorage.setItem('ff-token',m.token);
    if (invite) {
      history.replaceState(null,'',location.pathname);
      invite='';
    }
  } else if(m.type==='rooms') renderRooms(m.list);
  else if(m.type==='error') {
    if(m.message===OUT_OF_RANGE) announce(m.message,1.4);
    else toast(m.message);
  }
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
        else if($('#auto-sheep')?.checked) $('#timings input[name=sheep]').value=previewSheep(DEFAULT_SETTINGS);
      } else lobby();
      prepareView();
    } else if(m.phase==='play') {
      if(previousPhase!=='play') beginField();
      if(paused()) { clearControls(); movement(); announce('Paused · Waiting for a friend to reconnect',60); }
      else { announce('',0); movement(); }
    } else if(m.phase==='end') {
      if(previousPhase!=='end') audio.play(m.result.winner===room.role?'won':'lost');
      result();
    }
    previousPhase=m.phase;
  } else if(m.type==='frame') {
    frame=m;
    if(m.time<0) {
      const wolf=room.role==='wolf';
      const hint=wolf ? (touchUI()?'Move close and tap the fangs to bite.':'Eat the flock or survive until time runs out!') :
        (touchUI()?'Tap a sheep inside the dashed ring.':'Click a sheep inside the dashed ring to shoot.');
      announce(hint,1.4);
    }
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
}
window.addEventListener('online',connect);
window.addEventListener('offline',()=>{
  if(!offline() && !online) $('#connection').textContent='Offline';
});
connect();

function closeModal(){
  if(active==='join' && online && !room) send('browse',{active:false});
  active='';
  dialog.close();
  if(offline() && playing()) solo?.pause(document.hidden);
}
function modal(key, heading, content, close=true) {
  if (active==='join' && key!=='join' && !room && online) send('browse',{active:false});
  active=key;
  if(offline() && playing()) solo?.pause(true);
  dialog.innerHTML = `${close?disk('close','Close'):''}<h2 id="heading">${heading}</h2>${content}<p id="error" class="error" role="alert"></p>`;
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
  dialog.querySelector(':focus')?.blur();
}
function dismiss() {
  if(active==='solo') return leaveSolo();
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
    <p class="footnote">Choose a map and invite friends in the lobby.</p>`);
}
function showJoin(){
  modal('join','Join Room',`
    <form class="codeform" id="entry">
    <input id="code" autocapitalize="characters" autocorrect="off" enterkeyhint="go" placeholder="Enter room code" aria-label="Room code" value="${escaped(invite)}" maxlength="6" autocomplete="off" spellcheck="false">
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
  else if(!navigator.onLine) $('#rooms').textContent='Connect to the internet or choose Play Offline.';
}
function renderRooms(list) {
  if(active!=='join') return;
  $('#rooms').innerHTML = list.map(r=>`<button class="item" data-action="room" data-code="${r.code}">
    ${icon('globe')}<strong>${escaped(r.host)}’s room</strong><small>${MAPS[r.map]?.name??'Meadow'} · ${format(r.round ?? DEFAULT_SETTINGS.round)} · ${r.count}/${CAPACITY}</small>${icon('join')}</button>`).join('') ||
    `<div class="subpanel center"><p>No public rooms yet.</p><button class="minor" data-action="create">Create the first room</button></div>`;
}
function enter(type,code) {
  const name = $('#name').value.trim() || nickname;
  localStorage.setItem('ff-name',name);
  $('#name').value = name;
  send(type,{name, code, private:privacy==='private'});
}
function mapOptions() {
  const edit=isHost();
  return `<div class="map-heading">Map <span>${edit?'': 'Host chooses'}</span></div>
    <div class="map-grid" role="group" aria-label="Map">${Object.entries(MAPS).map(([key,info])=>
      `<button class="map-tile" data-action="map" data-key="${key}" aria-pressed="${key===room.map}" ${edit?'':'disabled'}>
       ${mapArt(key)}<span>${info.name}</span></button>`).join('')}</div>`;
}
function previewSheep(settings) {
  const size=offline()?offlineSetup.bots+1:room.members.length;
  return flockSize(settings,teamSizes(size).wolves);
}
function roundButton() {
  const custom=Object.keys(rules()).some(k=>rules()[k]!==DEFAULT_SETTINGS[k]);
  return `<button class="room-settings" data-action="settings">
      <span>Round Settings</span>${custom?'<small>Custom</small>':''}
      <strong class="flock-total" aria-label="${previewSheep(rules())} real sheep">${icon('sheep')}${previewSheep(rules())}</strong>
      <b>${icon('clock')}${format(rules().round)}</b>${icon(isHost()?'pencil':'help')}
    </button>`;
}
function openSolo() {
  if(room) return;
  clearTimeout(reconnectTimer);
  if(ws) {
    ws.onopen=ws.onmessage=ws.onclose=null;
    ws.close();
    ws=null;
  }
  online=false;
  $('#connection').className='';
  $('#connection').textContent='Offline mode';
  me=0;
  room={local:true,members:[{id:me}],phase:'lobby',settings:offlineSetup.settings,map:offlineSetup.map};
  lobby();
  prepareView();
}
function teamPreview(count) {
  const {shepherds,wolves}=teamSizes(count);
  return `${icon('shepherd')} ${shepherds} ${shepherds===1?'shepherd':'shepherds'}<i></i>
    ${icon('wolf')} ${wolves} ${wolves===1?'wolf':'wolves'}`;
}
function soloSetup() {
  const {bots,difficulty}=offlineSetup;
  const descriptions={easy:'Slow hunters and more mistakes.',normal:'Alert shepherds and wolves that blend in.',hard:'Quick hunters and wolves that rarely miss a call.'};
  modal('solo','Play Offline',`
    ${mapOptions()}
    <div class="bot-count"><span>${icon('offline')} Bots</span>
      <div class="stepper"><button class="step" data-action="bot-down" aria-label="Fewer bots" ${bots<=1?'disabled':''}>−</button>
      <b id="bot-total">${bots}</b><button class="step" data-action="bot-up" aria-label="More bots" ${bots>=CAPACITY-1?'disabled':''}>+</button></div>
    </div>
    <div class="roster">${teamPreview(bots+1)}<small>Including you</small></div>
    <h3>Difficulty</h3><div class="levels" role="group" aria-label="Bot difficulty">${LEVELS.map(level=>
      `<button data-key="${level}" data-action="level" aria-pressed="${level===difficulty}">${cap(level)}</button>`).join('')}</div>
    <p class="level-note">${descriptions[difficulty]}</p>
    ${roundButton()}
    <div class="actions">${button('Start Game','start','yellow','play')}</div>`);
}
async function startSolo() {
  if(solo || !offline() || room.phase!=='lobby') return;
  const lobbyRoom=room;
  const start=$('[data-action="start"]');
  start.disabled=true;
  try {
    const [{createSolo}]=await Promise.all([import('./solo.js'),prepareView()]);
    if(!view || room!==lobbyRoom || active!=='solo' || solo) return;
    solo=createSolo(offlineSetup,receive);
    room.role=solo.role;
    room.members=solo.members;
    room.phase='play';
    beginField();
    solo.start();
    movement();
  } catch(error) {
    console.error(error);
    toast('Could not start offline. Connect once and wait for Offline ready.');
  } finally {start.disabled=false;}
}
function resetSolo() {
  solo?.stop();
  solo=null;
  room.phase='lobby';
  room.role=frame=null;
  endField();
  lobby();
}
function leaveSolo() {
  solo?.stop();
  solo=null;
  room=frame=me=previousPhase=null;
  endField();
  closeModal();
  $('#connection').textContent='Connecting';
  connect();
}
document.addEventListener('visibilitychange',()=>{
  if(!playing()) return;
  clearControls();
  solo?.pause(document.hidden || dialog.open);
  if(!paused()) movement();
});

function lobby() {
  if(offline()) return soloSetup();
  const group=room.members, alone=group.length===1;
  const ready = !group.some(p=>p.offline);
  modal('lobby',room.private?'Private Room':'Public Room',`
    <button class="codebox" data-action="copy" title="Copy room code"><span>Room code</span><b id="roomcode">${room.code}</b>${icon('copy')}</button>
    <div class="split">${teamPreview(group.length)}</div>
    ${mapOptions()}
    ${roundButton()}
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
  const input=(name,label,value,lo,hi,increment=1)=>
    `<input type="number" inputmode="${increment<1?'decimal':'numeric'}" required name="${name}" aria-label="${label}" min="${lo}" max="${hi}" step="${increment}" value="${value}" autocomplete="off">`;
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
      <div class="duration flock-setting">
        ${icon('sheep')}<div>Real sheep<small>${edit?SHEEP_LIMITS.min+'–'+SHEEP_LIMITS.max:values.sheep==null?'Auto':'Custom'}</small></div>
        ${edit?`<label class="auto-count" title="Scale with the number of wolves"><input type="checkbox" id="auto-sheep" ${values.sheep==null?'checked':''}>Auto</label>
          <div class="stepper">${step('sheep','real sheep',-1)}${input('sheep','Real sheep',previewSheep(values),SHEEP_LIMITS.min,SHEEP_LIMITS.max)}${step('sheep','real sheep',1)}</div>`:
          `<b>${previewSheep(values)}</b>`}
      </div>
      <div class="duration radius-setting">
        ${icon('shoot')}<div>Shooting radius${edit?`<small>${SHOT_LIMITS.min}–${SHOT_LIMITS.max} units</small>`:''}</div>
        ${edit?`<div class="stepper">${step('shotRange','shooting radius',-1)}${input('shotRange','Shooting radius',values.shotRange,SHOT_LIMITS.min,SHOT_LIMITS.max,SHOT_LIMITS.step)}${step('shotRange','shooting radius',1)}</div>`:
          `<b>${values.shotRange} units</b>`}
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
  const auto=$('#auto-sheep'), sheep=form.elements.namedItem('sheep');
  sheep.oninput=()=>{auto.checked=false;};
  auto.onchange=()=>{if(auto.checked) sheep.value=previewSheep(DEFAULT_SETTINGS);};
  form.onsubmit=e=>{
    e.preventDefault();
    const read=key=>form.elements.namedItem(key).valueAsNumber;
    const settings={round:read('minutes')*60+read('seconds'),shotRange:read('shotRange')};
    if(!auto.checked) settings.sheep=read('sheep');
    for(const [key] of cooldownRows) settings[key]=read(key);
    if(!validSettings(settings)) return toast('Round time must be '+range+'.');
    send('settings',{settings});
  };
}

function help(){
  const times=rules();
  const control=action=>touchUI()?abilityIcon(action):`<kbd>${SHORTCUTS[action]}</kbd>`;
  modal('help','How to Play',`
   <p style="margin-bottom:14px">Each round, about 30% of players become shepherds and 70% become hidden wolves. The game picks roles at random, with at least one shepherd. Ordinary sheep are computer-controlled.</p>
   <div class="subpanel"><h3>${icon('shepherd')}Shepherd</h3><p>Catch every wolf before time runs out (${format(times.round)}). ${touchUI()?'Tap':'Click'} a sheep inside your dashed ring to shoot. The ring shows your shooting radius (${times.shotRange} units) and dims while you reload. Reloading takes ${times.shoot}s after hitting a wolf and ${times.miss}s after hitting a sheep.</p>
   <p class="footnote">${control('whistle')} Whistle to gather the flock (${times.whistle}s). ${control('dog')} Call the dog to scatter it (${times.dog}s). Watch for sheep that react differently.</p></div>
   <div class="subpanel"><h3>${icon('wolf')}Wolf</h3><p>Follow whistles and run from the dog. Get close and ${touchUI()?'tap':'press'} ${control('eat')} to bite a sheep (${times.eat}s cooldown). Eat the whole flock or keep one wolf alive until time runs out to win.</p></div>
   ${room?'':'<p class="footnote">In Round Settings, choose how many real sheep to include or leave Auto on to scale the flock with the wolves. For offline games, open this page online once and wait for Offline ready.</p>'}
   <p class="footnote">The gold marker is you. ${touchUI()?'Drag the joystick to move. Use your other thumb for abilities.':'Move with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys. Press <kbd>Esc</kbd> for the menu.'}</p>
   <div class="actions">${button('Got it','close','yellow','check')}</div>`);
}
function gameMenu(){
  clearControls();movement();
  modal('gameMenu',offline()?'Paused':'Game Menu',`<p>${offline()?MAPS[room.map].name+' · '+offlineSetup.bots+(offlineSetup.bots===1?' bot · ':' bots · ')+cap(offlineSetup.difficulty):'The round continues while this menu is open.'}</p>
    <div class="actions">${button('Resume','close','yellow','play')}</div>
    <div class="actions">${button('How to Play','help')}${button(offline()?'Quit Game':'Leave Room','leave','red')}</div>`);
}
function result(){
  clearControls();
  const {winner,reason,time,sheep}=room.result;
  if ($('#timeLeft') && time >= rules().round) $('#timeLeft').textContent='0:00';
  modal('end',winner==='wolf'?'Wolves Win!':'Shepherds Win!',`
   <div class="subpanel center"><h3 style="justify-content:center">${icon(winner)}${winner===room.role?'Victory!':'Defeat'}</h3>
   <p>${escaped(reason)}</p><p class="footnote">${format(time)} played · ${sheep} sheep left</p></div>
   ${!isHost()?'<p class="footnote">Waiting for the host to return to the lobby…</p>':''}
   <div class="actions">${button('Leave','leave')}${isHost()?button(offline()?'Play Again':'Back to Lobby','again','yellow'):''}</div>`,false);
}

function prepareView() {
  viewPromise ||= import('./view.js').then(mod => {
    view = mod.createView(field, target=>act('shoot',target), announce);
    if (playing()) { view.start(room.map,rules().shotRange); if(frame) view.update(frame); movement(); }
  }).catch(e=>{ console.error(e); viewPromise=null; toast('3D graphics could not load. Enable WebGL 2 and reload.'); });
  return viewPromise;
}
function beginField() {
  closeModal();
  previousTick=null;
  frame=null;
  clearControls();
  document.body.classList.add('playing');
  field.hidden=false;
  field.classList.remove('spectating');
  tools();
  const wolf = room.role==='wolf';
  const skill = (key,label,color) =>
    `<button type="button" data-action="${key}" id="${key}" class="disk ability ${color}"
       aria-label="${label}" aria-keyshortcuts="${SHORTCUTS[key]}" disabled>${abilityIcon(key)}</button>`;
  $('#hud').innerHTML = `<div class="stats"><span class="job">${icon(room.role)}<b>${cap(room.role)}</b></span>
    <span>${icon('sheep')}<b id="sheep">–</b> ${icon('wolf')}<b id="wolves">–</b></span>
    <span class="round-clock" role="timer" aria-label="Time left" title="Wolves win if any survive until zero">${icon('clock')}<b id="timeLeft">${format(rules().round)}</b></span></div>
    <div class="controls"><span class="hint"><kbd>W A S D</kbd> Move</span>${wolf?
      skill('eat','Bite','yellow'):
      skill('whistle','Whistle','blue')+skill('dog','Call dog','yellow')}</div>
    ${wolf?'':'<div id="shoot" role="status" aria-label="Ready to shoot">'+icon('shoot')+'<span>Click to shoot</span></div>'}`;
  field.setAttribute('aria-label',MAPS[room.map]?.name ?? 'Meadow');
  if (view) view.start(room.map,rules().shotRange);
  else prepareView();
}
function endField() {
  document.body.classList.remove('playing');
  field.hidden=true;
  view?.stop();
  clearControls();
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
  if(!alive) {
    if(!field.classList.contains('spectating')) clearControls();
    announce('Caught! Spectating your pack…',1);
  }
  field.classList.toggle('spectating',!alive);
  if(Date.now()>announceUntil) setText($('#announce'),'');
  for (const [key, s] of Object.entries(frame.remaining)) {
    const item=$('#'+key);
    if(!item) continue;
    // Use a radial wipe so a cooling ability keeps its recognizable picture.
    if(key==='shoot') {
      const label=s?'Reloading '+s+'s':'Click to shoot';
      setText(item.querySelector('span'),label);
      item.classList.toggle('reloading',s>0);
      if(item.dataset.left!==String(s)) {
        item.dataset.left=s;
        item.setAttribute('aria-label',s?label:'Ready to shoot');
      }
      continue;
    }
    const disabled=s>0 || !alive || tick>0 || (key!=='eat' && !!frame.call);
    if(item.disabled!==disabled) item.disabled=disabled;
    if(item.dataset.left!==String(s)) {
      item.dataset.left=s;
      item.style.setProperty('--cool',Math.min(1,s/rules()[key])*360+'deg');
    }
  }
}
function act(action,target) {
  if(!playing() || !frame || paused() || dialog.open || frame.time<0 || frame.remaining[action]) return;
  if(action==='shoot' && room.role!=='shepherd') return;
  send('action',{action,target});
}
function movement() {
  if(!playing() || (!online && !offline())) return;
  if(paused()) { clearControls(); view?.pause(); return; }
  const down = (a,b) => Number(held.has(a)||held.has(b));
  const keyboardX=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
  const keyboardZ=down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
  const steering=stick.x!==0 || stick.z!==0;
  const {x,z}=toWorld(steering?stick.x:keyboardX,steering?stick.z:keyboardZ,
    document.documentElement.classList.contains('upright'));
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
  const action=keyboardAction(room.role,e.code);
  if(action) act(action);
});
window.addEventListener('keyup',e=>{ if(held.delete(e.code)) movement(); });
window.addEventListener('blur',()=>{ clearControls();movement(); });
// Browsers only synthesize a click for the primary touch. The second thumb
// must work while the joystick owns the first pointer.
$('#hud').addEventListener('pointerdown',e=>{
  const button=e.target.closest('button.ability');
  if(!button || button.disabled || e.button!==0) return;
  e.preventDefault();
  act(button.dataset.action);
});
field.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('click', async e=>{
  const el=e.target.closest('button');
  if(!el || el.disabled || (el.classList.contains('ability') && e.detail!==0)) return;
  const key=el.dataset.action;
  if(key!=='sound') audio.play('tap');
  switch(key) {
    case 'sound':audio.toggle(); tools(); break;
    case 'full':
      try{if(document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen();}
      catch{toast('Use your browser’s fullscreen shortcut.');}
      break;
    case 'offline':openSolo();break;
    case 'bot-up':case 'bot-down':
      offlineSetup.bots=Math.max(1,Math.min(CAPACITY-1,offlineSetup.bots+(key==='bot-up'?1:-1)));
      soloSetup();break;
    case 'level':offlineSetup.difficulty=el.dataset.key;soloSetup();break;
    case 'map':
      if(offline()) { room.map=offlineSetup.map=el.dataset.key; soloSetup(); }
      else send('map',{map:el.dataset.key});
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
      input.dispatchEvent(new Event('input',{bubbles:true}));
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
