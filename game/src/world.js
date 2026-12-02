// The Void Bloom simulation: no DOM, no rendering, just the rules. The petal warden flies
// at the bottom of the garden-abyss; Hollow Motes, Darts, Weavers and Bulwarks drift down
// in wave formations. Kills chain a combo multiplier, grazing danger fills the Bloom
// meter, and a full meter can be spent on a Bloom Burst that clears the screen. Fallen
// enemies drop Dew (score) and, sometimes, a power glyph: Rapid, Spread, Shield or Life.
import { BLOOM, BOSS_EVERY, CLOSE_BONUS, COMBO, ENEMY, FIELD, LIVES, PLAYER, POWER } from './config.js';

export const EVENT_KILL = 1;
export const EVENT_PLAYER_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_POWER = 8;
export const EVENT_GRAZE = 16;
export const EVENT_WAVE = 32;
export const EVENT_BURST = 64;
export const EVENT_SHOOT = 128;

export const KIND_MOTE = 'mote';
export const KIND_DART = 'dart';
export const KIND_LANCER = 'lancer';
export const KIND_WEAVER = 'weaver';
export const KIND_BULWARK = 'bulwark';
export const KIND_ELDER = 'elder';

const POWER_KINDS = ['rapid', 'spread', 'shield', 'rapid', 'spread', 'life'];

/** The formation a wave is built from, cycling so every few waves feel different. */
function formationFor(wave, random) {
  const list = [];
  if (wave % BOSS_EVERY === 0) { // the Elder arrives with a small honour guard
    list.push({ kind: KIND_ELDER, x: FIELD.width / 2, delay: 0.6 });
    for (let i = 0; i < 4; i += 1) list.push({ kind: KIND_MOTE, x: 160 + i * 300, delay: 2.5 + i * 1.4 });
    if (wave >= 10) list.push({ kind: KIND_WEAVER, x: 300, delay: 6 }, { kind: KIND_WEAVER, x: FIELD.width - 300, delay: 8 });
    return list;
  }
  const budget = 6 + wave * 3;
  const style = wave % 4;
  let spent = 0;
  const add = (kind, x, delay) => { list.push({ kind, x, delay }); spent += 1; };
  if (style === 1) { // a V of motes with a weaver at the point
    const cx = 340 + random() * 600;
    for (let i = 0; i < 5; i += 1) { add(KIND_MOTE, cx - 160 + i * 80, i * 0.28); add(KIND_MOTE, cx - 160 + i * 80, 1.4 + Math.abs(2 - i) * 0.28); }
    add(KIND_WEAVER, cx, 0.7);
  } else if (style === 2) { // dart streams aimed near where they spawn
    for (let i = 0; i < 7 + wave; i += 1) add(KIND_DART, 90 + random() * (FIELD.width - 180), i * 0.5);
    for (let i = 0; i < 4; i += 1) add(KIND_MOTE, 140 + random() * (FIELD.width - 280), 1 + i * 0.8);
  } else if (style === 3) { // a bulwark escorted by motes
    add(KIND_BULWARK, 300 + random() * (FIELD.width - 600), 0.4);
    for (let i = 0; i < 6; i += 1) add(KIND_MOTE, 120 + random() * (FIELD.width - 240), i * 0.6);
    if (wave >= 4) add(KIND_WEAVER, 200 + random() * (FIELD.width - 400), 2.2);
  } else { // a sine river of motes and weavers
    for (let i = 0; i < 9 + wave; i += 1) add(i % 5 === 4 ? KIND_WEAVER : KIND_MOTE, 100 + random() * (FIELD.width - 200), i * 0.42);
  }
  while (spent < budget) { add(KIND_MOTE, 80 + random() * (FIELD.width - 160), 2 + random() * 4); spent += 1; }
  if (wave >= 3) { // lancers join from wave 3: they pause, telegraph, then dash
    const n = Math.min(4, 1 + Math.floor(wave / 2));
    for (let i = 0; i < n; i += 1) list.push({ kind: KIND_LANCER, x: 120 + random() * (FIELD.width - 240), delay: 1.2 + i * 1.7 });
  }
  return list;
}

