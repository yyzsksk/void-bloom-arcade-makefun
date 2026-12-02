// Synthesised sound: no audio files, just WebAudio oscillators shaped into blips, blooms
// and a slow two-bar bass loop. Everything is created lazily on the first user gesture
// (browsers refuse sound before one) and every call is safe when audio is unavailable.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let beat = 0;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return true; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
      return true;
    } catch { return false; }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900;
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start(t);
  }

  // A gentle minor-key loop: bass note on each beat, a soft sparkle every four.
  const BASS = [110, 110, 130.81, 98];
  function scheduleMusic() {
    if (musicTimer) return;
    musicTimer = window.setInterval(() => {
      if (muted || !ctx) return;
      const f = BASS[beat % BASS.length];
      tone(f, 0.22, 'triangle', 0.16);
      if (beat % 4 === 0) tone(f * 4, 0.3, 'sine', 0.05);
      if (beat % 8 === 6) tone(f * 6, 0.18, 'sine', 0.035);
      beat += 1;
    }, 240);
  }

  return {
    unlock() { if (ensure()) scheduleMusic(); },
    shoot() { tone(880 + Math.random() * 120, 0.07, 'square', 0.05, 320); },
    kill() { noiseBurst(0.16, 0.2); tone(220, 0.16, 'sawtooth', 0.1, 55); },
    playerHit() { noiseBurst(0.35, 0.3); tone(160, 0.35, 'sawtooth', 0.16, 40); },
    power() { tone(520, 0.09, 'sine', 0.12); setTimeout(() => tone(780, 0.12, 'sine', 0.12), 70); },
    graze() { tone(1320, 0.05, 'sine', 0.045); },
    wave() { tone(392, 0.12, 'triangle', 0.12); setTimeout(() => tone(587, 0.16, 'triangle', 0.12), 100); },
    burst() { noiseBurst(0.5, 0.28); tone(90, 0.5, 'sine', 0.24, 30); tone(1180, 0.4, 'sine', 0.08, 2400); },
    over() { tone(330, 0.3, 'triangle', 0.14); setTimeout(() => tone(220, 0.4, 'triangle', 0.14), 240); setTimeout(() => tone(146, 0.7, 'triangle', 0.14), 520); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
  };
}
