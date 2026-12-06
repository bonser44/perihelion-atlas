// Interactive deep-space dilemmas, distress transmissions, and Corsair Pirate Drone hazard AI.
import { createSeededRng } from './starSystem.js';

export const DILEMMA_CATALOG = [
  {
    id: 'evt-drifter-distress',
    triggerWorldId: 'drifters-grave',
    signalCode: 'SOS · CH-09',
    sender: "DRIFTER'S GRAVE · CRYO-POD #4",
    title: 'STRANDED SURVEYOR DISTRESS BEACON',
    prompt:
      "A faint lifeline pulses inside the fractured ring-hulk of Drifter's Grave. Its auxiliary reactor still holds high-grade propellant, but extracting the survivor requires burning thruster reserves.",
    choices: [
      {
        label: 'Dock & Rescue Cryo-Pod',
        tag: '-10% Fuel · +420cr · Artifact',
        fuel: -10,
        hull: 0,
        isotopes: 25,
        credits: 420,
        artifactId: 'art-black-box',
        discoveryTitle: "Drifter's Cryo-Pod Rescued",
        effectText: "Black Box Recovered · +420cr · +25u Isotopes",
      },
      {
        label: 'Siphon Reactor & Salvage',
        tag: '+32% Fuel · +65u Ore · -8% Hull',
        fuel: 32,
        hull: -8,
        isotopes: 65,
        credits: 180,
        discoveryTitle: "Drifter's Reactor Siphoned",
        effectText: '+32% Propellant · +65u Isotopes · Minor Debris Damage',
      },
      {
        label: 'Relay Coordinates to Cinder',
        tag: 'Safe · +210cr · +10% Fuel',
        fuel: 10,
        hull: 0,
        isotopes: 15,
        credits: 210,
        discoveryTitle: 'Distress Relay Logged',
        effectText: '+210cr Bounty · Safe Telemetry Relay',
      },
    ],
  },
  {
    id: 'evt-corsair-ambush',
    triggerWorldId: 'ochre-foundry',
    signalCode: 'ALERT · HOSTILE',
    sender: 'CORSAIR DRONE SWARM · FREQ 441',
    title: 'PIRATE SALVAGE DRONES CLOSING',
    prompt:
      'Autonomous Corsair Raider Drones locked onto your isotope signature near Ochre Foundry. Their grappling beams are spooling up.',
    choices: [
      {
        label: 'Overcharge Harmonic EMP',
        tag: '-8% Fuel · +60u Salvage · +340cr',
        fuel: -8,
        hull: -4,
        isotopes: 60,
        credits: 340,
        jamsDrone: true,
        discoveryTitle: 'Corsair Swarm EMP-Disabled',
        effectText: '+60u Salvaged Isotopes · +340cr · Raider Jammed',
      },
      {
        label: 'Eject Decoy Ore Canister',
        tag: '-20u Ore · Escape Unscathed',
        fuel: 0,
        hull: 0,
        isotopes: -20,
        credits: 120,
        discoveryTitle: 'Corsair Decoy Evasion',
        effectText: 'Escaped Clean · Hull Preserved',
      },
    ],
  },
  {
    id: 'evt-solis-surge',
    triggerWorldId: 'solis-crucible',
    signalCode: 'SOLAR · CORONA',
    sender: 'SOLIS CRUCIBLE · THERMAL VENT',
    title: 'CORONAL PLASMA EJECTION SURGE',
    prompt:
      'Helios-V just belched a magnetic plasma filament across Solis Crucible. Riding the shockwave could supercharge your ion collectors.',
    choices: [
      {
        label: 'Skim Plasma Wave',
        tag: '+38% Fuel · +50u Ore · -12% Hull',
        fuel: 38,
        hull: -12,
        isotopes: 50,
        credits: 280,
        discoveryTitle: 'Coronal Plasma Harvested',
        effectText: '+38% Fuel · +50u Solarite · Thermal Scarring',
      },
      {
        label: 'Hold Safe Shadow Orbit',
        tag: '+15% Hull Patch · +180cr',
        fuel: -4,
        hull: 15,
        isotopes: 20,
        credits: 180,
        discoveryTitle: 'Safe Coronal Transit',
        effectText: '+15% Hull Stabilized · +180cr',
      },
    ],
  },
  {
    id: 'evt-virelia-choir',
    triggerWorldId: 'virelia-spires',
    signalCode: 'BIO · RESONANCE',
    sender: 'VIRELIA SPIRES · CANOPY ARRAY',
    title: 'BIOLUMINESCENT SPORE SIGNAL',
    prompt:
      'Luminous fungal towers on Virelia Spires are pulsing in prime-number intervals matching the Perihelion Ark frequency.',
    choices: [
      {
        label: 'Sync Harmonic Receiver',
        tag: '+360cr · +35u Ore · +30s Flare',
        fuel: -5,
        hull: 0,
        isotopes: 35,
        credits: 360,
        flareBonus: 30,
        discoveryTitle: 'Virelia Bio-Harmonic Decoded',
        effectText: '+30s Flare Margin · +360cr · +35u Isotopes',
      },
      {
        label: 'Harvest Bio-Sealant Gel',
        tag: '+25% Hull · +20% Fuel',
        fuel: 20,
        hull: 25,
        isotopes: 15,
        credits: 140,
        discoveryTitle: 'Virelia Bio-Sealant Applied',
        effectText: '+25% Hull Repair · +20% Propellant',
      },
    ],
  },
  {
    id: 'evt-null-echo',
    triggerWorldId: 'null-choir-rift',
    signalCode: 'ANOMALY · RIFT',
    sender: 'NULL CHOIR RIFT · GRAV-LENS',
    title: 'TEMPORAL PHASE ECHO DETECTED',
    prompt:
      'The accretion halo around Null Choir Rift is dilating local flare telemetry. Diving along the lensing shear could buy precious mission time.',
    choices: [
      {
        label: 'Ride Gravitational Shear',
        tag: '+75s Flare · Artifact · -14% Fuel',
        fuel: -14,
        hull: -6,
        isotopes: 55,
        credits: 480,
        flareBonus: 75,
        artifactId: 'art-null-shard',
        discoveryTitle: 'Null Choir Time-Shear Logged',
        effectText: '+75s Flare Clock · Null Shard · +480cr',
      },
      {
        label: 'Scan From Safe Perigee',
        tag: 'Safe · +310cr · +40u Ore',
        fuel: -3,
        hull: 0,
        isotopes: 40,
        credits: 310,
        discoveryTitle: 'Rift Accretion Spectrum Mapped',
        effectText: '+40u Exotic Ore · +310cr · Hull Safe',
      },
    ],
  },
  {
    id: 'evt-fuel-barge',
    triggerWorldId: 'kestrel-ring',
    signalCode: 'BEACON · ADRIFT',
    sender: 'TANKER BARGE "ALBATROSS-7"',
    title: 'UNMANNED PROPELLANT BARGE IN RING LANE',
    prompt:
      'An automated Helios-V tanker drifted into Kestrel Ring shepherd dust with intact cryo-tanks.',
    choices: [
      {
        label: 'Siphon Cryo-Tanks',
        tag: '+42% Propellant · +190cr',
        fuel: 42,
        hull: 0,
        isotopes: 20,
        credits: 190,
        discoveryTitle: 'Albatross-7 Tanks Siphoned',
        effectText: '+42% Propellant · +190cr',
      },
      {
        label: 'Stabilize & Tow Beacon',
        tag: '-6% Fuel · +440cr · +30u Ore',
        fuel: -6,
        hull: 0,
        isotopes: 30,
        credits: 440,
        discoveryTitle: 'Albatross-7 Salvage Claimed',
        effectText: '+440cr Guild Bounty · +30u Isotopes',
      },
    ],
  },
];

