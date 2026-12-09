# perihelion-atlas

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/bonser44/perihelion-atlas/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/bonser44/perihelion-atlas/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

> 🏆 **Bounty win:** placed **44th of 17,015** entries and won **$1.00 USDC** in [make.fun's Best Space Exploration Game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200) — final entry [“Proper Meridian”](https://make.fun/s/01a24f7a-1d4a-7205-891a-b34328702ae7), judged 7 December 2026.

**Perihelion Atlas** is an original offline Three.js 3D space exploration and planetary surface rover game set in the Helios-V star system. Pilot the survey frigate *ISV Solstice-9* across twelve distinct orbital worlds, stations, derelict wrecks, and singularities, manage propellant, hull integrity, isotopes, and the approaching Perihelion Flare countdown, pulse 3D harmonic EMP scans to chart anomalies and jam Corsair pirate raider drones, resolve deep-space distress dilemmas, deploy the six-wheeled *SRV-4* rover onto procedural 3D planetary surfaces, collect 8 Precursor Artifacts & 10 Survey Medals, and mount 8 drydock refits at Cinder Relay to unlock the outer *Perihelion Ark*.

## Highlights
- **Dual-scale 3D exploration**: Seamless transition between Newtonian orbital flight (`shipScene.js`) with custom GLSL Fresnel atmospheres & accretion lensing (`shaders.js`), and procedural biome surface rover expeditions (`roverScene.js`) under shimmering twilight auroras.
- **Twelve original worlds & sites**: Solis Crucible, Cinder Relay, Vespera, Ochre Foundry, Virelia Spires, Thalassa-4, Kestrel Ring, Drifter's Grave, Aurelia Vault, Boreal Spire, Null Choir Rift, and The Perihelion Ark.
- **Deep-space hazards, dilemmas & progression**: Patrolling 3D Corsair pirate drones (jammed with EMP scans), 6 multi-choice distress & anomaly dilemmas (`events.js`), 8 Drydock ship refits, 8 Precursor Artifacts, and 10 Survey Medals (`catalog.js`).
- **100% offline & procedural**: Vendored minified Three.js (`game/vendor/three.module.min.js`), procedural CanvasTextures, vendored aitextured PBR sets for rocky worlds, ship hull & rover terrain (`game/textures/`, AITextured Free Commercial License), custom GLSL shaders, and procedural Web Audio synthesis with zero network requests.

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
