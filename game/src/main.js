// Boot and the one loop of Void Bloom: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and game over.
// Restart is instant: Enter or a click starts a fresh garden in the same frame.
//
// ?seed=N fixes the wave pattern. ?shot=start|play|late|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BURST, EVENT_GRAZE, EVENT_KILL, EVENT_OVER, EVENT_PLAYER_HIT, EVENT_POWER, EVENT_SHOOT, EVENT_WAVE } from './world.js';
import { ACTION_BURST, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; }
  catch { return 0; }
}

function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); }
  catch { /* Storage can be off (private windows): the best then lasts this visit only. */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce(`Playing. ${LIVES} lives. Wave 1.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
    audio.over();
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function playEvents(events) {
    if (events & EVENT_OVER) return; // endGame plays its own sound
    if (events & EVENT_PLAYER_HIT) {
      audio.playerHit();
      announce(world.state.lives === 1 ? 'Hull breached. 1 life left.' : `Hull breached. ${world.state.lives} lives left.`);
    } else if (events & EVENT_BURST) audio.burst();
    else if (events & EVENT_POWER) audio.power();
    else if (events & EVENT_WAVE) audio.wave();
    else if (events & EVENT_KILL) audio.kill();
    else if (events & EVENT_GRAZE) audio.graze();
    else if (events & EVENT_SHOOT) audio.shoot();
  }

  // Pointer steering: the warden glides toward the pointer's logical position while no
  // steering key is held, so mouse-only play works as well as keys.
  function moveVector() {
    const keys = input.direction();
    if (keys.x !== 0 || keys.y !== 0) return keys;
    const pointer = input.pointer();
    if (!pointer || screen !== SCREEN_PLAY) return keys;
    const rect = canvas.getBoundingClientRect();
    const lx = (pointer.x / rect.width) * 1280;
    const ly = (pointer.y / rect.height) * 720;
    const p = world.state.player;
    const dx = lx - p.x; const dy = ly - p.y;
    return {
      x: Math.abs(dx) < 9 ? 0 : Math.sign(dx),
      y: Math.abs(dy) < 12 ? 0 : Math.sign(dy),
    };
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) announce(audio.toggleMute() ? 'Muted.' : 'Sound on.');
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    return actions;
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) { world.step(STEP, { x: 0, y: 0 }, false, false, true); return; }
    const firing = input.firing();
    const events = world.step(STEP, moveVector(), firing, (actions & ACTION_BURST) !== 0, false);
    if (firing && world.state.elapsed % 0.16 < STEP) { /* shot sound is event-driven below */ }
    playEvents(events);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameSeconds = Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += frameSeconds;
    last = now;
    const actions = handleActions();
    if (world.state.hitStop > 0) { // a heavy kill freezes the garden for a breath
      world.state.hitStop -= frameSeconds;
      accumulator = 0;
      renderer.draw(world.state, screen, best);
      return;
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let guard = 0;
      while (accumulator >= STEP && guard < 16) {
        step(actions);
        accumulator -= STEP;
        guard += 1;
        if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) { accumulator = 0; break; }
      }
    } else accumulator = 0;
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the garden fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });
  canvas.addEventListener('pointerdown', () => audio.unlock());
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  announce('Void Bloom. Press Enter or click to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
