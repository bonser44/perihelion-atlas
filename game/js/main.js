// Main game bootstrap, physics/resource loop, pirate hazards, dilemmas, and 4 distinct shot presets.
import * as THREE from '../vendor/three.module.min.js';
import {
  createInitialState,
  getShipCapabilities,
  installUpgrade,
  recordDiscovery,
} from './state.js';
import { evaluateMedals } from './catalog.js';
import {
  DILEMMA_CATALOG,
  findDilemmaForWorld,
  resolveDilemmaChoice,
  stepCorsairDrones,
  triggerEmpJamOnDrones,
} from './events.js';
import { buildStarSystem, getWorldById, updateOrbits } from './starSystem.js';
import { OrbitalSceneController } from './shipScene.js';
import { RoverSceneController } from './roverScene.js';
import { InputController } from './controls.js';
import { SpaceAudio } from './audio.js';
import { HudController } from './hud.js';

const params = new URLSearchParams(window.location.search);
const initialSeed = Number(params.get('seed')) || 7;
const shotPreset = params.get('shot'); // 'flight' | 'scan' | 'rover' | 'codex'

const canvas = document.getElementById('scene-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

let state = createInitialState(initialSeed);
let system = buildStarSystem(initialSeed);
let orbitalScene = new OrbitalSceneController(system);
let roverScene = new RoverSceneController();
const audio = new SpaceAudio();

function triggerPulseScan() {
  if (!state.started || state.ended || state.codexOpen) return;
  audio.unlock();

  if (state.mode === 'rover') {
    if (state.rover.pulseCooldown > 0) return;
    state.rover.pulseCooldown = 1.2;
    roverScene.spawnSeismicRing(state.rover.x, state.rover.z);
    audio.playScanPulse();
    const world = getWorldById(system, state.rover.worldId);
    const uncollected = world.surfaceSites.filter((s) => !s.collected);
    state.toast = {
      badge: 'SEISMIC PING',
      title: uncollected.length > 0 ? `${uncollected.length} ACTIVE SIGNATURE(S)` : 'SURFACE SECTOR CLEAR',
      detail:
        uncollected.length > 0
          ? `Bearing toward ${uncollected[0].name}. Drive to the beam and press [E].`
          : 'All samples recovered. Press [L] to launch back to orbit.',
      ttl: 3.4,
    };
    return;
  }

  if (state.ship.scanCooldown > 0) return;
  const caps = getShipCapabilities(state);
  state.ship.scanCooldown = 1.6;
  orbitalScene.spawnScanWave(state.ship.x, state.ship.z, caps.scanRange);
  audio.playScanPulse();

  // EMP-jam any Corsair Pirate Raider Drones within harmonic scan reach
  const jammed = triggerEmpJamOnDrones(system.drones, state.ship.x, state.ship.z, caps.empRange);
  if (jammed.length > 0) {
    state.dronesJammed += jammed.length;
    audio.playEmpJam();
    for (const d of jammed) {
      recordDiscovery(
        state,
        {
          id: `emp-${d.id}`,
          title: `${d.name} EMP-Disabled`,
          worldName: 'Helios-V Belt',
          kind: 'hazard',
          badge: 'CORSAIR RAIDER JAMMED',
          desc: 'Harmonic pulse overloaded hostile pirate grapple arrays.',
          effect: '+32u Salvaged Isotopes · +190 cr',
          isotopes: 32,
          credits: 190,
        },
        system,
      );
    }
  }

  let newlyScanned = 0;
  for (const w of system.worlds) {
    const dist = Math.hypot(w.x - state.ship.x, w.z - state.ship.z);
    if (dist <= caps.scanRange + w.radius && !w.scanned) {
      w.scanned = true;
      newlyScanned += 1;
      const added = recordDiscovery(
        state,
        {
          ...w.orbitDiscovery,
          worldName: w.name,
          badge: w.kind === 'ark' ? 'RELIC MEGASTRUCTURE' : 'ORBITAL SURVEY COMPLETE',
        },
        system,
      );
      if (added) audio.playDiscoveryChord(w.kind === 'ark' || w.kind === 'rift');
      const dilemma = findDilemmaForWorld(state, w.id);
      if (dilemma && !state.activeDilemma) {
        state.activeDilemma = dilemma;
      }
    }
  }

  if (newlyScanned === 0 && jammed.length === 0) {
    state.toast = {
      badge: 'HARMONIC SCAN',
      title: 'NO NEW SIGNATURES IN RANGE',
      detail: `Scanner reach: ${(caps.scanRange / 25).toFixed(1)} AU. Fly closer to uncharted worlds or raiders.`,
      ttl: 2.6,
    };
  }
}

function getContextProximity() {
  const relay = getWorldById(system, 'cinder-relay');
  const ark = getWorldById(system, 'perihelion-ark');
  const nearRelay = Math.hypot(relay.x - state.ship.x, relay.z - state.ship.z) <= 28;
  const nearArk = Math.hypot(ark.x - state.ship.x, ark.z - state.ship.z) <= 34;

  let nearSpecialSite = null;
  let landableWorld = null;
  if (state.mode === 'orbit') {
    for (const w of system.worlds) {
      const d = Math.hypot(w.x - state.ship.x, w.z - state.ship.z);
      if ((w.kind === 'wreck' || w.kind === 'rift') && d <= w.radius + 26 && findDilemmaForWorld(state, w.id)) {
        nearSpecialSite = w;
      }
      if (!w.landable || !w.scanned) continue;
      if (d <= w.radius + 21) {
        landableWorld = w;
        break;
      }
    }
  }

  let nearestSite = null;
  if (state.mode === 'rover') {
    const w = getWorldById(system, state.rover.worldId);
    for (const site of w.surfaceSites) {
      if (site.collected) continue;
      if (Math.hypot(site.x - state.rover.x, site.z - state.rover.z) <= 9.8) {
        nearestSite = site;
        break;
      }
    }
  }

  return { nearRelay, nearArk, nearSpecialSite, landableWorld, nearestSite };
}

function toggleRoverMode() {
  if (!state.started || state.ended || state.codexOpen) return;
  audio.unlock();
  if (state.mode === 'rover') {
    state.mode = 'orbit';
    state.rover.worldId = null;
    audio.playDockChime();
    return;
  }
  const { landableWorld } = getContextProximity();
  if (!landableWorld) return;
  state.mode = 'rover';
  state.rover.worldId = landableWorld.id;
  state.rover.x = 0;
  state.rover.z = 24;
  state.rover.heading = Math.PI;
  state.rover.speed = 0;
  roverScene.loadWorld(landableWorld);
  audio.playDockChime();
}

function triggerInteract() {
  if (!state.started || state.ended) return;
  audio.unlock();
  const { nearRelay, nearArk, nearSpecialSite, nearestSite } = getContextProximity();

  if (state.mode === 'rover' && nearestSite) {
    nearestSite.collected = true;
    state.surfaceExtractions += 1;
    const caps = getShipCapabilities(state);
    const world = getWorldById(system, state.rover.worldId);
    const scaledIsotopes = Math.round((nearestSite.isotopes ?? 0) * caps.roverYieldScale);
    recordDiscovery(
      state,
      {
        id: nearestSite.id,
        title: nearestSite.title,
        worldName: world.name,
        kind: nearestSite.kind,
        badge: nearestSite.harmonic
          ? 'ARK HARMONIC DECODED'
          : nearestSite.artifactId
            ? 'PRECURSOR ARTIFACT RECOVERED'
            : 'SURFACE SAMPLE LOGGED',
        desc: nearestSite.desc,
        effect: nearestSite.effect,
        isotopes: scaledIsotopes,
        credits: nearestSite.credits,
        fuelGain: nearestSite.fuelGain,
        hullGain: nearestSite.hullGain,
        harmonic: nearestSite.harmonic,
        artifactId: nearestSite.artifactId,
      },
      system,
    );
    audio.playDiscoveryChord(Boolean(nearestSite.harmonic || nearestSite.artifactId));
    return;
  }

  if (state.mode === 'orbit' && nearArk) {
    if (state.harmonicsDecoded >= 3) {
      state.outcome = 'victory';
      state.ended = true;
      recordDiscovery(
        state,
        {
          id: 'ark-harmonized',
          title: 'Perihelion Ark Harmonized',
          worldName: 'The Perihelion Ark',
          kind: 'relic',
          badge: 'EXPEDITION COMPLETE',
          desc: 'All three solar harmonics aligned the precursor ring.',
          effect: '+900 cr · Helios-V Atlas Sealed',
          credits: 900,
        },
        system,
      );
      audio.playDiscoveryChord(true);
    } else {
      state.toast = {
        badge: 'ARK LOCKED',
        title: `HARMONICS ${state.harmonicsDecoded} / 3`,
        detail: 'Recover all 3 Harmonics from Vespera, Thalassa-4, and Aurelia Vault first.',
        ttl: 4.0,
      };
    }
    return;
  }

  if (state.mode === 'orbit' && nearSpecialSite) {
    const dilemma = findDilemmaForWorld(state, nearSpecialSite.id);
    if (dilemma) {
      state.activeDilemma = dilemma;
      audio.playDockChime();
      return;
    }
  }

  if (state.mode === 'orbit' && nearRelay) {
    refuelAndRepair();
    state.codexOpen = true;
  }
}

function handleDilemmaChoice(choiceIdx) {
  if (!state.activeDilemma) return;
  const caps = getShipCapabilities(state);
  const chosen = resolveDilemmaChoice(state, state.activeDilemma, choiceIdx, caps, (s, entry) =>
    recordDiscovery(s, entry, system),
  );
  if (chosen) {
    evaluateMedals(state, system);
    audio.playDiscoveryChord(Boolean(chosen.artifactId));
  }
}

function cycleTargetWorld() {
  if (state.mode !== 'orbit' || !state.started || state.codexOpen) return;
  const idx = system.worlds.findIndex((w) => w.id === state.targetWorldId);
  const next = system.worlds[(idx + 1) % system.worlds.length];
  state.targetWorldId = next.id;
  audio.playDockChime();
}

function refuelAndRepair() {
  const caps = getShipCapabilities(state);
  state.fuel = caps.maxFuel;
  state.hull = caps.maxHull;
  audio.playDockChime();
  state.toast = {
    badge: 'CINDER RELAY DRYDOCK',
    title: 'TANKS TOPPED & HULL SEALED',
    detail: `Propellant ${caps.maxFuel}% · Hull ${caps.maxHull}% ready for deep-system burn.`,
    ttl: 3.5,
  };
}

function resetExpedition() {
  state = createInitialState(initialSeed);
  state.started = true;
  system = buildStarSystem(initialSeed);
  orbitalScene = new OrbitalSceneController(system);
  roverScene = new RoverSceneController();
  recordDiscovery(
    state,
    {
      ...system.worlds[1].orbitDiscovery,
      worldName: system.worlds[1].name,
      badge: 'SYSTEM LINK ONLINE',
    },
    system,
  );
}

const hud = new HudController({
  onLaunch: () => {
    audio.unlock();
    state.started = true;
    const relay = getWorldById(system, 'cinder-relay');
    recordDiscovery(
      state,
      {
        ...relay.orbitDiscovery,
        worldName: relay.name,
        badge: 'EXPEDITION LAUNCHED',
      },
      system,
    );
    audio.playDockChime();
  },
  onScan: triggerPulseScan,
  onToggleRover: toggleRoverMode,
  onInteract: triggerInteract,
  onToggleCodex: () => {
    if (!state.started || state.ended) return;
    state.codexOpen = !state.codexOpen;
  },
  onToggleAudio: () => {
    state.audioEnabled = !state.audioEnabled;
    audio.setEnabled(state.audioEnabled);
  },
  onRefuel: refuelAndRepair,
  onInstallUpgrade: (upgradeId) => {
    if (installUpgrade(state, upgradeId, system)) {
      audio.playDiscoveryChord(true);
    }
  },
  onDilemmaChoice: handleDilemmaChoice,
  onRestart: resetExpedition,
});

const input = new InputController(canvas, {
  onUserGesture: () => audio.unlock(),
  onScan: triggerPulseScan,
  onToggleRover: toggleRoverMode,
  onInteract: triggerInteract,
  onToggleCodex: () => {
    if (!state.started || state.ended) return;
    state.codexOpen = !state.codexOpen;
  },
  onToggleAudio: () => {
    state.audioEnabled = !state.audioEnabled;
    audio.setEnabled(state.audioEnabled);
  },
  onDilemmaChoice: handleDilemmaChoice,
  onCycleTarget: cycleTargetWorld,
  onCameraDrag: (dx, dy) => {
    // Drag moves the camera TARGET; the scene eases the real angles toward it.
    if (state.mode === 'orbit') {
      orbitalScene.camYawTarget -= dx * 0.0065;
      orbitalScene.camPitchTarget = THREE.MathUtils.clamp(orbitalScene.camPitchTarget + dy * 0.0055, 0.14, 1.28);
    } else {
      roverScene.camYawTarget -= dx * 0.0065;
      roverScene.camPitchTarget = THREE.MathUtils.clamp(roverScene.camPitchTarget + dy * 0.0055, 0.12, 0.92);
    }
  },
  onCameraZoom: (deltaY) => {
    if (state.mode === 'orbit') {
      orbitalScene.camDistanceTarget = THREE.MathUtils.clamp(orbitalScene.camDistanceTarget + deltaY * 0.04, 18, 136);
    } else {
      roverScene.camDistanceTarget = THREE.MathUtils.clamp(roverScene.camDistanceTarget + deltaY * 0.02, 10, 32);
    }
  },
  onCanvasClick: (ndcX, ndcY) => {
    if (state.mode !== 'orbit' || !state.started || state.codexOpen) return;
    const hitId = orbitalScene.pickWorldFromNdc(ndcX, ndcY);
    if (hitId) {
      state.targetWorldId = hitId;
      audio.playDockChime();
    }
  },
});

let thrustSoundTimer = 0;

function stepSimulation(dt) {
  if (!state.started || state.ended || state.codexOpen) return;

  state.elapsedSeconds += dt;
  state.flareSecondsLeft -= dt;
  if (state.flareSecondsLeft <= 0) {
    state.flareSecondsLeft = 0;
    state.ended = true;
    state.outcome = 'flare';
    return;
  }

  if (state.toast) {
    state.toast.ttl -= dt;
    if (state.toast.ttl <= 0) state.toast = null;
  }

  updateOrbits(system, dt);
  const axes = input.getFlightAxes();
  const caps = getShipCapabilities(state);

  if (state.mode === 'orbit') {
    const ship = state.ship;
    ship.scanCooldown = Math.max(0, ship.scanCooldown - dt);
    // Smoothed steering: the turn rate eases toward its target (tau ~0.10 s)
    // instead of snapping 0 -> full rate in one frame.
    const targetTurnRate = axes.turn * 2.25;
    ship.turnRate += (targetTurnRate - ship.turnRate) * (1 - Math.exp(-dt / 0.1));
    ship.heading += ship.turnRate * dt;
    ship.bank = THREE.MathUtils.lerp(ship.bank, (ship.turnRate / 2.25) * 0.42, dt * 6);

    const hasFuel = state.fuel > 0;
    // Smoothed throttle: thrust spools up (tau ~0.18 s) and down (~0.35 s)
    // instead of switching full power on/off in one frame.
    const thrustTarget = axes.forward !== 0 && hasFuel ? 1 : 0;
    const thrustTau = thrustTarget > ship.thrustLevel ? 0.18 : 0.35;
    ship.thrustLevel += (thrustTarget - ship.thrustLevel) * (1 - Math.exp(-dt / thrustTau));
    ship.thrusting = axes.forward > 0 && ship.thrustLevel > 0.05;
    ship.boosting = axes.forward > 0 && axes.boost && ship.thrustLevel > 0.05;
    ship.reverse = axes.forward < 0 && ship.thrustLevel > 0.05;

    if (axes.forward !== 0 && hasFuel) ship.thrustDir = axes.forward > 0 ? 1 : -0.58;
    if (ship.thrustLevel > 0.001 && hasFuel) {
      const accel = (axes.boost ? caps.thrustPower * 1.48 : caps.thrustPower) * ship.thrustDir * ship.thrustLevel;
      ship.vx += -Math.sin(ship.heading) * accel * dt;
      ship.vz += -Math.cos(ship.heading) * accel * dt;
      const burnRate = (axes.boost ? 3.8 : 2.0) * caps.fuelBurnScale * ship.thrustLevel;
      state.fuel = Math.max(0, state.fuel - burnRate * dt);

      thrustSoundTimer -= dt;
      if (thrustSoundTimer <= 0) {
        audio.playThrustTick(axes.boost);
        thrustSoundTimer = 0.11;
      }
    }

    const drag = Math.pow(0.86, dt);
    ship.vx *= drag;
    ship.vz *= drag;
    const speed = Math.hypot(ship.vx, ship.vz);
    const maxV = axes.boost ? caps.maxSpeed * 1.25 : caps.maxSpeed;
    if (speed > maxV) {
      ship.vx = (ship.vx / speed) * maxV;
      ship.vz = (ship.vz / speed) * maxV;
    }

    ship.x += ship.vx * dt;
    ship.z += ship.vz * dt;

    const radial = Math.hypot(ship.x, ship.z);
    if (radial > 410) {
      ship.x = (ship.x / radial) * 410;
      ship.z = (ship.z / radial) * 410;
    }

    // Inner Helios-V corona heat & Corsair Pirate Drone hazards
    const droneStatus = stepCorsairDrones(system.drones, state, dt, caps);
    if (droneStatus.tookHit) {
      audio.playHazardAlert();
    }

    if (radial < 44 && !caps.heatImmune) {
      state.hull = Math.max(0, state.hull - 9.0 * dt);
      state.hazardAlert = {
        title: '⚠ SOLAR CORONA HEAT SURGE',
        detail: 'Hull melting! Mount Corona Thermal Weave at Cinder Relay.',
      };
      if (state.hull <= 0) {
        state.ended = true;
        state.outcome = 'hull';
      }
    } else if (droneStatus.nearestThreat) {
      state.hazardAlert = {
        title: `⚠ ${droneStatus.nearestThreat.name.toUpperCase()} LOCKED`,
        detail: 'Hostile pirate drone inbound! Pulse [SPACE] to EMP-jam & salvage.',
      };
    } else {
      state.hazardAlert = null;
    }

    // Drifting fuel caches
    for (const cache of system.fuelCaches) {
      if (cache.collected) continue;
      if (Math.hypot(cache.x - ship.x, cache.z - ship.z) < 8.0) {
        cache.collected = true;
        state.fuel = Math.min(caps.maxFuel, state.fuel + cache.amount);
        state.credits += 50;
        audio.playDockChime();
        state.toast = {
          badge: 'DRIFTING FUEL RELAY',
          title: `+${cache.amount}% PROPELLANT SIPHONED`,
          detail: 'Cryo-collector buoy transferred reserves into main tanks.',
          ttl: 2.8,
        };
      }
    }

    if (state.fuel <= 0 && speed < 0.8 && !getContextProximity().nearRelay) {
      state.ended = true;
      state.outcome = 'stranded';
    }
  } else {
    const r = state.rover;
    r.pulseCooldown = Math.max(0, r.pulseCooldown - dt);
    const targetSteerRate = axes.turn * 1.9 * (r.speed >= -0.2 ? 1 : -1);
    r.steerRate += (targetSteerRate - r.steerRate) * (1 - Math.exp(-dt / 0.1));
    r.heading += r.steerRate * dt;
    const targetSpeed = axes.forward * (axes.boost ? 20 : 14) * caps.roverSpeedScale;
    r.speed = THREE.MathUtils.lerp(r.speed, targetSpeed, dt * 4.5);
    r.x += -Math.sin(r.heading) * r.speed * dt;
    r.z += -Math.cos(r.heading) * r.speed * dt;

    const bound = Math.hypot(r.x, r.z);
    if (bound > 68) {
      r.x = (r.x / bound) * 68;
      r.z = (r.z / bound) * 68;
    }
  }
}

function seedProgressEntries(entries) {
  for (const e of entries) {
    state.elapsedSeconds = e.t;
    recordDiscovery(state, e, system);
  }
  evaluateMedals(state, system);
}

function applyShotPreset(preset) {
  if (!preset) return;
  state.started = true;

  const relay = getWorldById(system, 'cinder-relay');
  const solis = getWorldById(system, 'solis-crucible');
  const vespera = getWorldById(system, 'vespera');
  const ochre = getWorldById(system, 'ochre-foundry');
  const virelia = getWorldById(system, 'virelia-spires');
  const thalassa = getWorldById(system, 'thalassa-4');
  const kestrel = getWorldById(system, 'kestrel-ring');
  const drifter = getWorldById(system, 'drifters-grave');
  const aurelia = getWorldById(system, 'aurelia-vault');
  const boreal = getWorldById(system, 'boreal-spire');
  const rift = getWorldById(system, 'null-choir-rift');
  const ark = getWorldById(system, 'perihelion-ark');

  // Base early-expedition logs shared before branching to distinct progression points
  vespera.scanned = true;
  vespera.surfaceSites[0].collected = true;
  ochre.scanned = true;
  thalassa.scanned = true;
  thalassa.surfaceSites[0].collected = true;
  kestrel.scanned = true;
  virelia.scanned = true;
  state.surfaceExtractions = 2;

  seedProgressEntries([
    { t: 14, ...relay.orbitDiscovery, worldName: relay.name },
    { t: 62, ...vespera.orbitDiscovery, worldName: vespera.name },
    { t: 108, ...vespera.surfaceSites[0], worldName: vespera.name },
    { t: 148, ...ochre.orbitDiscovery, worldName: ochre.name },
    { t: 185, ...virelia.orbitDiscovery, worldName: virelia.name },
    { t: 212, ...thalassa.orbitDiscovery, worldName: thalassa.name },
    { t: 238, ...thalassa.surfaceSites[0], worldName: thalassa.name },
    { t: 256, ...kestrel.orbitDiscovery, worldName: kestrel.name },
  ]);

  if (preset === 'flight') {
    // COVER SHOT: Epic banking flight past Kestrel Ring, Virelia Spires, Drifter's Grave & Corsair Raider!
    state.upgrades.add('deep-dish');
    state.upgrades.add('cryo-injectors');
    state.artifacts.add('art-resonant-lens');
    state.artifacts.add('art-tidal-cipher');
    state.artifacts.add('art-spore-prism');
    state.dronesJammed = 1;
    evaluateMedals(state, system);

    state.fuel = 86;
    state.hull = 92;
    state.isotopes = 186;
    state.credits = 2140;
    state.flareSecondsLeft = 522; // 08:42
    state.toast = null;

    kestrel.orbitAngle = 0.88;
    kestrel.x = Math.cos(kestrel.orbitAngle) * kestrel.orbitRadius;
    kestrel.z = Math.sin(kestrel.orbitAngle) * kestrel.orbitRadius;

    virelia.orbitAngle = 0.58;
    virelia.x = Math.cos(virelia.orbitAngle) * virelia.orbitRadius;
    virelia.z = Math.sin(virelia.orbitAngle) * virelia.orbitRadius;

    drifter.orbitAngle = 1.05;
    drifter.x = Math.cos(drifter.orbitAngle) * drifter.orbitRadius;
    drifter.z = Math.sin(drifter.orbitAngle) * drifter.orbitRadius;

    state.targetWorldId = 'kestrel-ring';
    state.ship.x = kestrel.x - 48;
    state.ship.z = kestrel.z - 34;
    state.ship.heading = Math.atan2(-(kestrel.x - state.ship.x), -(kestrel.z - state.ship.z));
    state.ship.bank = 0.24;
    state.ship.vx = 16.4;
    state.ship.vz = 10.8;
    state.ship.thrusting = true;
    state.ship.boosting = true;

    // Place a Corsair Pirate Drone & a cyan Fuel Relay Buoy cleanly inside the open left-mid frame
    const fwdX = -Math.sin(state.ship.heading);
    const fwdZ = -Math.cos(state.ship.heading);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    system.drones[1].x = state.ship.x + fwdX * 14 - rightX * 12;
    system.drones[1].z = state.ship.z + fwdZ * 14 - rightZ * 12;
    system.drones[1].heading = Math.atan2(-(state.ship.x - system.drones[1].x), -(state.ship.z - system.drones[1].z));
    system.drones[1].alerting = true;

    system.fuelCaches[0].collected = false;
    system.fuelCaches[0].x = state.ship.x + fwdX * 22 - rightX * 4;
    system.fuelCaches[0].z = state.ship.z + fwdZ * 22 - rightZ * 4;

    state.hazardAlert = {
      title: '⚠ CORSAIR VIPER-2 INTERCEPT',
      detail: 'Pirate salvage drone flanking portside — pulse [SPACE] to EMP-jam!',
    };

    orbitalScene.seedTrailBehindShip(state.ship);
    orbitalScene.camYaw = state.ship.heading + 0.32;
    orbitalScene.camPitch = 0.22;
    orbitalScene.camDistance = 24.5;
  } else if (preset === 'scan') {
    // SHOT 2: Harmonic EMP Scan + Relativistic Null Choir Rift + Derelict Wreck + Live Distress Dilemma!
    solis.scanned = true;
    drifter.scanned = true;
    rift.scanned = true;
    ark.scanned = true;
    state.dronesJammed = 2;
    state.dilemmasResolved = 1;
    state.upgrades.add('deep-dish');
    state.upgrades.add('cryo-injectors');
    state.upgrades.add('aegis-emp');
    state.artifacts.add('art-resonant-lens');
    state.artifacts.add('art-tidal-cipher');
    state.artifacts.add('art-solarite-core');
    state.artifacts.add('art-spore-prism');

    seedProgressEntries([
      { t: 295, ...solis.orbitDiscovery, worldName: solis.name },
      { t: 336, ...drifter.orbitDiscovery, worldName: drifter.name },
      { t: 372, ...rift.orbitDiscovery, worldName: rift.name },
      {
        t: 398,
        id: 'emp-corsair-2',
        title: 'Corsair Viper-2 EMP-Disabled',
        worldName: "Drifter's Grave",
        kind: 'hazard',
        desc: 'Harmonic counterpulse disabled raider grapple beams.',
        effect: '+32u Salvaged Ore · +190 cr',
      },
    ]);

    state.fuel = 64;
    state.hull = 79;
    state.isotopes = 252;
    state.credits = 3480;
    state.flareSecondsLeft = 368; // 06:08
    state.toast = null;

    drifter.orbitAngle = 1.04;
    drifter.x = Math.cos(drifter.orbitAngle) * drifter.orbitRadius;
    drifter.z = Math.sin(drifter.orbitAngle) * drifter.orbitRadius;

    rift.orbitAngle = 1.13;
    rift.x = Math.cos(rift.orbitAngle) * rift.orbitRadius;
    rift.z = Math.sin(rift.orbitAngle) * rift.orbitRadius;

    ark.orbitAngle = 1.24;
    ark.x = Math.cos(ark.orbitAngle) * ark.orbitRadius;
    ark.z = Math.sin(ark.orbitAngle) * ark.orbitRadius;

    state.targetWorldId = 'null-choir-rift';
    state.ship.x = drifter.x - 8;
    state.ship.z = drifter.z + 20;
    state.ship.heading = Math.atan2(-(rift.x - state.ship.x), -(rift.z - state.ship.z));
    state.ship.thrusting = true;
    state.ship.vx = 9.2;
    state.ship.vz = 7.1;

    // Frame Null Choir Rift cleanly on the left and Perihelion Ark on the right, with EMP-stunned raider in mid-frame
    const sFwdX = -Math.sin(state.ship.heading);
    const sFwdZ = -Math.cos(state.ship.heading);
    const sRightX = -sFwdZ;
    const sRightZ = sFwdX;
    rift.x = state.ship.x + sFwdX * 48 - sRightX * 32;
    rift.z = state.ship.z + sFwdZ * 48 - sRightZ * 32;
    ark.x = state.ship.x + sFwdX * 56 + sRightX * 36;
    ark.z = state.ship.z + sFwdZ * 56 + sRightZ * 36;

    system.drones[2].x = state.ship.x + sFwdX * 11 + sRightX * 13;
    system.drones[2].z = state.ship.z + sFwdZ * 11 + sRightZ * 13;
    system.drones[2].stunTimer = 14;

    orbitalScene.seedTrailBehindShip(state.ship);
    orbitalScene.spawnScanWave(state.ship.x, state.ship.z, 86);
    orbitalScene.scanPulses[0].radius = 44;
    orbitalScene.camYaw = state.ship.heading + 0.08;
    orbitalScene.camPitch = 0.28;
    orbitalScene.camDistance = 36;

    // Display sleek interactive Distress Signal Dilemma card
    state.activeDilemma = DILEMMA_CATALOG[0];
  } else if (preset === 'rover') {
    // SHOT 3: SRV-4 Rover Expedition on lush bioluminescent Virelia Spires under Aurora & Ringed Giant!
    solis.scanned = true;
    drifter.scanned = true;
    aurelia.scanned = true;
    boreal.scanned = true;
    state.surfaceExtractions = 4;
    state.dronesJammed = 2;
    state.dilemmasResolved = 2;
    state.upgrades.add('deep-dish');
    state.upgrades.add('cryo-injectors');
    state.upgrades.add('seismic-bore');
    state.upgrades.add('thermal-weave');
    state.artifacts.add('art-resonant-lens');
    state.artifacts.add('art-tidal-cipher');
    state.artifacts.add('art-phase-compass');
    state.artifacts.add('art-solarite-core');
    state.artifacts.add('art-black-box');

    seedProgressEntries([
      { t: 310, ...solis.surfaceSites[0], worldName: solis.name },
      { t: 365, ...aurelia.orbitDiscovery, worldName: aurelia.name },
      { t: 412, ...aurelia.surfaceSites[0], worldName: aurelia.name },
      { t: 468, ...boreal.orbitDiscovery, worldName: boreal.name },
    ]);

    state.fuel = 58;
    state.hull = 88;
    state.isotopes = 324;
    state.credits = 4290;
    state.flareSecondsLeft = 286; // 04:46

    state.mode = 'rover';
    state.rover.worldId = 'virelia-spires';
    state.rover.x = -9;
    state.rover.z = 1;
    state.rover.heading = 0.16;
    state.rover.speed = 13.8;
    roverScene.loadWorld(virelia);
    roverScene.spawnSeismicRing(state.rover.x, state.rover.z);
    roverScene.seismicRings[0].radius = 19;
    roverScene.camYaw = -0.2;
    roverScene.camPitch = 0.2;
    roverScene.camDistance = 16.0;
    state.toast = {
      badge: 'SRV-4 EXPEDITION · VIRELIA SPIRES',
      title: 'LUMINOUS CANOPY ARCH LOCATED',
      detail: 'Spore-Matrix Prism Artifact 16m ahead — drive into precursor arch & press [E].',
      ttl: 99,
    };
  } else if (preset === 'codex') {
    // SHOT 4: Full 3-Column Atlas Codex, 8-Upgrade Refit Bay, 8-Artifact Vault & 10-Medal Rack at Cinder Relay!
    solis.scanned = true;
    solis.surfaceSites[0].collected = true;
    virelia.surfaceSites[0].collected = true;
    drifter.scanned = true;
    aurelia.scanned = true;
    aurelia.surfaceSites[0].collected = true;
    boreal.scanned = true;
    boreal.surfaceSites[0].collected = true;
    rift.scanned = true;
    ark.scanned = true;
    state.surfaceExtractions = 6;
    state.dronesJammed = 3;
    state.dilemmasResolved = 3;

    state.upgrades.add('deep-dish');
    state.upgrades.add('cryo-injectors');
    state.upgrades.add('thermal-weave');
    state.upgrades.add('aegis-emp');
    state.upgrades.add('seismic-bore');

    state.artifacts.add('art-resonant-lens');
    state.artifacts.add('art-tidal-cipher');
    state.artifacts.add('art-phase-compass');
    state.artifacts.add('art-solarite-core');
    state.artifacts.add('art-spore-prism');
    state.artifacts.add('art-black-box');
    state.artifacts.add('art-cryo-stasis');

    seedProgressEntries([
      { t: 295, ...solis.surfaceSites[0], worldName: solis.name },
      { t: 350, ...virelia.surfaceSites[0], worldName: virelia.name },
      { t: 410, ...aurelia.surfaceSites[0], worldName: aurelia.name },
      { t: 470, ...boreal.surfaceSites[0], worldName: boreal.name },
      { t: 520, ...rift.orbitDiscovery, worldName: rift.name },
      { t: 560, ...ark.orbitDiscovery, worldName: ark.name },
    ]);

    state.fuel = 140;
    state.hull = 150;
    state.isotopes = 390;
    state.credits = 5120;
    state.flareSecondsLeft = 200; // 03:20
    state.toast = null;

    state.targetWorldId = 'cinder-relay';
    state.ship.x = relay.x + 11;
    state.ship.z = relay.z + 8;
    state.ship.heading = 0.8;
    state.codexOpen = true;
    orbitalScene.seedTrailBehindShip(state.ship);
    orbitalScene.camYaw = 0.9;
    orbitalScene.camPitch = 0.36;
    orbitalScene.camDistance = 26;
  }
}

applyShotPreset(shotPreset);

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  orbitalScene.camera.aspect = w / h;
  orbitalScene.camera.updateProjectionMatrix();
  roverScene.camera.aspect = w / h;
  roverScene.camera.updateProjectionMatrix();
});

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const elapsed = now / 1000;

  if (!shotPreset) {
    stepSimulation(dt);
  }

  const activeController = state.mode === 'rover' ? roverScene : orbitalScene;
  activeController.update(state, shotPreset ? 0.0001 : dt, elapsed);
  renderer.render(activeController.scene, activeController.camera);

  const proximity = getContextProximity();
  const labels =
    state.mode === 'orbit'
      ? orbitalScene.getProjectedLabels(window.innerWidth, window.innerHeight, state)
      : [];
  hud.render(state, system, { ...proximity, labels });

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
