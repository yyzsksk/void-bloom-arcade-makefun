// The screenshot scenes behind ?shot=start|play|late|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by an autopilot, so the
// frame is what a real game looks like and the same seed always gives the same frame.
// The play pilot hunts the lowest enemy and dodges what it can foresee; the end pilot is
// a daydreamer who barely moves, so the abyss eventually takes the garden, as it takes
// every hurried player.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 12;
const LATE_SECONDS = 46;
const END_LIMIT_SECONDS = 420;

/** Steering for the competent pilot: chase the lowest enemy's column, flee near bullets. */
function huntPilot(state) {
  const p = state.player;
  let target = null;
  for (const e of state.enemies) if (target === null || e.y > target.y) target = e;
  let x = 0;
  if (target) x = target.x > p.x + 10 ? 1 : target.x < p.x - 10 ? -1 : 0;
  // Dodge: if a bullet or body will be on top of us soon, step sideways.
  for (const b of state.enemyBullets) {
    const t = (p.y - b.y) / Math.max(1, b.vy);
    if (t > 0 && t < 0.45 && Math.abs(b.x + b.vx * t - p.x) < 44) x = b.x < p.x ? 1 : -1;
  }
  for (const e of state.enemies) {
    if (e.y > p.y - 130 && e.y < p.y && Math.abs(e.x - p.x) < 52) x = e.x < p.x ? 1 : -1;
    if (e.kind === 'lancer' && e.mode === 'aim') x = e.x < p.x ? 1 : -1; // sidestep a telegraphed dash
    if (e.kind === 'lancer' && e.mode === 'dash' && Math.abs(e.x - p.x) < 60 && Math.abs(e.y - p.y) < 170) x = e.x < p.x ? 1 : -1;
  }
  // Drift back toward the middle band vertically; stay low.
  const y = p.y < FIELD.height - 130 ? 1 : p.y > FIELD.height - 80 ? -1 : 0;
  return { x, y };
}

/** The daydreamer: fires bravely, moves almost never. The darts find a still target. */
function idlePilot(state) {
  const p = state.player;
  const drift = Math.sin(state.elapsed * 0.35) * 0.12;
  return { x: drift > 0.06 ? 1 : drift < -0.06 ? -1 : 0, y: 0 };
  void p;
}

/**
 * Set `world` to the named scene (start, play, late or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'late' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // A real arc: the pilot fights well for a while, then daydreams and is taken.
    const fought = Math.floor(24 / STEP);
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      const pilot = i < fought ? huntPilot(world.state) : idlePilot(world.state);
      if (world.step(STEP, pilot, true, false, false) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  const seconds = name === 'late' ? LATE_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < seconds / STEP; i += 1) {
    const s = world.state;
    const burst = s.bloom >= 100;
    world.step(STEP, huntPilot(s), true, burst, false);
    if (s.over) break;
  }
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
