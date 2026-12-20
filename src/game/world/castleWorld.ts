import * as THREE from 'three';
import { ProceduralTextureSet } from '../textures';
import { WorldThemeConfig } from './worldThemes';

export interface BrazierHandle {
  flameOuter: THREE.Mesh;
  flameInner: THREE.Mesh;
  light: THREE.PointLight | null;
  worldPos: THREE.Vector3;
  phase: number;
}

export interface CastleWorld {
  group: THREE.Group;
  braziers: BrazierHandle[];
  banners: { mesh: THREE.Mesh; phase: number; baseRotX: number }[];
  centerRune: THREE.Mesh;
  portalCore: THREE.Mesh;
  portalRing: THREE.Mesh;
  portalPosition: THREE.Vector3;
  brazierLights: THREE.PointLight[];
  applyTheme: (theme: WorldThemeConfig) => void;
  setPortalUnlocked: (unlocked: boolean, elapsed: number) => void;
  getArenaScale: () => number;
  getBrazierWorldPositions: () => THREE.Vector3[];
  groundHeightAt: (x: number, z: number) => number;
  clampToWalkable: (
    x: number,
    z: number,
    radius?: number,
  ) => { x: number; z: number };
  getZoneLabel: (x: number, z: number) => string;
}

// Authoritative walkable layout constants (shared by hero, shadow army, and geometry)
const COURTYARD_HALF_X = 16.0;
const COURTYARD_Z_MIN = -9.5;
const COURTYARD_Z_MAX = 11.5;

const STAIRS_HALF_X = 4.2;
const STAIRS_Z_TOP = -15.5;
const STAIRS_Z_BOT = -9.5;
const TERRACE_Y = 2.4;

const TERRACE_HALF_X = 15.5;
const TERRACE_Z_MIN = -22.0;
const TERRACE_Z_MAX = -15.5;

const BRIDGE_HALF_X = 3.6;
const BRIDGE_Z_MIN = 11.5;
const BRIDGE_Z_MAX = 23.5;

const SOUTH_PLAZA_HALF_X = 9.0;
const SOUTH_PLAZA_Z_MIN = 23.5;
const SOUTH_PLAZA_Z_MAX = 30.5;

export function groundHeightAt(x: number, z: number): number {
  // Upper Keep Terrace
  if (z <= TERRACE_Z_MAX && z >= TERRACE_Z_MIN - 2 && Math.abs(x) <= TERRACE_HALF_X + 1) {
    return TERRACE_Y;
  }
  // Central Grand Staircase
  if (z > STAIRS_Z_TOP && z < STAIRS_Z_BOT && Math.abs(x) <= STAIRS_HALF_X + 0.6) {
    const t = THREE.MathUtils.clamp((STAIRS_Z_BOT - z) / (STAIRS_Z_BOT - STAIRS_Z_TOP), 0, 1);
    return t * TERRACE_Y;
  }
  // East & West Side Stairs (x in [10.5..15.5] or [-15.5..-10.5], z in [-15.5..-9.5])
  if (
    z > STAIRS_Z_TOP &&
    z < STAIRS_Z_BOT &&
    Math.abs(x) >= 10.2 &&
    Math.abs(x) <= 15.8
  ) {
    const t = THREE.MathUtils.clamp((STAIRS_Z_BOT - z) / (STAIRS_Z_BOT - STAIRS_Z_TOP), 0, 1);
    return t * TERRACE_Y;
  }
  // Courtyard, South Bridge, South Outer Landing
  return 0;
}

export function getZoneLabel(x: number, z: number): string {
  if (z <= TERRACE_Z_MAX) return 'Obsidian Gate Terrace';
  if (z < STAIRS_Z_BOT && Math.abs(x) <= STAIRS_HALF_X + 0.8) return 'Grand Ascent';
  if (z < STAIRS_Z_BOT && Math.abs(x) >= 10.0) return 'Rampart Steps';
  if (z >= BRIDGE_Z_MIN && z <= BRIDGE_Z_MAX) return 'Shadowspan Bridge';
  if (z > SOUTH_PLAZA_Z_MIN) return 'Outer Approach';
  return 'Ancient Castle Courtyard';
}

