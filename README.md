# Skyline Courier

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/adithyafarhan182-bot/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/adithyafarhan182-bot/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A dawn flight down a winding canyon valley. Fly the courier plane SKY-01
through glowing rings, drop the mail, mind your fuel, and put her down on
runway 27 — all in plain static files, no build step, no network.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

- **Steer:** `←` `→` bank and turn, `↑` `↓` pitch — or move the mouse.
- **Throttle:** `Shift` up, `Ctrl` down, mouse click is boost.
- **Keys:** `1`/`2`/`3` pick a mission, `Enter` start, `P` pause, `M` mute,
  `R` fly again, `T` mission menu.

## Missions

1. **Ring Run** — thread 12 glowing rings before the tanks run dry. A clean
   pass pays 500, a perfect centre pass 800, and every ring refuels a little.
2. **Canyon Courier** — collect 8 mail drops, then land on runway 27. A gentle
   touchdown pays 1,000 plus 8 points per percent of fuel left.
3. **Storm Dash** — 10 rings against a 150-second clock while gusts shove you
   sideways.

Fuel burns with throttle, a slow wing stalls and sinks, and the canyon walls
are solid: clip a ring rim or kiss the deck and the hull takes damage.

## How it is built

Pure canvas 2D, no libraries: a pseudo-3D valley renderer (sky, ridges,
fields, road, turbines, trees), a flight model with bank, pitch, stall and
gusts, synthesised WebAudio (engine, wind, ring chimes — no audio files),
and a HUD with speed, altitude, heading tape, fuel and damage plus a lit
instrument panel (attitude, airspeed, altimeter, fuel, stall warning).

Source is split by job: `game/src/config.js` (numbers and missions),
`random.js` (seeded RNG), `world.js` (valley, rings, runway), `plane.js`
(flight model), `input.js`, `audio.js`, `render.js` (sky, terrain, plane),
`hud.js` (HUD, instruments, screens), `shots.js` (screenshot poses),
`main.js` (loop, scoring, collisions).

Screenshots in `screenshots/` are real renders of this code, taken with
`?shot=start|ring|landing|title&seed=7`. `main.ts` hands the entry in.
