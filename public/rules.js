// Time is in seconds and distances are in meadow units.
export const FIELD = { x: 11, z: 6 };
export const CAPACITY = 8;
export const BITE_RANGE = 1.85;
export const SHOT_RANGE = 3.5;
export const SHOT_LIMITS = {min:1.5, max:6, step:.5};
export const OUT_OF_RANGE = 'Out of range. Move closer.';
export const SHEEP_LIMITS = {min:1, max:32};
export const DELAY = { whistle: 12, dog: 15, shoot: 4, miss: 9, eat: 7 };
export const COUNTDOWN = 3;
export const ROUND_SECONDS = 5 * 60;
export const SPEED = { shepherd: 4.5, wolf: 3.55 };

export function withinShot(a,b,radius) {
  return Math.hypot(a.x-b.x,a.z-b.z) <= radius;
}

// Leaving the override unset keeps the flock proportional to the wolf team.
export function flockSize(settings,wolves) {
  return settings.sheep ?? 12 + 2 * (wolves - 1);
}

// Both local prediction and the authoritative simulation use the same stride.
export function movePlayer(a, dx, dz, speed, dt) {
  // Partial stick deflection gives a slower stride. Keyboard diagonals and
  // full deflection have the same maximum speed on both client and server.
  translate(a, dx, dz, speed * dt / Math.max(1, Math.hypot(dx, dz)));
}

export function move(a, dx, dz, speed, dt) {
  translate(a, dx, dz, speed * dt / Math.max(.001, Math.hypot(dx, dz)));
}

function translate(a, dx, dz, k) {
  a.x = Math.min(FIELD.x, Math.max(-FIELD.x, a.x + dx * k));
  a.z = Math.min(FIELD.z, Math.max(-FIELD.z, a.z + dz * k));
  if(a.rocks?.length) clearRocks(a);
  if (dx || dz) a.angle = Math.atan2(dx, dz);
}

export const DEFAULT_SETTINGS = Object.freeze({round:ROUND_SECONDS, shotRange:SHOT_RANGE, ...DELAY});
export const ROUND_LIMITS = {min:30, max:30 * 60};
export const COOLDOWN_LIMITS = {min:1, max:15 * 60};

// Validate a complete lobby edit as one unit. Invalid drafts never change the room.
export function validSettings(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return false;
  const keys = Object.keys(DEFAULT_SETTINGS);
  if (Object.hasOwn(settings,'sheep')) keys.push('sheep');
  return Object.keys(settings).length === keys.length && keys.every(key=>{
    const limits = key === 'shotRange' ? SHOT_LIMITS : key === 'sheep' ? SHEEP_LIMITS :
      key === 'round' ? ROUND_LIMITS : COOLDOWN_LIMITS;
    const value=settings[key];
    return Object.hasOwn(settings,key) && Number.isFinite(value) &&
      value >= limits.min && value <= limits.max && Number.isInteger(value / (limits.step ?? 1));
  });
}

// Each obstacle is a circle [x, z, radius]. Leave a clear lane for spawns.
export const MAPS = {
  meadow: {name:'Meadow', rocks:[]},
  winter: {name:'Winter', rocks:[[-6,-2.4,.94],[.6,-3.8,.78],[5.8,2.6,1],[-4,3.65,.72]]},
  farm: {name:'Farm', rocks:[[-7,2.9,1],[7,-2.9,1],[-3.4,-2.8,.8],[3.4,2.8,.8]]},
  moon: {name:'Moon', rocks:[[-7.6,-.5,1.05],[-1.8,3.6,.9],[2.2,-3.2,1.05],[7.6,1,.74]]}
};
export const LEVELS=['easy','normal','hard'];
export function clearRocks(a) {
  for(const [x,z,r] of a.rocks??[]) {
    const dx=a.x-x, dz=a.z-z, edge=r+.45;
    const d2=dx*dx+dz*dz;
    if(d2>=edge*edge) continue;
    const k=edge/Math.sqrt(d2 || 1);
    a.x=x+(d2?dx:1)*k;
    a.z=z+dz*k;
  }
  return a;
}

// Include the practice bot in a one-person lobby. Five players round up to two shepherds.
export function teamSizes(count) {
  const players=Math.max(2,count);
  const shepherds=Math.max(1,Math.round(players*.30));
  return {shepherds,wolves:players-shepherds};
}

export function dealRoles(players, index) {
  const deck=[...players];
  for(let i=deck.length-1;i>0;i--) {
    const j=index(i+1);
    [deck[i],deck[j]]=[deck[j],deck[i]];
  }
  const {shepherds}=teamSizes(deck.length);
  return deck.map((p,i)=>({id:p.id,bot:p.bot,role:i<shepherds?'shepherd':'wolf'}));
}
