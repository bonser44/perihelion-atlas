// Custom GLSL shaders for planetary Fresnel atmospheres, solar corona, accretion lensing, and auroras.
import * as THREE from '../vendor/three.module.min.js';

export function createAtmosphereRimMaterial(colorHex, intensity = 1.25) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(1.0 - max(0.0, dot(vNormal, vViewDir)), 2.7);
        float alpha = clamp(fresnel * uIntensity, 0.0, 0.92);
        gl_FragColor = vec4(uColor * (0.9 + fresnel * 0.75), alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

export function createAccretionDiskMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uInnerColor: { value: new THREE.Color('#ffe29c') },
      uMidColor: { value: new THREE.Color('#ff66c4') },
      uOuterColor: { value: new THREE.Color('#5a2cc9') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uInnerColor;
      uniform vec3 uMidColor;
      uniform vec3 uOuterColor;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r < 0.32 || r > 1.0) discard;
        float angle = atan(p.y, p.x);
        float spiral = sin(angle * 5.0 - uTime * 2.4 + r * 14.0) * 0.5 + 0.5;
        float bands = sin(r * 28.0 - uTime * 1.8) * 0.35 + 0.65;
        float t = clamp((r - 0.32) / 0.68, 0.0, 1.0);
        vec3 col = mix(uInnerColor, uMidColor, smoothstep(0.0, 0.45, t));
        col = mix(col, uOuterColor, smoothstep(0.42, 1.0, t));
        float edge = smoothstep(0.32, 0.40, r) * (1.0 - smoothstep(0.75, 1.0, r));
        float alpha = edge * (0.45 + 0.55 * spiral * bands);
        gl_FragColor = vec4(col * (1.1 + spiral * 0.45), alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

export function createAuroraCurtainMaterial(colorA = '#52f0e8', colorB = '#d87cff') {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.z += sin(pos.x * 0.045 + uTime * 0.8) * 6.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        float wave1 = sin(vUv.x * 18.0 + uTime * 0.9) * 0.5 + 0.5;
        float wave2 = sin(vUv.x * 31.0 - uTime * 0.6 + vUv.y * 4.0) * 0.5 + 0.5;
        float curtain = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
        float sideFade = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
        vec3 col = mix(uColorA, uColorB, vUv.y * 0.85 + wave1 * 0.25);
        float alpha = curtain * sideFade * (0.22 + 0.48 * wave1 * wave2);
        gl_FragColor = vec4(col * 1.25, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
}

export function createSolarCoronaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float a = atan(p.y, p.x);
        float rays = sin(a * 12.0 + uTime * 0.7) * 0.14 + sin(a * 7.0 - uTime * 0.5) * 0.12;
        float glow = smoothstep(1.0, 0.12, r + rays * r);
        vec3 col = mix(vec3(1.0, 0.38, 0.12), vec3(1.0, 0.88, 0.55), smoothstep(0.75, 0.15, r));
        float alpha = pow(glow, 1.85) * 0.88;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}
