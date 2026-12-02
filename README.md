# void-bloom-arcade-makefun

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/yyzsksk/void-bloom-arcade-makefun/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/yyzsksk/void-bloom-arcade-makefun/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Void Bloom** is an original arcade shooter: you are the petal warden guarding the
last garden at the bottom of the abyss. Hollow Motes drift down in sine rivers, Darts
dive at your hull, Lancers pause, telegraph a dashed warning line and dash, Weavers
shoot back, great Bulwarks split into Motes when they fall — and every fifth wave an
Elder Bloom-eater wakes, filling the sky with rings of spores. One rule learned in
ten seconds — shoot what falls, catch what glitters — and a hundred waves to master:
kills chain a combo multiplier up to ×8, point-blank kills pay double, grazing
bullets and hulls fills the Bloom meter, and a full meter can be spent on a
screen-clearing Bloom Burst (X). Fallen enemies drop Dew (which leans toward a
nearby warden) and power glyphs (R rapid, S spread, O shield, + life). Floating
score popups, hit-stop on heavy kills, spawn warnings and a moon-bloom sky keep
every death readable and every risk worth taking. Score at the top, wave in the
middle, lives as hearts in the corner, and a game-over screen with your final
score; restart is instant.

The game is plain static files under `game/` (no build step, no network): a fixed-step
simulation (`world.js`), a canvas renderer (`render.js`), synthesised WebAudio sound
and music (`audio.js`), keyboard + mouse input (`input.js`), and staged screenshot
scenes (`shots.js`) that play the real rules with an autopilot. `main.ts` hands the
game in: it copies `game/` and `screenshots/` to the output directory and writes the
dossier with the vendored make.fun library.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 — steer with WASD / arrows / mouse,
# hold Space or the mouse button to fire, X for a Bloom Burst, P to pause, M to mute
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=hqsdjh5h&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
