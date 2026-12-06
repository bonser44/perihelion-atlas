// Main game bootstrap, physics/resource loop, mode switching, and deterministic shot staging.
import * as THREE from '../vendor/three.module.min.js';
import {
  createInitialState,
  getShipCapabilities,
  installUpgrade,
  recordDiscovery,
} from './state.js';
import { buildStarSystem, getWorldById, updateOrbits } from './starSystem.js';
import { OrbitalSceneController } from './shipScene.js';
import { RoverSceneController } from './roverScene.js';
import { InputController } from './controls.js';
import { HudController } from './hud.js';
import { SpaceAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const initialSeed = Number(params.get('seed')) || 7;
const shotPreset = params.get('shot'); // 'flight' | 'scan' | 'rover' | 'codex'

const canvas = document.getElementById('scene-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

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
      detail: uncollected.length > 0 ? `Bearing toward ${uncollected[0].name}. Drive to the beam and press [E].` : 'All samples recovered. Press [L] to launch back to orbit.',
      ttl: 3.4,
    };
    return;
  }

  if (state.ship.scanCooldown > 0) return;
  const caps = getShipCapabilities(state);
  state.ship.scanCooldown = 1.6;
  orbitalScene.spawnScanWave(state.ship.x, state.ship.z, caps.scanRange);
  audio.playScanPulse();

  let newlyScanned = 0;
  for (const w of system.worlds) {
    const dist = Math.hypot(w.x - state.ship.x, w.z - state.ship.z);
    if (dist <= caps.scanRange + w.radius && !w.scanned) {
      w.scanned = true;
      newlyScanned += 1;
      const added = recordDiscovery(state, {
        ...w.orbitDiscovery,
        worldName: w.name,
        badge: w.kind === 'ark' ? 'RELIC MEGASTRUCTURE' : 'ORBITAL SURVEY COMPLETE',
      });
      if (added) audio.playDiscoveryChord(w.kind === 'ark');
    }
  }

  if (newlyScanned === 0) {
    state.toast = {
      badge: 'HARMONIC SCAN',
      title: 'NO NEW SIGNATURES IN RANGE',
      detail: `Current scanner reach: ${(caps.scanRange / 25).toFixed(1)} AU. Fly closer to an uncharted world.`,
      ttl: 2.6,
    };
  }
}

