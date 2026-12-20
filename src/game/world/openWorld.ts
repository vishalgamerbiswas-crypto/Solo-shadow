import * as THREE from 'three';
import { ProceduralTextureSet } from '../textures';

export interface OpenWorldHandle {
  group: THREE.Group;
  sanctuaryRune: THREE.Mesh;
  returnPortalRing: THREE.Mesh;
  returnPortalPosition: THREE.Vector3;
  campLights: THREE.PointLight[];
  flames: { outer: THREE.Mesh; inner: THREE.Mesh; phase: number; light: THREE.PointLight | null }[];
  crystals: { mesh: THREE.Mesh; baseY: number; phase: number }[];
  groundHeightAt: (x: number, z: number) => number;
  clampToWalkable: (x: number, z: number, radius?: number) => { x: number; z: number };
  getZoneLabel: (x: number, z: number) => string;
  updateVisuals: (elapsed: number) => void;
  setQuality: (q: 'low' | 'medium' | 'high') => void;
  radiusLimit: number;
}

const WORLD_RADIUS = 72;

// Smooth open-world heightfield with a flat central Sanctuary Plaza & gently rolling hills
export function openWorldHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist <= 11.5) return 0;

  // Smooth fade-in from plaza edge
  const plazaBlend = THREE.MathUtils.smoothstep(dist, 11.5, 22.0);
  // Subtle road flattening along +X, -X, +Z, -Z axes
  const minAxis = Math.min(Math.abs(x), Math.abs(z));
  const roadBlend = THREE.MathUtils.smoothstep(minAxis, 2.8, 7.5);

  const hills =
    Math.sin(x * 0.055) * Math.cos(z * 0.055) * 1.9 +
    Math.sin(x * 0.11 + 1.2) * Math.sin(z * 0.095 - 0.5) * 0.75 +
    Math.cos((x + z) * 0.04) * 0.9;

  return Math.max(-0.35, hills * plazaBlend * (0.28 + 0.72 * roadBlend));
}

export function getOpenWorldZoneLabel(x: number, z: number): string {
  const dist = Math.hypot(x, z);
  if (dist < 13) return 'Sanctuary Plaza';
  if (dist > 50) return 'Blighted Outskirts';
  if (x < -10 && z < -10) return 'Whispering Woods';
  if (x > 10 && z < -10) return 'Crystal Rift Fields';
  if (x < -10 && z > 10) return 'Shattered Ruins';
  if (x > 10 && z > 10) return 'Obsidian Wastes';
  return 'Ashen Valley';
}

const OBSTACLES: { x: number; z: number; r: number }[] = [];