export function clampToWalkable(
  x: number,
  z: number,
  radius = 0.55,
): { x: number; z: number } {
  let nx = x;
  let nz = z;

  // Hard outer Z bounds
  nz = THREE.MathUtils.clamp(nz, TERRACE_Z_MIN + radius + 1.0, SOUTH_PLAZA_Z_MAX - radius);

  // Region clamping by Z band
  if (nz <= TERRACE_Z_MAX) {
    nx = THREE.MathUtils.clamp(nx, -TERRACE_HALF_X + radius, TERRACE_HALF_X - radius);
  } else if (nz < STAIRS_Z_BOT) {
    // Allow center staircase OR east/west side staircases
    const absX = Math.abs(nx);
    if (absX < 7.2) {
      nx = THREE.MathUtils.clamp(nx, -STAIRS_HALF_X + radius, STAIRS_HALF_X - radius);
    } else {
      const sign = nx >= 0 ? 1 : -1;
      const clampedAbs = THREE.MathUtils.clamp(absX, 11.2 + radius, 15.2 - radius);
      nx = sign * clampedAbs;
    }
  } else if (nz <= COURTYARD_Z_MAX) {
    nx = THREE.MathUtils.clamp(nx, -COURTYARD_HALF_X + radius, COURTYARD_HALF_X - radius);
    // Keep out of inner pillar pedestals slightly
  } else if (nz < BRIDGE_Z_MAX) {
    nx = THREE.MathUtils.clamp(nx, -BRIDGE_HALF_X + radius, BRIDGE_HALF_X - radius);
  } else {
    nx = THREE.MathUtils.clamp(nx, -SOUTH_PLAZA_HALF_X + radius, SOUTH_PLAZA_HALF_X - radius);
  }

  // Keep player outside main courtyard pillar footprints
  const pillars: [number, number][] = [
    [-9.5, -4.5],
    [9.5, -4.5],
    [-9.5, 4.5],
    [9.5, 4.5],
    [-9.5, -18.2],
    [9.5, -18.2],
  ];
  const minDist = 1.05 + radius;
  for (const [px, pz] of pillars) {
    const dx = nx - px;
    const dz = nz - pz;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist && distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      nx = px + (dx / dist) * minDist;
      nz = pz + (dz / dist) * minDist;
    }
  }

  return { x: nx, z: nz };
}

