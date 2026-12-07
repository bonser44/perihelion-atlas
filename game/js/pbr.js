// Vendored aitextured PBR sets (AITextured Free Commercial License — see
// textures/textures.json). All files live inside game/textures/, so the game
// stays fully offline from static files: no CDN, no external fetch.
// Each set: basecolor.jpg (sRGB color) + normal.png + roughness.png (linear).
import * as THREE from '../vendor/three.module.min.js';

const loader = new THREE.TextureLoader();
const cache = new Map();

// Load (and cache) one PBR set. repeat is applied to all three maps.
export function loadPBRSet(slug, repeatX = 1, repeatY = 1) {
  const key = `${slug}|${repeatX}|${repeatY}`;
  if (cache.has(key)) return cache.get(key);
  const base = `textures/${slug}/`;
  const map = loader.load(`${base}basecolor.jpg`);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = loader.load(`${base}normal.png`);
  const roughnessMap = loader.load(`${base}roughness.png`);
  for (const t of [map, normalMap, roughnessMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
  }
  const set = { map, normalMap, roughnessMap };
  cache.set(key, set);
  return set;
}

// Tint a world palette color toward white so a photo texture keeps the
// world's hue without going muddy (material.color multiplies the map).
export function paletteTint(hex, towardWhite = 0.5) {
  return new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), towardWhite);
}