export function createCorsairDrones(seed = 7) {
  const rng = createSeededRng(seed + 313);
  const patrols = [
    { id: 'corsair-1', name: 'Corsair Viper-1', orbitRadius: 136, angle: 2.15, speed: 0.022, aggroRange: 34 },
    { id: 'corsair-2', name: 'Corsair Viper-2', orbitRadius: 214, angle: 1.32, speed: -0.017, aggroRange: 36 },
    { id: 'corsair-3', name: 'Corsair Reaver-3', orbitRadius: 266, angle: 3.92, speed: 0.015, aggroRange: 38 },
    { id: 'corsair-4', name: 'Corsair Specter-4', orbitRadius: 312, angle: 5.15, speed: -0.013, aggroRange: 40 },
  ];
  return patrols.map((p) => {
    const a = p.angle + (rng() - 0.5) * 0.2;
    return {
      ...p,
      angle: a,
      x: Math.cos(a) * p.orbitRadius,
      z: Math.sin(a) * p.orbitRadius,
      heading: a + Math.PI / 2,
      stunTimer: 0,
      alerting: false,
      attackCooldown: 0,
    };
  });
}

export function stepCorsairDrones(drones, state, dt, caps) {
  let nearestThreat = null;
  let nearestDist = Infinity;
  let tookHit = false;

  for (const drone of drones) {
    if (drone.attackCooldown > 0) drone.attackCooldown = Math.max(0, drone.attackCooldown - dt);
    if (drone.stunTimer > 0) {
      drone.stunTimer = Math.max(0, drone.stunTimer - dt);
      drone.alerting = false;
      continue;
    }

    const dx = state.ship.x - drone.x;
    const dz = state.ship.z - drone.z;
    const dist = Math.hypot(dx, dz);

    if (dist < drone.aggroRange && state.mode === 'orbit') {
      drone.alerting = true;
      const chaseSpeed = 16.5;
      const nx = dx / Math.max(0.001, dist);
      const nz = dz / Math.max(0.001, dist);
      drone.x += nx * chaseSpeed * dt;
      drone.z += nz * chaseSpeed * dt;
      drone.heading = Math.atan2(-nx, -nz);

      if (dist < 11.5 && drone.attackCooldown <= 0) {
        const dmg = caps.empResistant ? 4.5 : 11;
        state.hull = Math.max(0, state.hull - dmg);
        drone.attackCooldown = 2.4;
        tookHit = true;
        if (state.hull <= 0) {
          state.ended = true;
          state.outcome = 'hull';
        }
      }
    } else {
      drone.alerting = false;
      drone.angle += drone.speed * dt;
      const tx = Math.cos(drone.angle) * drone.orbitRadius;
      const tz = Math.sin(drone.angle) * drone.orbitRadius;
      drone.x += (tx - drone.x) * Math.min(1, dt * 1.4);
      drone.z += (tz - drone.z) * Math.min(1, dt * 1.4);
      drone.heading = Math.atan2(-(tx - drone.x), -(tz - drone.z));
    }

    if (dist < nearestDist) {
      nearestDist = dist;
      nearestThreat = drone;
    }
  }

  return { nearestThreat: nearestDist < 58 ? nearestThreat : null, nearestDist, tookHit };
}

