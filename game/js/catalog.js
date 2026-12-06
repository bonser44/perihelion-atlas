// Catalog of Drydock Ship Refits (8), Precursor Artifacts (8), and Survey Medals (10).

export const UPGRADE_CATALOG = [
  {
    id: 'deep-dish',
    name: 'Resonant Deep-Dish',
    costIsotopes: 40,
    costCredits: 200,
    effectText: '+50% Orbital Scan Radius & Distress Lock',
    shortLabel: 'SCAN +50%',
    statKey: 'scan',
  },
  {
    id: 'cryo-injectors',
    name: 'Cryo-Ion Injectors',
    costIsotopes: 55,
    costCredits: 260,
    effectText: '-30% Propellant Burn & +25% Tank Cap',
    shortLabel: 'FUEL -30%',
    statKey: 'fuel',
  },
  {
    id: 'thermal-weave',
    name: 'Corona Thermal Weave',
    costIsotopes: 65,
    costCredits: 310,
    effectText: 'Blocks Solar Corona Heat & +35% Max Hull',
    shortLabel: 'HEAT SHIELD',
    statKey: 'hull',
  },
  {
    id: 'overdrive-vane',
    name: 'Perihelion Overdrive',
    costIsotopes: 80,
    costCredits: 380,
    effectText: '+35% Top Speed & Ion Boost Impulse',
    shortLabel: 'THRUST +35%',
    statKey: 'thrust',
  },
  {
    id: 'aegis-emp',
    name: 'Aegis EMP Dampener',
    costIsotopes: 70,
    costCredits: 340,
    effectText: '-60% Corsair Drone Damage & +40% EMP Jam',
    shortLabel: 'AEGIS EMP',
    statKey: 'hull',
  },
  {
    id: 'seismic-bore',
    name: 'Seismic Core Bore',
    costIsotopes: 60,
    costCredits: 290,
    effectText: '+50% Rover Isotope Yield & Surface Speed',
    shortLabel: 'BORE +50%',
    statKey: 'scan',
  },
  {
    id: 'quantum-relay',
    name: 'Quantum Flare Dampener',
    costIsotopes: 90,
    costCredits: 440,
    effectText: '+75s Perihelion Flare Buffer & Remote Charge',
    shortLabel: 'FLARE +75S',
    statKey: 'fuel',
  },
  {
    id: 'ark-conduit',
    name: 'Harmonic Ark Conduit',
    costIsotopes: 105,
    costCredits: 520,
    effectText: '+30% Discovery Bounties & Long-Range Telemetry',
    shortLabel: 'BOUNTY +30%',
    statKey: 'thrust',
  },
];

export const ARTIFACT_CATALOG = [
  {
    id: 'art-resonant-lens',
    name: 'Resonant Lens',
    worldId: 'vespera',
    glyph: '◈',
    color: '#f6be5c',
    perk: '+12% Scan Clarity',
    lore: 'Obsidian sun-lens tuned to Helios-V coronal harmonics.',
  },
  {
    id: 'art-tidal-cipher',
    name: 'Tidal Cipher',
    worldId: 'thalassa-4',
    glyph: '≋',
    color: '#52f0e8',
    perk: '+10% Fuel Efficiency',
    lore: 'Pelagic acoustic prism echoing prehistoric current maps.',
  },
  {
    id: 'art-phase-compass',
    name: 'Phase Compass',
    worldId: 'aurelia-vault',
    glyph: '✦',
    color: '#d87cff',
    perk: 'Triangulates Ark Lock',
    lore: 'Piezoelectric gyroscope pointing toward the Perihelion Ark.',
  },
  {
    id: 'art-solarite-core',
    name: 'Solarite Astrolabe',
    worldId: 'solis-crucible',
    glyph: '☼',
    color: '#ff7b3b',
    perk: '+15 Max Hull Integrity',
    lore: 'Forged inside the sun-grazing crucible without melting.',
  },
  {
    id: 'art-spore-prism',
    name: 'Spore-Matrix Prism',
    worldId: 'virelia-spires',
    glyph: '❖',
    color: '#4ef59d',
    perk: '+20% Rover Extraction',
    lore: 'Symbiotic bioluminescent lattice storing orbital coordinates.',
  },
  {
    id: 'art-black-box',
    name: "Drifter's Black Box",
    worldId: 'drifters-grave',
    glyph: '▣',
    color: '#ffbe6b',
    perk: 'Reveals Corsair Patrols',
    lore: 'Encrypted flight recorder from lost colony vessel Ozymandias-3.',
  },
  {
    id: 'art-cryo-stasis',
    name: 'Cryo-Stasis Core',
    worldId: 'boreal-spire',
    glyph: '❄',
    color: '#8eefff',
    perk: '+15 Max Propellant',
    lore: 'Sub-zero precursor fuel condenser preserved in nitrogen ice.',
  },
  {
    id: 'art-null-shard',
    name: 'Null Choir Shard',
    worldId: 'null-choir-rift',
    glyph: '◎',
    color: '#ff66c4',
    perk: '+45s Flare Delay',
    lore: 'Gravitational echo fragment bending local flare wavefronts.',
  },
];

