// Time is in seconds and distances are in meadow units.
export const FIELD = { x: 11, z: 6 };
export const CAPACITY = 8;
export const BITE_RANGE = 1.85;
export const DELAY = { whistle: 12, dog: 15, shoot: 4, miss: 9, eat: 7 };
export const COUNTDOWN = 3;
export const ROUND_SECONDS = 5 * 60;
export const SPEED = { shepherd: 4.5, wolf: 3.55 };

// Both local prediction and the authoritative simulation use the same stride.
export function move(a, dx, dz, speed, dt) {
  const k = speed * dt / Math.max(.001, Math.hypot(dx, dz));
  a.x = Math.min(FIELD.x, Math.max(-FIELD.x, a.x + dx * k));
  a.z = Math.min(FIELD.z, Math.max(-FIELD.z, a.z + dz * k));
  if (dx || dz) a.angle = Math.atan2(dx, dz);
}

export const DEFAULT_SETTINGS = Object.freeze({round:ROUND_SECONDS, ...DELAY});
export const ROUND_LIMITS = {min:30, max:30 * 60};
export const COOLDOWN_LIMITS = {min:1, max:15 * 60};

// Validate a complete lobby edit as one unit. Invalid drafts never change the room.
export function validSettings(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return false;
  const keys = Object.keys(DEFAULT_SETTINGS);
  return Object.keys(settings).length === keys.length && keys.every(key=>{
    const limits = key === 'round' ? ROUND_LIMITS : COOLDOWN_LIMITS;
    return Object.hasOwn(settings,key) && Number.isInteger(settings[key]) &&
      settings[key] >= limits.min && settings[key] <= limits.max;
  });
}
