import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { randomBytes, randomInt, createHash } from 'node:crypto';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { Match } from './game.js';
import { CAPACITY, DEFAULT_SETTINGS, validSettings, MAPS, dealRoles } from './public/rules.js';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = () => Array.from({length:6}, () => alphabet[randomInt(alphabet.length)]).join('');
const id = size => randomBytes(size).toString('hex');
const nameOf = s => (typeof s === 'string' ? s : '').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0,18) || 'Guest';
const send = (socket, data) => {
  if (socket?.readyState === WebSocket.OPEN && socket.bufferedAmount < 256 * 1024)
    socket.send(JSON.stringify(data));
};

function staticSite() {
  const assets = new Map();
  const types = {'.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.woff2':'font/woff2',
    '.webp':'image/webp', '.svg':'image/svg+xml'};
  function load(name, file) {
    const data = readFileSync(new URL(file, import.meta.url));
    assets.set('/' + name, {data, type:types[extname(name)]});
  }
  for (const name of ['index.html','style.css','app.js','controls.js','solo.js','scenery.js','motion.js','rules.js','meadow.webp','icon.svg','view.js','icons.js','sound.js'])
    load(name, 'public/' + name);
  for (const name of ['three.module.js','three.core.js'])
    load(name, 'node_modules/three/build/' + name);
  for (const [face, w] of [['lilita-one',400],['fredoka',600],['nunito',800]])
    load(face + '.woff2', 'node_modules/@fontsource/' + face + '/files/' + face + '-latin-' + w + '-normal.woff2');
  load('game.js','game.js');
  // The same simulation module resolves this relative import in Node and the browser.
  assets.set('/public/rules.js',assets.get('/rules.js'));
  const worker=readFileSync(new URL('public/sw.js',import.meta.url),'utf8');
  const hash=createHash('sha256').update(worker);
  for(const [name,asset] of assets) hash.update(name).update(asset.data);
  const manifest=JSON.stringify([...assets.keys()]);
  const version=hash.digest('hex').slice(0,16);
  const data=Buffer.from(`const version='flockfall-${version}', files=${manifest};\n`+worker);
  assets.set('/sw.js',{data,type:types['.js']});
  return (req, res) => {
    const path = req.url.split('?')[0];
    if (path === '/health') return res.end('ok');
    const asset = assets.get(path === '/' ? '/index.html' : path);
    if (!asset) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, {'Content-Type':asset.type, 'Content-Length':asset.data.length,
      'Cache-Control':/woff2|webp/.test(asset.type) ? 'public, max-age=86400' : 'no-cache',
      'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; object-src 'none'; frame-ancestors 'none'"});
    res.end(asset.data);
  };
}

// Online games use the same team sizes as offline games, with a server-side shuffle.
export function deal(players) {
  return dealRoles(players, randomInt);
}

export function makeServer() {
  const server = createServer(staticSite());
  const wss = new WebSocketServer({server, path:'/play', maxPayload:1024});
  const rooms = new Map(), sessions = new Map();

  function directory(ws) {
    const list = [];
    for (const r of rooms.values()) {
      if (!r.private && r.phase === 'lobby' && r.players.length < CAPACITY && r.players[0]?.ws) {
        list.push({code:r.code, host:r.players[0].name, map:r.map, count:r.players.length, round:r.settings.round});
      }
    }
    send(ws, {type:'rooms', list});
  }
  function refresh() {
    for (const ws of wss.clients) if (ws.browsing) directory(ws);
  }
  function broadcast(r, msg) {
    for (const p of r.players) send(p.ws, msg);
  }
  function update(r) {
    const members = r.players.map(p => ({id:p.id, name:p.name, offline:!p.ws}));
    for (const p of r.players) {
      const role = r.match?.characters.get(p.id)?.type;
      send(p.ws, {type:'room', code:r.code, private:r.private, phase:r.phase, map:r.map,
        practice:r.practice, members, role, settings:r.settings, result:r.result});
    }
    refresh();
  }
  function exit(p) {
    if (!p || !sessions.has(p.token)) return;
    const r = p.room;
    sessions.delete(p.token);
    if (p.ws) {
      p.ws.player = null;
      send(p.ws, {type:'left'});
    }
    r.players.splice(r.players.indexOf(p), 1);
    if (!r.players.length) rooms.delete(r.code);
    else {
      if (r.phase === 'play') r.match.leave(p.id);
      update(r);
    }
    refresh();
  }
  function enter(ws, p) {
    p.ws = ws;
    p.until = null;
    ws.browsing = false;
    ws.player = p;
    sessions.set(p.token, p);
    send(ws, {type:'identity', id:p.id, token:p.token});
    update(p.room);
  }
  function start(r) {
    const participants = [...r.players];
    r.practice = participants.length === 1;
    if (r.practice) participants.push({id:id(6), bot:true});
    r.phase = 'play';
    r.result = null;
    r.match = new Match(deal(participants), msg => {
      if (msg.type === 'end') {
        r.phase = 'end';
        r.result = msg;
        update(r);
      } else broadcast(r, msg);
    }, r.settings, r.map);
    update(r);
  }
  function handle(ws, m) {
    const error = message => send(ws, {type:'error', message});
    const p = ws.player;
    if (!p) {
      if (m.type === 'browse') {
        ws.browsing = !!m.active;
        if (ws.browsing) directory(ws);
        return;
      }
      if (m.type === 'resume') {
        const old = sessions.get(m.token);
        if (!old || old.ws?.readyState === WebSocket.OPEN) return send(ws, {type:'left'});
        return enter(ws, old);
      }
      if (m.type !== 'create' && m.type !== 'join') return;
      let r;
      if (m.type === 'create') {
        if (rooms.size >= 250) return error('The meadow is full. Try again soon.');
        let code = randomCode();
        while (rooms.has(code)) code = randomCode();
        r = {code, private:m.private !== false, phase:'lobby', players:[], settings:DEFAULT_SETTINGS, map:'meadow'};
        rooms.set(code, r);
      } else {
        r = rooms.get(typeof m.code === 'string' ? m.code.toUpperCase().trim() : '');
        if (!r) return error('Room not found. Check the six-character code.');
        if (r.phase !== 'lobby') return error('That round is already underway.');
        if (r.players.length >= CAPACITY) return error('That room is full.');
      }
      const player = {id:id(6), name:nameOf(m.name), token:id(24), room:r};
      r.players.push(player);
      return enter(ws, player);
    }
    const r = p.room, host = r.players[0] === p;
    if (m.type === 'leave') return exit(p);
    if (m.type === 'map') {
      if (!host) return error('Only the host can choose a map.');
      if (r.phase !== 'lobby') return error('Return to the lobby to change maps.');
      if (typeof m.map!=='string' || !Object.hasOwn(MAPS,m.map)) return error('Unknown map.');
      r.map=m.map;
      return update(r);
    }
    if (m.type === 'settings') {
      if (!host) return error('Only the host can change round settings.');
      if (r.phase !== 'lobby') return error('Return to the lobby to change round settings.');
      // A tab opened before the radius update can still save the other settings.
      const settings = {shotRange:r.settings.shotRange,...m.settings};
      if (!validSettings(settings)) return error('Check the round time, sheep count, shooting radius and cooldowns.');
      r.settings = Object.freeze(settings);
      update(r);
      return send(ws, {type:'settingsSaved'});
    }
    if (r.phase === 'lobby') {
      if (m.type === 'start' && host) {
        if (r.players.some(q => !q.ws)) return error('Waiting for a player to reconnect.');
        return start(r);
      }
    }
    if (r.phase === 'end' && host && m.type === 'again') {
      r.match = null;
      r.result = null;
      r.phase = 'lobby';
      return update(r);
    }
    if (r.phase !== 'play') return;
    if (m.type === 'move') {
      if (!r.players.some(q=>!q.ws) && [m.x, m.z].every(v => Number.isFinite(v) && Math.abs(v)<=1)) {
        const seq=Number.isSafeInteger(m.seq) && m.seq>0 ? m.seq : 0;
        r.match.steer(p.id,m.x,m.z,seq,(performance.now()-last)/1000);
      }
    } else if (m.type === 'action' && typeof m.action === 'string' && !r.players.some(q => !q.ws)) {
      const reason = r.match.action(p.id, m.action, m.target);
      if (reason) error(reason);
    }
  }

  wss.on('connection', ws => {
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => ws.terminate());
    let count = 0, last = Date.now();
    ws.on('message', (raw, binary) => {
      if (Date.now() - last >= 1000) { last = Date.now(); count = 0; }
      if (binary || ++count > 60) return ws.close(1008);
      let msg;
      try { msg = JSON.parse(raw.toString()); } catch { return; }
      if (msg && typeof msg.type === 'string') handle(ws, msg);
    });
    ws.on('close', () => {
      const p = ws.player;
      if (!p || p.ws !== ws) return;
      p.ws = null;
      p.until = Date.now() + 30000;
      if (p.room.phase === 'play') p.room.match.resetInputs();
      update(p.room);
    });
  });
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) ws.terminate();
      else { ws.alive = false; ws.ping(); }
    }
  }, 15000);
  let last = performance.now();
  const tick = setInterval(() => {
    const now = performance.now(), dt = Math.min((now - last)/1000, .2);
    last = now;
    for (const p of sessions.values()) if (p.until && Date.now() >= p.until) exit(p);
    for (const r of rooms.values()) {
      if (r.phase !== 'play' || r.players.some(p => !p.ws)) continue;
      r.match.tick(dt);
      if (r.phase === 'play') for (const p of r.players) send(p.ws, r.match.snapshot(p.id));
    }
  }, 50);
  server.on('close', () => { clearInterval(heartbeat); clearInterval(tick); });
  return server;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 3000);
  makeServer().listen(port, '0.0.0.0', () => console.log('Flockfall is ready at http://localhost:' + port));
}