export function createWorld(random) {
  const state = {
    elapsed: 0,
    score: 0,
    dew: 0,
    lives: LIVES,
    wave: 0,
    combo: 0,
    multiplier: 1,
    comboTimer: 0,
    bloom: 0,
    shake: 0,
    flash: 0,
    burstFlash: 0,
    hitStop: 0,
    popups: [],
    over: false,
    waveBanner: 0,
    intermission: 1.2,
    spawnQueue: [],
    player: null,
    enemies: [],
    bullets: [],
    enemyBullets: [],
    particles: [],
    powers: [],
    dews: [],
    stars: [],
  };

  for (let i = 0; i < 90; i += 1) {
    state.stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, s: 0.4 + random() * 1.4, v: 12 + random() * 36 });
  }

  function resetPlayer() {
    state.player = {
      x: FIELD.width / 2, y: PLAYER.startY, radius: PLAYER.radius,
      fireTimer: 0, invulnerable: 0, rapid: 0, spread: 0, shield: 0, tilt: 0,
    };
  }

  function reset() {
    state.elapsed = 0; state.score = 0; state.dew = 0; state.lives = LIVES;
    state.wave = 0; state.combo = 0; state.multiplier = 1; state.comboTimer = 0;
    state.bloom = 0; state.shake = 0; state.flash = 0; state.burstFlash = 0;
    state.hitStop = 0; state.popups = [];
    state.over = false; state.waveBanner = 0; state.intermission = 1.2;
    state.spawnQueue = []; state.enemies = []; state.bullets = []; state.enemyBullets = [];
    state.particles = []; state.powers = []; state.dews = [];
    resetPlayer();
  }

  function startWave() {
    state.wave += 1;
    state.spawnQueue = formationFor(state.wave, random)
      .map((s) => ({ ...s, at: state.elapsed + s.delay }));
    state.waveBanner = 2;
    return EVENT_WAVE;
  }

  function spawnEnemy(spec) {
    const base = ENEMY[spec.kind];
    const speedScale = 1 + Math.min(0.9, (state.wave - 1) * 0.07);
    const enemy = {
      kind: spec.kind, x: spec.x, y: -base.radius - 6, radius: base.radius,
      hp: base.hp, maxHp: base.hp, speed: base.speed * speedScale * (0.9 + random() * 0.2),
      phase: random() * Math.PI * 2, age: 0, fireTimer: 1 + random() * 1.6,
      vx: 0, grazed: false, dead: false,
    };
    if (spec.kind === KIND_DART) { // darts dive at the warden's position when they appear
      const dx = state.player.x - enemy.x;
      const dy = state.player.y - enemy.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      enemy.vx = (dx / len) * enemy.speed * 0.55;
      enemy.speed = enemy.speed * 0.8;
    }
    if (spec.kind === KIND_LANCER) { enemy.mode = 'drift'; enemy.modeTimer = 1.15; enemy.dashVx = 0; enemy.dashVy = 0; }
    if (spec.kind === KIND_ELDER) { enemy.mode = 'descend'; enemy.radialTimer = 2.4; enemy.aimTimer = 1.2; }
    state.enemies.push(enemy);
  }

  function burstParticles(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.9);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45 + random() * 0.4, maxLife: 0.85, colour, size: 2 + random() * 3.5 });
    }
  }

  function popup(x, y, text, colour, size) {
    state.popups.push({ x, y, text, colour, size: size || 17, life: 0.9 });
    if (state.popups.length > 24) state.popups.shift();
  }

  function killEnemy(enemy, events) {
    enemy.dead = true;
    state.combo += 1;
    state.comboTimer = COMBO.window;
    state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / 4));
    const base = ENEMY[enemy.kind];
    let gained = base.score * state.multiplier;
    // Point blank pays double: risk is the fastest way to a big score.
    const p = state.player;
    if (p && Math.hypot(enemy.x - p.x, enemy.y - p.y) < CLOSE_BONUS.range) {
      gained *= CLOSE_BONUS.factor;
      popup(enemy.x, enemy.y - 24, 'CLOSE!', '#ffee58', 16);
    }
    state.score += gained;
    popup(enemy.x, enemy.y, `+${gained}`, base.colour, enemy.kind === KIND_ELDER ? 30 : 17);
    state.bloom = Math.min(BLOOM.max, state.bloom + BLOOM.killGain);
    burstParticles(enemy.x, enemy.y, base.colour, enemy.kind === KIND_BULWARK || enemy.kind === KIND_ELDER ? 34 : 12, 260);
    state.dews.push({ x: enemy.x, y: enemy.y, vy: 130, value: 5 * state.multiplier, life: 2.6 });
    if (enemy.kind === KIND_BULWARK) state.hitStop = Math.max(state.hitStop, 0.05);
    if (enemy.kind === KIND_ELDER) {
      state.hitStop = Math.max(state.hitStop, 0.14);
      state.shake = Math.max(state.shake, 16);
      for (let i = 0; i < 5; i += 1) state.dews.push({ x: enemy.x - 50 + i * 25, y: enemy.y, vy: 110 + i * 14, value: 10 * state.multiplier, life: 3.2 });
      state.powers.push({ x: enemy.x, y: enemy.y, kind: 'shield', radius: POWER.radius });
    }
    if (enemy.kind === KIND_BULWARK) {
      state.shake = Math.max(state.shake, 9);
      for (let i = 0; i < 3; i += 1) {
        const mote = { kind: KIND_MOTE, x: enemy.x - 40 + i * 40, delay: 0 };
        spawnEnemy(mote);
        const child = state.enemies[state.enemies.length - 1];
        child.y = enemy.y + 6; child.x = enemy.x - 40 + i * 40;
      }
    }
    if (random() < POWER.dropChance) {
      const kind = POWER_KINDS[Math.floor(random() * POWER_KINDS.length)];
      if (kind !== 'life' || state.lives < 5) state.powers.push({ x: enemy.x, y: enemy.y, kind, radius: POWER.radius });
    }
    return events | EVENT_KILL;
  }

  function hitPlayer(events) {
    const p = state.player;
    if (p.invulnerable > 0 || state.over) return events;
    if (p.shield > 0) {
      p.shield = 0; p.invulnerable = 1;
      burstParticles(p.x, p.y, '#7df9ff', 16, 240);
      return events | EVENT_GRAZE;
    }
    state.lives -= 1;
    state.flash = 0.55; state.shake = Math.max(state.shake, 12);
    state.combo = 0; state.multiplier = 1; state.comboTimer = 0;
    burstParticles(p.x, p.y, '#ff5c5c', 26, 320);
    p.invulnerable = PLAYER.invulnerable;
    events |= EVENT_PLAYER_HIT;
    if (state.lives <= 0) { state.over = true; events |= EVENT_OVER; }
    return events;
  }

  function tryBurst(events) {
    if (state.bloom < BLOOM.max || state.over) return events;
    state.bloom = 0; state.burstFlash = 0.7; state.shake = Math.max(state.shake, 10);
    state.enemyBullets = [];
    for (const enemy of [...state.enemies]) {
      enemy.hp -= BLOOM.burstDamage;
      if (enemy.hp <= 0) events = killEnemy(enemy, events);
      else burstParticles(enemy.x, enemy.y, '#ff7ae0', 6, 200);
    }
    return events | EVENT_BURST;
  }

  /**
   * One fixed step. `move` is {x, y} in -1..1, `firing` holds the trigger, `burst` asks for
   * a Bloom Burst. With `harmless` set (the title backdrop) things drift but nothing can
   * touch the warden and nothing scores.
   */
  function step(dt, move, firing, burst, harmless) {
    let events = 0;
    state.elapsed += dt;
    const p = state.player;
    if (state.waveBanner > 0) state.waveBanner -= dt;
    if (state.flash > 0) state.flash -= dt * 1.6;
    if (state.burstFlash > 0) state.burstFlash -= dt * 1.4;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);

    // Waves: spawn the queue, rest briefly between waves.
    if (!state.over) {
      if (state.spawnQueue.length === 0 && state.enemies.length === 0) {
        state.intermission -= dt;
        if (state.intermission <= 0) { events |= startWave(); state.intermission = 1.6; }
      } else {
        state.spawnQueue = state.spawnQueue.filter((s) => {
          if (s.at <= state.elapsed) { spawnEnemy(s); return false; }
          return true;
        });
      }
    }

    // The warden.
    if (!state.over) {
      const len = Math.hypot(move.x, move.y) || 1;
      const nx = move.x / len * (move.x !== 0 || move.y !== 0 ? 1 : 0);
      const ny = move.y / len * (move.x !== 0 || move.y !== 0 ? 1 : 0);
      p.x = Math.min(FIELD.width - p.radius, Math.max(p.radius, p.x + nx * PLAYER.speed * dt));
      p.y = Math.min(FIELD.floorY, Math.max(FIELD.topHud + 90, p.y + ny * PLAYER.speed * dt));
      p.tilt = nx * 0.35;
      if (p.invulnerable > 0) p.invulnerable -= dt;
      if (p.rapid > 0) p.rapid -= dt;
      if (p.spread > 0) p.spread -= dt;
      if (p.shield > 0) p.shield -= dt;
      p.fireTimer -= dt;
      if (firing && p.fireTimer <= 0) {
        p.fireTimer = p.rapid > 0 ? PLAYER.fireInterval * 0.5 : PLAYER.fireInterval;
        const shots = p.spread > 0 ? [-0.16, 0, 0.16] : [0];
        for (const a of shots) {
          state.bullets.push({ x: p.x + Math.sin(a) * 14, y: p.y - 16, vx: Math.sin(a) * PLAYER.bulletSpeed, vy: -Math.cos(a) * PLAYER.bulletSpeed, radius: PLAYER.bulletRadius });
        }
        events |= EVENT_SHOOT;
      }
      if (burst) events = tryBurst(events);
    }

    // Combo decay.
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) { state.combo = 0; state.multiplier = 1; }
    }

    // Enemies.
    for (const e of state.enemies) {
      e.age += dt;
      if (e.kind === KIND_MOTE) { e.y += e.speed * dt; e.x += Math.sin(e.age * 2.1 + e.phase) * 44 * dt; }
      else if (e.kind === KIND_DART) { e.y += e.speed * dt; e.x += e.vx * dt; }
      else if (e.kind === KIND_LANCER) {
        e.modeTimer -= dt;
        if (e.mode === 'drift') {
          e.y += e.speed * dt; e.x += Math.sin(e.age * 1.8 + e.phase) * 30 * dt;
          if (e.modeTimer <= 0) { e.mode = 'aim'; e.modeTimer = 0.45; }
        } else if (e.mode === 'aim') {
          // Telegraph: hold still and flash; the dash goes where the warden is at its end.
          if (e.modeTimer <= 0) {
            const dx = p.x - e.x; const dy = p.y - e.y; const l = Math.max(1, Math.hypot(dx, dy));
            e.dashVx = (dx / l) * 540; e.dashVy = (dy / l) * 540;
            e.mode = 'dash';
          }
        } else { e.x += e.dashVx * dt; e.y += e.dashVy * dt; }
      }
      else if (e.kind === KIND_ELDER) {
        if (e.mode === 'descend') { e.y += e.speed * dt; if (e.y >= 148) e.mode = 'hover'; }
        else { e.x = FIELD.width / 2 + Math.sin(e.age * 0.45 + e.phase) * 190; }
        e.radialTimer -= dt; e.aimTimer -= dt;
        if (!harmless && e.y > 40) {
          if (e.radialTimer <= 0) { // a ring of spores: readable, dodgeable through its gaps in motion
            e.radialTimer = 2.3;
            const off = random() * Math.PI;
            for (let i = 0; i < 10; i += 1) {
              const a = off + (i / 10) * Math.PI * 2;
              state.enemyBullets.push({ x: e.x + Math.cos(a) * 40, y: e.y + Math.sin(a) * 40, vx: Math.cos(a) * 168, vy: Math.sin(a) * 168, radius: 6 });
            }
          }
          if (e.aimTimer <= 0) {
            e.aimTimer = 1.15;
            const dx = p.x - e.x; const dy = p.y - e.y; const l = Math.max(1, Math.hypot(dx, dy));
            state.enemyBullets.push({ x: e.x, y: e.y + 30, vx: (dx / l) * 300, vy: (dy / l) * 300, radius: 6 });
          }
        }
      }
      else if (e.kind === KIND_WEAVER) {
        e.y += e.speed * dt; e.x += Math.sin(e.age * 1.3 + e.phase) * 120 * dt;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && !harmless && e.y > 0 && e.y < 430) {
          e.fireTimer = 1.7 + random() * 0.9;
          const dx = p.x - e.x; const dy = p.y - e.y; const l = Math.max(1, Math.hypot(dx, dy));
          state.enemyBullets.push({ x: e.x, y: e.y + 12, vx: (dx / l) * 265, vy: (dy / l) * 265, radius: 6 });
        }
      } else { e.y += e.speed * dt; e.x += Math.sin(e.age * 0.7 + e.phase) * 22 * dt; }
      if (e.y - e.radius > FIELD.height + 30 || e.x < -60 || e.x > FIELD.width + 60) e.dead = true;
    }

    // Player bullets vs enemies.
    for (const b of state.bullets) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) { b.dead = true; continue; }
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) < e.radius + b.radius) {
          b.dead = true; e.hp -= 1;
          burstParticles(b.x, b.y, '#fff59d', 3, 140);
          if (e.hp <= 0) events = killEnemy(e, events);
          break;
        }
      }
    }

    // Enemy bullets and bodies vs the warden; grazing fills the Bloom meter.
    if (!state.over && !harmless) {
      for (const b of state.enemyBullets) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y > FIELD.height + 20 || b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) { b.dead = true; continue; }
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < b.radius + p.radius - 4) { b.dead = true; events = hitPlayer(events); }
        else if (d < BLOOM.grazeRadius && !b.grazed) {
          b.grazed = true;
          state.bloom = Math.min(BLOOM.max, state.bloom + BLOOM.grazeGain);
          state.score += 5;
          events |= EVENT_GRAZE;
        }
      }
      for (const e of state.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < e.radius + p.radius - 6) { e.hp = 0; events = killEnemy(e, events); events = hitPlayer(events); }
        else if (d < e.radius + BLOOM.grazeRadius && !e.grazed) {
          e.grazed = true;
          state.bloom = Math.min(BLOOM.max, state.bloom + BLOOM.grazeGain);
          state.score += 5;
          events |= EVENT_GRAZE;
        }
      }
    } else {
      for (const b of state.enemyBullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
    }

    // Powers and dew drift down to be caught.
    for (const pw of state.powers) {
      pw.y += POWER.fallSpeed * dt;
      if (pw.y > FIELD.height + 20) { pw.dead = true; continue; }
      if (!harmless && !state.over && Math.hypot(pw.x - p.x, pw.y - p.y) < pw.radius + p.radius + 6) {
        pw.dead = true; events |= EVENT_POWER;
        if (pw.kind === 'rapid') p.rapid = POWER.rapidSeconds;
        else if (pw.kind === 'spread') p.spread = POWER.spreadSeconds;
        else if (pw.kind === 'shield') p.shield = POWER.shieldSeconds;
        else if (pw.kind === 'life') state.lives = Math.min(5, state.lives + 1);
        state.score += 25;
        burstParticles(p.x, p.y, '#aef7b1', 10, 180);
      }
    }
    for (const d of state.dews) {
      d.y += d.vy * dt; d.life -= dt;
      if (!state.over && Math.hypot(d.x - p.x, d.y - p.y) < 130) { // dew leans toward a nearby warden
        const dx = p.x - d.x; const dy = p.y - d.y; const l = Math.max(1, Math.hypot(dx, dy));
        d.x += (dx / l) * 250 * dt; d.y += (dy / l) * 250 * dt;
      }
      if (!harmless && !state.over && Math.hypot(d.x - p.x, d.y - p.y) < p.radius + 16) {
        d.life = 0; state.score += d.value; state.dew += 1;
      }
      if (d.life <= 0 || d.y > FIELD.height + 16) d.dead = true;
    }

    // Score popups float up and fade.
    for (const pp of state.popups) { pp.y -= 44 * dt; pp.life -= dt; if (pp.life <= 0) pp.dead = true; }
    state.popups = state.popups.filter((pp) => !pp.dead);

    // Particles and the drifting petal-star field.
    for (const pt of state.particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.96; pt.vy *= 0.96; pt.life -= dt;
      if (pt.life <= 0) pt.dead = true;
    }
    for (const s of state.stars) { s.y += s.v * dt; if (s.y > FIELD.height + 4) { s.y = -4; s.x = random() * FIELD.width; } }

    state.enemies = state.enemies.filter((e) => !e.dead);
    state.bullets = state.bullets.filter((b) => !b.dead);
    state.enemyBullets = state.enemyBullets.filter((b) => !b.dead);
    state.powers = state.powers.filter((pw) => !pw.dead);
    state.dews = state.dews.filter((d) => !d.dead);
    state.particles = state.particles.filter((pt) => !pt.dead);
    return events;
  }

  reset();
  return { state, reset, step };
}
