// Procedural CanvasTextures for 12 world archetypes, clouds, rings, asteroids, star, nebula, and surface strata.
import * as THREE from '../vendor/three.module.min.js';
import { createSeededRng } from './starSystem.js';

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

export function createGlowTexture(innerHex, midHex, outerHex = 'rgba(0,0,0,0)') {
  const { canvas, ctx } = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  grad.addColorStop(0.0, innerHex);
  grad.addColorStop(0.28, midHex);
  grad.addColorStop(0.65, outerHex);
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNebulaBackdropTexture(seed = 29) {
  const rng = createSeededRng(seed);
  const { canvas, ctx } = makeCanvas(1024, 512);

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#030712');
  bg.addColorStop(0.35, '#071327');
  bg.addColorStop(0.54, '#131630');
  bg.addColorStop(0.75, '#0a1224');
  bg.addColorStop(1, '#03060f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Layered multi-hue galactic nebula clouds
  const clouds = [
    { x: 180, y: 230, r: 240, c0: 'rgba(38, 188, 206, 0.28)', c1: 'rgba(12, 52, 92, 0)' },
    { x: 460, y: 270, r: 290, c0: 'rgba(245, 148, 56, 0.26)', c1: 'rgba(120, 42, 18, 0)' },
    { x: 780, y: 205, r: 250, c0: 'rgba(164, 78, 240, 0.26)', c1: 'rgba(46, 16, 98, 0)' },
    { x: 340, y: 325, r: 210, c0: 'rgba(64, 240, 178, 0.18)', c1: 'rgba(10, 44, 52, 0)' },
    { x: 920, y: 310, r: 220, c0: 'rgba(255, 102, 164, 0.16)', c1: 'rgba(62, 14, 48, 0)' },
  ];
  for (const cl of clouds) {
    const g = ctx.createRadialGradient(cl.x, cl.y, 12, cl.x, cl.y, cl.r);
    g.addColorStop(0, cl.c0);
    g.addColorStop(1, cl.c1);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);
  }

  // Sweeping galactic dust band & star clusters
  for (let i = 0; i < 1200; i++) {
    const x = rng() * 1024;
    const bandY = 256 + Math.sin((x / 1024) * Math.PI * 2 + 0.6) * 68 + (rng() - 0.5) * 210;
    const size = rng() < 0.08 ? 2.1 : rng() < 0.25 ? 1.4 : 0.9;
    const alpha = 0.28 + rng() * 0.72;
    ctx.fillStyle =
      rng() < 0.24
        ? `rgba(255, 224, 168, ${alpha})`
        : rng() < 0.52
          ? `rgba(154, 236, 255, ${alpha})`
          : rng() < 0.68
            ? `rgba(225, 180, 255, ${alpha})`
            : `rgba(240, 246, 255, ${alpha})`;
    ctx.fillRect(x, bandY, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStarSurfaceTexture(seed = 42) {
  const rng = createSeededRng(seed);
  const { canvas, ctx } = makeCanvas(512, 256);

  const base = ctx.createLinearGradient(0, 0, 0, 256);
  base.addColorStop(0, '#ff9c32');
  base.addColorStop(0.5, '#fff5c2');
  base.addColorStop(1, '#ff6d1e');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 420; i++) {
    const x = rng() * 512;
    const y = rng() * 256;
    const r = 6 + rng() * 24;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const bright = rng() > 0.34;
    g.addColorStop(0, bright ? 'rgba(255, 254, 228, 0.62)' : 'rgba(210, 58, 12, 0.54)');
    g.addColorStop(1, 'rgba(255, 155, 36, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPlanetTexture(kind, palette, seed = 11) {
  const rng = createSeededRng(seed);
  const { canvas, ctx } = makeCanvas(512, 256);

  ctx.fillStyle = palette.primary;
  ctx.fillRect(0, 0, 512, 256);

  if (kind === 'gas') {
    const bandColors = ['#f7d6a0', '#d48d4e', '#8e4928', '#edb974', '#b06436', '#fae4bc', '#663420'];
    for (let y = 0; y < 256; y += 5) {
      ctx.fillStyle = bandColors[(Math.floor(y / 5) + Math.floor(rng() * 2)) % bandColors.length];
      ctx.globalAlpha = 0.6 + rng() * 0.38;
      ctx.fillRect(0, y, 512, 7 + rng() * 9);
    }
    ctx.globalAlpha = 1;
    // Fine turbulent wind streaks
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = rng() > 0.5 ? 'rgba(255, 238, 200, 0.36)' : 'rgba(104, 44, 22, 0.35)';
      ctx.lineWidth = 1.2 + rng() * 2.2;
      const y = 12 + rng() * 232;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + (rng() - 0.5) * 14, 340, y + (rng() - 0.5) * 14, 512, y);
      ctx.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const sx = rng() * 512;
      const sy = 48 + rng() * 160;
      const rx = 18 + rng() * 28;
      const ry = 7 + rng() * 11;
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, rx);
      g.addColorStop(0, '#fff5db');
      g.addColorStop(0.5, '#de793c');
      g.addColorStop(1, 'rgba(130, 62, 28, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'ocean') {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#96ebff');
    grad.addColorStop(0.2, '#1a70ab');
    grad.addColorStop(0.5, '#0b3d6e');
    grad.addColorStop(0.8, '#1b72a8');
    grad.addColorStop(1, '#98eeff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 38; i++) {
      ctx.fillStyle = rng() > 0.35 ? 'rgba(68, 240, 224, 0.58)' : 'rgba(176, 242, 198, 0.48)';
      ctx.beginPath();
      ctx.ellipse(rng() * 512, 36 + rng() * 184, 8 + rng() * 26, 5 + rng() * 13, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(238, 254, 255, 0.62)';
    for (let i = 0; i < 20; i++) {
      ctx.lineWidth = 2 + rng() * 4;
      ctx.beginPath();
      const y = 24 + rng() * 208;
      ctx.moveTo(rng() * 180, y);
      ctx.bezierCurveTo(180, y - 16, 320, y + 16, 340 + rng() * 170, y + (rng() - 0.5) * 18);
      ctx.stroke();
    }
  } else if (kind === 'biolum') {
    // Virelia Spires: deep teal basalt seas & glowing emerald bioluminescent spore continents
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#0c3336');
    grad.addColorStop(0.5, '#134f4a');
    grad.addColorStop(1, '#08272b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 42; i++) {
      const cx = rng() * 512;
      const cy = 22 + rng() * 212;
      const r = 10 + rng() * 30;
      ctx.fillStyle = rng() > 0.45 ? 'rgba(18, 96, 82, 0.85)' : 'rgba(12, 58, 66, 0.85)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 0.6, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glowing emerald/cyan spore nodes & filament rivers
    for (let i = 0; i < 90; i++) {
      const cx = rng() * 512;
      const cy = 20 + rng() * 216;
      const r = 2 + rng() * 9;
      const g = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, r);
      g.addColorStop(0, rng() > 0.4 ? 'rgba(105, 255, 182, 0.95)' : 'rgba(82, 245, 232, 0.92)');
      g.addColorStop(1, 'rgba(20, 120, 90, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'crucible' || kind === 'volcanic') {
    const isCrucible = kind === 'crucible';
    ctx.fillStyle = isCrucible ? '#210c0a' : '#311514';
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 85; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(72, 28, 22, 0.72)' : 'rgba(18, 8, 10, 0.8)';
      ctx.beginPath();
      ctx.arc(rng() * 512, rng() * 256, 7 + rng() * 24, 0, Math.PI * 2);
      ctx.fill();
    }
    const cracks = isCrucible ? 44 : 28;
    for (let i = 0; i < cracks; i++) {
      ctx.strokeStyle = isCrucible
        ? rng() > 0.3 ? 'rgba(255, 206, 84, 0.95)' : 'rgba(255, 102, 34, 0.96)'
        : rng() > 0.35 ? 'rgba(255, 118, 38, 0.92)' : 'rgba(255, 224, 102, 0.95)';
      ctx.lineWidth = (isCrucible ? 1.8 : 1.4) + rng() * 2.6;
      ctx.beginPath();
      let px = rng() * 512;
      let py = 18 + rng() * 220;
      ctx.moveTo(px, py);
      for (let s = 0; s < 5; s++) {
        px += (rng() - 0.5) * 48;
        py += (rng() - 0.5) * 28;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else if (kind === 'crystal') {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#2c175e');
    grad.addColorStop(0.5, '#7640cc');
    grad.addColorStop(1, '#26144f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 88; i++) {
      const cx = rng() * 512;
      const cy = rng() * 256;
      const sz = 10 + rng() * 26;
      ctx.fillStyle = rng() > 0.42 ? 'rgba(235, 134, 255, 0.48)' : 'rgba(92, 240, 248, 0.44)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - sz);
      ctx.lineTo(cx + sz * 0.68, cy);
      ctx.lineTo(cx, cy + sz);
      ctx.lineTo(cx - sz * 0.68, cy);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'cryo') {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#eefcff');
    grad.addColorStop(0.5, '#64bedb');
    grad.addColorStop(1, '#dcf9ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = 'rgba(20, 82, 128, 0.58)';
    for (let i = 0; i < 48; i++) {
      ctx.lineWidth = 1.2 + rng() * 2.4;
      ctx.beginPath();
      const sx = rng() * 512;
      const sy = rng() * 256;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rng() - 0.5) * 95, sy + (rng() - 0.5) * 58);
      ctx.stroke();
    }
  } else {
    // Glass desert world (Vespera)
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#c2793d');
    grad.addColorStop(0.5, '#f0b166');
    grad.addColorStop(1, '#944f24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 64; i++) {
      const cx = rng() * 512;
      const cy = 18 + rng() * 220;
      const r = 5 + rng() * 20;
      ctx.strokeStyle = 'rgba(255, 228, 172, 0.62)';
      ctx.fillStyle = 'rgba(104, 50, 20, 0.44)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCloudLayerTexture(seed = 55) {
  const rng = createSeededRng(seed);
  const { canvas, ctx } = makeCanvas(512, 256);
  ctx.clearRect(0, 0, 512, 256);
  for (let i = 0; i < 64; i++) {
    const x = rng() * 512;
    const y = 24 + rng() * 208;
    const rx = 20 + rng() * 52;
    const ry = 5 + rng() * 14;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, 'rgba(240, 252, 255, 0.42)');
    g.addColorStop(1, 'rgba(220, 244, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAsteroidTexture(hasOre = false, seed = 73) {
  const rng = createSeededRng(seed);
  const { canvas, ctx } = makeCanvas(128, 128);
  ctx.fillStyle = '#5e5650';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(42, 37, 34, 0.65)' : 'rgba(132, 122, 114, 0.42)';
    ctx.beginPath();
    ctx.arc(rng() * 128, rng() * 128, 3 + rng() * 12, 0, Math.PI * 2);
    ctx.fill();
  }
  if (hasOre) {
    ctx.strokeStyle = '#52f0e8';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      const x = rng() * 110;
      const y = rng() * 110;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * 32, y + (rng() - 0.5) * 32);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTerrainDetailTexture(kind, palette, seed = 101) {
  const rng = createSeededRng(seed);
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#d4d4d4';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle topographic strata & mineral grain so planetary surfaces look tactile, never flat plastic
  for (let i = 0; i < 240; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const r = 4 + rng() * 24;
    ctx.fillStyle = rng() > 0.48 ? 'rgba(255, 255, 255, 0.16)' : 'rgba(25, 20, 35, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.65, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous mineral fissures / contour lines matching biome
  ctx.strokeStyle =
    kind === 'biolum'
      ? 'rgba(84, 255, 190, 0.55)'
      : kind === 'volcanic' || kind === 'crucible'
        ? 'rgba(255, 138, 42, 0.65)'
        : kind === 'crystal'
          ? 'rgba(130, 240, 255, 0.52)'
          : 'rgba(255, 232, 185, 0.28)';
  for (let i = 0; i < 36; i++) {
    ctx.lineWidth = 1.2 + rng() * 2.2;
    ctx.beginPath();
    let px = rng() * 512;
    let py = rng() * 512;
    ctx.moveTo(px, py);
    for (let s = 0; s < 4; s++) {
      px += (rng() - 0.5) * 70;
      py += (rng() - 0.5) * 70;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRingTexture() {
  const { canvas, ctx } = makeCanvas(512, 32);
  ctx.clearRect(0, 0, 512, 32);

  for (let x = 0; x < 512; x++) {
    const t = x / 511;
    const gap1 = t > 0.42 && t < 0.48;
    const gap2 = t > 0.73 && t < 0.77;
    const edgeFade = Math.sin(t * Math.PI);
    const wave = 0.55 + 0.45 * Math.sin(t * 72) * Math.cos(t * 25);
    const alpha = gap1 || gap2 ? 0.06 : Math.min(0.95, edgeFade * wave * 1.18);
    const r = Math.round(220 + 34 * Math.sin(t * 19));
    const g = Math.round(176 + 42 * Math.cos(t * 14));
    const b = Math.round(128 + 70 * t);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
