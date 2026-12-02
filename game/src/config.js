// Every tuning number and colour of Void Bloom in one place. The playfield is a fixed
// 1280x720 logical garden-abyss; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720, topHud: 64, floorY: 688 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 17,
  speed: 430,
  fireInterval: 0.16,
  bulletSpeed: 780,
  bulletRadius: 5,
  invulnerable: 2,
  startY: 624,
};

export const LIVES = 3;

/** Bloom meter: grazing danger fills it; at 100 a Bloom Burst (X) clears the screen. */
export const BLOOM = { max: 100, grazeGain: 9, killGain: 2, grazeRadius: 46, burstDamage: 3 };

export const COMBO = { window: 2.2, maxMultiplier: 8 };

export const ENEMY = {
  mote:   { radius: 16, hp: 1, speed: 92,  score: 50,  colour: '#b388ff' },
  dart:   { radius: 14, hp: 1, speed: 235, score: 80,  colour: '#ffab40' },
  lancer: { radius: 15, hp: 2, speed: 64,  score: 120, colour: '#ffee58' },
  weaver: { radius: 19, hp: 3, speed: 74,  score: 150, colour: '#4fe3c1' },
  bulwark:{ radius: 36, hp: 9, speed: 42,  score: 400, colour: '#ff5c8a' },
  elder:  { radius: 58, hp: 42, speed: 26, score: 2500, colour: '#ff4081' },
};

/** Killing at point blank pays double: the scoring system rewards flying into danger. */
export const CLOSE_BONUS = { range: 195, factor: 2 };

/** Every fifth wave an Elder Bloom-eater arrives instead of a normal formation. */
export const BOSS_EVERY = 5;

export const POWER = {
  fallSpeed: 120,
  radius: 13,
  rapidSeconds: 9,
  spreadSeconds: 9,
  shieldSeconds: 8,
  dropChance: 0.16,
};

export const PALETTE = {
  abyssTop: '#0b0620',
  abyssBottom: '#1d0b38',
  petal: '#ffd7f2',
  ship: '#7df9ff',
  shipCore: '#ffffff',
  flame: '#ffb74d',
  bullet: '#fff59d',
  enemyBullet: '#ff6e6e',
  dew: '#aef7b1',
  text: '#f5f0ff',
  muted: '#a79fd1',
  danger: '#ff5c5c',
  bloom: '#ff7ae0',
  panel: 'rgba(16, 8, 36, 0.72)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'void-bloom.best';
