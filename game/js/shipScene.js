// Three.js 3D orbital star system scene: Helios-V star, 8 charted worlds,
// procedural ISV Solstice-9 frigate, thruster trails, harmonic scan waves, and course arc.
import * as THREE from '../vendor/three.module.min.js';
import {
  createGlowTexture,
  createNebulaBackdropTexture,
  createPlanetTexture,
  createRingTexture,
  createStarSurfaceTexture,
} from './textures.js';
import { getWorldById } from './starSystem.js';

export class OrbitalSceneController {
  constructor(system) {
    this.system = system;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.5, 2200);

    // Camera orbit parameters (interactive drag & zoom)
    this.camYaw = 0.58;
    this.camPitch = 0.52;
    this.camDistance = 42;

    this.worldMeshes = new Map();
    this.pickables = [];
    this.asteroidMeshes = [];
    this.cacheMeshes = new Map();
    this.scanPulses = [];
    this.trailPoints = [];

    this._buildBackdrop();
    this._buildLightingAndStar();
    this._buildWorlds();
    this._buildAsteroidsAndCaches();
    this._buildShip();
    this._buildCourseArc();
  }

  _buildBackdrop() {
    const skyGeo = new THREE.SphereGeometry(1100, 32, 20);
    const skyMat = new THREE.MeshBasicMaterial({
      map: createNebulaBackdropTexture(29),
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Crisp 3D parallax starfield
    const count = 1800;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 460 + Math.random() * 520;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = Math.random();
      if (tint < 0.25) {
        colors[i * 3] = 1.0; colors[i * 3 + 1] = 0.84; colors[i * 3 + 2] = 0.62;
      } else if (tint < 0.55) {
        colors[i * 3] = 0.68; colors[i * 3 + 1] = 0.9; colors[i * 3 + 2] = 1.0;
      } else {
        colors[i * 3] = 0.94; colors[i * 3 + 1] = 0.96; colors[i * 3 + 2] = 1.0;
      }
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({ size: 2.2, vertexColors: true, transparent: true, opacity: 0.9 });
    this.scene.add(new THREE.Points(starGeo, starMat));
  }

  _buildLightingAndStar() {
    this.scene.add(new THREE.AmbientLight('#4d6a96', 0.82));
    this.scene.add(new THREE.HemisphereLight('#8cc8ff', '#2a1d14', 0.55));

    const sunLight = new THREE.PointLight('#ffcf86', 4.6, 950, 0.22);
    sunLight.position.set(0, 10, 0);
    this.scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#60c8ff', 0.72);
    rimLight.position.set(-180, 140, -160);
    this.scene.add(rimLight);

    // Helios-V central star
    const starGroup = new THREE.Group();
    const starMat = new THREE.MeshBasicMaterial({ map: createStarSurfaceTexture(77) });
    this.starMesh = new THREE.Mesh(new THREE.SphereGeometry(22, 40, 32), starMat);
    starGroup.add(this.starMesh);

    const coronaSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(255,250,210,1)', 'rgba(255,175,65,0.72)', 'rgba(255,95,28,0.08)'),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    coronaSprite.scale.set(112, 112, 1);
    starGroup.add(coronaSprite);
    this.coronaSprite = coronaSprite;

    // Perihelion solar danger boundary ring
    const dangerRing = new THREE.Mesh(
      new THREE.RingGeometry(43.5, 44.3, 96),
      new THREE.MeshBasicMaterial({ color: '#ff7a3c', side: THREE.DoubleSide, transparent: true, opacity: 0.35 }),
    );
    dangerRing.rotation.x = Math.PI / 2;
    starGroup.add(dangerRing);

    this.scene.add(starGroup);
  }

  _buildWorlds() {
    const ringTex = createRingTexture();
    const glowTex = createGlowTexture('rgba(255,255,255,0.65)', 'rgba(100,220,255,0.22)', 'rgba(0,0,0,0)');

    this.system.worlds.forEach((world, idx) => {
      // Orbital guide ring
      const orbitLineGeo = new THREE.RingGeometry(world.orbitRadius - 0.22, world.orbitRadius + 0.22, 128);
      const orbitLineMat = new THREE.MeshBasicMaterial({
        color: world.kind === 'ark' ? '#f6be5c' : '#4a7ba8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: world.kind === 'ark' ? 0.34 : 0.2,
      });
      const orbitLine = new THREE.Mesh(orbitLineGeo, orbitLineMat);
      orbitLine.rotation.x = Math.PI / 2;
      this.scene.add(orbitLine);

      const group = new THREE.Group();
      group.position.set(world.x, 0, world.z);
      group.userData = { worldId: world.id };

      if (world.kind === 'station') {
        this._populateDrydockMesh(group);
      } else if (world.kind === 'ark') {
        this._populateArkMesh(group);
      } else {
        const tex = createPlanetTexture(world.kind, world.palette, 100 + idx * 17);
        const body = new THREE.Mesh(
          new THREE.SphereGeometry(world.radius, 40, 30),
          new THREE.MeshStandardMaterial({
            map: tex,
            roughness: world.kind === 'ocean' ? 0.32 : world.kind === 'crystal' ? 0.28 : 0.72,
            metalness: world.kind === 'crystal' ? 0.35 : 0.08,
            emissive: world.kind === 'volcanic' ? new THREE.Color('#5a1808') : new THREE.Color('#08101c'),
            emissiveIntensity: world.kind === 'volcanic' ? 0.75 : 0.25,
          }),
        );
        body.userData = { worldId: world.id };
        group.add(body);
        this.pickables.push(body);

        // Luminous atmosphere rim shell
        const atmo = new THREE.Mesh(
          new THREE.SphereGeometry(world.radius * 1.09, 32, 24),
          new THREE.MeshBasicMaterial({
            color: world.palette.atmosphere,
            transparent: true,
            opacity: 0.2,
            side: THREE.BackSide,
            blending: THREE.AdditiveBlending,
          }),
        );
        group.add(atmo);

        // Planetary rings (Kestrel Ring)
        if (world.hasRings) {
          const ringGeo = new THREE.RingGeometry(world.ringInner, world.ringOuter, 96);
          const pos = ringGeo.attributes.position;
          const uv = ringGeo.attributes.uv;
          const v3 = new THREE.Vector3();
          for (let i = 0; i < pos.count; i++) {
            v3.fromBufferAttribute(pos, i);
            const radial = (v3.length() - world.ringInner) / (world.ringOuter - world.ringInner);
            uv.setXY(i, radial, 0.5);
          }
          const ringMesh = new THREE.Mesh(
            ringGeo,
            new THREE.MeshBasicMaterial({
              map: ringTex,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.92,
              depthWrite: false,
            }),
          );
          ringMesh.rotation.x = Math.PI * 0.41;
          ringMesh.rotation.y = 0.22;
          group.add(ringMesh);
        }
      }

      // Telemetry halo ring (lights up cyan when scanned, gold when targeted)
      const haloRing = new THREE.Mesh(
        new THREE.RingGeometry(world.radius * 1.48, world.radius * 1.56, 64),
        new THREE.MeshBasicMaterial({
          color: world.scanned ? '#52f0e8' : '#f6be5c',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: world.scanned ? 0.55 : 0.22,
        }),
      );
      haloRing.rotation.x = Math.PI / 2;
      group.add(haloRing);

      // Subtle glow sprite for silhouette readability at distance
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: world.palette.atmosphere,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glow.scale.set(world.radius * 3.8, world.radius * 3.8, 1);
      group.add(glow);

      this.scene.add(group);
      this.worldMeshes.set(world.id, { group, haloRing, world });
    });
  }

  _populateDrydockMesh(group) {
    const goldMat = new THREE.MeshStandardMaterial({ color: '#e2ad54', metalness: 0.72, roughness: 0.3 });
    const hullMat = new THREE.MeshStandardMaterial({ color: '#9eb6d1', metalness: 0.55, roughness: 0.35 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: '#52f0e8' });

    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.65, 12, 36), hullMat);
    ring.rotation.x = Math.PI / 2;
    ring.userData = { worldId: 'cinder-relay' };
    group.add(ring);
    this.pickables.push(ring);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.35, 9.2, 12), goldMat);
    spire.userData = { worldId: 'cinder-relay' };
    group.add(spire);
    this.pickables.push(spire);

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), beaconMat);
    beacon.position.y = 5.4;
    group.add(beacon);

    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.35, 0.45), goldMat);
      arm.rotation.y = (i * Math.PI) / 4;
      group.add(arm);
    }
  }

  _populateArkMesh(group) {
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f6be5c',
      metalness: 0.82,
      roughness: 0.22,
      emissive: '#6e450a',
      emissiveIntensity: 0.55,
    });
    const coreMat = new THREE.MeshBasicMaterial({ color: '#52f0e8' });

    const outerGimbal = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.75, 14, 48), goldMat);
    outerGimbal.userData = { worldId: 'perihelion-ark' };
    group.add(outerGimbal);
    this.pickables.push(outerGimbal);

    const midGimbal = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.52, 12, 40), goldMat);
    midGimbal.rotation.x = Math.PI / 2;
    group.add(midGimbal);

    const innerGimbal = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.36, 10, 32), goldMat);
    innerGimbal.rotation.y = Math.PI / 3;
    group.add(innerGimbal);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.3), coreMat);
    core.userData = { worldId: 'perihelion-ark' };
    group.add(core);
    this.pickables.push(core);

    group.userData.gimbals = [outerGimbal, midGimbal, innerGimbal, core];
  }

  _buildAsteroidsAndCaches() {
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: '#7b7068', roughness: 0.9, metalness: 0.12 });
    for (const ast of this.system.asteroids) {
      const m = new THREE.Mesh(rockGeo, rockMat);
      m.position.set(ast.x, ast.y, ast.z);
      m.scale.setScalar(ast.radius);
      this.scene.add(m);
      this.asteroidMeshes.push({ mesh: m, ast });
    }

    const cacheGeo = new THREE.OctahedronGeometry(1.4, 0);
    const cacheMat = new THREE.MeshStandardMaterial({
      color: '#52f0e8',
      emissive: '#1e8a9c',
      emissiveIntensity: 0.9,
      metalness: 0.4,
      roughness: 0.2,
    });
    for (const cache of this.system.fuelCaches) {
      const m = new THREE.Mesh(cacheGeo, cacheMat);
      m.position.set(cache.x, 0.6, cache.z);
      this.scene.add(m);
      this.cacheMeshes.set(cache.id, m);
    }
  }

  _buildShip() {
    // Procedural hero survey frigate: ISV Solstice-9
    const shipRoot = new THREE.Group();

    const hullMat = new THREE.MeshStandardMaterial({ color: '#e6eef8', metalness: 0.52, roughness: 0.28 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#f0b148', metalness: 0.78, roughness: 0.24 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#24344d', metalness: 0.6, roughness: 0.4 });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: '#52f0e8',
      emissive: '#22a8b8',
      emissiveIntensity: 0.85,
      metalness: 0.2,
      roughness: 0.1,
    });

    // Tapered forward fuselage (points along -Z)
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.6, 6), hullMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -3.1;
    shipRoot.add(nose);

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 3.4, 6), hullMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.z = 0.2;
    shipRoot.add(fuselage);

    // Warm golden survey spine & bridge canopy
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.62, 4.4), trimMat);
    spine.position.set(0, 0.85, -0.5);
    shipRoot.add(spine);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.74, 16, 12), canopyMat);
    canopy.scale.set(0.9, 0.55, 1.45);
    canopy.position.set(0, 0.82, -1.65);
    shipRoot.add(canopy);

    // Swept dual gold-foil survey wings with cyan wingtip nav strobes
    const strobeMat = new THREE.MeshBasicMaterial({ color: '#52f0e8' });
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.16, 1.7), hullMat);
      wing.position.set(side * 2.55, 0.02, 0.65);
      wing.rotation.y = side * -0.32;
      shipRoot.add(wing);

      const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.19, 0.98), trimMat);
      solarPanel.position.set(side * 2.8, 0.05, 0.74);
      solarPanel.rotation.y = side * -0.32;
      shipRoot.add(solarPanel);

      const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), strobeMat);
      strobe.position.set(side * 4.5, 0.08, 1.32);
      shipRoot.add(strobe);

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.56, 2.5, 12), darkMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(side * 1.45, -0.15, 1.65);
      shipRoot.add(pod);

      const nozzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.07, 8, 20), trimMat);
      nozzleRing.position.set(side * 1.45, -0.15, 2.88);
      shipRoot.add(nozzleRing);
    }

    // Dorsal tail stabilizer fin & rotating harmonic dish
    const dorsalFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 1.75), trimMat);
    dorsalFin.position.set(0, 1.15, 1.65);
    dorsalFin.rotation.x = -0.35;
    shipRoot.add(dorsalFin);

    const dishGroup = new THREE.Group();
    dishGroup.position.set(0, 1.42, 0.25);
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.34, 16, 1, true), trimMat);
    dish.rotation.x = Math.PI * 0.78;
    dishGroup.add(dish);
    shipRoot.add(dishGroup);
    this.shipDish = dishGroup;

    // Tapered twin ion thruster plumes (base at engine nozzle, sharp glowing tip trailing aft)
    const plumeGeo = new THREE.ConeGeometry(0.42, 4.4, 16, 1, true);
    plumeGeo.rotateX(Math.PI / 2); // tip now points along +Z (aft)
    plumeGeo.translate(0, 0, 2.2);
    const coreGeo = new THREE.ConeGeometry(0.2, 2.6, 12, 1, true);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, 1.3);

    const plumeMat = new THREE.MeshBasicMaterial({
      color: '#52f0e8',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.plumes = [];
    for (const side of [-1, 1]) {
      const plumeGroup = new THREE.Group();
      plumeGroup.position.set(side * 1.45, -0.15, 2.9);
      const outer = new THREE.Mesh(plumeGeo, plumeMat.clone());
      const inner = new THREE.Mesh(coreGeo, coreMat.clone());
      plumeGroup.add(outer);
      plumeGroup.add(inner);
      plumeGroup.userData.outer = outer;
      shipRoot.add(plumeGroup);
      this.plumes.push(plumeGroup);
    }

    // Soft engine beacon glow
    const engineLight = new THREE.PointLight('#52f0e8', 2.4, 24);
    engineLight.position.set(0, 0.4, 3.4);
    shipRoot.add(engineLight);

    this.shipGroup = shipRoot;
    this.scene.add(shipRoot);

    // Glowing 3D flight trail line behind ship
    const maxTrail = 64;
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxTrail * 3), 3));
    const trailMat = new THREE.LineBasicMaterial({
      color: '#52f0e8',
      transparent: true,
      opacity: 0.72,
    });
    this.trailLine = new THREE.Line(trailGeo, trailMat);
    this.trailLine.frustumCulled = false;
    this.scene.add(this.trailLine);
  }

  _buildCourseArc() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(32 * 3), 3));
    const mat = new THREE.LineDashedMaterial({
      color: '#f6be5c',
      dashSize: 2.8,
      gapSize: 1.8,
      transparent: true,
      opacity: 0.82,
    });
    this.courseLine = new THREE.Line(geo, mat);
    this.courseLine.frustumCulled = false;
    this.scene.add(this.courseLine);
  }

  spawnScanWave(x, z, maxRadius) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.0, 96),
      new THREE.MeshBasicMaterial({
        color: '#52f0e8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.3, z);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 16),
      new THREE.MeshBasicMaterial({
        color: '#4ce8e0',
        transparent: true,
        opacity: 0.14,
        wireframe: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    dome.position.set(x, 0, z);

    this.scene.add(ring);
    this.scene.add(dome);
    this.scanPulses.push({ ring, dome, radius: 3, maxRadius, life: 0 });
  }

  seedTrailBehindShip(ship) {
    this.trailPoints = [];
    const fx = -Math.sin(ship.heading);
    const fz = -Math.cos(ship.heading);
    for (let i = 0; i < 42; i++) {
      const dist = i * 1.15;
      const curve = Math.sin(i * 0.12) * 0.85;
      this.trailPoints.push(new THREE.Vector3(ship.x - fx * dist - fz * curve, 0, ship.z - fz * dist + fx * curve));
    }
  }

  pickWorldFromNdc(ndcX, ndcY) {
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hits = raycaster.intersectObjects(this.pickables, false);
    if (hits.length > 0 && hits[0].object.userData.worldId) {
      return hits[0].object.userData.worldId;
    }
    return null;
  }

  update(state, dt, time) {
    // Animate central star & corona
    this.starMesh.rotation.y += dt * 0.14;
    const pulse = 108 + Math.sin(time * 2.4) * 5;
    this.coronaSprite.scale.set(pulse, pulse, 1);

    // Sync world positions and telemetry rings
    for (const [id, entry] of this.worldMeshes.entries()) {
      const w = entry.world;
      entry.group.position.set(w.x, 0, w.z);
      if (w.kind === 'ark' && entry.group.userData.gimbals) {
        const [g0, g1, g2, core] = entry.group.userData.gimbals;
        g0.rotation.y += dt * 0.35;
        g1.rotation.z += dt * 0.5;
        g2.rotation.x += dt * 0.65;
        core.rotation.y -= dt * 0.9;
      } else if (w.kind === 'station') {
        entry.group.rotation.y += dt * 0.25;
      } else {
        entry.group.children[0].rotation.y += dt * 0.16;
      }

      const isTarget = state.targetWorldId === id;
      entry.haloRing.material.color.set(isTarget ? '#f6be5c' : w.scanned ? '#52f0e8' : '#53769c');
      entry.haloRing.material.opacity = isTarget ? 0.86 : w.scanned ? 0.5 : 0.24;
      const scale = isTarget ? 1.04 + Math.sin(time * 5) * 0.05 : 1.0;
      entry.haloRing.scale.setScalar(scale);
    }

    // Rotate asteroids & fuel caches
    for (const item of this.asteroidMeshes) {
      item.mesh.rotation.x += dt * item.ast.rotSpeed;
      item.mesh.rotation.y += dt * item.ast.rotSpeed * 0.7;
    }
    for (const cache of this.system.fuelCaches) {
      const m = this.cacheMeshes.get(cache.id);
      if (!m) continue;
      m.visible = !cache.collected;
      if (!cache.collected) {
        m.rotation.y += dt * 1.4;
        m.position.y = 0.6 + Math.sin(time * 3 + cache.x) * 0.45;
      }
    }

    // Update hero ship transform & ion plumes
    const ship = state.ship;
    this.shipGroup.position.set(ship.x, Math.sin(time * 2.2) * 0.28, ship.z);
    this.shipGroup.rotation.set(0, ship.heading, ship.bank);
    this.shipDish.rotation.y += dt * 1.3;

    const thrustScale = ship.boosting ? 1.85 : ship.thrusting ? 1.25 : 0.45;
    const flicker = 0.92 + Math.sin(time * 38) * 0.12;
    for (const plume of this.plumes) {
      plume.scale.set(1, 1, thrustScale * flicker);
      const outer = plume.userData.outer;
      outer.material.color.set(ship.boosting ? '#ffd978' : '#52f0e8');
      outer.material.opacity = ship.thrusting || ship.boosting ? 0.88 : 0.38;
    }

    // Update 3D flight trail
    const tailOffset = new THREE.Vector3(0, 0, 2.9).applyEuler(this.shipGroup.rotation);
    const tailPos = new THREE.Vector3(ship.x + tailOffset.x, 0, ship.z + tailOffset.z);
    if (this.trailPoints.length === 0 || tailPos.distanceTo(this.trailPoints[0]) > 0.7) {
      this.trailPoints.unshift(tailPos);
      if (this.trailPoints.length > 64) this.trailPoints.pop();
    }
    const posAttr = this.trailLine.geometry.attributes.position;
    for (let i = 0; i < 64; i++) {
      const p = this.trailPoints[Math.min(i, Math.max(0, this.trailPoints.length - 1))] ?? tailPos;
      posAttr.setXYZ(i, p.x, p.y, p.z);
    }
    posAttr.needsUpdate = true;

    // Update plotted route arc toward target world
    const target = getWorldById(this.system, state.targetWorldId);
    const arcAttr = this.courseLine.geometry.attributes.position;
    for (let i = 0; i < 32; i++) {
      const t = i / 31;
      const x = THREE.MathUtils.lerp(ship.x, target.x, t);
      const z = THREE.MathUtils.lerp(ship.z, target.z, t);
      const lift = Math.sin(t * Math.PI) * 6.5;
      arcAttr.setXYZ(i, x, lift, z);
    }
    arcAttr.needsUpdate = true;
    this.courseLine.computeLineDistances();

    // Expand active scan pulses
    for (let i = this.scanPulses.length - 1; i >= 0; i--) {
      const p = this.scanPulses[i];
      p.life += dt;
      p.radius += dt * 44;
      const progress = p.radius / p.maxRadius;
      p.ring.scale.setScalar(Math.max(1, p.radius));
      p.dome.scale.setScalar(p.radius);
      p.ring.material.opacity = Math.max(0, (1 - progress) * 0.95);
      p.dome.material.opacity = Math.max(0, (1 - progress) * 0.18);
      if (progress >= 1) {
        this.scene.remove(p.ring);
        this.scene.remove(p.dome);
        p.ring.geometry.dispose();
        p.dome.geometry.dispose();
        this.scanPulses.splice(i, 1);
      }
    }

    // Smooth camera chase around ship with user orbit yaw/pitch
    const lookTarget = new THREE.Vector3(ship.x, 1.5, ship.z);
    const camX = ship.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDistance;
    const camY = Math.sin(this.camPitch) * this.camDistance + 3.2;
    const camZ = ship.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDistance;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(lookTarget);
  }

  getProjectedLabels(width, height, state) {
    const labels = [];
    const proj = new THREE.Vector3();
    for (const w of this.system.worlds) {
      proj.set(w.x, w.radius + 3.6, w.z);
      proj.project(this.camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * width;
      const sy = (-proj.y * 0.5 + 0.5) * height;
      if (sx < 30 || sx > width - 30 || sy < 86 || sy > height - 45) continue;
      const dist = Math.hypot(w.x - state.ship.x, w.z - state.ship.z);
      labels.push({
        id: w.id,
        name: w.name,
        tier: w.tier,
        dist: (dist / 25).toFixed(1),
        scanned: w.scanned,
        locked: state.targetWorldId === w.id,
        x: sx,
        y: sy,
      });
    }
    return labels;
  }
}