function getContextProximity() {
  const relay = getWorldById(system, 'cinder-relay');
  const ark = getWorldById(system, 'perihelion-ark');
  const nearRelay = Math.hypot(relay.x - state.ship.x, relay.z - state.ship.z) <= 28;
  const nearArk = Math.hypot(ark.x - state.ship.x, ark.z - state.ship.z) <= 34;

  let landableWorld = null;
  if (state.mode === 'orbit') {
    for (const w of system.worlds) {
      if (!w.landable || !w.scanned) continue;
      if (Math.hypot(w.x - state.ship.x, w.z - state.ship.z) <= w.radius + 20) {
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
      if (Math.hypot(site.x - state.rover.x, site.z - state.rover.z) <= 9.5) {
        nearestSite = site;
        break;
      }
    }
  }

  return { nearRelay, nearArk, landableWorld, nearestSite };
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
  const { nearRelay, nearArk, nearestSite } = getContextProximity();

  if (state.mode === 'rover' && nearestSite) {
    nearestSite.collected = true;
    const world = getWorldById(system, state.rover.worldId);
    recordDiscovery(state, {
      id: nearestSite.id,
      title: nearestSite.title,
      worldName: world.name,
      kind: nearestSite.kind,
      badge: nearestSite.harmonic ? 'ARK HARMONIC DECODED' : 'SURFACE SAMPLE LOGGED',
      desc: nearestSite.desc,
      effect: nearestSite.effect,
      isotopes: nearestSite.isotopes,
      credits: nearestSite.credits,
      fuelGain: nearestSite.fuelGain,
      harmonic: nearestSite.harmonic,
    });
    audio.playDiscoveryChord(Boolean(nearestSite.harmonic));
    return;
  }

  if (state.mode === 'orbit' && nearArk) {
    if (state.harmonicsDecoded >= 3) {
      recordDiscovery(state, {
        id: 'ark-harmonized',
        title: 'Perihelion Ark Harmonized',
        worldName: 'The Perihelion Ark',
        kind: 'relic',
        badge: 'EXPEDITION COMPLETE',
        desc: 'All three solar harmonics aligned the precursor ring.',
        effect: '+800 cr · Helios-V Atlas Sealed',
        credits: 800,
      });
      state.ended = true;
      state.outcome = 'victory';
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

  if (state.mode === 'orbit' && nearRelay) {
    refuelAndRepair();
    state.codexOpen = true;
  }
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
  recordDiscovery(state, {
    ...system.worlds[0].orbitDiscovery,
    worldName: system.worlds[0].name,
    badge: 'SYSTEM LINK ONLINE',
  });
}

const hud = new HudController({
  onLaunch: () => {
    audio.unlock();
    state.started = true;
    recordDiscovery(state, {
      ...system.worlds[0].orbitDiscovery,
      worldName: system.worlds[0].name,
      badge: 'EXPEDITION LAUNCHED',
    });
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
    if (installUpgrade(state, upgradeId)) {
      audio.playDiscoveryChord(true);
    }
  },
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
  onCameraDrag: (dx, dy) => {
    if (state.mode === 'orbit') {
      orbitalScene.camYaw -= dx * 0.0065;
      orbitalScene.camPitch = THREE.MathUtils.clamp(orbitalScene.camPitch + dy * 0.0055, 0.14, 1.28);
    } else {
      roverScene.camYaw -= dx * 0.0065;
      roverScene.camPitch = THREE.MathUtils.clamp(roverScene.camPitch + dy * 0.0055, 0.12, 0.92);
    }
  },
  onCameraZoom: (deltaY) => {
    if (state.mode === 'orbit') {
      orbitalScene.camDistance = THREE.MathUtils.clamp(orbitalScene.camDistance + deltaY * 0.04, 18, 130);
    } else {
      roverScene.camDistance = THREE.MathUtils.clamp(roverScene.camDistance + deltaY * 0.02, 10, 32);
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
    ship.heading += axes.turn * 2.25 * dt;
    ship.bank = THREE.MathUtils.lerp(ship.bank, axes.turn * 0.42, dt * 6);

    const hasFuel = state.fuel > 0;
    ship.thrusting = axes.forward > 0 && hasFuel;
    ship.boosting = axes.forward > 0 && axes.boost && hasFuel;
    ship.reverse = axes.forward < 0 && hasFuel;

    if (axes.forward !== 0 && hasFuel) {
      const accel = (axes.boost ? caps.thrustPower * 1.48 : caps.thrustPower) * (axes.forward > 0 ? 1 : -0.58);
      ship.vx += -Math.sin(ship.heading) * accel * dt;
      ship.vz += -Math.cos(ship.heading) * accel * dt;
      const burnRate = (axes.boost ? 3.9 : 2.1) * caps.fuelBurnScale;
      state.fuel = Math.max(0, state.fuel - burnRate * dt);

      thrustSoundTimer -= dt;
      if (thrustSoundTimer <= 0) {
        audio.playThrustTick(axes.boost);
        thrustSoundTimer = 0.11;
      }
    }

    // Gentle orbital drag so flight feels responsive yet drifty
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

    // Boundary tether at outer verge
    const radial = Math.hypot(ship.x, ship.z);
    if (radial > 390) {
      ship.x = (ship.x / radial) * 390;
      ship.z = (ship.z / radial) * 390;
    }

    // Inner Helios-V corona heat hazard
    if (radial < 44 && !caps.heatImmune) {
      state.hull = Math.max(0, state.hull - 9.5 * dt);
      if (state.hull <= 0) {
        state.ended = true;
        state.outcome = 'hull';
      }
    }

    // Collect drifting fuel caches
    for (const cache of system.fuelCaches) {
      if (cache.collected) continue;
      if (Math.hypot(cache.x - ship.x, cache.z - ship.z) < 7.5) {
        cache.collected = true;
        state.fuel = Math.min(caps.maxFuel, state.fuel + cache.amount);
        state.credits += 45;
        audio.playDockChime();
        state.toast = {
          badge: 'DRIFTING FUEL CACHE',
          title: `+${cache.amount}% PROPELLANT RECOVERED`,
          detail: 'Solar collector canister siphoned into main drive tanks.',
          ttl: 2.8,
        };
      }
    }

    // Check stranded state
    if (state.fuel <= 0 && speed < 0.8 && !getContextProximity().nearRelay) {
      state.ended = true;
      state.outcome = 'stranded';
    }
  } else {
    // Surface rover driving physics
    const r = state.rover;
    r.pulseCooldown = Math.max(0, r.pulseCooldown - dt);
    r.heading += axes.turn * 1.9 * dt * (r.speed >= -0.2 ? 1 : -1);
    const targetSpeed = axes.forward * (axes.boost ? 20 : 14);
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

function applyShotPreset(preset) {
  if (!preset) return;
  state.started = true;
  state.elapsedSeconds = 246;
  state.flareSecondsLeft = 474;

  // Populate realistic mid-expedition progression
  const vespera = getWorldById(system, 'vespera');
  const thalassa = getWorldById(system, 'thalassa-4');
  const kestrel = getWorldById(system, 'kestrel-ring');
  const aurelia = getWorldById(system, 'aurelia-vault');
  const ark = getWorldById(system, 'perihelion-ark');
  const relay = getWorldById(system, 'cinder-relay');

  vespera.scanned = true;
  vespera.surfaceSites[0].collected = true;
  thalassa.scanned = true;
  thalassa.surfaceSites[0].collected = true;
  kestrel.scanned = true;

  state.elapsedSeconds = 12;
  recordDiscovery(state, { ...relay.orbitDiscovery, worldName: relay.name });
  state.elapsedSeconds = 78;
  recordDiscovery(state, { ...vespera.orbitDiscovery, worldName: vespera.name });
  state.elapsedSeconds = 125;
  recordDiscovery(state, {
    id: vespera.surfaceSites[0].id,
    title: vespera.surfaceSites[0].title,
    worldName: vespera.name,
    kind: 'relic',
    desc: vespera.surfaceSites[0].desc,
    effect: vespera.surfaceSites[0].effect,
    isotopes: 45,
    credits: 240,
    harmonic: true,
  });
  state.elapsedSeconds = 204;
  recordDiscovery(state, { ...thalassa.orbitDiscovery, worldName: thalassa.name });
  state.elapsedSeconds = 246;
  recordDiscovery(state, { ...kestrel.orbitDiscovery, worldName: kestrel.name });
  state.upgrades.add('deep-dish');
  state.upgrades.add('cryo-injectors');
  state.fuel = 82;
  state.hull = 94;
  state.isotopes = 148;
  state.credits = 1380;
  state.toast = null;

  if (preset === 'flight') {
    // Dramatic cover shot: ship banking toward Kestrel Ring with golden rings & Helios-V visible
    kestrel.orbitAngle = 0.88;
    kestrel.x = Math.cos(kestrel.orbitAngle) * kestrel.orbitRadius;
    kestrel.z = Math.sin(kestrel.orbitAngle) * kestrel.orbitRadius;
    vespera.orbitAngle = 0.72;
    vespera.x = Math.cos(vespera.orbitAngle) * vespera.orbitRadius;
    vespera.z = Math.sin(vespera.orbitAngle) * vespera.orbitRadius;

    state.targetWorldId = 'kestrel-ring';
    state.ship.x = kestrel.x - 52;
    state.ship.z = kestrel.z - 32;
    state.ship.heading = Math.atan2(-(kestrel.x - state.ship.x), -(kestrel.z - state.ship.z));
    state.ship.bank = 0.22;
    state.ship.vx = 14.2;
    state.ship.vz = 9.4;
    state.ship.thrusting = true;
    state.ship.boosting = true;
    orbitalScene.seedTrailBehindShip(state.ship);
    orbitalScene.camYaw = state.ship.heading + 0.34;
    orbitalScene.camPitch = 0.24;
    orbitalScene.camDistance = 24;
  } else if (preset === 'scan') {
    // Active 3D harmonic scan wave sweeping across Aurelia Vault & The Perihelion Ark
    aurelia.scanned = true;
    ark.scanned = true;
    aurelia.orbitAngle = 1.05;
    aurelia.x = Math.cos(aurelia.orbitAngle) * aurelia.orbitRadius;
    aurelia.z = Math.sin(aurelia.orbitAngle) * aurelia.orbitRadius;
    ark.orbitAngle = 1.24;
    ark.x = Math.cos(ark.orbitAngle) * ark.orbitRadius;
    ark.z = Math.sin(ark.orbitAngle) * ark.orbitRadius;

    state.targetWorldId = 'perihelion-ark';
    state.ship.x = aurelia.x - 16;
    state.ship.z = aurelia.z + 18;
    state.ship.heading = Math.atan2(-(ark.x - state.ship.x), -(ark.z - state.ship.z));
    state.ship.thrusting = true;
    state.ship.vx = 8.4;
    state.ship.vz = 6.2;
    orbitalScene.seedTrailBehindShip(state.ship);
    orbitalScene.spawnScanWave(state.ship.x, state.ship.z, 78);
    orbitalScene.scanPulses[0].radius = 38;
    orbitalScene.camYaw = state.ship.heading + 0.32;
    orbitalScene.camPitch = 0.38;
    orbitalScene.camDistance = 40;
    state.toast = {
      badge: 'ANOMALY DECODED · OUTER VERGE',
      title: 'THE PERIHELION ARK SIGHTED',
      detail: 'Harmonic pulse locked onto precursor astrolabe ring (+420 cr).',
      ttl: 99,
    };
  } else if (preset === 'rover') {
    // 3D surface rover expedition on Aurelia Vault driving toward glowing Phase Monolith
    state.mode = 'rover';
    state.rover.worldId = 'aurelia-vault';
    state.rover.x = -4;
    state.rover.z = -5;
    state.rover.heading = -0.18;
    state.rover.speed = 11.4;
    roverScene.loadWorld(aurelia);
    roverScene.spawnSeismicRing(state.rover.x, state.rover.z);
    roverScene.seismicRings[0].radius = 16;
    roverScene.camYaw = 0.24;
    roverScene.camPitch = 0.17;
    roverScene.camDistance = 14.5;
    state.toast = {
      badge: 'SRV-4 SURFACE EXPEDITION',
      title: 'APPROACHING PHASE MONOLITH',
      detail: 'Third Harmonic resonance detected 18m ahead — drive in and press [E].',
      ttl: 99,
    };
  } else if (preset === 'codex') {
    // Ship docked at Cinder Relay with Atlas Codex & Upgrade Bay open
    state.targetWorldId = 'cinder-relay';
    state.ship.x = relay.x + 12;
    state.ship.z = relay.z + 8;
    state.ship.heading = 0.8;
    state.codexOpen = true;
    orbitalScene.seedTrailBehindShip(state.ship);
    orbitalScene.camYaw = 0.9;
    orbitalScene.camPitch = 0.4;
    orbitalScene.camDistance = 28;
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
