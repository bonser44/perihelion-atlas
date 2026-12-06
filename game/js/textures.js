// Procedural CanvasTextures for planets, rings, star photosphere, nebula sky, and glow sprites.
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

export function createNebulaBackdropTexture(seed = 19) {
  const rng = createSeededRng(seed);
  const { canvas, ctx } = makeCanvas(1024, 512);

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#040915');
  bg.addColorStop(0.42, '#0a162c');
  bg.addColorStop(0.58, '#14192e');
  bg.addColorStop(1, '#050812');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle cosmic dust clouds in teal, indigo, and warm perihelion amber
  const clouds = [
    { x: 220, y: 240, r: 220, c0: 'rgba(42, 168, 186, 0.22)', c1: 'rgba(18, 62, 102, 0)' },
    { x: 540, y: 270, r: 260, c0: 'rgba(235, 144, 64, 0.22)', c1: 'rgba(120, 48, 22, 0)' },
    { x: 810, y: 215, r: 210, c0: 'rgba(130, 74, 210, 0.20)', c1: 'rgba(40, 18, 86, 0)' },
    { x: 380, y: 310, r: 190, c0: 'rgba(78, 224, 214, 0.14)', c1: 'rgba(12, 34, 62, 0)' },
  ];
  for (const cl of clouds) {
    const g = ctx.createRadialGradient(cl.x, cl.y, 12, cl.x, cl.y, cl.r);
    g.addColorStop(0, cl.c0);
    g.addColorStop(1, cl.c1);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);
  }

  // Milky dust ribbon
  for (let i = 0; i < 620; i++) {
    const x = rng() * 1024;
    const bandY = 256 + Math.sin((x / 1024) * Math.PI * 2) * 58 + (rng() - 0.5) * 190;
    const size = rng() < 0.1 ? 1.8 : 0.9;
    const alpha = 0.25 + rng() * 0.72;
    ctx.fillStyle = rng() < 0.25
      ? `rgba(255, 220, 165, ${alpha})`
      : rng() < 0.5
        ? `rgba(165, 232, 255, ${alpha})`
        : `rgba(235, 242, 255, ${alpha})`;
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
  base.addColorStop(0, '#ffae42');
  base.addColorStop(0.5, '#fff0b3');
  base.addColorStop(1, '#ff7d26');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);

  // Solar granulation plasma cells
  for (let i = 0; i < 360; i++) {
    const x = rng() * 512;
    const y = rng() * 256;
    const r = 6 + rng() * 24;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const bright = rng() > 0.35;
    g.addColorStop(0, bright ? 'rgba(255, 252, 220, 0.55)' : 'rgba(205, 62, 12, 0.48)');
    g.addColorStop(1, 'rgba(255, 160, 40, 0)');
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
    const bandColors = ['#f2cb91', '#c78349', '#8c4b2c', '#e6b16e', '#a96236', '#f7deb0', '#6d3924'];
    for (let y = 0; y < 256; y += 6) {
      ctx.fillStyle = bandColors[(Math.floor(y / 6) + Math.floor(rng() * 2)) % bandColors.length];
      ctx.globalAlpha = 0.55 + rng() * 0.4;
      ctx.fillRect(0, y, 512, 8 + rng() * 10);
    }
    ctx.globalAlpha = 1;
    // Swirling anticyclonic oval storm
    for (let i = 0; i < 6; i++) {
      const sx = rng() * 512;
      const sy = 55 + rng() * 146;
      const rx = 18 + rng() * 26;
      const ry = 7 + rng() * 10;
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, rx);
      g.addColorStop(0, '#fff0d1');
      g.addColorStop(0.55, '#d9783e');
      g.addColorStop(1, 'rgba(130, 62, 28, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'ocean') {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#72dcff');
    grad.addColorStop(0.25, '#196699');
    grad.addColorStop(0.5, '#0f4775');
    grad.addColorStop(0.75, '#1c6d99');
    grad.addColorStop(1, '#79e6ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Archipelago reefs
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = rng() > 0.4 ? 'rgba(69, 224, 210, 0.52)' : 'rgba(182, 232, 185, 0.44)';
      ctx.beginPath();
      ctx.ellipse(rng() * 512, 42 + rng() * 172, 8 + rng() * 24, 5 + rng() * 12, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // White storm bands
    ctx.strokeStyle = 'rgba(235, 252, 255, 0.56)';
    for (let i = 0; i < 18; i++) {
      ctx.lineWidth = 2 + rng() * 4;
      ctx.beginPath();
      const y = 30 + rng() * 196;
      ctx.moveTo(rng() * 200, y);
      ctx.bezierCurveTo(180, y - 14, 320, y + 14, 340 + rng() * 170, y + (rng() - 0.5) * 18);
      ctx.stroke();
    }
  } else if (kind === 'volcanic') {
    ctx.fillStyle = '#331716';
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 75; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(84, 37, 29, 0.7)' : 'rgba(26, 13, 14, 0.75)';
      ctx.beginPath();
      ctx.arc(rng() * 512, rng() * 256, 8 + rng() * 24, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glowing magma fractures
    for (let i = 0; i < 28; i++) {
      ctx.strokeStyle = rng() > 0.35 ? 'rgba(255, 118, 38, 0.92)' : 'rgba(255, 224, 102, 0.95)';
      ctx.lineWidth = 1.4 + rng() * 2.4;
      ctx.beginPath();
      let px = rng() * 512;
      let py = 20 + rng() * 216;
      ctx.moveTo(px, py);
      for (let s = 0; s < 5; s++) {
        px += (rng() - 0.5) * 44;
        py += (rng() - 0.5) * 28;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else if (kind === 'crystal') {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#3a226e');
    grad.addColorStop(0.5, '#7e48cc');
    grad.addColorStop(1, '#2f1a5c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 72; i++) {
      const cx = rng() * 512;
      const cy = rng() * 256;
      const sz = 10 + rng() * 26;
      ctx.fillStyle = rng() > 0.45 ? 'rgba(228, 128, 255, 0.42)' : 'rgba(88, 232, 240, 0.36)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - sz);
      ctx.lineTo(cx + sz * 0.7, cy);
      ctx.lineTo(cx, cy + sz);
      ctx.lineTo(cx - sz * 0.7, cy);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'cryo') {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#e8fbff');
    grad.addColorStop(0.5, '#6ec5df');
    grad.addColorStop(1, '#d8f8ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = 'rgba(25, 86, 126, 0.52)';
    for (let i = 0; i < 42; i++) {
      ctx.lineWidth = 1.2 + rng() * 2.2;
      ctx.beginPath();
      const sx = rng() * 512;
      const sy = rng() * 256;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rng() - 0.5) * 90, sy + (rng() - 0.5) * 55);
      ctx.stroke();
    }
  } else {
    // Glass desert world (Vespera)
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#c27b42');
    grad.addColorStop(0.5, '#ebad63');
    grad.addColorStop(1, '#995529');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 54; i++) {
      const cx = rng() * 512;
      const cy = 20 + rng() * 216;
      const r = 5 + rng() * 19;
      ctx.strokeStyle = 'rgba(255, 224, 166, 0.55)';
      ctx.fillStyle = 'rgba(110, 54, 22, 0.42)';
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

export function createRingTexture() {
  const { canvas, ctx } = makeCanvas(512, 32);
  ctx.clearRect(0, 0, 512, 32);

  for (let x = 0; x < 512; x++) {
    const t = x / 511;
    // Cassini-like gaps & multi-tone icy gold dust bands
    const gap1 = t > 0.42 && t < 0.49;
    const gap2 = t > 0.74 && t < 0.78;
    const edgeFade = Math.sin(t * Math.PI);
    const wave = 0.55 + 0.45 * Math.sin(t * 68) * Math.cos(t * 23);
    const alpha = (gap1 || gap2) ? 0.08 : Math.min(0.92, edgeFade * wave * 1.15);
    const r = Math.round(215 + 35 * Math.sin(t * 19));
    const g = Math.round(172 + 40 * Math.cos(t * 14));
    const b = Math.round(125 + 65 * t);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
