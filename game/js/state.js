// Central mission state, resources, ship capabilities, artifacts, medals, and Discovery Log store.
import { UPGRADE_CATALOG, evaluateMedals } from './catalog.js';

export const TOTAL_ATLAS_DISCOVERIES = 28;

export function createInitialState(seed = 7) {
  return {
    seed,
    mode: 'orbit', // 'orbit' | 'rover'
    started: false,
    codexOpen: false,
    ended: false,
    outcome: null, // 'victory' | 'stranded' | 'flare' | 'hull'
    audioEnabled: true,

    // Core resource telemetry
    fuel: 100,
    maxFuel: 100,
    hull: 100,
    maxHull: 100,
    isotopes: 30,
    credits: 140,
    flareSecondsLeft: 780, // 13:00 mission countdown for 12-world expedition
    elapsedSeconds: 0,

    // Ship kinematics in 3D XZ orbital plane
    ship: {
      x: 60,
      y: 0,
      z: 42,
      vx: -4.2,
      vz: 3.1,
      heading: Math.PI * 0.72,
      bank: 0,
      turnRate: 0, // smoothed yaw rate (rad/s), eased toward input target
      thrustLevel: 0, // smoothed throttle 0..1, spools up/down
      thrustDir: 1, // latched thrust direction: 1 forward, -0.58 reverse
      thrusting: false,
      boosting: false,
      reverse: false,
      scanCooldown: 0,
    },

    // Surface rover kinematics
    rover: {
      worldId: null,
      x: 0,
      z: 26,
      heading: Math.PI,
      speed: 0,
      steering: 0,
      steerRate: 0, // smoothed rover yaw rate (rad/s)
      pulseCooldown: 0,
    },

    targetWorldId: 'vespera',
    harmonicsDecoded: 0,
    surfaceExtractions: 0,
    dronesJammed: 0,
    dilemmasResolved: 0,

    upgrades: new Set(),
    artifacts: new Set(),
    medals: new Set(),
    completedDilemmas: new Set(),
    activeDilemma: null,
    hazardAlert: null, // { title, detail, level: 'danger'|'warn' }

    discoveries: [], // { id, title, worldName, kind, desc, effect, timestamp, credits }
    toast: null, // { badge, title, detail, ttl }
  };
}

export function getShipCapabilities(state) {
  const hasDish = state.upgrades.has('deep-dish');
  const hasCryo = state.upgrades.has('cryo-injectors');
  const hasThermal = state.upgrades.has('thermal-weave');
  const hasOverdrive = state.upgrades.has('overdrive-vane');
  const hasAegis = state.upgrades.has('aegis-emp');
  const hasBore = state.upgrades.has('seismic-bore');
  const hasArkConduit = state.upgrades.has('ark-conduit');

  const artLens = state.artifacts.has('art-resonant-lens');
  const artTidal = state.artifacts.has('art-tidal-cipher');
  const artSolar = state.artifacts.has('art-solarite-core');
  const artSpore = state.artifacts.has('art-spore-prism');
  const artCryo = state.artifacts.has('art-cryo-stasis');

  const baseScan = hasDish ? 82 : 55;
  const scanRange = Math.round(baseScan * (artLens ? 1.12 : 1.0));
  const fuelBurnScale = (hasCryo ? 0.7 : 1.0) * (artTidal ? 0.9 : 1.0);
  const maxFuel = (hasCryo ? 125 : 100) + (artCryo ? 15 : 0);
  const maxHull = (hasThermal ? 135 : 100) + (artSolar ? 15 : 0);
  const thrustPower = hasOverdrive ? 36 : 26;
  const maxSpeed = hasOverdrive ? 46 : 34;
  const roverYieldScale = (hasBore ? 1.5 : 1.0) * (artSpore ? 1.2 : 1.0);
  const roverSpeedScale = hasBore ? 1.28 : 1.0;
  const bountyScale = hasArkConduit ? 1.3 : 1.0;
  const empRange = hasAegis ? scanRange * 1.4 : scanRange;

  return {
    scanRange,
    empRange,
    fuelBurnScale,
    maxFuel,
    maxHull,
    heatImmune: hasThermal,
    empResistant: hasAegis,
    thrustPower,
    maxSpeed,
    roverYieldScale,
    roverSpeedScale,
    bountyScale,
  };
}

export function recordDiscovery(state, entry, system = null) {
  if (state.discoveries.some((d) => d.id === entry.id)) {
    return false;
  }
  const caps = getShipCapabilities(state);
  const minutes = Math.floor(state.elapsedSeconds / 60);
  const seconds = Math.floor(state.elapsedSeconds % 60);
  const stamp = `T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const fullEntry = { ...entry, timestamp: stamp };
  state.discoveries.unshift(fullEntry);

  const creditGain = Math.round((entry.credits ?? 0) * caps.bountyScale);
  state.credits += creditGain;
  state.isotopes += entry.isotopes ?? 0;

  if (entry.fuelGain) {
    state.fuel = Math.min(caps.maxFuel, state.fuel + entry.fuelGain);
  }
  if (entry.hullGain) {
    state.hull = Math.min(caps.maxHull, state.hull + entry.hullGain);
  }
  if (entry.harmonic) {
    state.harmonicsDecoded += 1;
  }
  if (entry.artifactId) {
    state.artifacts.add(entry.artifactId);
    const updatedCaps = getShipCapabilities(state);
    state.maxFuel = updatedCaps.maxFuel;
    state.maxHull = updatedCaps.maxHull;
    if (entry.artifactId === 'art-null-shard') {
      state.flareSecondsLeft += 45;
    }
  }

  state.toast = {
    badge: entry.badge ?? 'ATLAS DISCOVERY',
    title: entry.title,
    detail: entry.effect || entry.desc,
    ttl: 5.5,
  };

  if (system) {
    const newMedals = evaluateMedals(state, system);
    if (newMedals.length > 0) {
      const m = newMedals[0];
      state.toast = {
        badge: `MEDAL EARNED · ${m.icon}`,
        title: m.title.toUpperCase(),
        detail: `${entry.title} — ${m.desc}`,
        ttl: 5.8,
      };
    }
  }
  return true;
}

export function installUpgrade(state, upgradeId, system = null) {
  if (state.upgrades.has(upgradeId)) return false;
  const spec = UPGRADE_CATALOG.find((u) => u.id === upgradeId);
  if (!spec) return false;
  if (state.isotopes < spec.costIsotopes || state.credits < spec.costCredits) {
    return false;
  }
  state.isotopes -= spec.costIsotopes;
  state.credits -= spec.costCredits;
  state.upgrades.add(upgradeId);

  const caps = getShipCapabilities(state);
  state.maxFuel = caps.maxFuel;
  state.maxHull = caps.maxHull;
  state.fuel = Math.min(state.maxFuel, state.fuel + 22);
  state.hull = Math.min(state.maxHull, state.hull + 22);
  if (upgradeId === 'quantum-relay') {
    state.flareSecondsLeft += 75;
  }

  recordDiscovery(
    state,
    {
      id: `refit-${upgradeId}`,
      title: `${spec.name} Mounted`,
      worldName: 'Cinder Relay',
      kind: 'upgrade',
      badge: 'DRYDOCK REFIT COMPLETE',
      desc: `Engineers installed the ${spec.name}.`,
      effect: spec.effectText,
      credits: 45,
    },
    system,
  );
  return true;
}

export function formatCountdown(seconds) {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