export function triggerEmpJamOnDrones(drones, shipX, shipZ, range) {
  const jammed = [];
  for (const drone of drones) {
    const dist = Math.hypot(drone.x - shipX, drone.z - shipZ);
    if (dist <= range && drone.stunTimer <= 0) {
      drone.stunTimer = 18;
      drone.alerting = false;
      jammed.push(drone);
    }
  }
  return jammed;
}

export function findDilemmaForWorld(state, worldId) {
  return DILEMMA_CATALOG.find(
    (evt) => evt.triggerWorldId === worldId && !state.completedDilemmas.has(evt.id),
  ) ?? null;
}

export function resolveDilemmaChoice(state, dilemma, choiceIdx, caps, recordDiscoveryFn) {
  const choice = dilemma.choices[choiceIdx];
  if (!choice) return null;

  state.completedDilemmas.add(dilemma.id);
  state.dilemmasResolved += 1;
  state.activeDilemma = null;

  state.fuel = Math.max(0, Math.min(caps.maxFuel, state.fuel + (choice.fuel ?? 0)));
  state.hull = Math.max(1, Math.min(caps.maxHull, state.hull + (choice.hull ?? 0)));
  state.isotopes = Math.max(0, state.isotopes + (choice.isotopes ?? 0));
  if (choice.flareBonus) state.flareSecondsLeft += choice.flareBonus;
  if (choice.jamsDrone) state.dronesJammed += 1;
  if (choice.artifactId) state.artifacts.add(choice.artifactId);

  recordDiscoveryFn(state, {
    id: `dilemma-${dilemma.id}`,
    title: choice.discoveryTitle,
    worldName: dilemma.sender.split('·')[0].trim(),
    kind: 'dilemma',
    badge: 'TRANSMISSION RESOLVED',
    desc: choice.label,
    effect: choice.effectText,
    credits: choice.credits ?? 0,
  });

  return choice;
}
