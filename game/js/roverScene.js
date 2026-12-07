// Three.js 3D planetary surface rover expedition scene: textured strata heightmap,
// aurora twilight sky, biome landmarks, precursor monolith arches, and detailed SRV-4 rover.
import * as THREE from '../vendor/three.module.min.js';
import {
  createGlowTexture,
  createPlanetTexture,
  createRingTexture,
  createTerrainDetailTexture,
} from './textures.js';
import { loadPBRSet } from './pbr.js';
import { createAuroraCurtainMaterial } from './shaders.js';

export function sampleTerrainHeight(x, z, seedOffset = 0) {
  const s = seedOffset * 0.7;
  const rolling =
    Math.sin(x * 0.062 + s) * Math.cos(z * 0.056 - s) * 2.8 +
    Math.sin((x + z) * 0.03 + s * 0.4) * 3.3 +
    Math.cos(x * 0.14 - z * 0.12) * 0.85;
  const ridge = Math.abs(Math.sin(x * 0.045 - z * 0.038 + s)) * 1.45;
  const distFromCenter = Math.hypot(x, z);
  const rimLift = Math.max(0, (distFromCenter - 44) * 0.34);
  const flatBlend = Math.min(1, distFromCenter / 18);
  return (rolling + ridge) * (0.35 + 0.65 * flatBlend) + rimLift;
}

