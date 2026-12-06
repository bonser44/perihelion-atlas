# perihelion-atlas

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/bonser44/perihelion-atlas/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/bonser44/perihelion-atlas/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Perihelion Atlas** is an original offline Three.js 3D space exploration and planetary surface rover game set in the Helios-V star system. Pilot the survey frigate *ISV Solstice-9* across eight distinct orbital worlds, manage propellant, hull integrity, isotopes, and the approaching Perihelion Flare countdown, pulse 3D harmonic scans to chart anomalies, deploy the six-wheeled *SRV-4* rover onto procedural 3D planetary surfaces, and install ship refits at Cinder Relay to unlock the outer *Perihelion Ark*.

## Highlights
- **Dual-scale 3D exploration**: Seamless transition between Newtonian orbital flight (`shipScene.js`) and procedural biome surface rover expeditions (`roverScene.js`).
- **Eight original worlds & sites**: Cinder Relay, Vespera, Ochre Foundry, Thalassa-4, Kestrel Ring, Aurelia Vault, Boreal Spire, and The Perihelion Ark.
- **Resource & route tension**: Propellant burn, solar corona heat, drifting fuel caches, surface isotope extraction, drydock upgrades, and a live 12-minute Perihelion Flare clock.
- **100% offline & procedural**: Vendored minified Three.js (`game/vendor/three.module.min.js`), procedural CanvasTextures, and procedural Web Audio synthesis with zero network requests.

## Run it

```sh
node serve.ts
```

Then open `http://localhost:8080` in desktop Chrome.

To build the make.fun entry dossier locally:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=11wmytsx&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