function createTiledBox(
  w: number,
  h: number,
  d: number,
  baseMat: THREE.MeshStandardMaterial,
  tileScale = 4,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    // Simple proportional UV repeat per face group
    const face = Math.floor(i / 4);
    let sx = w / tileScale;
    let sy = h / tileScale;
    if (face === 0 || face === 1) {
      sx = d / tileScale;
      sy = h / tileScale;
    } else if (face === 2 || face === 3) {
      sx = w / tileScale;
      sy = d / tileScale;
    }
    uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
  }
  const mesh = new THREE.Mesh(geo, baseMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createSkyDome(): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(185, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color('#090b16') },
      midColor: { value: new THREE.Color('#191a34') },
      horizonColor: { value: new THREE.Color('#30264c') },
      moonDir: { value: new THREE.Vector3(-0.42, 0.38, -0.82).normalize() },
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

        // Subtle atmospheric moon glow
        float sunDot = max(dot(normalize(vWorldDir), moonDir), 0.0);
        col += vec3(0.45, 0.38, 0.72) * pow(sunDot, 22.0) * 0.45;
        col += vec3(0.92, 0.9, 1.0) * smoothstep(0.9965, 0.9985, sunDot) * 0.95;

        // Subtle lower mist tint
        float lower = smoothstep(0.0, -0.18, vWorldDir.y);
        col = mix(col, vec3(0.09, 0.08, 0.16), lower);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

export function buildCastleWorld(textures: ProceduralTextureSet): CastleWorld {
  const group = new THREE.Group();
  group.name = 'CastleBattlefield';

  const braziers: BrazierHandle[] = [];
  const brazierLights: THREE.PointLight[] = [];
  const banners: { mesh: THREE.Mesh; phase: number; baseRotX: number }[] = [];

  // Shared PBR Materials with crisp roughness/metalness contrast
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.flagstoneAlbedo,
    bumpMap: textures.flagstoneBump,
    bumpScale: 0.09,
    roughnessMap: textures.flagstoneRoughness,
    roughness: 0.88,
    metalness: 0.08,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.masonryAlbedo,
    bumpMap: textures.masonryBump,
    bumpScale: 0.12,
    roughness: 0.86,
    metalness: 0.06,
  });

  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b4258,
    roughness: 0.68,
    metalness: 0.16,
    flatShading: true,
  });

  const darkSlateRoofMat = new THREE.MeshStandardMaterial({
    color: 0x1c2032,
    roughness: 0.46,
    metalness: 0.34,
    flatShading: true,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x20242f,
    roughness: 0.32,
    metalness: 0.86,
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xb68b44,
    roughness: 0.28,
    metalness: 0.88,
  });

  const bannerMat = new THREE.MeshStandardMaterial({
    map: textures.bannerAlbedo,
    roughness: 0.82,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const cliffMat = new THREE.MeshStandardMaterial({
    map: textures.cliffAlbedo,
    color: 0x252a3b,
    roughness: 0.94,
    metalness: 0.04,
    flatShading: true,
  });

  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 1.8,
    roughness: 0.3,
  });

  // ── Sky Dome ─────────────────────────────────────────────────────────────
  const skyDome = createSkyDome();
  const skyMat = skyDome.material as THREE.ShaderMaterial;
  group.add(skyDome);

  // ── Main Courtyard Floor & Heavy Under-Foundation ────────────────────────
  const courtyardSlab = createTiledBox(34, 4.0, 22, floorMat, 5.0);
  courtyardSlab.position.set(0, -2.0, 1.0);
  courtyardSlab.castShadow = false;
  group.add(courtyardSlab);

  // Raised border curbs along courtyard floor edges
  const sideCurbGeo = new THREE.BoxGeometry(0.9, 0.38, 22.0);
  for (const sx of [-16.6, 16.6]) {
    const curb = new THREE.Mesh(sideCurbGeo, trimStoneMat);
    curb.position.set(sx, 0.19, 1.0);
    curb.receiveShadow = true;
    curb.castShadow = true;
    group.add(curb);
  }

  // Central decorative inlaid stone octagon dais (offset +0.025 on Y to prevent z-fighting)
  const dais = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 6.2, 0.12, 8),
    trimStoneMat,
  );
  dais.position.set(0, 0.02, 1.0);
  dais.receiveShadow = true;
  group.add(dais);

  // Glowing inlaid summoning rune circle on the central dais
  const runeMat = new THREE.MeshBasicMaterial({
    map: textures.runeCircle,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const centerRune = new THREE.Mesh(new THREE.PlaneGeometry(10.0, 10.0), runeMat);
  centerRune.rotation.x = -Math.PI / 2;
  centerRune.position.set(0, 0.095, 1.0);
  group.add(centerRune);

  // Carved runner carpet/walkway tile strip leading from bridge to grand stairs
  const runnerMat = new THREE.MeshStandardMaterial({
    color: 0x2f1b47,
    roughness: 0.85,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const runnerSouth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.04, 7.6), runnerMat);
  runnerSouth.position.set(0, 0.025, 8.2);
  runnerSouth.receiveShadow = true;
  group.add(runnerSouth);
  const runnerNorth = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.04, 5.2), runnerMat);
  runnerNorth.position.set(0, 0.025, -7.2);
  runnerNorth.receiveShadow = true;
  group.add(runnerNorth);

  // ── Upper Keep Terrace (y = 2.4) ─────────────────────────────────────────
  const terraceSlab = createTiledBox(34, 6.4, 9.0, floorMat, 5.0);
  terraceSlab.position.set(0, TERRACE_Y - 3.2, -19.8);
  group.add(terraceSlab);

  // Retaining front masonry wall beneath terrace (with gaps for 3 stairs)
  const retainBlocks: [number, number, number, number][] = [
    [-7.5, -12.6, 5.8, 6.2],
    [7.5, -12.6, 5.8, 6.2],
  ];
  for (const [bx, bz, bw, bd] of retainBlocks) {
    const blk = createTiledBox(bw, TERRACE_Y, bd, wallMat, 4.0);
    blk.position.set(bx, TERRACE_Y / 2, bz);
    group.add(blk);
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(bw + 0.35, 0.32, bd + 0.35),
      trimStoneMat,
    );
    cap.position.set(bx, TERRACE_Y + 0.14, bz);
    cap.receiveShadow = true;
    cap.castShadow = true;
    group.add(cap);
  }

  // Build Grand Center Staircase + East/West Side Staircases
  const buildStairs = (cx: number, width: number, zBot: number, zTop: number, steps: number) => {
    const totalDepth = zBot - zTop;
    const stepD = totalDepth / steps;
    const stepH = TERRACE_Y / steps;
    for (let i = 0; i < steps; i++) {
      const h = (i + 1) * stepH;
      const z = zBot - (i + 0.5) * stepD;
      const mesh = createTiledBox(width, h, stepD + 0.08, floorMat, 3.8);
      mesh.position.set(cx, h / 2, z);
      group.add(mesh);
    }
    // Sloped stone balustrades flanking each staircase
    for (const side of [-1, 1]) {
      const postBot = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 1.35, 0.75),
        trimStoneMat,
      );
      postBot.position.set(cx + side * (width / 2 + 0.36), 0.675, zBot);
      postBot.castShadow = true;
      postBot.receiveShadow = true;
      group.add(postBot);

      const postTop = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, TERRACE_Y + 1.35, 0.85),
        trimStoneMat,
      );
      postTop.position.set(cx + side * (width / 2 + 0.36), (TERRACE_Y + 1.35) / 2, zTop);
      postTop.castShadow = true;
      postTop.receiveShadow = true;
      group.add(postTop);

      const railLen = Math.hypot(totalDepth, TERRACE_Y);
      const railAngle = Math.atan2(TERRACE_Y, totalDepth);
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.42, railLen),
        trimStoneMat,
      );
      rail.position.set(cx + side * (width / 2 + 0.36), TERRACE_Y / 2 + 0.68, (zBot + zTop) / 2);
      rail.rotation.x = railAngle;
      rail.castShadow = true;
      rail.receiveShadow = true;
      group.add(rail);
    }
  };

  buildStairs(0, STAIRS_HALF_X * 2 + 0.4, STAIRS_Z_BOT, STAIRS_Z_TOP, 8);
  buildStairs(-13.2, 4.8, STAIRS_Z_BOT, STAIRS_Z_TOP, 8);
  buildStairs(13.2, 4.8, STAIRS_Z_BOT, STAIRS_Z_TOP, 8);

  // ── Fortress Keep Rear Wall & Towering Gatehouse ─────────────────────────
  const buildCrenellations = (
    xStart: number,
    xEnd: number,
    yBase: number,
    zPos: number,
    alongX = true,
  ) => {
    const merlonGeo = new THREE.BoxGeometry(
      alongX ? 1.3 : 0.85,
      1.15,
      alongX ? 0.85 : 1.3,
    );
    const len = Math.abs(xEnd - xStart);
    const count = Math.floor(len / 2.6);
    for (let i = 0; i <= count; i++) {
      const t = count === 0 ? 0.5 : i / count;
      const p = THREE.MathUtils.lerp(xStart, xEnd, t);
      const m = new THREE.Mesh(merlonGeo, trimStoneMat);
      if (alongX) m.position.set(p, yBase + 0.58, zPos);
      else m.position.set(zPos, yBase + 0.58, p);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
  };

  // Left & Right Keep Curtain Walls
  for (const side of [-1, 1]) {
    const kw = createTiledBox(11.5, 9.2, 3.0, wallMat, 4.0);
    kw.position.set(side * 11.4, TERRACE_Y + 4.6, -23.4);
    group.add(kw);

    const ledge = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.5, 3.5), trimStoneMat);
    ledge.position.set(side * 11.4, TERRACE_Y + 9.2, -23.4);
    ledge.castShadow = true;
    ledge.receiveShadow = true;
    group.add(ledge);

    buildCrenellations(side * 6.4, side * 16.2, TERRACE_Y + 9.45, -22.2, true);

    // Wall buttresses
    for (const bx of [7.5, 11.5, 15.2]) {
      const but = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.6, 1.3), trimStoneMat);
      but.position.set(side * bx, TERRACE_Y + 4.3, -21.8);
      but.castShadow = true;
      but.receiveShadow = true;
      group.add(but);
    }
  }

  // Gatehouse Twin Towers framing the central arched portal
  for (const side of [-1, 1]) {
    const tx = side * 5.6;
    const tz = -22.8;
    const towerBase = createTiledBox(4.8, 13.5, 4.8, wallMat, 3.8);
    towerBase.position.set(tx, TERRACE_Y + 6.75, tz);
    group.add(towerBase);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 5.6), trimStoneMat);
    crown.position.set(tx, TERRACE_Y + 13.6, tz);
    crown.castShadow = true;
    group.add(crown);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 5.8, 4), darkSlateRoofMat);
    roof.position.set(tx, TERRACE_Y + 17.0, tz);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);

    // Spire finial
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 1.6, 6), goldTrimMat);
    finial.position.set(tx, TERRACE_Y + 20.4, tz);
    group.add(finial);

    // Warm glowing arrow-slit windows
    for (const wy of [TERRACE_Y + 5.2, TERRACE_Y + 9.4]) {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.25), ironMat);
      winFrame.position.set(tx, wy, tz + 2.45);
      group.add(winFrame);
      const winGlow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.75, 0.16), windowGlowMat);
      winGlow.position.set(tx, wy, tz + 2.52);
      group.add(winGlow);
    }
  }

  // Gatehouse Lintel & Grand Archway
  const gateLintel = createTiledBox(7.2, 5.2, 3.8, wallMat, 3.6);
  gateLintel.position.set(0, TERRACE_Y + 9.6, -23.0);
  group.add(gateLintel);
  const gateCrown = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.7, 4.4), trimStoneMat);
  gateCrown.position.set(0, TERRACE_Y + 12.25, -23.0);
  gateCrown.castShadow = true;
  group.add(gateCrown);
  buildCrenellations(-3.2, 3.2, TERRACE_Y + 12.6, -21.2, true);

  // Portcullis raised iron bars
  for (let i = -3; i <= 3; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.2, 6), ironMat);
    bar.position.set(i * 0.8, TERRACE_Y + 6.1, -21.55);
    group.add(bar);
  }
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.2, 0.2), ironMat);
  crossBar.position.set(0, TERRACE_Y + 5.8, -21.55);
  group.add(crossBar);

  // Shadow Realm Violet Portal Shimmer inside the Castle Gate Archway
  const portalPosition = new THREE.Vector3(0, TERRACE_Y, -21.2);

  const portalCoreMat = new THREE.MeshBasicMaterial({
    color: 0x3b1526,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const portalCore = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 6.8),
    portalCoreMat,
  );
  portalCore.position.set(0, TERRACE_Y + 3.4, -22.85);
  group.add(portalCore);

  const portalRingMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.5,
  });
  const portalRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.19, 8, 28),
    portalRingMat,
  );
  portalRing.position.set(0, TERRACE_Y + 3.4, -22.45);
  group.add(portalRing);

  // Diagonal iron lock seal bars visible while enemies remain alive
  const lockSealGroup = new THREE.Group();
  lockSealGroup.position.set(0, TERRACE_Y + 3.4, -22.25);
  const sealBarA = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.24, 0.2), ironMat);
  sealBarA.rotation.z = 0.65;
  lockSealGroup.add(sealBarA);
  const sealBarB = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.24, 0.2), ironMat);
  sealBarB.rotation.z = -0.65;
  lockSealGroup.add(sealBarB);
  group.add(lockSealGroup);

  // Ground beacon rune ring directly in front of portal (ignites when unlocked!)
  const portalGroundMat = new THREE.MeshBasicMaterial({
    map: textures.runeCircle,
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const portalGroundRing = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 5.8),
    portalGroundMat,
  );
  portalGroundRing.rotation.x = -Math.PI / 2;
  portalGroundRing.position.set(0, TERRACE_Y + 0.08, -20.2);
  group.add(portalGroundRing);

  // Tall shimmering vertical pillar beacon visible across the battlefield when unlocked
  const portalBeaconMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const portalBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 2.2, 16, 16, 1, true),
    portalBeaconMat,
  );
  portalBeacon.position.set(0, TERRACE_Y + 8.0, -20.5);
  group.add(portalBeacon);

  // ── Outer Corner Watchtowers & Low Side Walls (kept open toward camera!) ──
  const cornerWatchtowers: [number, number, number][] = [
    [-17.8, -22.6, 15.0],
    [17.8, -22.6, 15.0],
    [-17.8, -9.8, 8.8],
    [17.8, -9.8, 8.8],
  ];
  for (const [tx, tz, th] of cornerWatchtowers) {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(2.55, 2.95, th, 8),
      wallMat,
    );
    shaft.position.set(tx, th / 2 - 1.0, tz);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 2.8, 0.9, 8),
      trimStoneMat,
    );
    cap.position.set(tx, th - 0.8, tz);
    cap.castShadow = true;
    group.add(cap);

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(3.4, 4.4, 8),
      darkSlateRoofMat,
    );
    cone.position.set(tx, th + 1.8, tz);
    cone.castShadow = true;
    group.add(cone);

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.4, 0.22), windowGlowMat);
    win.position.set(tx, th - 3.0, tz + 2.68);
    group.add(win);
  }

  // Side walls flanking the courtyard (short battlements on south end so camera never clips)
  for (const side of [-1, 1]) {
    const northSideWall = createTiledBox(1.8, 6.0, 13.0, wallMat, 3.8);
    northSideWall.position.set(side * 17.2, 3.0, -16.0);
    group.add(northSideWall);
    buildCrenellations(-21.5, -10.5, 6.0, side * 17.2, false);

    // Low scenic balustrade walls along east/west courtyard edges so isometric view stays open!
    const lowWall = createTiledBox(1.1, 1.35, 20.4, wallMat, 4.0);
    lowWall.position.set(side * 16.9, 0.68, 1.4);
    group.add(lowWall);
    const lowCap = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 20.8), trimStoneMat);
    lowCap.position.set(side * 16.9, 1.48, 1.4);
    lowCap.receiveShadow = true;
    lowCap.castShadow = true;
    group.add(lowCap);
  }

  // ── Carved Courtyard Fluted Pillars ──────────────────────────────────────
  const pillarPositions: [number, number, number, number][] = [
    [-9.5, 0, -4.5, 5.4],
    [9.5, 0, -4.5, 5.4],
    [-9.5, 0, 4.5, 5.4],
    [9.5, 0, 4.5, 5.4],
    [-9.5, TERRACE_Y, -18.2, 4.8],
    [9.5, TERRACE_Y, -18.2, 4.8],
  ];
  for (const [px, py, pz, ph] of pillarPositions) {
    const pGroup = new THREE.Group();
    pGroup.position.set(px, py, pz);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.65, 1.85), trimStoneMat);
    plinth.position.y = 0.325;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    pGroup.add(plinth);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.72, ph, 8),
      wallMat,
    );
    shaft.position.y = 0.65 + ph / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pGroup.add(shaft);

    // Subtle violet rune band inlaid around pillar mid-section
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 0.22, 8),
      new THREE.MeshStandardMaterial({
        color: 0x7c3aed,
        emissive: 0x6d28d9,
        emissiveIntensity: 1.15,
        roughness: 0.3,
        metalness: 0.6,
      }),
    );
    band.position.y = 0.65 + ph * 0.56;
    pGroup.add(band);

    const capital = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 1.75), trimStoneMat);
    capital.position.y = 0.65 + ph + 0.275;
    capital.castShadow = true;
    pGroup.add(capital);

    // Top iron finial brazier cap
    const topRing = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.4, 8), ironMat);
    topRing.position.y = 0.65 + ph + 0.7;
    pGroup.add(topRing);

    group.add(pGroup);
  }

  // ── South Stone Bridge & Outer Landing Plaza ─────────────────────────────
  const bridgeDeck = createTiledBox(7.8, 1.2, 12.6, floorMat, 4.0);
  bridgeDeck.position.set(0, -0.6, 17.6);
  group.add(bridgeDeck);

  // Arched stone supports dropping into the chasm below
  for (const bz of [13.5, 21.8]) {
    const pier = createTiledBox(6.8, 12.0, 2.2, wallMat, 4.0);
    pier.position.set(0, -7.2, bz);
    group.add(pier);
  }

  // Bridge side parapets & low lantern pylons
  for (const side of [-1, 1]) {
    const para = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.95, 12.2), trimStoneMat);
    para.position.set(side * 3.9, 0.475, 17.6);
    para.castShadow = true;
    para.receiveShadow = true;
    group.add(para);

    for (const pz of [11.8, 17.6, 23.4]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.95), trimStoneMat);
      pylon.position.set(side * 3.9, 0.825, pz);
      pylon.castShadow = true;
      pylon.receiveShadow = true;
      group.add(pylon);
    }
  }

  // Low front parapet on left/right of bridge entrance on courtyard south rim
  for (const side of [-1, 1]) {
    const rim = createTiledBox(13.0, 1.35, 1.1, wallMat, 4.0);
    rim.position.set(side * 10.7, 0.68, 11.7);
    group.add(rim);
  }

  // Outer South Landing Plaza
  const outerPlaza = createTiledBox(19.0, 5.0, 8.2, floorMat, 4.6);
  outerPlaza.position.set(0, -2.5, 27.2);
  group.add(outerPlaza);

  // ── Wrought-Iron Fire Braziers (Warm Amber Contrast!) ────────────────────
  const brazierCoords: [number, number, number, boolean][] = [
    [-4.8, 0, 11.8, true],
    [4.8, 0, 11.8, true],
    [-5.0, 0, -8.8, true],
    [5.0, 0, -8.8, true],
    [-10.2, 0, 0.6, false],
    [10.2, 0, 0.6, false],
    [-4.6, TERRACE_Y, -16.2, true],
    [4.6, TERRACE_Y, -16.2, true],
    [-3.9, 0, 23.4, false],
    [3.9, 0, 23.4, false],
  ];

  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: 0xff8a1e,
    transparent: true,
    opacity: 0.92,
  });
  const innerFlameMat = new THREE.MeshBasicMaterial({
    color: 0xffe48a,
    transparent: true,
    opacity: 0.95,
  });

  brazierCoords.forEach(([bx, by, bz, castLight], idx) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, by, bz);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.25, 6), ironMat);
    base.position.y = 0.125;
    base.castShadow = true;
    bGroup.add(base);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.05, 6), ironMat);
    stem.position.y = 0.72;
    stem.castShadow = true;
    bGroup.add(stem);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.28, 0.42, 8), ironMat);
    bowl.position.y = 1.38;
    bowl.castShadow = true;
    bGroup.add(bowl);

    const coal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.35, 0.12, 7),
      new THREE.MeshBasicMaterial({ color: 0x9a3412 }),
    );
    coal.position.y = 1.56;
    bGroup.add(coal);

    const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 6), outerFlameMat);
    flameOuter.position.y = 2.02;
    bGroup.add(flameOuter);

    const flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.58, 5), innerFlameMat);
    flameInner.position.y = 1.92;
    bGroup.add(flameInner);

    let light: THREE.PointLight | null = null;
    if (castLight) {
      light = new THREE.PointLight(0xff9b38, 12.0, 18, 1.8);
      light.position.set(0, 2.35, 0);
      bGroup.add(light);
      brazierLights.push(light);
    }

    group.add(bGroup);
    braziers.push({
      flameOuter,
      flameInner,
      light,
      worldPos: new THREE.Vector3(bx, by + 2.0, bz),
      phase: idx * 1.73,
    });
  });

  // ── Hanging Tattered Castle War Banners ──────────────────────────────────
  const bannerCoords: [number, number, number, number][] = [
    [-8.8, TERRACE_Y + 7.2, -21.0, 0],
    [8.8, TERRACE_Y + 7.2, -21.0, 0],
    [-13.8, TERRACE_Y + 7.2, -21.0, 0],
    [13.8, TERRACE_Y + 7.2, -21.0, 0],
    [-16.2, 4.4, -15.6, Math.PI / 2],
    [16.2, 4.4, -15.6, -Math.PI / 2],
  ];
  bannerCoords.forEach(([x, y, z, rotY], idx) => {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = rotY;

    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), goldTrimMat);
    rod.rotation.z = Math.PI / 2;
    holder.add(rod);

    // Pivot banner from top rod so sway looks natural
    const clothGeo = new THREE.PlaneGeometry(1.45, 3.6, 1, 3);
    clothGeo.translate(0, -1.8, 0);
    const cloth = new THREE.Mesh(clothGeo, bannerMat);
    cloth.castShadow = true;
    holder.add(cloth);

    group.add(holder);
    banners.push({ mesh: cloth, phase: idx * 1.15, baseRotX: 0.06 });
  });

  // ── Atmospheric Outer Cliffs, Chasm Mist & Instanced Rocks ───────────────
  // Deep chasm floor far below the castle
  const chasmFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({
      color: 0x0f1220,
      roughness: 0.96,
      metalness: 0.02,
    }),
  );
  chasmFloor.rotation.x = -Math.PI / 2;
  chasmFloor.position.y = -11.5;
  group.add(chasmFloor);

  // Subtle violet chasm mist plane drifting beneath the bridge
  const mistPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshBasicMaterial({
      color: 0x2e1f4d,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  mistPlane.rotation.x = -Math.PI / 2;
  mistPlane.position.set(0, -5.8, 12);
  group.add(mistPlane);

  // Instanced craggy basalt cliffs & rock spires encircling the castle (zero floating box edge!)
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const rockCount = 56;
  const rockInst = new THREE.InstancedMesh(rockGeo, cliffMat, rockCount);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let rIdx = 0;
  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + (i % 3) * 0.11;
    const dist = 34 + (i % 5) * 9.5;
    const rx = Math.cos(angle) * dist * 1.15;
    const rz = Math.sin(angle) * dist - 4;
    const sx = 5.5 + (i % 4) * 3.2;
    const sy = 10.0 + (i % 6) * 5.8;
    const sz = 5.0 + ((i + 1) % 4) * 2.8;
    dummy.position.set(rx, -11.0 + sy * 0.38, rz);
    dummy.rotation.set((i % 5) * 0.12, angle, ((i + 2) % 4) * 0.08);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(rIdx, dummy.matrix);
    tint.setHSL(0.66, 0.14, 0.72 + (i % 4) * 0.08);
    rockInst.setColorAt(rIdx, tint);
    rIdx++;
  }
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  rockInst.receiveShadow = true;
  group.add(rockInst);

  // Instanced fallen rubble stones scattered near walls for grounded medieval grit
  const rubbleGeo = new THREE.DodecahedronGeometry(0.36, 0);
  const rubbleSpots: [number, number, number][] = [
    [-14.5, 0, 8.2], [-13.8, 0, 7.6], [-14.9, 0, -6.4], [-13.9, 0, -5.8],
    [14.6, 0, 8.8], [13.9, 0, 9.2], [14.8, 0, -6.2], [15.1, 0, 3.2],
    [-15.2, 0, 2.4], [-6.8, 0, 10.4], [6.6, 0, 10.5], [-12.2, TERRACE_Y, -19.8],
    [12.8, TERRACE_Y, -20.1], [-7.2, 0, 28.4], [6.8, 0, 27.6],
  ];
  const rubbleInst = new THREE.InstancedMesh(rubbleGeo, trimStoneMat, rubbleSpots.length);
  rubbleSpots.forEach(([x, y, z], i) => {
    dummy.position.set(x, y + 0.16, z);
    dummy.rotation.set(i * 0.7, i * 1.3, i * 0.4);
    const sc = 0.7 + (i % 4) * 0.35;
    dummy.scale.set(sc * 1.3, sc * 0.65, sc);
    dummy.updateMatrix();
    rubbleInst.setMatrixAt(i, dummy.matrix);
  });
  rubbleInst.instanceMatrix.needsUpdate = true;
  rubbleInst.computeBoundingSphere();
  rubbleInst.castShadow = true;
  rubbleInst.receiveShadow = true;
  group.add(rubbleInst);

  // Gnarled dead dark-fantasy trees flanking the outer cliff ledges
  const treeMat = new THREE.MeshStandardMaterial({
    color: 0x1a1722,
    roughness: 0.94,
    metalness: 0.04,
    flatShading: true,
  });
  const treeCoords: [number, number, number, number][] = [
    [-22.5, -2.5, 4.0, 1.3],
    [22.5, -2.5, 2.5, 1.15],
    [-24.0, -1.8, -14.0, 1.5],
    [24.2, -1.8, -13.0, 1.4],
    [-12.5, -2.8, 28.5, 1.25],
    [12.5, -2.8, 27.5, 1.1],
  ];
  for (const [tx, ty, tz, s] of treeCoords) {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, ty, tz);
    tGroup.scale.setScalar(s);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.68, 5.2, 6), treeMat);
    trunk.position.y = 2.6;
    trunk.rotation.z = 0.08;
    tGroup.add(trunk);

    const b1 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 3.2, 5), treeMat);
    b1.position.set(0.85, 4.6, 0.3);
    b1.rotation.z = -0.92;
    tGroup.add(b1);

    const b2 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 2.8, 5), treeMat);
    b2.position.set(-0.9, 4.1, -0.4);
    b2.rotation.z = 0.85;
    tGroup.add(b2);

    const b3 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 2.4, 5), treeMat);
    b3.position.set(0.2, 5.4, -0.75);
    b3.rotation.x = -0.78;
    tGroup.add(b3);

    group.add(tGroup);
  }

  let activeUnlockedColor = 0x38bdf8;
  let activeRingColor = 0x67e8f9;
  let arenaScale = 1.0;
  const basePortalLocal = portalPosition.clone();
  const baseBrazierLocals = braziers.map((b) => b.worldPos.clone());

  const applyArenaScale = (scale: number) => {
    arenaScale = scale;
    group.scale.set(scale, 1.0, scale);
    portalPosition.set(basePortalLocal.x * scale, basePortalLocal.y, basePortalLocal.z * scale);
    for (let i = 0; i < braziers.length; i++) {
      braziers[i].worldPos.set(
        baseBrazierLocals[i].x * scale,
        baseBrazierLocals[i].y,
        baseBrazierLocals[i].z * scale,
      );
    }
  };

  const applyTheme = (theme: WorldThemeConfig) => {
    applyArenaScale(theme.arenaScale);
    skyMat.uniforms.topColor.value.set(theme.skyTop);
    skyMat.uniforms.midColor.value.set(theme.skyMid);
    skyMat.uniforms.horizonColor.value.set(theme.skyHorizon);

    floorMat.color.setHex(theme.floorTint);
    wallMat.color.setHex(theme.wallTint);
    outerFlameMat.color.setHex(theme.flameOuterColor);
    innerFlameMat.color.setHex(theme.flameInnerColor);
    runeMat.color.setHex(theme.runeColor);
    (mistPlane.material as THREE.MeshBasicMaterial).color.setHex(theme.mistColor);

    activeUnlockedColor = theme.portalUnlockedColor;
    activeRingColor = theme.portalRingColor;
    portalGroundMat.color.setHex(activeUnlockedColor);
    portalBeaconMat.color.setHex(activeUnlockedColor);
  };

  const scaledGroundHeightAt = (x: number, z: number): number =>
    groundHeightAt(x / arenaScale, z / arenaScale);

  const scaledClampToWalkable = (
    x: number,
    z: number,
    radius = 0.55,
  ): { x: number; z: number } => {
    const res = clampToWalkable(x / arenaScale, z / arenaScale, radius / arenaScale);
    return { x: res.x * arenaScale, z: res.z * arenaScale };
  };

  const scaledGetZoneLabel = (x: number, z: number): string =>
    getZoneLabel(x / arenaScale, z / arenaScale);

  const setPortalUnlocked = (unlocked: boolean, elapsed: number) => {
    lockSealGroup.visible = !unlocked;
    if (unlocked) {
      const pulse = 0.72 + Math.sin(elapsed * 4.5) * 0.22;
      portalCoreMat.color.setHex(activeUnlockedColor);
      portalCoreMat.opacity = 0.56 + pulse * 0.28;
      portalRingMat.color.setHex(activeRingColor);
      portalRingMat.emissive.setHex(activeUnlockedColor);
      portalRingMat.emissiveIntensity = 2.6 + pulse * 1.4;
      portalRing.rotation.z = elapsed * 1.65;
      portalGroundMat.opacity = 0.55 + pulse * 0.35;
      portalGroundRing.rotation.z = -elapsed * 0.9;
      portalBeaconMat.opacity = 0.14 + Math.sin(elapsed * 3.2) * 0.05;
      portalBeacon.rotation.y = elapsed * 0.6;
    } else {
      portalCoreMat.color.setHex(0x28131d);
      portalCoreMat.opacity = 0.68 + Math.sin(elapsed * 2.0) * 0.08;
      portalRingMat.color.setHex(0xef4444);
      portalRingMat.emissive.setHex(0x7f1d1d);
      portalRingMat.emissiveIntensity = 1.05;
      portalRing.rotation.z = -elapsed * 0.35;
      portalGroundMat.opacity = 0;
      portalBeaconMat.opacity = 0;
    }
  };

  return {
    group,
    braziers,
    banners,
    centerRune,
    portalCore,
    portalRing,
    portalPosition,
    brazierLights,
    applyTheme,
    setPortalUnlocked,
    getArenaScale: () => arenaScale,
    getBrazierWorldPositions: () => braziers.map((b) => b.worldPos),
    groundHeightAt: scaledGroundHeightAt,
    clampToWalkable: scaledClampToWalkable,
    getZoneLabel: scaledGetZoneLabel,
  };
}
