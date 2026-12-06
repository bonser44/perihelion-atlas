// Three.js 3D planetary surface rover expedition scene: sculpted biome heightmap,
// alien twilight sky with ringed planet, 6-wheeled SRV-4 rover, and glowing survey sites.
import * as THREE from '../vendor/three.module.min.js';
import { createGlowTexture, createPlanetTexture, createRingTexture } from './textures.js';

export function sampleTerrainHeight(x, z, seedOffset = 0) {
  const s = seedOffset * 0.7;
  const rolling =
    Math.sin(x * 0.065 + s) * Math.cos(z * 0.058 - s) * 2.6 +
    Math.sin((x + z) * 0.032 + s * 0.4) * 3.1 +
    Math.cos(x * 0.14 - z * 0.12) * 0.75;

  // Keep central landing plateau flatter and raise canyon rims near perimeter
  const distFromCenter = Math.hypot(x, z);
  const rimLift = Math.max(0, (distFromCenter - 46) * 0.28);
  const flatBlend = Math.min(1, distFromCenter / 18);
  return rolling * (0.35 + 0.65 * flatBlend) + rimLift;
}

export class RoverSceneController {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.3, 900);
    this.world = null;
    this.seedOffset = 1;
    this.siteNodes = new Map();
    this.seismicRings = [];
    this.camYaw = 0.25;
    this.camPitch = 0.34;
    this.camDistance = 17.5;
  }

  loadWorld(world) {
    this.world = world;
    this.seedOffset = world.orbitRadius * 0.03;
    this.siteNodes.clear();
    this.seismicRings = [];

    while (this.scene.children.length > 0) {
      this.scene.remove(this.scene.children[0]);
    }

    this.scene.fog = new THREE.FogExp2(world.palette.skyHorizon, 0.0068);
    this._buildSkyAndLighting(world);
    this._buildTerrain(world);
    this._buildLandmarks(world);
    this._buildSurveySites(world);
    this._buildRover();
  }

  _buildSkyAndLighting(world) {
    // Gradient twilight sky dome
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 256;
    skyCanvas.height = 256;
    const ctx = skyCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, world.palette.skyTop);
    grad.addColorStop(0.54, world.palette.skyHorizon);
    grad.addColorStop(1.0, '#100c14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = `rgba(245, 248, 255, ${(0.3 + Math.random() * 0.6).toFixed(2)})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 120, 1.3, 1.3);
    }

    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(320, 28, 18),
        new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
      ),
    );

    // Dramatic parent star & ringed companion planet on horizon
    const sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(255,252,225,1)', 'rgba(255,180,82,0.75)', 'rgba(255,110,40,0)'),
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    sunSprite.position.set(115, 76, -180);
    sunSprite.scale.set(82, 82, 1);
    this.scene.add(sunSprite);

    const skyPlanetGroup = new THREE.Group();
    skyPlanetGroup.position.set(-46, 36, -185);
    const skyPlanet = new THREE.Mesh(
      new THREE.SphereGeometry(22, 32, 24),
      new THREE.MeshStandardMaterial({
        map: createPlanetTexture('gas', { primary: '#d49d62', secondary: '#8c5334' }, 91),
        roughness: 0.65,
        fog: false,
      }),
    );
    skyPlanetGroup.add(skyPlanet);

    const ringGeo = new THREE.RingGeometry(29, 48, 72);
    const pos = ringGeo.attributes.position;
    const uv = ringGeo.attributes.uv;
    const v3 = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v3.fromBufferAttribute(pos, i);
      uv.setXY(i, (v3.length() - 29) / 19, 0.5);
    }
    const skyRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        map: createRingTexture(),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        fog: false,
      }),
    );
    skyRing.rotation.x = Math.PI * 0.42;
    skyRing.rotation.y = 0.25;
    skyPlanetGroup.add(skyRing);
    this.scene.add(skyPlanetGroup);

    // Atmospheric three-point sunlight
    this.scene.add(new THREE.HemisphereLight(world.palette.atmosphere, '#1a1420', 0.92));
    const sunDir = new THREE.DirectionalLight('#ffe1b0', 2.45);
    sunDir.position.set(90, 80, -110);
    this.scene.add(sunDir);

    const fillDir = new THREE.DirectionalLight('#60d8ff', 0.65);
    fillDir.position.set(-70, 35, 80);
    this.scene.add(fillDir);
  }

  _buildTerrain(world) {
    const size = 180;
    const segs = 96;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const baseCol = new THREE.Color(world.palette.primary);
    const lowCol = new THREE.Color(world.palette.secondary);
    const hiCol = new THREE.Color(world.palette.atmosphere);
    const temp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = sampleTerrainHeight(x, z, this.seedOffset);
      pos.setY(i, h);

      const t = THREE.MathUtils.clamp((h + 4.5) / 14, 0, 1);
      temp.copy(lowCol).lerp(baseCol, Math.min(1, t * 1.4));
      if (t > 0.68) temp.lerp(hiCol, (t - 0.68) * 1.1);
      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: world.kind === 'cryo' || world.kind === 'crystal' ? 0.36 : 0.84,
      metalness: world.kind === 'crystal' ? 0.25 : 0.08,
      flatShading: true,
    });
    this.scene.add(new THREE.Mesh(geo, mat));

    // Faint cartographic survey grid lines hovering on plateau
    const grid = new THREE.GridHelper(130, 26, '#52f0e8', '#33577a');
    grid.position.y = -3.8;
    grid.material.transparent = true;
    grid.material.opacity = 0.14;
    this.scene.add(grid);
  }

  _buildLandmarks(world) {
    // Biome-specific crystalline spires / basalt rocks framing the horizon
    const spireMat = new THREE.MeshStandardMaterial({
      color: world.palette.secondary,
      emissive: world.kind === 'crystal' || world.kind === 'volcanic' ? world.palette.atmosphere : '#000000',
      emissiveIntensity: world.kind === 'crystal' ? 0.35 : 0.18,
      roughness: 0.45,
      metalness: 0.3,
      flatShading: true,
    });

    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2 + this.seedOffset;
      const dist = 30 + (i % 5) * 11;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const y = sampleTerrainHeight(x, z, this.seedOffset);
      const height = 2.6 + (i % 4) * 2.4;
      const mesh = new THREE.Mesh(new THREE.ConeGeometry(1.1 + (i % 3) * 0.65, height, 6), spireMat);
      mesh.position.set(x, y + height * 0.42, z);
      mesh.rotation.z = ((i % 3) - 1) * 0.18;
      this.scene.add(mesh);
    }

    // Parked lander drop-pod at landing pad (0, 34)
    const padY = sampleTerrainHeight(0, 34, this.seedOffset);
    const podGroup = new THREE.Group();
    podGroup.position.set(0, padY, 34);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 2.5, 4.4, 8),
      new THREE.MeshStandardMaterial({ color: '#d8e4f2', metalness: 0.5, roughness: 0.3 }),
    );
    body.position.y = 2.4;
    podGroup.add(body);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(1.8, 1.6, 8),
      new THREE.MeshStandardMaterial({ color: '#f0b148', metalness: 0.72, roughness: 0.26 }),
    );
    cap.position.y = 5.4;
    podGroup.add(cap);
    this.scene.add(podGroup);
  }

  _buildSurveySites(world) {
    for (const site of world.surfaceSites) {
      const y = sampleTerrainHeight(site.x, site.z, this.seedOffset);
      const group = new THREE.Group();
      group.position.set(site.x, y, site.z);

      const isRelic = site.kind === 'relic';
      const accent = isRelic ? '#f6be5c' : site.kind === 'upgrade' ? '#5de89b' : '#52f0e8';

      // Monolith or glowing mineral formation
      const monument = new THREE.Mesh(
        isRelic ? new THREE.OctahedronGeometry(2.3, 0) : new THREE.ConeGeometry(2.1, 5.4, 7),
        new THREE.MeshStandardMaterial({
          color: accent,
          emissive: accent,
          emissiveIntensity: 0.65,
          metalness: 0.55,
          roughness: 0.2,
          flatShading: true,
        }),
      );
      monument.position.y = isRelic ? 4.2 : 2.7;
      group.add(monument);

      // Tall translucent survey beam so target sites read immediately across terrain
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 1.35, 34, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: accent,
          transparent: true,
          opacity: site.collected ? 0.08 : 0.34,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      beam.position.y = 17;
      group.add(beam);

      // Ground scan ring
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.2, 4.9, 36),
        new THREE.MeshBasicMaterial({
          color: accent,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: site.collected ? 0.16 : 0.75,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.25;
      group.add(ring);

      const light = new THREE.PointLight(accent, 3.2, 26);
      light.position.y = 5.5;
      group.add(light);

      this.scene.add(group);
      this.siteNodes.set(site.id, { group, monument, beam, ring, site });
    }
  }

  _buildRover() {
    // 6-wheeled SRV-4 Cartographer Rover
    const root = new THREE.Group();

    const chassisMat = new THREE.MeshStandardMaterial({ color: '#eef4fc', metalness: 0.48, roughness: 0.3 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#f0b148', metalness: 0.76, roughness: 0.25 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#242d3c', roughness: 0.85, metalness: 0.2 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#52f0e8',
      emissive: '#22a8b8',
      emissiveIntensity: 0.85,
      roughness: 0.12,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 3.8), chassisMat);
    chassis.position.y = 1.1;
    root.add(chassis);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.35, 2.2), goldMat);
    deck.position.set(0, 1.65, 0.5);
    root.add(deck);

    const cab = new THREE.Mesh(new THREE.SphereGeometry(0.86, 16, 12), glassMat);
    cab.scale.set(1.05, 0.75, 1.2);
    cab.position.set(0, 1.75, -0.85);
    root.add(cab);

    // 6 heavy off-road rover wheels with gold hubcaps
    this.wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.54, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.58, 12);
    hubGeo.rotateZ(Math.PI / 2);
    for (const side of [-1.38, 1.38]) {
      for (const zPos of [-1.38, 0, 1.38]) {
        const wGroup = new THREE.Group();
        wGroup.position.set(side, 0.62, zPos);
        wGroup.add(new THREE.Mesh(wheelGeo, wheelMat));
        wGroup.add(new THREE.Mesh(hubGeo, goldMat));
        root.add(wGroup);
        this.wheels.push(wGroup);
      }
    }

    // Twin angled rear solar collector fins & cyan tail telemetry strip
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 1.3), goldMat);
      fin.position.set(side * 1.15, 1.78, 1.05);
      fin.rotation.z = side * 0.24;
      root.add(fin);
    }
    const tailStrip = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.12), glassMat);
    tailStrip.position.set(0, 1.24, 1.94);
    root.add(tailStrip);

    // Rotating top scanner mast
    const mast = new THREE.Group();
    mast.position.set(0, 2.25, 0.9);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.1, 8), goldMat);
    mast.add(stem);
    const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.24), glassMat);
    sensor.position.y = 0.6;
    mast.add(sensor);
    root.add(mast);
    this.roverMast = mast;

    // Visible volumetric headlight cones
    const beamGeo = new THREE.ConeGeometry(2.4, 11.5, 16, 1, true);
    beamGeo.translate(0, -5.75, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#fff4d4',
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const sx of [-0.7, 0.7]) {
      const cone = new THREE.Mesh(beamGeo, beamMat);
      cone.position.set(sx, 1.15, -1.9);
      root.add(cone);
    }

    const headLight = new THREE.PointLight('#fff0c8', 3.4, 28);
    headLight.position.set(0, 2.4, -3.5);
    root.add(headLight);

    this.roverGroup = root;
    this.scene.add(root);
  }

  spawnSeismicRing(x, z) {
    const y = sampleTerrainHeight(x, z, this.seedOffset) + 0.5;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.0, 72),
      new THREE.MeshBasicMaterial({
        color: '#52f0e8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y, z);
    this.scene.add(ring);
    this.seismicRings.push({ ring, radius: 2, maxRadius: 48 });
  }

  update(state, dt, time) {
    if (!this.world || !this.roverGroup) return;

    const r = state.rover;
    const groundY = sampleTerrainHeight(r.x, r.z, this.seedOffset);
    this.roverGroup.position.set(r.x, groundY, r.z);
    this.roverGroup.rotation.set(0, r.heading, 0);

    // Spin wheels proportionally to speed
    for (const w of this.wheels) {
      w.rotation.x -= r.speed * dt * 1.4;
    }
    this.roverMast.rotation.y += dt * 1.6;

    // Animate monoliths / site beacons
    for (const node of this.siteNodes.values()) {
      node.monument.rotation.y += dt * 0.85;
      if (node.site.kind === 'relic') {
        node.monument.position.y = 4.2 + Math.sin(time * 2.8) * 0.45;
      }
      node.beam.material.opacity = node.site.collected ? 0.06 : 0.28 + Math.sin(time * 4) * 0.08;
      node.ring.material.opacity = node.site.collected ? 0.14 : 0.78;
    }

    // Update seismic pings
    for (let i = this.seismicRings.length - 1; i >= 0; i--) {
      const p = this.seismicRings[i];
      p.radius += dt * 36;
      const frac = p.radius / p.maxRadius;
      p.ring.scale.setScalar(Math.max(1, p.radius));
      p.ring.material.opacity = Math.max(0, (1 - frac) * 0.85);
      if (frac >= 1) {
        this.scene.remove(p.ring);
        p.ring.geometry.dispose();
        this.seismicRings.splice(i, 1);
      }
    }

    // Dramatic third-person camera behind rover looking over terrain & horizon
    const behindAngle = r.heading + this.camYaw;
    const camX = r.x + Math.sin(behindAngle) * Math.cos(this.camPitch) * this.camDistance;
    const camZ = r.z + Math.cos(behindAngle) * Math.cos(this.camPitch) * this.camDistance;
    const camGround = sampleTerrainHeight(camX, camZ, this.seedOffset);
    const camY = Math.max(camGround + 2.4, groundY + Math.sin(this.camPitch) * this.camDistance + 3.2);
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(r.x - Math.sin(r.heading) * 6, groundY + 2.2, r.z - Math.cos(r.heading) * 6);
  }
}
