// Seeded Helios-V star system definition: 8 original worlds, orbital bands,
// fuel caches, asteroid hazards, and planetary surface rover expedition sites.

export function createSeededRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function buildStarSystem(seed = 7) {
  const rng = createSeededRng(seed);

  const worlds = [
    {
      id: 'cinder-relay',
      name: 'Cinder Relay',
      biome: 'Drydock Outpost & Refuel Beacon',
      tier: 'HUB',
      orbitRadius: 68,
      orbitAngle: 0.56,
      orbitSpeed: 0.011,
      radius: 4.8,
      kind: 'station',
      landable: false,
      dockable: true,
      scanned: true,
      palette: { primary: '#d8a657', secondary: '#52f0e8', atmosphere: '#68d6ff', skyTop: '#081326', skyHorizon: '#2a3c58' },
      orbitDiscovery: {
        id: 'orb-cinder-relay',
        title: 'Cinder Relay Telemetry Linked',
        kind: 'beacon',
        desc: 'Home drydock transponder calibrated for deep-system return.',
        effect: 'Free Refuel & Hull Repair when docked',
        credits: 50,
      },
      surfaceSites: [],
    },
    {
      id: 'vespera',
      name: 'Vespera',
      biome: 'Glass Desert World',
      tier: 'TIER I',
      orbitRadius: 96,
      orbitAngle: 1.18,
      orbitSpeed: 0.0082,
      radius: 7.4,
      kind: 'desert',
      landable: true,
      dockable: false,
      scanned: false,
      palette: { primary: '#d9934c', secondary: '#7a3f1d', atmosphere: '#ffb464', skyTop: '#161b34', skyHorizon: '#d98443' },
      orbitDiscovery: {
        id: 'orb-vespera',
        title: 'Vespera Vitrified Calderas',
        kind: 'biome',
        desc: 'Solar-fused silica basins reflecting golden flare harmonics.',
        effect: 'Landing Zone Unlocked · 2 Surface Sites',
        credits: 160,
        fuelGain: 8,
      },
      surfaceSites: [
        {
          id: 'surf-vespera-lens',
          name: 'Mirrored Obelisk',
          kind: 'relic',
          x: -22,
          z: -18,
          collected: false,
          title: 'First Harmonic: Resonant Lens',
          desc: 'A carved obsidian mirror tuned to Helios-V flares.',
          effect: 'ARK HARMONIC 1/3 · +45 Isotopes · +240 cr',
          isotopes: 45,
          credits: 240,
          fuelGain: 14,
          harmonic: true,
        },
        {
          id: 'surf-vespera-vein',
          name: 'Amber Glass Vent',
          kind: 'biome',
          x: 26,
          z: -8,
          collected: false,
          title: 'Fused Silica Isotope Seam',
          desc: 'Rover drill extracted high-purity solar isotopes from dune crust.',
          effect: '+38 Isotopes · +12% Fuel Cells',
          isotopes: 38,
          credits: 130,
          fuelGain: 12,
        },
      ],
    },
    {
      id: 'ochre-foundry',
      name: 'Ochre Foundry',
      biome: 'Volcanic Magma World',
      tier: 'TIER I',
      orbitRadius: 124,
      orbitAngle: 2.38,
      orbitSpeed: 0.0068,
      radius: 6.9,
      kind: 'volcanic',
      landable: true,
      dockable: false,
      scanned: false,
      palette: { primary: '#5c2620', secondary: '#ff6d2e', atmosphere: '#ff7038', skyTop: '#1c0d16', skyHorizon: '#ba4425' },
      orbitDiscovery: {
        id: 'orb-ochre',
        title: 'Ochre Tectonic Plumes',
        kind: 'biome',
        desc: 'Molten metallic rivers venting heavy rare-earth isotopes.',
        effect: 'Landing Zone Unlocked · High Isotope Yield',
        credits: 185,
      },
      surfaceSites: [
        {
          id: 'surf-ochre-kiln',
          name: 'Ancient Ore Kiln',
          kind: 'upgrade',
          x: -18,
          z: -24,
          collected: false,
          title: 'Smelted Refractory Plates',
          desc: 'Intact ceramic-tungsten hull tiles salvaged near a lava rift.',
          effect: '+55 Isotopes · +22% Hull Patch · +210 cr',
          isotopes: 55,
          credits: 210,
          fuelGain: 8,
        },
        {
          id: 'surf-ochre-core',
          name: 'Basalt Magma Spire',
          kind: 'biome',
          x: 24,
          z: -19,
          collected: false,
          title: 'Thermophile Crystal Cluster',
          desc: 'Heat-feeding crystalline colonies thriving on sulfur vents.',
          effect: '+36 Isotopes · +160 cr',
          isotopes: 36,
          credits: 160,
        },
      ],
    },
    {
      id: 'thalassa-4',
      name: 'Thalassa-4',
      biome: 'Pelagic Storm Ocean',
      tier: 'TIER II',
      orbitRadius: 158,
      orbitAngle: 0.14,
      orbitSpeed: 0.0054,
      radius: 8.6,
      kind: 'ocean',
      landable: true,
      dockable: false,
      scanned: false,
      palette: { primary: '#1e699c', secondary: '#45d4d6', atmosphere: '#58e2ff', skyTop: '#071a30', skyHorizon: '#2e88b5' },
      orbitDiscovery: {
        id: 'orb-thalassa',
        title: 'Thalassa-4 Abyssal Currents',
        kind: 'biome',
        desc: 'Global saltwater ocean crisscrossed by luminescent cyclone bands.',
        effect: 'Landing Zone Unlocked · Deuterium Scoop Ready',
        credits: 210,
        fuelGain: 15,
      },
      surfaceSites: [
        {
          id: 'surf-thalassa-buoy',
          name: 'Drifting Hydro-Buoy',
          kind: 'relic',
          x: 20,
          z: -22,
          collected: false,
          title: 'Second Harmonic: Tidal Cipher',
          desc: 'Precursor acoustic probe echoing across the pelagic archipelagos.',
          effect: 'ARK HARMONIC 2/3 · +25% Fuel · +280 cr',
          isotopes: 40,
          credits: 280,
          fuelGain: 25,
          harmonic: true,
        },
        {
          id: 'surf-thalassa-atoll',
          name: 'Coral-Salt Atoll',
          kind: 'biome',
          x: -26,
          z: -10,
          collected: false,
          title: 'Bioluminescent Reef Spores',
          desc: 'First confirmed pelagic xenobiology logged in Helios-V.',
          effect: '+34 Isotopes · +190 cr',
          isotopes: 34,
          credits: 190,
          fuelGain: 12,
        },
      ],
    },
    {
      id: 'kestrel-ring',
      name: 'Kestrel Ring',
      biome: 'Ringed Amber Gas Giant',
      tier: 'TIER II',
      orbitRadius: 202,
      orbitAngle: 1.54,
      orbitSpeed: 0.0041,
      radius: 12.6,
      hasRings: true,
      ringInner: 16.5,
      ringOuter: 27.5,
      kind: 'gas',
      landable: true,
      dockable: false,
      scanned: false,
      palette: { primary: '#d49d62', secondary: '#8c5334', atmosphere: '#f5cb86', skyTop: '#141226', skyHorizon: '#9b6b43' },
      orbitDiscovery: {
        id: 'orb-kestrel',
        title: 'Kestrel Shepherd Moonlet',
        kind: 'biome',
        desc: 'Ice-sheathed moon carving resonant lanes inside golden dust rings.',
        effect: 'Shepherd Moon Landing Unlocked · +240 cr',
        credits: 240,
        fuelGain: 12,
      },
      surfaceSites: [
        {
          id: 'surf-kestrel-wreck',
          name: 'Derelict Survey Hull',
          kind: 'upgrade',
          x: -24,
          z: -16,
          collected: false,
          title: 'Salvaged Ion Capacitor',
          desc: 'Recovered intact drive core from lost scout vessel Meridian-2.',
          effect: '+58 Isotopes · +24% Fuel · +260 cr',
          isotopes: 58,
          credits: 260,
          fuelGain: 24,
        },
        {
          id: 'surf-kestrel-ice',
          name: 'Ringfall Glacier',
          kind: 'biome',
          x: 22,
          z: -20,
          collected: false,
          title: 'Condensed Hydrogen Ice Shelf',
          desc: 'Pure propellant ice harvested from fresh ring-particle impacts.',
          effect: '+30% Fuel · +32 Isotopes',
          isotopes: 32,
          credits: 165,
          fuelGain: 30,
        },
      ],
    },
    {
      id: 'aurelia-vault',
      name: 'Aurelia Vault',
      biome: 'Crystalline Geomagnetic Moon',
      tier: 'TIER III',
      orbitRadius: 248,
      orbitAngle: 3.12,
      orbitSpeed: 0.0034,
      radius: 8.2,
      kind: 'crystal',
      landable: true,
      dockable: false,
      scanned: false,
      palette: { primary: '#7c4cc9', secondary: '#e46cff', atmosphere: '#c978ff', skyTop: '#130b29', skyHorizon: '#7846b8' },
      orbitDiscovery: {
        id: 'orb-aurelia',
        title: 'Aurelia Piezoelectric Aurora',
        kind: 'relic',
        desc: 'Singing amethyst ridges broadcasting coherent pulse beacons.',
        effect: 'Landing Zone Unlocked · Relic Signal Strong',
        credits: 290,
      },
      surfaceSites: [
        {
          id: 'surf-aurelia-compass',
          name: 'Phase Monolith',
          kind: 'relic',
          x: 0,
          z: -28,
          collected: false,
          title: 'Third Harmonic: Phase Compass',
          desc: 'Triangulated the Perihelion Ark deep-space lock frequency.',
          effect: 'ARK HARMONIC 3/3 · ARK LOCK UNLOCKED',
          isotopes: 65,
          credits: 360,
          fuelGain: 20,
          harmonic: true,
        },
        {
          id: 'surf-aurelia-geode',
          name: 'Resonant Amethyst Spire',
          kind: 'biome',
          x: -25,
          z: -14,
          collected: false,
          title: 'Quartz-Isotope Lattice',
          desc: 'High-density crystal filaments prized by drydock fabricators.',
          effect: '+52 Isotopes · +220 cr',
          isotopes: 52,
          credits: 220,
        },
      ],
    },
    {
      id: 'boreal-spire',
      name: 'Boreal Spire',
      biome: 'Cryo-Geyser Ice World',
      tier: 'TIER III',
      orbitRadius: 286,
      orbitAngle: 4.68,
      orbitSpeed: 0.0027,
      radius: 8.0,
      kind: 'cryo',
      landable: true,
      dockable: false,
      scanned: false,
      palette: { primary: '#7ecbe0', secondary: '#d8f9ff', atmosphere: '#9af2ff', skyTop: '#071422', skyHorizon: '#429bb8' },
      orbitDiscovery: {
        id: 'orb-boreal',
        title: 'Boreal Nitrogen Plumes',
        kind: 'biome',
        desc: 'Towering cryogenic geysers erupting into the outer twilight.',
        effect: 'Landing Zone Unlocked · Deep-Space Fuel Reserve',
        credits: 270,
        fuelGain: 16,
      },
      surfaceSites: [
        {
          id: 'surf-boreal-core',
          name: 'Frozen Archive Core',
          kind: 'relic',
          x: 18,
          z: -24,
          collected: false,
          title: 'Glacial Star-Chart Tablet',
          desc: 'Encased navigational prism recording Helios-V flare cycles.',
          effect: '+50 Isotopes · +310 cr · +22% Fuel',
          isotopes: 50,
          credits: 310,
          fuelGain: 22,
        },
      ],
    },
    {
      id: 'perihelion-ark',
      name: 'The Perihelion Ark',
      biome: 'Precursor Deep-Space Megastructure',
      tier: 'VERGE RELIC',
      orbitRadius: 332,
      orbitAngle: 5.56,
      orbitSpeed: 0.0019,
      radius: 10.2,
      kind: 'ark',
      landable: false,
      dockable: true,
      scanned: false,
      palette: { primary: '#f6be5c', secondary: '#52f0e8', atmosphere: '#ffe29c', skyTop: '#060a14', skyHorizon: '#473619' },
      orbitDiscovery: {
        id: 'orb-ark',
        title: 'The Perihelion Ark Sighted',
        kind: 'relic',
        desc: 'A rotating golden astrolabe ring older than Helios-V itself.',
        effect: 'Decode 3 Harmonics & Dock [E] to Complete Atlas',
        credits: 420,
      },
      surfaceSites: [],
    },
  ];

  // Compute initial positions on orbital rings
  for (const w of worlds) {
    w.x = Math.cos(w.orbitAngle) * w.orbitRadius;
    w.z = Math.sin(w.orbitAngle) * w.orbitRadius;
  }

  // Asteroid belt between Tier II and Tier III (navigational hazard + mining flavor)
  const asteroids = [];
  for (let i = 0; i < 110; i++) {
    const angle = rng() * Math.PI * 2;
    const band = i % 3 === 0 ? 176 : 226;
    const dist = band + (rng() - 0.5) * 18;
    asteroids.push({
      x: Math.cos(angle) * dist,
      y: (rng() - 0.5) * 8,
      z: Math.sin(angle) * dist,
      radius: 1.0 + rng() * 2.1,
      rotSpeed: (rng() - 0.5) * 0.8,
    });
  }

  // Drifting solar fuel caches scattered along deep routes
  const fuelCaches = [];
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + rng() * 0.35;
    const dist = 105 + (i % 5) * 52 + rng() * 14;
    fuelCaches.push({
      id: `cache-${i}`,
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      collected: false,
      amount: 18,
    });
  }

  return { worlds, asteroids, fuelCaches };
}

export function updateOrbits(system, dt) {
  for (const w of system.worlds) {
    w.orbitAngle += w.orbitSpeed * dt;
    w.x = Math.cos(w.orbitAngle) * w.orbitRadius;
    w.z = Math.sin(w.orbitAngle) * w.orbitRadius;
  }
}

export function getWorldById(system, id) {
  return system.worlds.find((w) => w.id === id) ?? system.worlds[0];
}