export const MEDAL_CATALOG = [
  {
    id: 'medal-first-light',
    icon: '★',
    title: 'First Light',
    desc: 'Complete your first orbital harmonic scan.',
    check: (state, system) => system.worlds.filter((w) => w.scanned).length >= 2,
  },
  {
    id: 'medal-touchdown',
    icon: '⬡',
    title: 'Touchdown Pioneer',
    desc: 'Extract a surface sample with the SRV-4 rover.',
    check: (state) => state.surfaceExtractions >= 1,
  },
  {
    id: 'medal-cartographer',
    icon: '◎',
    title: 'System Cartographer',
    desc: 'Chart at least 6 distinct Helios-V worlds or sites.',
    check: (state, system) => system.worlds.filter((w) => w.scanned).length >= 6,
  },
  {
    id: 'medal-atlas-master',
    icon: '♛',
    title: 'Master of Helios-V',
    desc: 'Chart all 12 worlds, stations, wrecks, and anomalies.',
    check: (state, system) => system.worlds.every((w) => w.scanned),
  },
  {
    id: 'medal-relic-hunter',
    icon: '◈',
    title: 'Relic Hunter',
    desc: 'Recover 4 or more Precursor Artifacts.',
    check: (state) => state.artifacts.size >= 4,
  },
  {
    id: 'medal-corsair-bane',
    icon: '⚡',
    title: 'Corsair Bane',
    desc: 'Disable a Pirate Raider Drone with a Harmonic EMP Pulse.',
    check: (state) => state.dronesJammed >= 1,
  },
  {
    id: 'medal-samaritan',
    icon: '✚',
    title: 'Deep-Space Diplomat',
    desc: 'Resolve an incoming distress signal or anomaly dilemma.',
    check: (state) => state.dilemmasResolved >= 1,
  },
  {
    id: 'medal-solar-daredevil',
    icon: '☼',
    title: 'Solar Daredevil',
    desc: 'Scan Solis Crucible inside the inner corona zone.',
    check: (state, system) => Boolean(system.worlds.find((w) => w.id === 'solis-crucible')?.scanned),
  },
  {
    id: 'medal-chief-engineer',
    icon: '⚙',
    title: 'Master Engineer',
    desc: 'Install 4 or more Ship Refit Upgrades at Cinder Relay.',
    check: (state) => state.upgrades.size >= 4,
  },
  {
    id: 'medal-ark-awakener',
    icon: '✦',
    title: 'Ark Awakener',
    desc: 'Harmonize and unlock The Perihelion Ark.',
    check: (state) => state.outcome === 'victory',
  },
];

export function evaluateMedals(state, system) {
  const unlocked = [];
  for (const medal of MEDAL_CATALOG) {
    if (state.medals.has(medal.id)) continue;
    if (medal.check(state, system)) {
      state.medals.add(medal.id);
      unlocked.push(medal);
    }
  }
  return unlocked;
}

export function getArtifactById(id) {
  return ARTIFACT_CATALOG.find((a) => a.id === id) ?? null;
}
