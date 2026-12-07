// Three.js 3D orbital star system scene: Helios-V star, 12 distinct worlds/sites,
// hero frigate ISV Solstice-9, Corsair pirate drones, Fresnel atmospheres, and harmonic scans.
import * as THREE from '../vendor/three.module.min.js';
import {
  createAsteroidTexture,
  createCloudLayerTexture,
  createGlowTexture,
  createNebulaBackdropTexture,
  createPlanetTexture,
  createRingTexture,
  createStarSurfaceTexture,
} from './textures.js';
import { loadPBRSet, paletteTint } from './pbr.js';
import {
  createAccretionDiskMaterial,
  createAtmosphereRimMaterial,
  createSolarCoronaMaterial,
} from './shaders.js';
import { getWorldById } from './starSystem.js';

export class OrbitalSceneController {
  constructor(system) {
    this.system = system;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.5, 2400);

    this.camYaw = 0.58;
    this.camPitch = 0.5;
    this.camDistance = 40;
    // Camera smoothing: drag/zoom write the TARGETs; the real angles ease
    // toward them and the camera position lerps (no more snap-to-ship).
    this.camYawTarget = this.camYaw;
    this.camPitchTarget = this.camPitch;
    this.camDistanceTarget = this.camDistance;
    this._camPosSmooth = null;

    this.worldMeshes = new Map();
    this.pickables = [];
    this.asteroidMeshes = [];
    this.cacheMeshes = new Map();
    this.droneMeshes = new Map();
    this.scanPulses = [];
    this.trailPoints = [];
    this.animatedShaders = [];