export class RoverSceneController {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.3, 950);
    this.world = null;
    this.seedOffset = 1;
    this.siteNodes = new Map();
    this.seismicRings = [];
    this.auroraMat = null;
    this.floatingMotes = null;
    this.camYaw = 0.25;
    this.camPitch = 0.32;
    this.camDistance = 16.5;
    // Camera smoothing: drag/zoom write the TARGETs; the real angles ease
    // toward them and the camera position lerps (same as orbital scene).
    this.camYawTarget = this.camYaw;
    this.camPitchTarget = this.camPitch;
    this.camDistanceTarget = this.camDistance;
    this._camPosSmooth = null;
  }

  loadWorld(world) {
    this.world = world;
    this.seedOffset = world.orbitRadius * 0.03;
    this.siteNodes.clear();
    this.seismicRings = [];
    this.auroraMat = null;

    while (this.scene.children.length > 0) {
      this.scene.remove(this.scene.children[0]);
    }

    this.scene.fog = new THREE.FogExp2(world.palette.skyHorizon, 0.0062);
    this._buildSkyAndLighting(world);
    this._buildTerrain(world);
    this._buildLandmarks(world);
    this._buildSurveySites(world);
    this._buildAtmosphericMotes(world);
    this._buildRover();
  }

  _buildSkyAndLighting(world) {
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 256;
    skyCanvas.height = 256;
    const ctx = skyCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, world.palette.skyTop);
    grad.addColorStop(0.52, world.palette.skyHorizon);
    grad.addColorStop(1.0, '#0d0a14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = `rgba(245, 250, 255, ${(0.3 + Math.random() * 0.65).toFixed(2)})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 126, 1.4, 1.4);
    }

    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(340, 28, 18),
        new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
      ),
    );

    // Shimmering GLSL planetary aurora curtains across twilight sky
    this.auroraMat = createAuroraCurtainMaterial(
      world.kind === 'biolum' ? '#4ef59d' : '#52f0e8',
      world.palette.atmosphere,
    );
    const auroraRibbon = new THREE.Mesh(new THREE.PlaneGeometry(240, 56, 48, 8), this.auroraMat);
    auroraRibbon.position.set(10, 62, -165);
    auroraRibbon.rotation.y = -0.15;
    this.scene.add(auroraRibbon);

    // Parent star Helios-V glow on horizon
    const sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(255,252,225,1)', 'rgba(255,180,82,0.78)', 'rgba(255,110,40,0)'),
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    sunSprite.position.set(112, 72, -185);
    sunSprite.scale.set(86, 86, 1);
    this.scene.add(sunSprite);

    // Ringed companion gas giant looming in alien sky
    const skyPlanetGroup = new THREE.Group();
    skyPlanetGroup.position.set(-48, 42, -190);
    const skyPlanet = new THREE.Mesh(
      new THREE.SphereGeometry(23, 34, 24),
      new THREE.MeshStandardMaterial({
        map: createPlanetTexture('gas', { primary: '#d49d62', secondary: '#8c5334' }, 91),
        roughness: 0.6,
        fog: false,
      }),
    );
    skyPlanetGroup.add(skyPlanet);

    const ringGeo = new THREE.RingGeometry(30, 50, 72);
    const pos = ringGeo.attributes.position;
    const uv = ringGeo.attributes.uv;
    const v3 = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v3.fromBufferAttribute(pos, i);
      uv.setXY(i, (v3.length() - 30) / 20, 0.5);
    }
    const skyRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        map: createRingTexture(),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
        fog: false,
      }),
    );
    skyRing.rotation.x = Math.PI * 0.42;
    skyRing.rotation.y = 0.25;
    skyPlanetGroup.add(skyRing);
    this.scene.add(skyPlanetGroup);

    this.scene.add(new THREE.HemisphereLight(world.palette.atmosphere, '#1a1424', 0.96));
    const sunDir = new THREE.DirectionalLight('#ffe4b5', 2.6);
    sunDir.position.set(95, 84, -110);
    this.scene.add(sunDir);

    const fillDir = new THREE.DirectionalLight('#5ce0ff', 0.72);
    fillDir.position.set(-75, 36, 85);
    this.scene.add(fillDir);
  }

  _buildTerrain(world) {
    const size = 184;
    const segs = 104;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const baseCol = new THREE.Color(world.palette.primary);
    const lowCol = new THREE.Color(world.palette.secondary).multiplyScalar(0.55);
    const hiCol = new THREE.Color(world.palette.atmosphere);
    const temp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = sampleTerrainHeight(x, z, this.seedOffset);
      pos.setY(i, h);

      const t = THREE.MathUtils.clamp((h + 4.5) / 14.5, 0, 1);
      temp.copy(lowCol).lerp(baseCol, Math.min(1, t * 1.35));
      if (t > 0.62) temp.lerp(hiCol, (t - 0.62) * 0.95);
      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const detailTex = createTerrainDetailTexture(world.kind, world.palette, Math.round(world.orbitRadius));
    const terrainPBR = loadPBRSet('asteroid-or-planetary-rock-ground-texture-free-pbr', 6, 6);
    const mat = new THREE.MeshStandardMaterial({
      map: detailTex,
      normalMap: terrainPBR.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      vertexColors: true,
      roughness: world.kind === 'cryo' || world.kind === 'crystal' ? 0.34 : 0.78,
      metalness: world.kind === 'crystal' ? 0.28 : 0.1,
      flatShading: true,
    });
    this.scene.add(new THREE.Mesh(geo, mat));
  }

  _buildLandmarks(world) {
    const isBiolum = world.kind === 'biolum';
    const isHot = world.kind === 'volcanic' || world.kind === 'crucible';
    const isCrystal = world.kind === 'crystal';

    const rockMat = new THREE.MeshStandardMaterial({
      color: isBiolum ? '#12423d' : world.palette.secondary,
      emissive: isCrystal || isHot ? world.palette.atmosphere : isBiolum ? '#198a64' : '#000000',
      emissiveIntensity: isCrystal ? 0.36 : isBiolum ? 0.28 : isHot ? 0.22 : 0.05,
      roughness: 0.48,
      metalness: 0.28,
      flatShading: true,
    });

    const capMat = new THREE.MeshStandardMaterial({
      color: world.palette.atmosphere,
      emissive: world.palette.atmosphere,
      emissiveIntensity: 0.72,
      roughness: 0.25,
    });

    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2 + this.seedOffset;
      const dist = 24 + (i % 6) * 10.5;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      // Keep clear of immediate spawn/site corridors
      if (Math.hypot(x, z - 24) < 10) continue;
      const y = sampleTerrainHeight(x, z, this.seedOffset);

      if (isBiolum) {
        // Sculpted bioluminescent canopy tree: fluted trunk, dome cap, glowing underside gills & base bulbs
        const h = 4.2 + (i % 4) * 2.3;
        const capR = 1.9 + (i % 3) * 0.75;
        const tree = new THREE.Group();
        tree.position.set(x, y, z);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.85, h, 8), rockMat);
        stem.position.y = h * 0.48;
        tree.add(stem);

        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(capR, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
          rockMat,
        );
        dome.scale.y = 0.52;
        dome.position.y = h * 0.94;
        tree.add(dome);

        const gillRing = new THREE.Mesh(new THREE.TorusGeometry(capR * 0.72, 0.14, 8, 20), capMat);
        gillRing.rotation.x = Math.PI / 2;
        gillRing.position.y = h * 0.92;
        tree.add(gillRing);

        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), capMat);
        bulb.position.set(0.85, 0.4, 0.45);
        tree.add(bulb);

        this.scene.add(tree);
      } else if (isCrystal) {
        // Clustered multi-crystal formations
        const cluster = new THREE.Group();
        cluster.position.set(x, y, z);
        for (let c = 0; c < 3; c++) {
          const ch = 2.6 + ((i + c) % 4) * 2.2;
          const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.85 + c * 0.22, ch, 6), c === 0 ? capMat : rockMat);
          crystal.position.set((c - 1) * 1.1, ch * 0.42, (c % 2) * 0.7);
          crystal.rotation.z = (c - 1) * 0.24;
          cluster.add(crystal);
        }
        this.scene.add(cluster);
      } else {
        // Sculpted crags & basalt spires
        const height = 2.8 + (i % 4) * 2.5;
        const mesh = new THREE.Mesh(new THREE.ConeGeometry(1.3 + (i % 3) * 0.7, height, 6), rockMat);
        mesh.position.set(x, y + height * 0.42, z);
        mesh.rotation.z = ((i % 3) - 1) * 0.16;
        this.scene.add(mesh);
      }
    }

    // Parked orbital drop-lander pod at (0, 34) with tripod landing struts
    const padY = sampleTerrainHeight(0, 34, this.seedOffset);
    const podGroup = new THREE.Group();
    podGroup.position.set(0, padY, 34);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 2.6, 4.6, 8),
      new THREE.MeshStandardMaterial({ color: '#dde8f5', metalness: 0.55, roughness: 0.28 }),
    );
    body.position.y = 2.8;
    podGroup.add(body);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(1.9, 1.8, 8),
      new THREE.MeshStandardMaterial({ color: '#f3b64c', metalness: 0.78, roughness: 0.24 }),
    );
    cap.position.y = 6.0;
    podGroup.add(cap);
    for (let s = 0; s < 4; s++) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 3.2, 0.32),
        new THREE.MeshStandardMaterial({ color: '#3b4a62', metalness: 0.65, roughness: 0.35 }),
      );
      const a = (s * Math.PI) / 2 + Math.PI / 4;
      leg.position.set(Math.cos(a) * 2.4, 1.2, Math.sin(a) * 2.4);
      leg.rotation.z = -Math.cos(a) * 0.38;
      leg.rotation.x = Math.sin(a) * 0.38;
      podGroup.add(leg);
    }
    this.scene.add(podGroup);
  }

  _buildSurveySites(world) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#2b3952', metalness: 0.62, roughness: 0.35 });
    for (const site of world.surfaceSites) {
      const y = sampleTerrainHeight(site.x, site.z, this.seedOffset);
      const group = new THREE.Group();
      group.position.set(site.x, y, site.z);

      const isRelic = site.kind === 'relic';
      const accent = isRelic ? '#f6be5c' : site.kind === 'upgrade' ? '#5de89b' : '#52f0e8';

      // Precursor twin-pillar gateway arch around relic & upgrade sites
      if (isRelic || site.kind === 'upgrade') {
        for (const sx of [-3.4, 3.4]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 7.6, 1.15), stoneMat);
          pillar.position.set(sx, 3.8, 0);
          pillar.rotation.z = sx > 0 ? 0.14 : -0.14;
          group.add(pillar);
        }
        const lintel = new THREE.Mesh(
          new THREE.TorusGeometry(3.4, 0.32, 8, 28, Math.PI),
          new THREE.MeshStandardMaterial({ color: '#f3b64c', metalness: 0.8, roughness: 0.22 }),
        );
        lintel.position.y = 7.1;
        group.add(lintel);
      }

      const monument = new THREE.Mesh(
        isRelic ? new THREE.OctahedronGeometry(2.2, 0) : new THREE.ConeGeometry(2.0, 5.2, 7),
        new THREE.MeshStandardMaterial({
          color: accent,
          emissive: accent,
          emissiveIntensity: 0.78,
          metalness: 0.6,
          roughness: 0.18,
          flatShading: true,
        }),
      );
      monument.position.y = isRelic ? 4.3 : 2.6;
      group.add(monument);

      // Orbiting holographic scan torus around the relic
      const holoRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.1, 0.08, 8, 36),
        new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.8 }),
      );
      holoRing.position.y = 4.3;
      holoRing.rotation.x = Math.PI * 0.35;
      group.add(holoRing);

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 1.45, 38, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: accent,
          transparent: true,
          opacity: site.collected ? 0.08 : 0.38,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      beam.position.y = 19;
      group.add(beam);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.4, 5.2, 40),
        new THREE.MeshBasicMaterial({
          color: accent,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: site.collected ? 0.16 : 0.82,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.25;
      group.add(ring);

      const light = new THREE.PointLight(accent, 3.8, 30);
      light.position.y = 5.5;
      group.add(light);

      this.scene.add(group);
      this.siteNodes.set(site.id, { group, monument, holoRing, beam, ring, site });
    }
  }

  _buildAtmosphericMotes(world) {
    const count = 260;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 110;
      pos[i * 3 + 1] = 1.5 + Math.random() * 18;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: world.palette.atmosphere,
      size: 0.45,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.floatingMotes = new THREE.Points(geo, mat);
    this.scene.add(this.floatingMotes);
  }

  _buildRover() {
    // Detailed 6-wheeled SRV-4 Cartographer Surface Rover
    const root = new THREE.Group();

    const chassisMat = new THREE.MeshStandardMaterial({ color: '#eef4fc', metalness: 0.52, roughness: 0.26 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#f3b64c', metalness: 0.8, roughness: 0.22 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#212c3d', roughness: 0.72, metalness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#52f0e8',
      emissive: '#1ab8cc',
      emissiveIntensity: 1.0,
      roughness: 0.1,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.82, 4.0), chassisMat);
    chassis.position.y = 1.15;
    root.add(chassis);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.36, 0.42), darkMat);
    bumper.position.set(0, 0.95, -2.1);
    root.add(bumper);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.38, 2.3), goldMat);
    deck.position.set(0, 1.7, 0.55);
    root.add(deck);

    const cab = new THREE.Mesh(new THREE.SphereGeometry(0.92, 18, 14), glassMat);
    cab.scale.set(1.06, 0.76, 1.24);
    cab.position.set(0, 1.82, -0.88);
    root.add(cab);

    // 6 rugged rover wheels + suspension struts
    this.wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.64, 0.64, 0.58, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.62, 12);
    hubGeo.rotateZ(Math.PI / 2);
    for (const side of [-1.46, 1.46]) {
      for (const zPos of [-1.42, 0, 1.42]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.18), darkMat);
        strut.position.set(side * 0.75, 0.92, zPos);
        root.add(strut);

        const wGroup = new THREE.Group();
        wGroup.position.set(side, 0.66, zPos);
        wGroup.add(new THREE.Mesh(wheelGeo, darkMat));
        wGroup.add(new THREE.Mesh(hubGeo, goldMat));
        root.add(wGroup);
        this.wheels.push(wGroup);
      }
    }

    // Twin angled rear solar collector arrays + glowing cyan telemetry tailbar
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.09, 1.42), goldMat);
      fin.position.set(side * 1.25, 1.88, 1.1);
      fin.rotation.z = side * 0.24;
      root.add(fin);
    }
    const tailStrip = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 0.14), glassMat);
    tailStrip.position.set(0, 1.32, 2.02);
    root.add(tailStrip);

    // Rotating top lidar mast
    const mast = new THREE.Group();
    mast.position.set(0, 2.35, 0.95);
    mast.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.15, 8), goldMat));
    const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.36, 0.26), glassMat);
    sensor.position.y = 0.62;
    mast.add(sensor);
    root.add(mast);
    this.roverMast = mast;

    // Volumetric headlight beams
    const beamGeo = new THREE.ConeGeometry(2.5, 12.5, 16, 1, true);
    beamGeo.translate(0, -6.25, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#fff4d4',
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const sx of [-0.75, 0.75]) {
      const cone = new THREE.Mesh(beamGeo, beamMat);
      cone.position.set(sx, 1.18, -2.0);
      root.add(cone);
    }

    const headLight = new THREE.PointLight('#fff0c8', 3.6, 30);
    headLight.position.set(0, 2.5, -3.8);
    root.add(headLight);

    this.roverGroup = root;
    this.scene.add(root);
  }

  spawnSeismicRing(x, z) {
    const y = sampleTerrainHeight(x, z, this.seedOffset) + 0.55;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.0, 72),
      new THREE.MeshBasicMaterial({
        color: '#52f0e8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y, z);
    this.scene.add(ring);
    this.seismicRings.push({ ring, radius: 2, maxRadius: 50 });
  }

  update(state, dt, time) {
    if (!this.world || !this.roverGroup) return;

    if (this.auroraMat) {
      this.auroraMat.uniforms.uTime.value = time;
    }
    if (this.floatingMotes) {
      this.floatingMotes.rotation.y += dt * 0.03;
    }

    const r = state.rover;
    const groundY = sampleTerrainHeight(r.x, r.z, this.seedOffset);
    this.roverGroup.position.set(r.x, groundY, r.z);
    this.roverGroup.rotation.set(0, r.heading, 0);

    for (const w of this.wheels) {
      w.rotation.x -= r.speed * dt * 1.45;
    }
    this.roverMast.rotation.y += dt * 1.6;

    for (const node of this.siteNodes.values()) {
      node.monument.rotation.y += dt * 0.85;
      node.holoRing.rotation.z += dt * 1.25;
      if (node.site.kind === 'relic') {
        node.monument.position.y = 4.3 + Math.sin(time * 2.8) * 0.45;
      }
      node.beam.material.opacity = node.site.collected ? 0.06 : 0.32 + Math.sin(time * 4) * 0.08;
      node.ring.material.opacity = node.site.collected ? 0.14 : 0.82;
    }

    for (let i = this.seismicRings.length - 1; i >= 0; i--) {
      const p = this.seismicRings[i];
      p.radius += dt * 36;
      const frac = p.radius / p.maxRadius;
      p.ring.scale.setScalar(Math.max(1, p.radius));
      p.ring.material.opacity = Math.max(0, (1 - frac) * 0.9);
      if (frac >= 1) {
        this.scene.remove(p.ring);
        p.ring.geometry.dispose();
        this.seismicRings.splice(i, 1);
      }
    }

    // Ease the real camera angles toward their targets (frame-rate independent).
    const yawK = 1 - Math.exp(-dt / 0.09);
    const distK = 1 - Math.exp(-dt / 0.12);
    this.camYaw += (this.camYawTarget - this.camYaw) * yawK;
    this.camPitch += (this.camPitchTarget - this.camPitch) * yawK;
    this.camDistance += (this.camDistanceTarget - this.camDistance) * distK;

    const behindAngle = r.heading + this.camYaw;
    const camX = r.x + Math.sin(behindAngle) * Math.cos(this.camPitch) * this.camDistance;
    const camZ = r.z + Math.cos(behindAngle) * Math.cos(this.camPitch) * this.camDistance;
    const camGround = sampleTerrainHeight(camX, camZ, this.seedOffset);
    const camY = Math.max(camGround + 2.4, groundY + Math.sin(this.camPitch) * this.camDistance + 3.2);
    // Follow-lerp: the camera glides to its slot instead of snapping to the rover.
    if (!this._camPosSmooth) this._camPosSmooth = new THREE.Vector3(camX, camY, camZ);
    this._camPosSmooth.lerp(new THREE.Vector3(camX, camY, camZ), 1 - Math.exp(-dt / 0.1));
    this.camera.position.copy(this._camPosSmooth);
    this.camera.lookAt(r.x - Math.sin(r.heading) * 6, groundY + 2.4, r.z - Math.cos(r.heading) * 6);
  }
}
