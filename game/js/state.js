// Central mission state, resources, ship upgrades, and discovery log store.

export const UPGRADE_CATALOG = [
  {
    id: 'deep-dish',
    name: 'Resonant Deep-Dish',
    costIsotopes: 45,
    costCredits: 220,
    effectText: '+50% Orbital Scan Radius & Signal Clarity',
    shortLabel: 'SCAN +50%',
  },
  {
    id: 'cryo-injectors',
    name: 'Cryo-Ion Injectors',
    costIsotopes: 60,
    costCredits: 280,
    effectText: '-30% Thrust Propellant Burn & +25% Tank Cap',
    shortLabel: 'FUEL -30%',
  },
  {
    id: 'thermal-weave',
    name: 'Corona Thermal Weave',
    costIsotopes: 70,
    costCredits: 320,
    effectText: 'Blocks Inner Star Heat & +35% Max Hull',
    shortLabel: 'HEAT SHIELD',
  },
  {
    id: 'overdrive-vane',
    name: 'Perihelion Overdrive',
    costIsotopes: 85,
    costCredits: 400,
    effectText: '+35% Top Speed & Boost Impulse',
    shortLabel: 'THRUST +35%',
  },
];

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
    isotopes: 25,
    credits: 120,
    flareSecondsLeft: 720, // 12:00 mission countdown
    elapsedSeconds: 0,

    // Ship kinematics in 3D XZ orbital plane
    ship: {
      x: 56,
      y: 0,
      z: 36,
      vx: -4.2,
      vz: 3.1,
      heading: Math.PI * 0.72,
      bank: 0,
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
      pulseCooldown: 0,
    },

    targetWorldId: 'vespera',
    harmonicsDecoded: 0,
    upgrades: new Set(),
    discoveries: [], // { id, title, worldName, kind, desc, effect, timestamp, credits }
    toast: null, // { badge, title, detail, ttl }
  };
}

export function getShipCapabilities(state) {
  const hasDish = state.upgrades.has('deep-dish');
  const hasCryo = state.upgrades.has('cryo-injectors');
  const hasThermal = state.upgrades.has('thermal-weave');
  const hasOverdrive = state.upgrades.has('overdrive-vane');

  return {
    scanRange: hasDish ? 78 : 52,
    fuelBurnScale: hasCryo ? 0.7 : 1.0,
    maxFuel: hasCryo ? 125 : 100,
    maxHull: hasThermal ? 135 : 100,
    heatImmune: hasThermal,
    thrustPower: hasOverdrive ? 34 : 25,
    maxSpeed: hasOverdrive ? 44 : 33,
  };
}

export function recordDiscovery(state, entry) {
  if (state.discoveries.some((d) => d.id === entry.id)) {
    return false;
  }
  const minutes = Math.floor(state.elapsedSeconds / 60);
  const seconds = Math.floor(state.elapsedSeconds % 60);
  const stamp = `T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const fullEntry = { ...entry, timestamp: stamp };
  state.discoveries.unshift(fullEntry);
  state.credits += entry.credits ?? 0;
  state.isotopes += entry.isotopes ?? 0;
  if (entry.fuelGain) {
    const caps = getShipCapabilities(state);
    state.fuel = Math.min(caps.maxFuel, state.fuel + entry.fuelGain);
  }
  if (entry.harmonic) {
    state.harmonicsDecoded += 1;
  }
  state.toast = {
    badge: entry.badge ?? 'ATLAS DISCOVERY',
    title: entry.title,
    detail: entry.effect || entry.desc,
    ttl: 5.5,
  };
  return true;
}

export function installUpgrade(state, upgradeId) {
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
  state.fuel = Math.min(state.maxFuel, state.fuel + 20);
  state.hull = Math.min(state.maxHull, state.hull + 20);

  recordDiscovery(state, {
    id: `refit-${upgradeId}`,
    title: `${spec.name} Installed`,
    worldName: 'Cinder Relay',
    kind: 'upgrade',
    badge: 'SHIP REFIT COMPLETE',
    desc: `Drydock engineers mounted the ${spec.name}.`,
    effect: spec.effectText,
    credits: 40,
  });
  return true;
}

export function formatCountdown(seconds) {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