    this._buildBackdrop();
    this._buildLightingAndStar();
    this._buildWorlds();
    this._buildAsteroidsAndCaches();
    this._buildCorsairDrones();
    this._buildShip();
    this._buildCourseArc();
  }

  _buildBackdrop() {
    const skyGeo = new THREE.SphereGeometry(1200, 36, 24);
    const skyMat = new THREE.MeshBasicMaterial({
      map: createNebulaBackdropTexture(29),
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    const count = 2400;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 480 + Math.random() * 580;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = Math.random();
      if (tint < 0.25) {
        colors[i * 3] = 1.0; colors[i * 3 + 1] = 0.84; colors[i * 3 + 2] = 0.58;
      } else if (tint < 0.55) {
        colors[i * 3] = 0.64; colors[i * 3 + 1] = 0.92; colors[i * 3 + 2] = 1.0;
      } else if (tint < 0.72) {
        colors[i * 3] = 0.88; colors[i * 3 + 1] = 0.74; colors[i * 3 + 2] = 1.0;
      } else {
        colors[i * 3] = 0.96; colors[i * 3 + 1] = 0.98; colors[i * 3 + 2] = 1.0;
      }
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({ size: 2.3, vertexColors: true, transparent: true, opacity: 0.92 });
    this.scene.add(new THREE.Points(starGeo, starMat));
  }

  _buildLightingAndStar() {
    this.scene.add(new THREE.AmbientLight('#5372a3', 0.86));
    this.scene.add(new THREE.HemisphereLight('#94d2ff', '#2c1e16', 0.62));

    const sunLight = new THREE.PointLight('#ffd28e', 5.2, 1100, 0.2);
    sunLight.position.set(0, 10, 0);
    this.scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#62ccff', 0.8);
    rimLight.position.set(-200, 150, -180);
    this.scene.add(rimLight);

    const starGroup = new THREE.Group();
    const starMat = new THREE.MeshBasicMaterial({ map: createStarSurfaceTexture(77) });
    this.starMesh = new THREE.Mesh(new THREE.SphereGeometry(22, 42, 32), starMat);
    starGroup.add(this.starMesh);

    // Animated GLSL coronal flare billboard + soft additive halo
    const coronaShader = createSolarCoronaMaterial();
    this.animatedShaders.push(coronaShader);
    this.coronaPlane = new THREE.Mesh(new THREE.PlaneGeometry(98, 98), coronaShader);
    starGroup.add(this.coronaPlane);

    const coronaSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(255,252,216,1)', 'rgba(255,172,62,0.75)', 'rgba(255,88,24,0.06)'),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    coronaSprite.scale.set(118, 118, 1);
    starGroup.add(coronaSprite);
    this.coronaSprite = coronaSprite;

    // Solar prominence magnetic loops
    const loopMat = new THREE.MeshBasicMaterial({
      color: '#ff9638',
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
    });
    for (let i = 0; i < 3; i++) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(9 + i * 2.5, 0.45, 8, 32, Math.PI), loopMat);
      arc.position.set(Math.cos(i * 2.1) * 19, 0, Math.sin(i * 2.1) * 19);
      arc.rotation.y = i * 2.1 + Math.PI / 2;
      starGroup.add(arc);
    }

    // Inner corona solar heat danger boundary ring
    const dangerRing = new THREE.Mesh(
      new THREE.RingGeometry(43.5, 44.5, 96),
      new THREE.MeshBasicMaterial({ color: '#ff7034', side: THREE.DoubleSide, transparent: true, opacity: 0.42 }),
    );
    dangerRing.rotation.x = Math.PI / 2;
    starGroup.add(dangerRing);

    this.scene.add(starGroup);
  }

  _buildWorlds() {
    const ringTex = createRingTexture();
    const cloudTex = createCloudLayerTexture(55);
    const glowTex = createGlowTexture('rgba(255,255,255,0.68)', 'rgba(110,225,255,0.22)', 'rgba(0,0,0,0)');

    this.system.worlds.forEach((world, idx) => {
      const orbitColor =
        world.kind === 'ark'
          ? '#f6be5c'
          : world.kind === 'rift'
            ? '#c96bff'
            : world.kind === 'crucible'
              ? '#ff7038'
              : '#4a7ba8';
      const orbitLineGeo = new THREE.RingGeometry(world.orbitRadius - 0.24, world.orbitRadius + 0.24, 144);
      const orbitLineMat = new THREE.MeshBasicMaterial({
        color: orbitColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: world.kind === 'ark' || world.kind === 'rift' ? 0.36 : 0.2,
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
      } else if (world.kind === 'wreck') {
        this._populateWreckMesh(group);
      } else if (world.kind === 'rift') {
        this._populateRiftMesh(group);
      } else {
        // Rocky worlds wear vendored aitextured PBR (map + normal + roughness);
        // gas / ocean / biolum / crystal keep the procedural painter.
        const pbrSlug =
          world.kind === 'desert'
            ? 'ancient-sandstone-seamless-texture'
            : world.kind === 'cryo'
              ? 'bumpy-ice-texture-free-pbr'
              : world.kind === 'volcanic' || world.kind === 'crucible'
                ? 'detailed-basalt-texture-seamless'
                : null;
        const tex = createPlanetTexture(world.kind, world.palette, 100 + idx * 19);
        const pbr = pbrSlug ? loadPBRSet(pbrSlug, 2, 1) : null;
        const isHot = world.kind === 'volcanic' || world.kind === 'crucible';
        const bodyMatParams = {
          map: pbr ? pbr.map : tex,
          roughness: world.kind === 'ocean' ? 0.28 : world.kind === 'crystal' ? 0.24 : 0.68,
          metalness: world.kind === 'crystal' ? 0.38 : world.kind === 'crucible' ? 0.28 : 0.1,
          emissive: isHot
            ? new THREE.Color('#661c08')
            : world.kind === 'biolum'
              ? new THREE.Color('#0c4a3c')
              : new THREE.Color('#091322'),
          emissiveIntensity: isHot ? 0.85 : world.kind === 'biolum' ? 0.55 : 0.24,
        };
        if (pbr) {
          bodyMatParams.normalMap = pbr.normalMap;
          bodyMatParams.normalScale = new THREE.Vector2(0.7, 0.7);
          bodyMatParams.roughnessMap = pbr.roughnessMap;
          bodyMatParams.color = paletteTint(world.palette.primary, 0.5);
        }
        const body = new THREE.Mesh(
          new THREE.SphereGeometry(world.radius, 44, 32),
          new THREE.MeshStandardMaterial(bodyMatParams),
        );
        body.userData = { worldId: world.id };
        group.add(body);
        this.pickables.push(body);

        // Rotating cloud deck for ocean / biolum / gas worlds
        if (world.kind === 'ocean' || world.kind === 'biolum' || world.kind === 'gas') {
          const clouds = new THREE.Mesh(
            new THREE.SphereGeometry(world.radius * 1.028, 36, 24),
            new THREE.MeshStandardMaterial({
              map: cloudTex,
              transparent: true,
              opacity: world.kind === 'gas' ? 0.34 : 0.56,
              depthWrite: false,
            }),
          );
          group.add(clouds);
          group.userData.clouds = clouds;
        }

        // Custom GLSL Fresnel Atmospheric Rim Glow
        const atmo = new THREE.Mesh(
          new THREE.SphereGeometry(world.radius * 1.095, 36, 24),
          createAtmosphereRimMaterial(world.palette.atmosphere, world.kind === 'biolum' || isHot ? 1.45 : 1.2),
        );
        group.add(atmo);

        // Solis Crucible orbital thermal collector ring
        if (world.kind === 'crucible') {
          const collector = new THREE.Mesh(
            new THREE.TorusGeometry(world.radius * 1.42, 0.24, 10, 48),
            new THREE.MeshStandardMaterial({
              color: '#f6be5c',
              metalness: 0.85,
              roughness: 0.2,
              emissive: '#ff6a26',
              emissiveIntensity: 0.65,
            }),
          );
          collector.rotation.x = Math.PI * 0.46;
          group.add(collector);
        }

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
              opacity: 0.94,
              depthWrite: false,
            }),
          );
          ringMesh.rotation.x = Math.PI * 0.41;
          ringMesh.rotation.y = 0.22;
          group.add(ringMesh);
        }
      }

      // Telemetry orbital halo ring
      const haloRing = new THREE.Mesh(
        new THREE.RingGeometry(world.radius * 1.48, world.radius * 1.57, 64),
        new THREE.MeshBasicMaterial({
          color: world.scanned ? '#52f0e8' : '#f6be5c',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: world.scanned ? 0.58 : 0.24,
        }),
      );
      haloRing.rotation.x = Math.PI / 2;
      group.add(haloRing);

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: world.palette.atmosphere,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glow.scale.set(world.radius * 4.0, world.radius * 4.0, 1);
      group.add(glow);

      this.scene.add(group);
      this.worldMeshes.set(world.id, { group, haloRing, world });
    });
  }

  _populateDrydockMesh(group) {
    const goldMat = new THREE.MeshStandardMaterial({ color: '#e6b256', metalness: 0.78, roughness: 0.25 });
    const dockPBR = loadPBRSet('aged-aluminum-texture-seamless', 1, 1);
    const hullMat = new THREE.MeshStandardMaterial({ color: '#a8c2de', metalness: 0.58, roughness: 0.32, map: dockPBR.map, normalMap: dockPBR.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: dockPBR.roughnessMap });
    const beaconMat = new THREE.MeshBasicMaterial({ color: '#52f0e8' });

    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.62, 14, 42), hullMat);
    ring.rotation.x = Math.PI / 2;
    ring.userData = { worldId: 'cinder-relay' };
    group.add(ring);
    this.pickables.push(ring);

    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.24, 10, 32), goldMat);
    innerRing.rotation.x = Math.PI / 2;
    group.add(innerRing);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.4, 9.8, 12), goldMat);
    spire.userData = { worldId: 'cinder-relay' };
    group.add(spire);
    this.pickables.push(spire);

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(1.15), beaconMat);
    beacon.position.y = 5.6;
    group.add(beacon);

    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.36, 0.48), goldMat);
      arm.rotation.y = (i * Math.PI) / 4;
      group.add(arm);

      const bayLight = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), beaconMat);
      const ang = (i * Math.PI) / 2;
      bayLight.position.set(Math.cos(ang) * 4.6, 0.5, Math.sin(ang) * 4.6);
      group.add(bayLight);
    }
  }

  _populateWreckMesh(group) {
    // Drifter's Grave: Fractured derelict colony ring-ship with amber SOS strobes
    const rustMat = new THREE.MeshStandardMaterial({ color: '#8d644c', metalness: 0.62, roughness: 0.55 });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#39475c', metalness: 0.7, roughness: 0.45 });
    const sosMat = new THREE.MeshBasicMaterial({ color: '#ff8e3c' });

    const brokenArc1 = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.82, 10, 28, Math.PI * 1.25), rustMat);
    brokenArc1.rotation.x = Math.PI * 0.44;
    brokenArc1.rotation.z = 0.3;
    brokenArc1.userData = { worldId: 'drifters-grave' };
    group.add(brokenArc1);
    this.pickables.push(brokenArc1);

    const brokenArc2 = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.65, 10, 18, Math.PI * 0.42), frameMat);
    brokenArc2.rotation.x = Math.PI * 0.48;
    brokenArc2.rotation.z = 4.2;
    brokenArc2.position.set(1.2, 0.8, -0.9);
    group.add(brokenArc2);

    const coreHull = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.9, 9.6, 8), frameMat);
    coreHull.rotation.z = 0.55;
    coreHull.userData = { worldId: 'drifters-grave' };
    group.add(coreHull);
    this.pickables.push(coreHull);

    // Blinking SOS distress beacon pods
    const strobes = [];
    for (const yOff of [-4.2, 4.4]) {
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 10), sosMat.clone());
      pod.position.set(yOff * -0.45, yOff * 0.82, 0.4);
      group.add(pod);
      strobes.push(pod);
    }
    group.userData.strobes = strobes;
  }

  _populateRiftMesh(group) {
    // Null Choir Rift: Event-horizon sphere + relativistic GLSL accretion disk + polar jets
    const horizon = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 32, 24),
      new THREE.MeshBasicMaterial({ color: '#04020a' }),
    );
    horizon.userData = { worldId: 'null-choir-rift' };
    group.add(horizon);
    this.pickables.push(horizon);

    const photonRim = new THREE.Mesh(
      new THREE.SphereGeometry(4.55, 32, 24),
      createAtmosphereRimMaterial('#ff88dc', 1.85),
    );
    group.add(photonRim);

    const diskMat = createAccretionDiskMaterial();
    this.animatedShaders.push(diskMat);
    const disk = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), diskMat);
    disk.rotation.x = Math.PI * 0.38;
    disk.rotation.y = 0.25;
    group.add(disk);

    const jetMat = new THREE.MeshBasicMaterial({
      color: '#c97cff',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.8, 24, 14, 1, true), jetMat);
    jet.rotation.z = 0.22;
    group.add(jet);
    group.userData.riftDisk = disk;
  }

  _populateArkMesh(group) {
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f6be5c',
      metalness: 0.86,
      roughness: 0.18,
      emissive: '#784a0a',
      emissiveIntensity: 0.62,
    });
    const coreMat = new THREE.MeshBasicMaterial({ color: '#52f0e8' });

    const outerGimbal = new THREE.Mesh(new THREE.TorusGeometry(10.2, 0.78, 14, 52), goldMat);
    outerGimbal.userData = { worldId: 'perihelion-ark' };
    group.add(outerGimbal);
    this.pickables.push(outerGimbal);

    const midGimbal = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.54, 12, 42), goldMat);
    midGimbal.rotation.x = Math.PI / 2;
    group.add(midGimbal);

    const innerGimbal = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.38, 10, 34), goldMat);
    innerGimbal.rotation.y = Math.PI / 3;
    group.add(innerGimbal);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.5), coreMat);
    core.userData = { worldId: 'perihelion-ark' };
    group.add(core);
    this.pickables.push(core);

    const coreShell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.3, 1),
      new THREE.MeshBasicMaterial({ color: '#52f0e8', wireframe: true, transparent: true, opacity: 0.45 }),
    );
    group.add(coreShell);

    group.userData.gimbals = [outerGimbal, midGimbal, innerGimbal, core, coreShell];
  }

  _buildAsteroidsAndCaches() {
    const rockGeo = new THREE.DodecahedronGeometry(1, 1);
    const rockPBR = loadPBRSet('asteroid-or-planetary-rock-ground-texture-free-pbr', 1, 1);
    const plainMat = new THREE.MeshStandardMaterial({
      map: rockPBR.map,
      normalMap: rockPBR.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: rockPBR.roughnessMap,
      roughness: 0.88,
      metalness: 0.14,
      flatShading: true,
    });
    const oreMat = new THREE.MeshStandardMaterial({
      map: rockPBR.map,
      normalMap: rockPBR.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: rockPBR.roughnessMap,
      emissive: '#144d59',
      emissiveIntensity: 0.55,
      roughness: 0.72,
      metalness: 0.3,
      flatShading: true,
    });
    for (const ast of this.system.asteroids) {
      const m = new THREE.Mesh(rockGeo, ast.hasOre ? oreMat : plainMat);
      m.position.set(ast.x, ast.y, ast.z);
      m.scale.set(ast.radius * 1.15, ast.radius * 0.82, ast.radius);
      this.scene.add(m);
      this.asteroidMeshes.push({ mesh: m, ast });
    }

    // Detailed fuel relay canister buoys
    const tankGeo = new THREE.CylinderGeometry(0.68, 0.68, 2.2, 10);
    const ringGeo = new THREE.TorusGeometry(1.35, 0.1, 8, 24);
    const tankMat = new THREE.MeshStandardMaterial({
      color: '#52f0e8',
      emissive: '#1a95ab',
      emissiveIntensity: 0.9,
      metalness: 0.5,
      roughness: 0.2,
    });
    const ringMat = new THREE.MeshBasicMaterial({ color: '#f6be5c' });
    for (const cache of this.system.fuelCaches) {
      const pod = new THREE.Group();
      pod.add(new THREE.Mesh(tankGeo, tankMat));
      const r = new THREE.Mesh(ringGeo, ringMat);
      r.rotation.x = Math.PI / 2;
      pod.add(r);
      pod.position.set(cache.x, 0.6, cache.z);
      this.scene.add(pod);
      this.cacheMeshes.set(cache.id, pod);
    }
  }

  _buildCorsairDrones() {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#2c1824',
      metalness: 0.75,
      roughness: 0.28,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: '#ff3b5c',
      emissive: '#ff1f47',
      emissiveIntensity: 1.1,
    });
    const coneMat = new THREE.MeshBasicMaterial({
      color: '#ff3b5c',
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (const drone of this.system.drones) {
      const root = new THREE.Group();
      const fuselage = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.8, 4), bodyMat);
      fuselage.rotation.x = -Math.PI / 2;
      root.add(fuselage);

      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 1.2), bodyMat);
        wing.position.set(side * 1.4, 0, 0.7);
        wing.rotation.y = side * 0.45;
        root.add(wing);

        const trim = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.2), accentMat);
        trim.position.set(side * 1.4, 0.04, 1.15);
        trim.rotation.y = side * 0.45;
        root.add(trim);
      }

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), accentMat);
      eye.position.set(0, 0.25, -1.3);
      root.add(eye);

      // Sweeping hostile red scanner cone
      const cone = new THREE.Mesh(new THREE.ConeGeometry(3.2, 10, 14, 1, true), coneMat.clone());
      cone.rotation.x = Math.PI / 2;
      cone.position.set(0, 0, -6.5);
      root.add(cone);

      // EMP Stun ring (visible only when jammed)
      const stunRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.12, 8, 24),
        new THREE.MeshBasicMaterial({ color: '#52f0e8', transparent: true, opacity: 0.85 }),
      );
      stunRing.rotation.x = Math.PI / 2;
      stunRing.visible = false;
      root.add(stunRing);

      root.position.set(drone.x, 1.2, drone.z);
      this.scene.add(root);
      this.droneMeshes.set(drone.id, { root, cone, stunRing, drone });
    }
  }

  _buildShip() {
    // Detailed Hero Survey Frigate: ISV Solstice-9
    const shipRoot = new THREE.Group();

    const shipPBR = loadPBRSet('aged-aluminum-texture-seamless', 1, 1);
    const hullMat = new THREE.MeshStandardMaterial({ color: '#eaf2fc', metalness: 0.56, roughness: 0.24, map: shipPBR.map, normalMap: shipPBR.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: shipPBR.roughnessMap });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#f3b64c', metalness: 0.82, roughness: 0.2 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#1e2f48', metalness: 0.68, roughness: 0.35 });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: '#52f0e8',
      emissive: '#1ab8cc',
      emissiveIntensity: 1.05,
      metalness: 0.25,
      roughness: 0.08,
    });

    // Forward aerospace prow + twin telemetry needles
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.18, 4.0, 8), hullMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -3.4;
    shipRoot.add(nose);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.32, 0.45, 8), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = -1.35;
    shipRoot.add(collar);

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.52, 3.6, 8), hullMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.z = 0.45;
    shipRoot.add(fuselage);

    for (const side of [-1, 1]) {
      const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.8, 6), trimMat);
      probe.rotation.x = Math.PI / 2;
      probe.position.set(side * 0.42, -0.1, -4.6);
      shipRoot.add(probe);
    }

    // Golden survey spine & glowing glass bridge canopy
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.65, 4.8), trimMat);
    spine.position.set(0, 0.88, -0.35);
    shipRoot.add(spine);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.78, 18, 14), canopyMat);
    canopy.scale.set(0.92, 0.56, 1.55);
    canopy.position.set(0, 0.86, -1.75);
    shipRoot.add(canopy);

    // Swept delta survey wings + recessed solar arrays + outboard ion nacelles
    const strobeMat = new THREE.MeshBasicMaterial({ color: '#52f0e8' });
    const goldGlow = new THREE.MeshBasicMaterial({ color: '#ffd978' });
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.16, 1.85), hullMat);
      wing.position.set(side * 2.75, 0.02, 0.72);
      wing.rotation.y = side * -0.34;
      shipRoot.add(wing);

      const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.21, 1.04), trimMat);
      solarPanel.position.set(side * 2.95, 0.05, 0.8);
      solarPanel.rotation.y = side * -0.34;
      shipRoot.add(solarPanel);

      const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 1.3), darkMat);
      winglet.position.set(side * 4.78, 0.32, 1.38);
      winglet.rotation.z = side * -0.25;
      shipRoot.add(winglet);

      const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), strobeMat);
      strobe.position.set(side * 4.85, 0.76, 1.48);
      shipRoot.add(strobe);

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.62, 2.8, 12), darkMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(side * 1.52, -0.14, 1.72);
      shipRoot.add(pod);

      const intakeRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.07, 8, 20), trimMat);
      intakeRing.position.set(side * 1.52, -0.14, 0.38);
      shipRoot.add(intakeRing);

      const nozzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.09, 8, 20), goldGlow);
      nozzleRing.position.set(side * 1.52, -0.14, 3.08);
      shipRoot.add(nozzleRing);
    }

    // Twin canted dorsal stabilizer fins + rotating harmonic dish
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 1.8), trimMat);
      fin.position.set(side * 0.55, 1.15, 1.85);
      fin.rotation.x = -0.35;
      fin.rotation.z = side * -0.28;
      shipRoot.add(fin);
    }

    const dishGroup = new THREE.Group();
    dishGroup.position.set(0, 1.52, 0.15);
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.36, 18, 1, true), trimMat);
    dish.rotation.x = Math.PI * 0.78;
    dishGroup.add(dish);
    const dishCore = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), strobeMat);
    dishCore.position.y = 0.15;
    dishGroup.add(dishCore);
    shipRoot.add(dishGroup);
    this.shipDish = dishGroup;

    // Layered glowing plasma ion plumes (translucent cyan/gold plasma sheath + hot core)
    const plumeGeo = new THREE.ConeGeometry(0.5, 4.8, 18, 1, true);
    plumeGeo.rotateX(Math.PI / 2);
    plumeGeo.translate(0, 0, 2.4);
    const coreGeo = new THREE.ConeGeometry(0.24, 2.8, 12, 1, true);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, 1.4);

    const nozzleGlowTex = createGlowTexture('rgba(255,255,255,0.95)', 'rgba(82,240,232,0.75)', 'rgba(82,240,232,0)');
    this.plumes = [];
    for (const side of [-1, 1]) {
      const plumeGroup = new THREE.Group();
      plumeGroup.position.set(side * 1.52, -0.14, 3.1);
      const outer = new THREE.Mesh(
        plumeGeo,
        new THREE.MeshBasicMaterial({
          color: '#52f0e8',
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const inner = new THREE.Mesh(
        coreGeo,
        new THREE.MeshBasicMaterial({
          color: '#e6ffff',
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const flare = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: nozzleGlowTex,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity: 0.85,
        }),
      );
      flare.scale.set(2.4, 2.4, 1);
      plumeGroup.add(outer);
      plumeGroup.add(inner);
      plumeGroup.add(flare);
      plumeGroup.userData = { outer, inner, flare };
      shipRoot.add(plumeGroup);
      this.plumes.push(plumeGroup);
    }

    const engineLight = new THREE.PointLight('#52f0e8', 2.8, 28);
    engineLight.position.set(0, 0.4, 3.8);
    shipRoot.add(engineLight);

    this.shipGroup = shipRoot;
    this.scene.add(shipRoot);

    // Dual glowing flight trail ribbon (left & right wingtip contrails)
    const maxTrail = 64;
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxTrail * 3), 3));
    const trailMat = new THREE.LineBasicMaterial({
      color: '#52f0e8',
      transparent: true,
      opacity: 0.78,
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
      dashSize: 3.0,
      gapSize: 1.8,
      transparent: true,
      opacity: 0.88,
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
        opacity: 0.16,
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
    for (let i = 0; i < 46; i++) {
      const dist = i * 1.15;
      const curve = Math.sin(i * 0.12) * 0.9;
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
    for (const mat of this.animatedShaders) {
      mat.uniforms.uTime.value = time;
    }

    this.starMesh.rotation.y += dt * 0.14;
    this.coronaPlane.lookAt(this.camera.position);
    const pulse = 114 + Math.sin(time * 2.4) * 6;
    this.coronaSprite.scale.set(pulse, pulse, 1);

    for (const [id, entry] of this.worldMeshes.entries()) {
      const w = entry.world;
      entry.group.position.set(w.x, 0, w.z);
      if (w.kind === 'ark' && entry.group.userData.gimbals) {
        const [g0, g1, g2, core, shell] = entry.group.userData.gimbals;
        g0.rotation.y += dt * 0.35;
        g1.rotation.z += dt * 0.52;
        g2.rotation.x += dt * 0.68;
        core.rotation.y -= dt * 0.9;
        shell.rotation.x += dt * 0.45;
      } else if (w.kind === 'station' || w.kind === 'wreck') {
        entry.group.rotation.y += dt * 0.22;
        if (entry.group.userData.strobes) {
          const blink = Math.sin(time * 7) > 0 ? 1 : 0.25;
          for (const st of entry.group.userData.strobes) {
            st.scale.setScalar(0.85 + blink * 0.35);
          }
        }
      } else if (w.kind === 'rift') {
        entry.group.userData.riftDisk.rotation.z += dt * 0.35;
      } else {
        entry.group.children[0].rotation.y += dt * 0.16;
        if (entry.group.userData.clouds) {
          entry.group.userData.clouds.rotation.y += dt * 0.24;
        }
      }

      const isTarget = state.targetWorldId === id;
      entry.haloRing.material.color.set(isTarget ? '#f6be5c' : w.scanned ? '#52f0e8' : '#53769c');
      entry.haloRing.material.opacity = isTarget ? 0.9 : w.scanned ? 0.54 : 0.24;
      const scale = isTarget ? 1.04 + Math.sin(time * 5) * 0.05 : 1.0;
      entry.haloRing.scale.setScalar(scale);
    }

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

    // Update 3D Corsair Pirate Drones
    for (const entry of this.droneMeshes.values()) {
      const d = entry.drone;
      entry.root.position.set(d.x, 1.4 + Math.sin(time * 3.2 + d.orbitRadius) * 0.45, d.z);
      entry.root.rotation.y = d.heading;
      const stunned = d.stunTimer > 0;
      entry.cone.visible = !stunned;
      entry.stunRing.visible = stunned;
      if (stunned) {
        entry.stunRing.rotation.z += dt * 4.5;
      } else {
        entry.cone.material.opacity = d.alerting ? 0.34 : 0.16;
      }
    }

    // Update hero ship transform & plumes
    const ship = state.ship;
    this.shipGroup.position.set(ship.x, Math.sin(time * 2.2) * 0.26, ship.z);
    this.shipGroup.rotation.set(0, ship.heading, ship.bank);
    this.shipDish.rotation.y += dt * 1.4;

    // Plume spools with the eased thrust level (same endpoints as before:
    // idle 0.42 / thrust 1.18 / boost 1.70, opacity 0.34 / 0.74, flare 1.3 / 2.2 / 3.0).
    const tl = ship.thrustLevel ?? (ship.thrusting ? 1 : 0);
    const thrustScale = 0.42 + tl * (ship.boosting ? 1.28 : 0.76);
    const flicker = 0.92 + Math.sin(time * 38) * 0.12;
    for (const plume of this.plumes) {
      plume.scale.set(1, 1, thrustScale * flicker);
      const { outer, flare } = plume.userData;
      outer.material.color.set(ship.boosting ? '#ffcf66' : '#52f0e8');
      outer.material.opacity = 0.34 + tl * 0.4;
      flare.scale.setScalar(1.3 + tl * (ship.boosting ? 1.7 : 0.9));
    }

    // Flight trail
    const tailOffset = new THREE.Vector3(0, 0, 3.1).applyEuler(this.shipGroup.rotation);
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

    // Route arc to locked target world
    const target = getWorldById(this.system, state.targetWorldId);
    const arcAttr = this.courseLine.geometry.attributes.position;
    for (let i = 0; i < 32; i++) {
      const t = i / 31;
      const x = THREE.MathUtils.lerp(ship.x, target.x, t);
      const z = THREE.MathUtils.lerp(ship.z, target.z, t);
      const lift = Math.sin(t * Math.PI) * 7.2;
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
      p.dome.material.opacity = Math.max(0, (1 - progress) * 0.2);
      if (progress >= 1) {
        this.scene.remove(p.ring);
        this.scene.remove(p.dome);
        p.ring.geometry.dispose();
        p.dome.geometry.dispose();
        this.scanPulses.splice(i, 1);
      }
    }

    // Ease the real camera angles toward their targets (frame-rate independent).
    const yawK = 1 - Math.exp(-dt / 0.09);
    const distK = 1 - Math.exp(-dt / 0.12);
    this.camYaw += (this.camYawTarget - this.camYaw) * yawK;
    this.camPitch += (this.camPitchTarget - this.camPitch) * yawK;
    this.camDistance += (this.camDistanceTarget - this.camDistance) * distK;

    const lookTarget = new THREE.Vector3(ship.x, 1.5, ship.z);
    const camX = ship.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDistance;
    const camY = Math.sin(this.camPitch) * this.camDistance + 3.2;
    const camZ = ship.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDistance;
    // Follow-lerp: the camera glides to its slot instead of snapping to the ship.
    if (!this._camPosSmooth) this._camPosSmooth = new THREE.Vector3(camX, camY, camZ);
    this._camPosSmooth.lerp(new THREE.Vector3(camX, camY, camZ), 1 - Math.exp(-dt / 0.1));
    this.camera.position.copy(this._camPosSmooth);
    this.camera.lookAt(lookTarget);
  }

  getProjectedLabels(width, height, state) {
    const labels = [];
    const proj = new THREE.Vector3();
    for (const w of this.system.worlds) {
      proj.set(w.x, w.radius + 3.8, w.z);
      proj.project(this.camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * width;
      const sy = (-proj.y * 0.5 + 0.5) * height;
      if (sx < 274 || sx > width - 314 || sy < 98 || sy > height - 104) continue;
      if (state.activeDilemma && sx > width * 0.5 - 245 && sx < width * 0.5 + 245 && sy < 345) continue;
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
