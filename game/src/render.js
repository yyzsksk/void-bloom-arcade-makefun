// Canvas renderer: paints the garden-abyss, every actor as a bold original shape, and the
// arcade furniture the bounty asks for — score at the top, lives in the corner, the wave
// number, and a game-over screen with the final score. Logical field is 1280x720; the
// canvas is scaled to the window with letterboxing so the game reads the same everywhere.
import { BLOOM, ENEMY, FIELD, FONT, PALETTE } from './config.js';
import { hash01 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const POWER_STYLE = {
  rapid: { glyph: 'R', colour: '#ffd54f', label: 'RAPID' },
  spread: { glyph: 'S', colour: '#81d4fa', label: 'SPREAD' },
  shield: { glyph: 'O', colour: '#7df9ff', label: 'SHIELD' },
  life: { glyph: '+', colour: '#ff8a80', label: 'LIFE' },
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1; let ox = 0; let oy = 0; let dpr = 1;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ox = (canvas.width - FIELD.width * scale) / 2;
    oy = (canvas.height - FIELD.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function path(pts) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.closePath();
  }

  function drawBackground(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.abyssTop); g.addColorStop(1, PALETTE.abyssBottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // The great moon-bloom the garden grows toward: a soft halo high on the right.
    const moon = ctx.createRadialGradient(1052, 138, 8, 1052, 138, 120);
    moon.addColorStop(0, 'rgba(255, 215, 242, 0.85)');
    moon.addColorStop(0.35, 'rgba(255, 160, 220, 0.35)');
    moon.addColorStop(1, 'rgba(255, 160, 220, 0)');
    ctx.fillStyle = moon;
    ctx.beginPath(); ctx.arc(1052, 138, 120, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 235, 250, 0.9)';
    ctx.beginPath(); ctx.arc(1052, 138, 34, 0, Math.PI * 2); ctx.fill();
    // Drifting light-motes (the star field) and slow petals, both deterministic per index.
    for (let i = 0; i < state.stars.length; i += 1) {
      const s = state.stars[i];
      ctx.globalAlpha = 0.35 + s.s * 0.3;
      ctx.fillStyle = '#cfc4ff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 14; i += 1) {
      const speed = 14 + hash01(i * 7) * 22;
      const y = ((hash01(i) * FIELD.height + state.elapsed * speed) % (FIELD.height + 40)) - 20;
      const x = hash01(i * 31) * FIELD.width + Math.sin(state.elapsed * 0.6 + i) * 26;
      ctx.save(); ctx.translate(x, y); ctx.rotate(state.elapsed * 0.4 + i);
      ctx.fillStyle = 'rgba(255, 160, 220, 0.20)';
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // The garden floor: a soft glowing root-line the warden defends.
    ctx.fillStyle = 'rgba(90, 255, 170, 0.10)';
    ctx.fillRect(0, FIELD.floorY + 18, FIELD.width, 4);
    ctx.fillStyle = 'rgba(90, 255, 170, 0.05)';
    ctx.fillRect(0, FIELD.floorY + 26, FIELD.width, 30);
  }

  function drawShip(state) {
    const p = state.player;
    if (state.over) return;
    if (p.invulnerable > 0 && Math.floor(state.elapsed * 14) % 2 === 0 && p.shield <= 0) return; // blink
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.tilt);
    // Engine flame.
    const flick = 10 + Math.sin(state.elapsed * 40) * 4;
    ctx.fillStyle = PALETTE.flame;
    path([[0, 26 + flick], [-6, 14], [6, 14]]); ctx.fill();
    // Petal wings.
    ctx.fillStyle = PALETTE.bloom;
    ctx.beginPath(); ctx.ellipse(-17, 6, 13, 6.5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, 6, 13, 6.5, 0.5, 0, Math.PI * 2); ctx.fill();
    // Hull: a bright petal-teardrop.
    const g = ctx.createLinearGradient(0, -22, 0, 18);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, PALETTE.ship); g.addColorStop(1, '#1e88e5');
    ctx.fillStyle = g;
    path([[0, -24], [13, 8], [7, 18], [-7, 18], [-13, 8]]); ctx.fill();
    ctx.fillStyle = '#083b66';
    ctx.beginPath(); ctx.arc(0, -6, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (p.shield > 0) {
      ctx.strokeStyle = 'rgba(125, 249, 255, 0.85)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + 11 + Math.sin(state.elapsed * 6) * 2, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawEnemy(e, state) {
    const c = ENEMY[e.kind].colour;
    ctx.save(); ctx.translate(e.x, e.y);
    if (e.kind === 'mote') {
      ctx.rotate(Math.sin(e.age * 3 + e.phase) * 0.4);
      ctx.fillStyle = c;
      for (let i = 0; i < 6; i += 1) {
        ctx.save(); ctx.rotate((i / 6) * Math.PI * 2);
        ctx.beginPath(); ctx.ellipse(0, -e.radius - 2, 4.5, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.beginPath(); ctx.arc(0, 0, e.radius - 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a1052'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'dart') {
      const ang = Math.atan2(300, e.vx || 0.001) - Math.PI / 2 + Math.PI;
      ctx.rotate(Math.atan2(1, (e.vx || 0) / 300) * 0.4);
      ctx.fillStyle = c;
      path([[0, e.radius + 6], [e.radius - 3, -e.radius], [0, -e.radius + 5], [-e.radius + 3, -e.radius]]); ctx.fill();
      ctx.fillStyle = '#5d2c00'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'lancer') {
      if (e.mode === 'aim') { // the telegraph: a thin warning line to the warden, flashing
        const p = state.player;
        ctx.save();
        ctx.globalAlpha = 0.35 + 0.3 * Math.sin(state.elapsed * 34);
        ctx.strokeStyle = '#ffee58'; ctx.lineWidth = 2; ctx.setLineDash([8, 7]);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(p.x - e.x, p.y - e.y); ctx.stroke();
        ctx.restore();
      }
      const aiming = e.mode === 'dash'
        ? Math.atan2(e.dashVy, e.dashVx) + Math.PI / 2
        : Math.PI + Math.sin(e.age * 2 + e.phase) * 0.2;
      ctx.rotate(aiming);
      ctx.fillStyle = e.mode === 'aim' && Math.floor(state.elapsed * 12) % 2 === 0 ? '#ffffff' : c;
      path([[0, e.radius + 9], [6, -2], [e.radius - 4, -e.radius + 2], [0, -6], [-e.radius + 4, -e.radius + 2], [-6, -2]]); ctx.fill();
      ctx.fillStyle = '#5d4a00'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'elder') {
      // A vast layered bloom with a health arc; drawn unrotated so the arc stays readable.
      for (let ring = 0; ring < 2; ring += 1) {
        ctx.save(); ctx.rotate(e.age * (ring === 0 ? 0.35 : -0.55) + ring * 0.4);
        ctx.fillStyle = ring === 0 ? c : '#ff8fb8';
        for (let i = 0; i < 8; i += 1) {
          ctx.save(); ctx.rotate((i / 8) * Math.PI * 2);
          ctx.beginPath(); ctx.ellipse(0, -e.radius + 8 + ring * 10, 13 - ring * 3, 24 - ring * 5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
      ctx.fillStyle = '#4a0e26'; ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe082'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a0e26'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, e.radius + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (e.hp / e.maxHp)); ctx.stroke();
    } else if (e.kind === 'weaver') {
      ctx.rotate(Math.sin(e.age * 2 + e.phase) * 0.3);
      ctx.fillStyle = c;
      path([[0, -e.radius], [e.radius, 0], [0, e.radius], [-e.radius, 0]]); ctx.fill();
      ctx.fillStyle = '#06382e';
      path([[0, -e.radius + 8], [e.radius - 8, 0], [0, e.radius - 8], [-e.radius + 8, 0]]); ctx.fill();
      ctx.fillStyle = '#ff6e6e'; ctx.beginPath(); ctx.arc(0, 2, 4.5, 0, Math.PI * 2); ctx.fill();
    } else { // bulwark: a great spiked bloom with a health ring
      ctx.rotate(e.age * 0.5);
      ctx.fillStyle = c;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? e.radius + 7 : e.radius - 6;
        const x = Math.cos(a) * r; const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#57102a'; ctx.beginPath(); ctx.arc(0, 0, e.radius - 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd7f2'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(-e.age * 0.5);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, e.radius + 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (e.hp / e.maxHp)); ctx.stroke();
    }
    ctx.restore();
  }

  function drawActors(state) {
    for (const d of state.dews) {
      ctx.globalAlpha = Math.min(1, d.life);
      ctx.fillStyle = PALETTE.dew;
      ctx.beginPath(); ctx.ellipse(d.x, d.y, 5, 8, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const pw of state.powers) {
      const st = POWER_STYLE[pw.kind];
      ctx.save(); ctx.translate(pw.x, pw.y + Math.sin(state.elapsed * 5 + pw.x) * 2);
      ctx.fillStyle = 'rgba(10, 6, 24, 0.9)';
      ctx.beginPath(); ctx.arc(0, 0, pw.radius + 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = st.colour; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = st.colour; ctx.font = `bold 17px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(st.glyph, 0, 1);
      ctx.restore();
    }
    for (const e of state.enemies) drawEnemy(e, state);
    // Spawn warnings: a blinking marker on the top edge where something is about to fall.
    for (const e of state.enemies) {
      if (e.y >= -2) continue;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(state.elapsed * 10 + e.phase);
      ctx.fillStyle = ENEMY[e.kind].colour;
      path([[e.x, 66], [e.x - 8, 56], [e.x + 8, 56]]); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Floating score popups.
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const pp of state.popups) {
      ctx.globalAlpha = Math.min(1, pp.life * 1.6);
      ctx.font = `bold ${pp.size}px ${FONT}`;
      ctx.fillStyle = pp.colour;
      ctx.fillText(pp.text, pp.x, pp.y);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.bullet;
    for (const b of state.bullets) { ctx.beginPath(); ctx.ellipse(b.x, b.y, 3.5, 9, 0, 0, Math.PI * 2); ctx.fill(); }
    for (const b of state.enemyBullets) {
      ctx.fillStyle = PALETTE.enemyBullet;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.arc(b.x, b.y, 2, 0, Math.PI * 2); ctx.fill();
    }
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.colour;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawShip(state);
    if (state.burstFlash > 0) {
      ctx.fillStyle = `rgba(255, 122, 224, ${state.burstFlash * 0.35})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255, 40, 40, ${state.flash * 0.4})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function heart(x, y, filled) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1.15, 1.15);
    ctx.fillStyle = filled ? '#ff5c8a' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.bezierCurveTo(-13, -3, -8, -13, 0, -6);
    ctx.bezierCurveTo(8, -13, 13, -3, 0, 7);
    ctx.fill(); ctx.restore();
  }

  function drawHud(state, best) {
    ctx.fillStyle = PALETTE.panel; ctx.fillRect(0, 0, FIELD.width, 54);
    ctx.fillStyle = 'rgba(255, 122, 224, 0.5)'; ctx.fillRect(0, 54, FIELD.width, 2);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.muted; ctx.font = `bold 12px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText('SCORE', 22, 14);
    ctx.fillStyle = PALETTE.text; ctx.font = `bold 25px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), 20, 38);
    ctx.fillStyle = PALETTE.muted; ctx.font = `bold 12px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('WAVE', FIELD.width / 2, 14);
    ctx.fillStyle = PALETTE.bloom; ctx.font = `bold 25px ${FONT}`;
    ctx.fillText(String(Math.max(1, state.wave)).padStart(2, '0'), FIELD.width / 2, 38);
    ctx.fillStyle = PALETTE.muted; ctx.font = `bold 12px ${FONT}`; ctx.textAlign = 'right';
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, FIELD.width - 170, 14);
    ctx.fillText('LIVES', FIELD.width - 24, 14);
    for (let i = 0; i < Math.max(3, state.lives); i += 1) heart(FIELD.width - 128 + i * 32, 38, i < state.lives);
    // Bloom meter, bottom left: fills as you graze danger; X spends it.
    ctx.fillStyle = PALETTE.muted; ctx.font = `bold 14px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText(state.bloom >= BLOOM.max ? 'BLOOM READY — PRESS X!' : 'BLOOM', 22, FIELD.height - 34);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(20, FIELD.height - 24, 230, 11);
    ctx.fillStyle = state.bloom >= BLOOM.max ? '#ffffff' : PALETTE.bloom;
    ctx.fillRect(20, FIELD.height - 24, 230 * (state.bloom / BLOOM.max), 11);
    if (state.multiplier > 1) {
      ctx.fillStyle = '#ffd54f'; ctx.font = `bold 24px ${FONT}`; ctx.textAlign = 'right';
      ctx.fillText(`COMBO ×${state.multiplier}`, FIELD.width - 22, FIELD.height - 26);
    }
    if (state.waveBanner > 0 && state.wave > 0) {
      ctx.globalAlpha = Math.min(1, state.waveBanner);
      ctx.fillStyle = PALETTE.text; ctx.font = `bold 54px ${FONT}`; ctx.textAlign = 'center';
      if (state.wave % 5 === 0) {
        ctx.fillStyle = '#ff4081';
        ctx.fillText('THE ELDER AWAKENS', FIELD.width / 2, 150);
        ctx.font = `bold 24px ${FONT}`; ctx.fillStyle = PALETTE.text;
        ctx.fillText(`WAVE ${state.wave}`, FIELD.width / 2, 192);
      } else {
        ctx.fillText(`WAVE ${state.wave}`, FIELD.width / 2, 150);
      }
      ctx.globalAlpha = 1;
    }
  }

  function centre(lines) {
    ctx.textAlign = 'center';
    for (const [text, font, colour, y] of lines) {
      ctx.font = font; ctx.fillStyle = colour; ctx.fillText(text, FIELD.width / 2, y);
    }
  }

  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#07030f'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    if (state.shake > 0) ctx.translate((hash01(Math.floor(state.elapsed * 60)) - 0.5) * state.shake, (hash01(999 + Math.floor(state.elapsed * 60)) - 0.5) * state.shake);
    drawBackground(state);
    drawActors(state);
    drawHud(state, best);
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(5, 2, 14, 0.45)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      centre([
        ['VOID BLOOM', `bold 96px ${FONT}`, PALETTE.bloom, 218],
        ['Guard the last garden at the bottom of the abyss.', `26px ${FONT}`, PALETTE.text, 282],
        ['Steer: WASD / Arrows / Mouse      Fire: hold SPACE or Mouse', `22px ${FONT}`, PALETTE.petal, 356],
        ['Graze danger to fill BLOOM, then press X for a Bloom Burst', `22px ${FONT}`, PALETTE.petal, 390],
        ['Point-blank kills pay DOUBLE — and every 5th wave, an Elder wakes', `22px ${FONT}`, PALETTE.muted, 424],
        ['PRESS ENTER OR CLICK TO PLAY', `bold 30px ${FONT}`, '#ffffff', 492],
        [`BEST ${best}`, `bold 20px ${FONT}`, PALETTE.muted, 540],
      ]);
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(5, 2, 14, 0.55)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      centre([
        ['PAUSED', `bold 64px ${FONT}`, PALETTE.text, 320],
        ['Press P or Enter to keep blooming', `24px ${FONT}`, PALETTE.muted, 380],
      ]);
    } else if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(8, 2, 10, 0.62)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      centre([
        ['GAME OVER', `bold 84px ${FONT}`, PALETTE.danger, 226],
        ['The garden sleeps — for now.', `26px ${FONT}`, PALETTE.text, 286],
        [`FINAL SCORE  ${state.score}`, `bold 40px ${FONT}`, '#ffd54f', 356],
        [`WAVE REACHED  ${Math.max(1, state.wave)}      BEST  ${Math.max(best, state.score)}`, `bold 24px ${FONT}`, PALETTE.petal, 404],
        ['PRESS ENTER OR CLICK TO PLAY AGAIN', `bold 28px ${FONT}`, '#ffffff', 478],
      ]);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  return { draw, resize };
}