export function buildOpenWorld(textures: ProceduralTextureSet): OpenWorldHandle {
  const group = new THREE.Group();
  group.name = 'AshenValleyOpenWorld';
  OBSTACLES.length = 0;

  const campLights: THREE.PointLight[] = [];
  const flames: OpenWorldHandle['flames'] = [];
  const crystals: OpenWorldHandle['crystals'] = [];

  // ── Twilight Open World Sky Dome ─────────────────────────────────────────
  const skyGeo = new THREE.SphereGeometry(210, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color('#07121e') },
      midColor: { value: new THREE.Color('#13243b') },
      horizonColor: { value: new THREE.Color('#273255') },
      moonDir: { value: new THREE.Vector3(0.45, 0.36, -0.82).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 moonDir;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.32, h));
        col = mix(col, topColor, smoothstep(0.28, 0.85, h));
        float sunDot = max(dot(normalize(vWorldDir), moonDir), 0.0);
        col += vec3(0.32, 0.56, 0.82) * pow(sunDot, 18.0) * 0.42;
        col += vec3(0.92, 0.96, 1.0) * smoothstep(0.996, 0.9985, sunDot) * 0.95;
        float lower = smoothstep(0.0, -0.2, vWorldDir.y);
        col = mix(col, vec3(0.06, 0.09, 0.14), lower);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  group.add(new THREE.Mesh(skyGeo, skyMat));

  // ── Shared Open World PBR Materials ──────────────────────────────────────
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x26332f,
    map: textures.flagstoneAlbedo,
    bumpMap: textures.flagstoneBump,
    bumpScale: 0.05,
    roughness: 0.92,
    metalness: 0.04,
    vertexColors: true,
  });

  const roadStoneMat = new THREE.MeshStandardMaterial({
    color: 0x5c6270,
    map: textures.flagstoneAlbedo,
    bumpMap: textures.flagstoneBump,
    bumpScale: 0.08,
    roughness: 0.84,
    metalness: 0.08,
  });

  const ruinStoneMat = new THREE.MeshStandardMaterial({
    color: 0x454a5c,
    map: textures.masonryAlbedo,
    bumpMap: textures.masonryBump,
    bumpScale: 0.12,
    roughness: 0.82,
    metalness: 0.12,
  });

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x3a3f4a,
    roughness: 0.88,
    metalness: 0.08,
    flatShading: true,
  });

  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x2d211c,
    roughness: 0.94,
    metalness: 0.02,
  });

  const pineMatDark = new THREE.MeshStandardMaterial({
    color: 0x1a3836,
    roughness: 0.86,
    metalness: 0.04,
    flatShading: true,
  });

  const pineMatLight = new THREE.MeshStandardMaterial({
    color: 0x244f46,
    roughness: 0.82,
    metalness: 0.05,
    flatShading: true,
  });

  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
    roughness: 0.18,
    metalness: 0.35,
  });

  const violetCrystalMat = new THREE.MeshStandardMaterial({
    color: 0xd8b4fe,
    emissive: 0x9333ea,
    emissiveIntensity: 1.6,
    roughness: 0.18,
    metalness: 0.35,
  });

  const outerFlameMat = new THREE.MeshBasicMaterial({ color: 0xff8a1e });
  const innerFlameMat = new THREE.MeshBasicMaterial({ color: 0xffe48a });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af64,
    roughness: 0.28,
    metalness: 0.9,
  });

  // ── Sculpted Continuous Valley Terrain Mesh with Vertex Biomes ───────────
  const terrainSize = 180;
  const segs = 72;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const uvAttr = terrainGeo.attributes.uv;
  const colors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color('#344c3f');
  const cDarkGrass = new THREE.Color('#213030');
  const cDirt = new THREE.Color('#4a423b');
  const cRift = new THREE.Color('#342a4d');
  const cAsh = new THREE.Color('#3b363c');
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = openWorldHeightAt(x, z);
    posAttr.setY(i, h);
    uvAttr.setXY(i, x / 14, z / 14);

    const dist = Math.hypot(x, z);
    cTmp.copy(cGrass);
    // Blend darker moss on slopes/valleys
    cTmp.lerp(cDarkGrass, THREE.MathUtils.clamp((0.4 - h) * 0.5 + 0.25, 0, 0.75));
    // Dirt trails along cardinal roads
    const roadMask = 1 - THREE.MathUtils.smoothstep(Math.min(Math.abs(x), Math.abs(z)), 2.2, 5.2);
    cTmp.lerp(cDirt, roadMask * 0.65);
    // Biome tints by quadrant
    if (x > 8 && z < -8) {
      cTmp.lerp(cRift, THREE.MathUtils.smoothstep(dist, 16, 42) * 0.65);
    } else if (dist > 46) {
      cTmp.lerp(cAsh, THREE.MathUtils.smoothstep(dist, 46, 68) * 0.7);
    }

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrain = new THREE.Mesh(terrainGeo, groundMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // ── Central Sanctuary Plaza & Safe Return Portal ─────────────────────────
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(11.2, 12.2, 0.18, 28),
    roadStoneMat,
  );
  plaza.position.y = -0.02;
  plaza.receiveShadow = true;
  group.add(plaza);

  const plazaRim = new THREE.Mesh(
    new THREE.TorusGeometry(11.2, 0.28, 8, 36),
    ruinStoneMat,
  );
  plazaRim.rotation.x = Math.PI / 2;
  plazaRim.position.y = 0.08;
  group.add(plazaRim);

  const sanctuaryRuneMat = new THREE.MeshBasicMaterial({
    map: textures.runeCircle,
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const sanctuaryRune = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 14.0), sanctuaryRuneMat);
  sanctuaryRune.rotation.x = -Math.PI / 2;
  sanctuaryRune.position.y = 0.1;
  group.add(sanctuaryRune);

  // Return-to-Lobby Portal Arch at North edge of Sanctuary Plaza
  const returnPortalPosition = new THREE.Vector3(0, 0, -7.8);
  const archGroup = new THREE.Group();
  archGroup.position.copy(returnPortalPosition);
  group.add(archGroup);

  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.2, 0.95), ruinStoneMat);
    col.position.set(s * 2.1, 2.6, 0);
    col.castShadow = true;
    archGroup.add(col);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.85, 1.15), ruinStoneMat);
  lintel.position.set(0, 5.2, 0);
  lintel.castShadow = true;
  archGroup.add(lintel);

  const returnPortalRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.14, 10, 32),
    crystalMat,
  );
  returnPortalRing.position.set(0, 2.45, 0);
  archGroup.add(returnPortalRing);

  const returnCore = new THREE.Mesh(
    new THREE.CircleGeometry(1.62, 28),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  returnCore.position.set(0, 2.45, 0);
  archGroup.add(returnCore);

  // Sanctuary Waystones flanking the 4 cardinal stone roads
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const bx = Math.cos(ang) * 9.8;
    const bz = Math.sin(ang) * 9.8;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 1.25, 8), ruinStoneMat);
    ped.position.set(bx, 0.62, bz);
    ped.castShadow = true;
    group.add(ped);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.4, 0.25, 8), goldTrimMat);
    bowl.position.set(bx, 1.32, bz);
    group.add(bowl);

    const fOuter = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.88, 6), outerFlameMat);
    fOuter.position.set(bx, 1.8, bz);
    group.add(fOuter);
    const fInner = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.56, 6), innerFlameMat);
    fInner.position.set(bx, 1.72, bz);
    group.add(fInner);

    const pt = new THREE.PointLight(0xff9b40, 14, 18, 1.5);
    pt.position.set(bx, 2.4, bz);
    group.add(pt);
    campLights.push(pt);
    flames.push({ outer: fOuter, inner: fInner, phase: i * 1.7, light: pt });
  }

  // Deterministic pseudo-random helper so Open World looks handcrafted & consistent
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Helper to place pine trees
  const addTree = (x: number, z: number, scale: number) => {
    const y = openWorldHeightAt(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, y, z);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * scale, 0.36 * scale, 2.8 * scale, 7),
      barkMat,
    );
    trunk.position.y = 1.35 * scale;
    trunk.castShadow = true;
    tree.add(trunk);

    const tierSpecs: [number, number, number, THREE.Material][] = [
      [2.6, 2.0, 2.5, pineMatDark],
      [3.9, 1.55, 2.2, pineMatLight],
      [5.1, 1.05, 1.9, pineMatDark],
    ];
    for (const [ty, rad, h, mat] of tierSpecs) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(rad * scale, h * scale, 7),
        mat,
      );
      cone.position.y = ty * scale;
      cone.rotation.y = rand() * Math.PI;
      cone.castShadow = true;
      tree.add(cone);
    }

    group.add(tree);
    OBSTACLES.push({ x, z, r: 0.65 * scale });
  };

  // Scatter dense twilight forest around the valley (keeping roads & plaza clear)
  for (let i = 0; i < 64; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 16 + rand() * 54;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    if (Math.min(Math.abs(x), Math.abs(z)) < 5.5) continue; // keep roads clear
    if (Math.hypot(x, z) < 15.5) continue;
    addTree(x, z, 0.85 + rand() * 0.72);
  }

  // Shattered Stone Ruins & Broken Pillars (landmarks across quadrants!)
  const ruinSites: [number, number, number][] = [
    [-26, 24, 0.4],
    [-34, -22, 1.2],
    [28, 22, -0.5],
    [0, -40, 0],
    [0, 38, Math.PI],
    [-46, 0, Math.PI / 2],
    [46, 0, -Math.PI / 2],
  ];
  for (const [rx, rz, rot] of ruinSites) {
    const ry = openWorldHeightAt(rx, rz);
    const ruin = new THREE.Group();
    ruin.position.set(rx, ry, rz);
    ruin.rotation.y = rot;

    const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.5, 8.5), roadStoneMat);
    baseSlab.position.y = 0.1;
    baseSlab.receiveShadow = true;
    ruin.add(baseSlab);

    for (const [px, pz, ph] of [
      [-3.1, -3.1, 4.4],
      [3.1, -3.1, 3.2],
      [-3.1, 3.1, 2.4],
      [3.1, 3.1, 4.8],
    ]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, ph, 0.95), ruinStoneMat);
      col.position.set(px, ph / 2, pz);
      col.castShadow = true;
      ruin.add(col);
      const wx = rx + px * Math.cos(rot) + pz * Math.sin(rot);
      const wz = rz - px * Math.sin(rot) + pz * Math.cos(rot);
      OBSTACLES.push({ x: wx, z: wz, r: 0.9 });
    }

    // Glowing beacon brazier in the center of each landmark ruin
    const fireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.85, 8), ruinStoneMat);
    fireBase.position.y = 0.65;
    ruin.add(fireBase);
    const fOuter = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.85, 6), outerFlameMat);
    fOuter.position.y = 1.48;
    ruin.add(fOuter);
    const fInner = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.54, 6), innerFlameMat);
    fInner.position.y = 1.4;
    ruin.add(fInner);
    flames.push({ outer: fOuter, inner: fInner, phase: rand() * 6, light: null });

    group.add(ruin);
  }

  // Glowing Mana Crystal Spires in Crystal Rift Fields & scattered outcrops
  for (let i = 0; i < 24; i++) {
    const isCluster = i < 14;
    const cx = isCluster ? 14 + rand() * 44 : (rand() - 0.5) * 116;
    const cz = isCluster ? -(14 + rand() * 44) : (rand() - 0.5) * 116;
    if (Math.hypot(cx, cz) < 16) continue;
    const cy = openWorldHeightAt(cx, cz);
    const s = 0.7 + rand() * 1.1;
    const shard = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.75 * s, 0),
      i % 2 === 0 ? crystalMat : violetCrystalMat,
    );
    shard.position.set(cx, cy + 1.35 * s, cz);
    shard.scale.set(0.68, 2.35, 0.68);
    shard.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI, (rand() - 0.5) * 0.3);
    shard.castShadow = true;
    group.add(shard);
    crystals.push({ mesh: shard, baseY: cy + 1.35 * s, phase: rand() * 6.28 });
    OBSTACLES.push({ x: cx, z: cz, r: 0.72 * s });
  }

  // Mossy boulders for natural depth
  for (let i = 0; i < 38; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 15 + rand() * 56;
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist;
    if (Math.min(Math.abs(bx), Math.abs(bz)) < 4.5) continue;
    const s = 0.65 + rand() * 1.4;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    rock.position.set(bx, openWorldHeightAt(bx, bz) + s * 0.32, bz);
    rock.scale.set(1.25, 0.72, 1.0);
    rock.rotation.set(rand(), rand(), rand());
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
    if (s > 1.1) {
      OBSTACLES.push({ x: bx, z: bz, r: s * 0.85 });
    }
  }

  // Outer Distant Misty Mountain Ring framing the open world horizon
  for (let i = 0; i < 28; i++) {
    const ang = (i / 28) * Math.PI * 2;
    const dist = 94 + rand() * 14;
    const h = 18 + rand() * 24;
    const r = 16 + rand() * 10;
    const mtn = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), rockMat);
    mtn.position.set(Math.cos(ang) * dist, h / 2 - 2.5, Math.sin(ang) * dist);
    mtn.rotation.y = rand() * Math.PI;
    group.add(mtn);
  }

  // Low valley perimeter stone posts marking the playable border cleanly
  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * Math.PI * 2;
    const px = Math.cos(ang) * (WORLD_RADIUS + 1.4);
    const pz = Math.sin(ang) * (WORLD_RADIUS + 1.4);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.9), ruinStoneMat);
    post.position.set(px, openWorldHeightAt(px, pz) + 0.9, pz);
    group.add(post);
  }

  const clampToWalkable = (x: number, z: number, radius = 0.55) => {
    let nx = x;
    let nz = z;
    const maxR = WORLD_RADIUS - radius;
    const dist = Math.hypot(nx, nz);
    if (dist > maxR && dist > 0.001) {
      nx = (nx / dist) * maxR;
      nz = (nz / dist) * maxR;
    }

    for (let i = 0; i < OBSTACLES.length; i++) {
      const o = OBSTACLES[i];
      const dx = nx - o.x;
      const dz = nz - o.z;
      const minDist = o.r + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        nx = o.x + (dx / d) * minDist;
        nz = o.z + (dz / d) * minDist;
      }
    }
    return { x: nx, z: nz };
  };

  const updateVisuals = (elapsed: number) => {
    sanctuaryRune.rotation.z = elapsed * 0.14;
    returnPortalRing.rotation.z = elapsed * 1.15;

    for (let i = 0; i < flames.length; i++) {
      const fl = flames[i];
      const f = 0.88 + Math.sin(elapsed * 11 + fl.phase) * 0.14 + Math.cos(elapsed * 17 + fl.phase) * 0.08;
      fl.outer.scale.set(0.92 + f * 0.12, f, 0.92 + f * 0.12);
      fl.inner.scale.set(0.9 + f * 0.1, f * 0.95, 0.9 + f * 0.1);
      if (fl.light && fl.light.visible) fl.light.intensity = 12 + f * 4;
    }

    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 1.6 + c.phase) * 0.14;
      c.mesh.rotation.y += 0.004;
    }
  };

  const setQuality = (q: 'low' | 'medium' | 'high') => {
    campLights.forEach((l, i) => {
      l.visible = q === 'low' ? i < 1 : q === 'medium' ? i < 2 : true;
    });
  };

  return {
    group,
    sanctuaryRune,
    returnPortalRing,
    returnPortalPosition,
    campLights,
    flames,
    crystals,
    groundHeightAt: openWorldHeightAt,
    clampToWalkable,
    getZoneLabel: getOpenWorldZoneLabel,
    updateVisuals,
    setQuality,
    radiusLimit: WORLD_RADIUS,
  };
}
