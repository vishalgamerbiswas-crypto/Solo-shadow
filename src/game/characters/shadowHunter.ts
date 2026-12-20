import * as THREE from 'three';
import { HeroAnimState } from '../types';
import { ProceduralTextureSet } from '../textures';

export interface HeroRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  weaponPivot: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  capeSeg1: THREE.Group;
  capeSeg2: THREE.Group;
  coatFrontL: THREE.Group;
  coatFrontR: THREE.Group;
  coatBackL: THREE.Group;
  coatBackR: THREE.Group;
  slashArc: THREE.Mesh;
  slashArcMat: THREE.MeshBasicMaterial;
  skillRing: THREE.Mesh;
  skillRingMat: THREE.MeshBasicMaterial;
  bladeGlowMat: THREE.MeshStandardMaterial;
  contactShadow: THREE.Mesh;
  setAnimState: (state: HeroAnimState, forceRestart?: boolean) => void;
  updateAnimation: (
    dt: number,
    elapsed: number,
    moveSpeedRatio: number,
    turnRate: number,
  ) => { currentState: HeroAnimState; actionFinished: boolean };
  setArmorVisual: (
    primaryHex: number,
    steelHex: number,
    trimHex: number,
    clothHex: number,
    glowHex: number,
  ) => void;
  getAnimState: () => HeroAnimState;
}

const ONE_SHOT_DURATIONS: Partial<Record<HeroAnimState, number>> = {
  attack: 0.56,
  heavy: 0.86,
  skill: 1.08,
  dodge: 0.48,
  hit: 0.44,
  victory: 1.75,
};

function createBeveledPlate(
  pts: [number, number][],
  depth: number,
  bevelSize = 0.015,
  bevelSegments = 2,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments,
  });
  geo.center();
  return geo;
}

function buildHairCluster(hairMat: THREE.Material, sheenMat: THREE.Material): THREE.Group {
  const hair = new THREE.Group();

  // Smooth sculpted hair crown volume wrapping upper cranium (not covering face)
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.168, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  cap.position.set(0, 0.042, -0.014);
  cap.scale.set(0.95, 1.07, 1.09);
  cap.castShadow = true;
  hair.add(cap);

  // Layered spiky anime locks with sleek tapered cone silhouette
  const spikeGeo = new THREE.ConeGeometry(0.052, 0.25, 7);
  spikeGeo.translate(0, 0.105, 0);

  const lockSpecs: [number, number, number, number, number, number, number, boolean][] = [
    // Sharp forehead bangs framing eyes (center parted dark-fantasy style)
    [-0.102, 0.108, 0.118, 2.24, -0.18, -0.38, 0.84, false],
    [-0.052, 0.128, 0.142, 2.4, 0.06, -0.2, 0.96, true],
    [-0.012, 0.132, 0.145, 2.48, -0.04, -0.06, 0.78, false],
    [0.036, 0.132, 0.138, 2.38, -0.06, 0.22, 0.9, true],
    [0.092, 0.108, 0.118, 2.22, 0.2, 0.4, 0.84, false],
    // Jaw-framing tapered side locks
    [-0.146, 0.062, 0.064, 2.74, -0.1, -0.34, 1.06, true],
    [0.146, 0.062, 0.064, 2.74, 0.1, 0.34, 1.06, false],
    [-0.142, 0.02, -0.01, 2.55, -0.28, -0.45, 0.95, false],
    [0.142, 0.02, -0.01, 2.55, 0.28, 0.45, 0.95, true],
    // Sweeping crown spikes
    [0, 0.19, 0.025, -0.78, 0, 0.05, 1.12, true],
    [-0.072, 0.18, -0.008, -0.88, -0.22, 0.28, 1.0, false],
    [0.072, 0.18, -0.008, -0.88, 0.22, -0.28, 1.0, true],
    [-0.038, 0.19, -0.06, -1.18, -0.12, 0.14, 1.04, false],
    [0.038, 0.19, -0.06, -1.18, 0.12, -0.14, 1.04, false],
    // Dramatic flared rear anime spikes & nape layers
    [0, 0.095, -0.145, -1.72, 0, 0, 1.26, true],
    [-0.092, 0.065, -0.135, -1.84, -0.32, 0.34, 1.14, false],
    [0.092, 0.065, -0.135, -1.84, 0.32, -0.34, 1.14, true],
    [-0.06, -0.018, -0.132, -2.16, -0.2, 0.22, 1.08, false],
    [0.06, -0.018, -0.132, -2.16, 0.2, -0.22, 1.08, false],
    [0, -0.048, -0.125, -2.35, 0, 0, 1.0, true],
  ];

  for (const [x, y, z, rx, ry, rz, s, useSheen] of lockSpecs) {
    const spike = new THREE.Mesh(spikeGeo, useSheen ? sheenMat : hairMat);
    spike.position.set(x, y, z);
    spike.rotation.set(rx, ry, rz);
    spike.scale.set(s * 0.92, s * 1.1, s * 0.72);
    spike.castShadow = true;
    hair.add(spike);
  }

  return hair;
}

function buildRuneGreatsword(
  obsidianMat: THREE.Material,
  steelMat: THREE.Material,
  goldMat: THREE.Material,
  leatherMat: THREE.Material,
  bladeGlowMat: THREE.MeshStandardMaterial,
): { group: THREE.Group; shards: THREE.Mesh[] } {
  const sword = new THREE.Group();
  sword.name = 'VoidfangSword';

  // Ridged wrapped leather grip with gold rings
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.031, 0.36, 12),
    leatherMat,
  );
  grip.position.y = 0.0;
  sword.add(grip);

  for (const ry of [-0.11, -0.02, 0.07]) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.03, 0.006, 6, 12),
      goldMat,
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = ry;
    sword.add(band);
  }

  // Ornate crowned pommel + glowing violet crystal core
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 1), goldMat);
  pommel.position.y = -0.21;
  pommel.scale.set(0.95, 1.38, 0.72);
  sword.add(pommel);

  const pommelRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.048, 0.007, 6, 14),
    obsidianMat,
  );
  pommelRing.position.y = -0.29;
  sword.add(pommelRing);

  const pommelGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), bladeGlowMat);
  pommelGem.position.y = -0.21;
  sword.add(pommelGem);

  // Twin-winged horned crossguard with gold filigree edge
  const guardGeo = createBeveledPlate(
    [
      [0, -0.05],
      [0.29, 0.06],
      [0.23, 0.14],
      [0.11, 0.06],
      [0, 0.11],
      [-0.11, 0.06],
      [-0.23, 0.14],
      [-0.29, 0.06],
    ],
    0.052,
    0.014,
  );
  const guard = new THREE.Mesh(guardGeo, obsidianMat);
  guard.position.y = 0.2;
  guard.castShadow = true;
  sword.add(guard);

  const guardGoldTrim = new THREE.Mesh(
    createBeveledPlate(
      [
        [0, -0.02],
        [0.25, 0.075],
        [0.21, 0.105],
        [0.08, 0.035],
        [0, 0.075],
        [-0.08, 0.035],
        [-0.21, 0.105],
        [-0.25, 0.075],
      ],
      0.062,
      0.006,
    ),
    goldMat,
  );
  guardGoldTrim.position.y = 0.21;
  sword.add(guardGoldTrim);

  // Upward fang horns flanking blade base
  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.16, 6), goldMat);
    fang.position.set(side * 0.24, 0.31, 0);
    fang.rotation.z = -side * 0.32;
    sword.add(fang);
  }

  const guardGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), bladeGlowMat);
  guardGem.position.set(0, 0.22, 0);
  guardGem.scale.set(0.88, 1.25, 0.85);
  sword.add(guardGem);

  // Sharply beveled honed-steel outer greatsword blade (wider heroic silhouette)
  const bladeGeo = createBeveledPlate(
    [
      [-0.076, 0.0],
      [0.076, 0.0],
      [0.108, 0.44],
      [0.076, 1.18],
      [0.0, 1.48],
      [-0.076, 1.18],
      [-0.108, 0.44],
    ],
    0.026,
    0.015,
  );
  const blade = new THREE.Mesh(bladeGeo, steelMat);
  blade.position.y = 0.94;
  blade.castShadow = true;
  sword.add(blade);

  // Obsidian inner fuller plate
  const fullerGeo = createBeveledPlate(
    [
      [-0.03, 0.0],
      [0.03, 0.0],
      [0.04, 0.86],
      [0.0, 1.06],
      [-0.04, 0.86],
    ],
    0.04,
    0.006,
  );
  const fuller = new THREE.Mesh(fullerGeo, obsidianMat);
  fuller.position.y = 0.78;
  sword.add(fuller);

  // Luminous violet rune outer razor rim
  const runeEdgeGeo = createBeveledPlate(
    [
      [-0.098, 0.0],
      [0.098, 0.0],
      [0.122, 0.42],
      [0.088, 1.15],
      [0.0, 1.53],
      [-0.088, 1.15],
      [-0.122, 0.42],
    ],
    0.007,
    0.004,
  );
  const runeEdge = new THREE.Mesh(runeEdgeGeo, bladeGlowMat);
  runeEdge.position.y = 0.96;
  sword.add(runeEdge);

  // Central glowing rune spine & decorative chevron notches
  const runeVein = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.92, 0.06),
    bladeGlowMat,
  );
  runeVein.position.y = 0.78;
  sword.add(runeVein);

  for (const ny of [0.46, 0.72, 0.98]) {
    const notch = new THREE.Mesh(
      new THREE.BoxGeometry(0.082, 0.016, 0.056),
      goldMat,
    );
    notch.position.y = ny;
    sword.add(notch);
  }

  // Subtle floating arcane rune shards flanking the greatsword
  const shards: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), bladeGlowMat);
    const side = i % 2 === 0 ? -1 : 1;
    shard.position.set(side * (0.17 + (i > 1 ? 0.03 : 0)), 0.65 + i * 0.22, side * 0.04);
    shard.scale.set(0.65, 1.9, 0.55);
    sword.add(shard);
    shards.push(shard);
  }

  return { group: sword, shards };
}

export function createShadowHunter(textures: ProceduralTextureSet): HeroRig {
  const root = new THREE.Group();
  root.name = 'ShadowHunterHero';

  // Semi-realistic PBR Materials with smooth metallic sheen & crisp contrast
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xeacbb9,
    roughness: 0.62,
    metalness: 0.03,
    envMapIntensity: 0.65,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x131728,
    roughness: 0.42,
    metalness: 0.22,
    envMapIntensity: 0.95,
  });

  const hairSheenMat = new THREE.MeshStandardMaterial({
    color: 0x2c3460,
    roughness: 0.3,
    metalness: 0.36,
    envMapIntensity: 1.15,
  });

  const obsidianArmorMat = new THREE.MeshStandardMaterial({
    color: 0x1d2336,
    roughness: 0.24,
    metalness: 0.88,
    envMapIntensity: 1.42,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x7a88a8,
    roughness: 0.16,
    metalness: 0.95,
    envMapIntensity: 1.55,
  });

  const coatClothMat = new THREE.MeshStandardMaterial({
    color: 0x181326,
    roughness: 0.84,
    metalness: 0.08,
    envMapIntensity: 0.55,
    side: THREE.DoubleSide,
  });

  const coatLiningMat = new THREE.MeshStandardMaterial({
    color: 0x5b21b6,
    emissive: 0x3b0764,
    emissiveIntensity: 0.52,
    roughness: 0.62,
    metalness: 0.18,
    side: THREE.DoubleSide,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x2c2026,
    roughness: 0.56,
    metalness: 0.16,
    envMapIntensity: 0.72,
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd8b366,
    roughness: 0.2,
    metalness: 0.94,
    envMapIntensity: 1.48,
  });

  const bladeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xe9d5ff,
    emissive: 0x9333ea,
    emissiveIntensity: 2.6,
    roughness: 0.14,
    metalness: 0.4,
  });

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0xf3e8ff });
  const irisGlowMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });

  // Ground contact shadow plane directly beneath hero boots
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: textures.shadowBlob,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  // Expanding ground rune ring for Skill Cast animation
  const skillRingMat = new THREE.MeshBasicMaterial({
    map: textures.runeCircle,
    color: 0xc084fc,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const skillRing = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), skillRingMat);
  skillRing.rotation.x = -Math.PI / 2;
  skillRing.position.y = 0.07;
  root.add(skillRing);

  // Translucent energy slash arc ribbon
  const slashArcMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const slashArc = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 2.55, 20, 1, -Math.PI * 0.65, Math.PI * 1.15),
    slashArcMat,
  );
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.position.set(0, 1.18, 0.2);
  root.add(slashArc);

  // ── Articulated Hierarchy (Bottom-center grounded at y = 0) ──────────────
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.96; // Hip height
  root.add(bodyPivot);

  // Pelvis / Armored Belt Base
  const pelvis = new THREE.Mesh(
    createBeveledPlate(
      [
        [-0.17, -0.09],
        [0.17, -0.09],
        [0.2, 0.09],
        [-0.2, 0.09],
      ],
      0.21,
      0.015,
    ),
    leatherMat,
  );
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  // Ornate horned belt buckle
  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), goldTrimMat);
  buckle.position.set(0, 0.02, 0.13);
  buckle.scale.set(1.2, 0.85, 0.55);
  bodyPivot.add(buckle);

  const buckleGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), bladeGlowMat);
  buckleGem.position.set(0, 0.02, 0.155);
  bodyPivot.add(buckleGem);

  // 4-panel Split Longcoat Tails (pivot at belt waist)
  const buildCoatTail = (w: number, h: number, lining: boolean) => {
    const grp = new THREE.Group();
    const outerGeo = new THREE.PlaneGeometry(w, h);
    outerGeo.translate(0, -h / 2, 0);
    const outer = new THREE.Mesh(outerGeo, coatClothMat);
    outer.castShadow = true;
    grp.add(outer);

    if (lining) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.015, 0.035, 0.02), goldTrimMat);
      trim.position.y = -h + 0.02;
      grp.add(trim);
    }
    return grp;
  };

  const coatFrontL = buildCoatTail(0.18, 0.56, true);
  coatFrontL.position.set(-0.15, -0.02, 0.125);
  coatFrontL.rotation.y = -0.35;
  bodyPivot.add(coatFrontL);

  const coatFrontR = buildCoatTail(0.18, 0.56, true);
  coatFrontR.position.set(0.15, -0.02, 0.125);
  coatFrontR.rotation.y = 0.35;
  bodyPivot.add(coatFrontR);

  const coatBackL = buildCoatTail(0.24, 0.72, true);
  coatBackL.position.set(-0.13, -0.02, -0.12);
  coatBackL.rotation.y = 0.12;
  bodyPivot.add(coatBackL);

  const coatBackR = buildCoatTail(0.24, 0.72, true);
  coatBackR.position.set(0.13, -0.02, -0.12);
  coatBackR.rotation.y = -0.12;
  bodyPivot.add(coatBackR);

  // ── Torso & Armored Chest ────────────────────────────────────────────────
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  bodyPivot.add(torso);

  // Tapered anime waist / abdomen with segmented lames
  const abdomen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.182, 0.148, 0.3, 14),
    coatClothMat,
  );
  abdomen.position.y = 0.14;
  abdomen.scale.set(1.12, 1, 0.78);
  abdomen.castShadow = true;
  torso.add(abdomen);

  for (let i = 0; i < 2; i++) {
    const lame = new THREE.Mesh(
      createBeveledPlate(
        [
          [-0.135, -0.025],
          [0.135, -0.025],
          [0.155, 0.025],
          [-0.155, 0.025],
        ],
        0.16,
        0.01,
      ),
      obsidianArmorMat,
    );
    lame.position.set(0, 0.11 + i * 0.075, 0.025);
    lame.castShadow = true;
    torso.add(lame);
  }

  // Broad heroic sculpted chestplate (smooth beveled gothic silhouette)
  const chestPlate = new THREE.Mesh(
    createBeveledPlate(
      [
        [-0.175, -0.165],
        [0.175, -0.165],
        [0.275, 0.12],
        [0.17, 0.215],
        [-0.17, 0.215],
        [-0.275, 0.12],
      ],
      0.245,
      0.026,
    ),
    obsidianArmorMat,
  );
  chestPlate.position.y = 0.41;
  chestPlate.castShadow = true;
  torso.add(chestPlate);

  // Sculpted steel pectoral ridges for realistic layered armor
  for (const side of [-1, 1]) {
    const pec = new THREE.Mesh(
      createBeveledPlate(
        [
          [0, -0.055],
          [side * 0.16, -0.02],
          [side * 0.19, 0.065],
          [side * 0.02, 0.08],
        ],
        0.05,
        0.012,
      ),
      steelMat,
    );
    pec.position.set(side * 0.018, 0.46, 0.126);
    torso.add(pec);
  }

  // Monarch gold chest chevron accent & glowing amethyst heart crystal
  const chestTrim = new THREE.Mesh(
    createBeveledPlate(
      [
        [0, -0.125],
        [0.155, 0.055],
        [0.095, 0.098],
        [0, -0.045],
        [-0.095, 0.098],
        [-0.155, 0.055],
      ],
      0.038,
      0.008,
    ),
    goldTrimMat,
  );
  chestTrim.position.set(0, 0.425, 0.148);
  torso.add(chestTrim);

  const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), bladeGlowMat);
  coreGem.position.set(0, 0.445, 0.172);
  coreGem.scale.set(0.86, 1.32, 0.65);
  torso.add(coreGem);

  // Diagonal leather harness strap with metal clasp
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.055, 0.305), leatherMat);
  strap.position.set(0, 0.36, 0);
  strap.rotation.z = 0.68;
  torso.add(strap);

  const strapClasp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.04), goldTrimMat);
  strapClasp.position.set(-0.08, 0.29, 0.158);
  strapClasp.rotation.z = 0.68;
  torso.add(strapClasp);

  // Flared high dark-fantasy collar framing neck & chin
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.172, 0.135, 0.18, 14, 1, true, Math.PI * 0.22, Math.PI * 1.56),
    coatClothMat,
  );
  collar.position.set(0, 0.6, -0.01);
  collar.rotation.y = Math.PI;
  torso.add(collar);

  const collarRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.162, 0.016, 8, 18, Math.PI * 1.42),
    goldTrimMat,
  );
  collarRim.position.set(0, 0.68, -0.01);
  collarRim.rotation.x = Math.PI / 2;
  collarRim.rotation.z = Math.PI * 0.8;
  torso.add(collarRim);

  // Subtle rotating Monarch Shadow Halo floating behind upper back
  const monarchHalo = new THREE.Group();
  monarchHalo.position.set(0, 0.54, -0.25);
  torso.add(monarchHalo);

  const haloOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.011, 8, 36),
    haloMat,
  );
  monarchHalo.add(haloOuter);

  const haloInner = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.31, 6),
    haloMat,
  );
  monarchHalo.add(haloInner);

  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), bladeGlowMat);
    pip.position.set(Math.cos(angle) * 0.42, Math.sin(angle) * 0.42, 0);
    monarchHalo.add(pip);
  }

  // ── Articulated Flowing Shadow Scarf / Cape ──────────────────────────────
  const capeSeg1 = new THREE.Group();
  capeSeg1.position.set(0, 0.56, -0.155);
  torso.add(capeSeg1);

  const capeUpperGeo = new THREE.BoxGeometry(0.62, 0.57, 0.034);
  capeUpperGeo.translate(0, -0.285, 0);
  const capeUpper = new THREE.Mesh(capeUpperGeo, coatClothMat);
  capeUpper.castShadow = true;
  capeSeg1.add(capeUpper);

  const capeUpperInner = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.54),
    coatLiningMat,
  );
  capeUpperInner.position.set(0, -0.28, 0.02);
  capeSeg1.add(capeUpperInner);

  for (const side of [-1, 1]) {
    const edgeGold = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.55, 0.042), goldTrimMat);
    edgeGold.position.set(side * 0.295, -0.28, 0);
    capeSeg1.add(edgeGold);
  }

  const capeSeg2 = new THREE.Group();
  capeSeg2.position.set(0, -0.56, 0);
  capeSeg1.add(capeSeg2);

  const capeLowerGeo = createBeveledPlate(
    [
      [-0.31, 0.36],
      [0.31, 0.36],
      [0.44, -0.26],
      [0.16, -0.1],
      [0, -0.38],
      [-0.16, -0.12],
      [-0.44, -0.28],
    ],
    0.018,
    0.005,
  );
  capeLowerGeo.translate(0, -0.36, 0);
  const capeLower = new THREE.Mesh(capeLowerGeo, coatClothMat);
  capeLower.castShadow = true;
  capeSeg2.add(capeLower);

  const capeTrimGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.48, 0.036),
    bladeGlowMat,
  );
  capeTrimGlow.position.set(0, -0.34, -0.012);
  capeSeg2.add(capeTrimGlow);

  // ── Head, Sculpted Face & Dynamic Layered Anime Hair ─────────────────────
  const head = new THREE.Group();
  head.position.set(0, 0.65, 0.01);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.074, 0.14, 12), skinMat);
  neck.position.y = 0.02;
  head.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.17;
  head.add(headPivot);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.138, 18, 14), skinMat);
  cranium.scale.set(0.92, 1.05, 0.98);
  cranium.castShadow = true;
  headPivot.add(cranium);

  // Sculpted tapered anime jawline & subtle nose bridge
  const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.112, 0.16, 10), skinMat);
  jaw.rotation.x = Math.PI;
  jaw.position.set(0, -0.085, 0.035);
  jaw.scale.set(0.92, 0.95, 0.85);
  headPivot.add(jaw);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.05, 5), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.032, 0.138);
  headPivot.add(nose);

  // Sharp luminous violet anime eyes with dual-layer iris & starlight glint
  for (const side of [-1, 1]) {
    const lash = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.012, 0.022),
      hairMat,
    );
    lash.position.set(side * 0.052, 0.01, 0.126);
    lash.rotation.z = side * 0.13;
    headPivot.add(lash);

    const iris = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.02, 0.016),
      irisGlowMat,
    );
    iris.position.set(side * 0.052, -0.004, 0.122);
    iris.rotation.z = side * 0.08;
    headPivot.add(iris);

    const glint = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.012, 0.018),
      eyeGlowMat,
    );
    glint.position.set(side * 0.048, -0.001, 0.125);
    headPivot.add(glint);
  }

  // Layered spiky anime hair
  headPivot.add(buildHairCluster(hairMat, hairSheenMat));

  // ── Arms & Asymmetrical Armored Pauldrons ────────────────────────────────
  const buildArm = (isLeft: boolean) => {
    const sign = isLeft ? -1 : 1;
    const shoulder = new THREE.Group();
    shoulder.position.set(sign * 0.31, 0.5, 0);
    torso.add(shoulder);

    // Sculpted layered beveled pauldron with gold edge trim on both sides
    const pauldronGeo = createBeveledPlate(
      isLeft
        ? [
            [-0.155, -0.09],
            [0.15, -0.05],
            [0.195, 0.11],
            [0.0, 0.18],
            [-0.175, 0.09],
          ]
        : [
            [-0.13, -0.07],
            [0.135, -0.07],
            [0.155, 0.1],
            [-0.12, 0.125],
          ],
      0.24,
      0.018,
    );
    const pauldron = new THREE.Mesh(pauldronGeo, obsidianArmorMat);
    pauldron.position.set(sign * 0.02, 0.05, 0);
    pauldron.rotation.z = -sign * 0.38;
    pauldron.castShadow = true;
    shoulder.add(pauldron);

    const pRim = new THREE.Mesh(
      new THREE.BoxGeometry(isLeft ? 0.32 : 0.27, 0.024, 0.255),
      goldTrimMat,
    );
    pRim.position.set(sign * 0.02, -0.015, 0);
    pRim.rotation.z = -sign * 0.38;
    shoulder.add(pRim);

    if (isLeft) {
      const pSpike = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.19, 6), steelMat);
      pSpike.position.set(-0.11, 0.19, 0);
      pSpike.rotation.z = 0.56;
      shoulder.add(pSpike);

      const pSpikeBack = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.13, 6), goldTrimMat);
      pSpikeBack.position.set(-0.13, 0.12, -0.08);
      pSpikeBack.rotation.set(-0.35, 0, 0.72);
      shoulder.add(pSpikeBack);

      const pRune = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.25), bladeGlowMat);
      pRune.position.set(-0.02, 0.045, 0);
      pRune.rotation.z = 0.38;
      shoulder.add(pRune);
    }

    // Upper sleeve with leather strap
    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.074, 0.063, 0.3, 12),
      coatClothMat,
    );
    upperArm.position.y = -0.15;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const bicepBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.011, 6, 12),
      goldTrimMat,
    );
    bicepBand.rotation.x = Math.PI / 2;
    bicepBand.position.y = -0.16;
    shoulder.add(bicepBand);

    // Elbow pivot
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    shoulder.add(elbow);

    // Faceted steel elbow cop
    const elbowGuard = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 1), steelMat);
    elbowGuard.position.set(0, 0, -0.042);
    elbow.add(elbowGuard);

    // Gauntlet forearm with glowing rune strip
    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.055, 0.28, 12),
      obsidianArmorMat,
    );
    forearm.position.y = -0.14;
    forearm.castShadow = true;
    elbow.add(forearm);

    const bracerGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.16, 0.024),
      bladeGlowMat,
    );
    bracerGlow.position.set(sign * 0.058, -0.14, 0.02);
    elbow.add(bracerGlow);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.045, 12), goldTrimMat);
    cuff.position.y = -0.24;
    elbow.add(cuff);

    // Armored hand gauntlet
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.098, 0.09), steelMat);
    hand.position.y = -0.31;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(true);
  const rightArm = buildArm(false);

  // Attach upgraded Voidfang Rune Greatsword to right hand weapon pivot
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.32, 0.03);
  weaponPivot.rotation.x = Math.PI * 0.45;
  rightArm.elbow.add(weaponPivot);

  const swordBuilt = buildRuneGreatsword(
    obsidianArmorMat,
    steelMat,
    goldTrimMat,
    leatherMat,
    bladeGlowMat,
  );
  weaponPivot.add(swordBuilt.group);
  const bladeShards = swordBuilt.shards;

  // ── Legs & Armored Greaves/Boots ─────────────────────────────────────────
  const buildLeg = (isLeft: boolean) => {
    const sign = isLeft ? -1 : 1;
    const hip = new THREE.Group();
    hip.position.set(sign * 0.125, -0.04, 0);
    bodyPivot.add(hip);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.096, 0.076, 0.44, 12),
      coatClothMat,
    );
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    hip.add(thigh);

    const thighPlate = new THREE.Mesh(
      createBeveledPlate(
        [
          [-0.056, -0.12],
          [0.056, -0.12],
          [0.068, 0.11],
          [-0.068, 0.11],
        ],
        0.042,
        0.01,
      ),
      obsidianArmorMat,
    );
    thighPlate.position.set(sign * 0.032, -0.2, 0.068);
    hip.add(thighPlate);

    const thighTrim = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.022, 0.048), goldTrimMat);
    thighTrim.position.set(sign * 0.032, -0.09, 0.07);
    hip.add(thighTrim);

    // Knee pivot
    const knee = new THREE.Group();
    knee.position.y = -0.44;
    hip.add(knee);

    const kneeGuard = new THREE.Mesh(new THREE.OctahedronGeometry(0.078, 1), steelMat);
    kneeGuard.position.set(0, 0, 0.058);
    kneeGuard.scale.set(0.95, 1.18, 0.74);
    knee.add(kneeGuard);

    // Tapered smooth greave with shin ridge
    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.079, 0.06, 0.4, 12),
      obsidianArmorMat,
    );
    shin.position.y = -0.2;
    shin.castShadow = true;
    knee.add(shin);

    const shinRidge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.34, 0.024), steelMat);
    shinRidge.position.set(0, -0.2, 0.072);
    knee.add(shinRidge);

    // Armored sabaton boot foot (flush bottom at -0.48 relative to knee -> total leg 0.92 + bodyPivot 0.96 -> sole at y = 0!)
    const boot = new THREE.Mesh(
      createBeveledPlate(
        [
          [-0.065, -0.06],
          [0.065, -0.06],
          [0.076, 0.08],
          [0.048, 0.17],
          [-0.048, 0.17],
          [-0.076, 0.08],
        ],
        0.095,
        0.012,
      ),
      obsidianArmorMat,
    );
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, -0.43, 0.065);
    boot.castShadow = true;
    knee.add(boot);

    const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.026, 0.095), goldTrimMat);
    bootTrim.position.set(0, -0.37, 0.02);
    knee.add(bootTrim);

    return { hip, knee };
  };

  const leftLeg = buildLeg(true);
  const rightLeg = buildLeg(false);

  // ── Animation State Machine (All 10 Blended States) ──────────────────────
  let animState: HeroAnimState = 'idle';
  let actionTimer = 0;
  let slashOpacity = 0;
  let skillRingOpacity = 0;
  let skillRingScale = 0.25;

  const dampJoint = (
    current: number,
    target: number,
    lambda: number,
    dt: number,
  ) => THREE.MathUtils.damp(current, target, lambda, dt);

  const setAnimState = (next: HeroAnimState, forceRestart = false) => {
    if (next === animState && !forceRestart && !ONE_SHOT_DURATIONS[next]) return;
    animState = next;
    if (ONE_SHOT_DURATIONS[next]) {
      actionTimer = 0;
    }
    if (next === 'skill') {
      skillRingScale = 0.22;
      skillRingOpacity = 0.95;
    }
  };

  const updateAnimation = (
    dt: number,
    elapsed: number,
    moveSpeedRatio: number,
    turnRate: number,
  ) => {
    let actionFinished = false;
    const isOneShot = Boolean(ONE_SHOT_DURATIONS[animState]);

    if (isOneShot) {
      actionTimer += dt;
      const dur = ONE_SHOT_DURATIONS[animState]!;
      if (actionTimer >= dur) {
        actionFinished = true;
        animState = moveSpeedRatio > 0.65 ? 'run' : moveSpeedRatio > 0.08 ? 'walk' : 'idle';
        actionTimer = 0;
      }
    }

    // Target pose variables (blended smoothly every frame!)
    let tBodyY = 0.96;
    let tBodyZ = 0;
    let tTorsoX = 0;
    let tTorsoY = 0;
    let tTorsoZ = 0;
    let tHeadX = 0;
    let tHeadY = 0;

    let tLShX = 0.08, tLShZ = 0.18, tLElX = -0.25;
    let tRShX = 0.16, tRShZ = -0.24, tRElX = -0.35;
    let tWepX = Math.PI * 0.45, tWepY = 0, tWepZ = 0;

    let tLHipX = 0, tLKneeX = 0.06;
    let tRHipX = 0, tRKneeX = 0.06;
    let tCape1X = 0.14 + Math.sin(elapsed * 2.2) * 0.06;
    let tCape2X = 0.12 + Math.sin(elapsed * 2.6 - 0.8) * 0.09;
    let tCoatSwing = 0.06;
    let tGlowIntensity = 2.1 + Math.sin(elapsed * 3.8) * 0.35;

    const blendSpeed = isOneShot ? 16 : 11;
    let desiredSlashOpacity = 0;
    let slashRotZ = 0;

    if (animState === 'idle') {
      const b = Math.sin(elapsed * 2.1);
      tBodyY = 0.96 + b * 0.018;
      tTorsoX = 0.04 + b * 0.02;
      tTorsoY = -0.14;
      tHeadY = 0.14 + Math.sin(elapsed * 0.9) * 0.06;
      tLShX = 0.12;
      tLShZ = 0.2;
      tLElX = -0.34;
      tRShX = 0.18 + b * 0.04;
      tRShZ = -0.26;
      tRElX = -0.45;
      tWepX = Math.PI * 0.62;
      tWepZ = -0.18;
      tLHipX = -0.06;
      tRHipX = 0.08;
      tLKneeX = 0.1;
      tRKneeX = 0.08;
    } else if (animState === 'walk') {
      const p = elapsed * 6.8;
      tBodyY = 0.955 + Math.abs(Math.sin(p)) * 0.04;
      tTorsoX = 0.1;
      tTorsoY = Math.sin(p) * 0.12;
      tLHipX = Math.sin(p) * 0.56;
      tLKneeX = Math.max(0.05, -Math.cos(p) * 0.5 + 0.18);
      tRHipX = -Math.sin(p) * 0.56;
      tRKneeX = Math.max(0.05, Math.cos(p) * 0.5 + 0.18);
      tLShX = -Math.sin(p) * 0.36;
      tLElX = -0.32;
      tRShX = Math.sin(p) * 0.22 + 0.15;
      tRElX = -0.38;
      tWepX = Math.PI * 0.72;
      tCape1X = 0.32 + Math.sin(p * 2) * 0.08;
      tCape2X = 0.28 + Math.sin(p * 2 - 0.7) * 0.12;
      tCoatSwing = 0.22 + Math.sin(p) * 0.12;
    } else if (animState === 'run') {
      const p = elapsed * 11.4;
      tBodyY = 0.93 + Math.abs(Math.sin(p)) * 0.075;
      tTorsoX = 0.28;
      tTorsoY = Math.sin(p) * 0.18;
      tTorsoZ = THREE.MathUtils.clamp(-turnRate * 0.14, -0.22, 0.22);
      tHeadX = -0.2;
      tLHipX = Math.sin(p) * 0.92;
      tLKneeX = Math.max(0.12, -Math.cos(p) * 0.85 + 0.42);
      tRHipX = -Math.sin(p) * 0.92;
      tRKneeX = Math.max(0.12, Math.cos(p) * 0.85 + 0.42);
      tLShX = -Math.sin(p) * 0.72;
      tLElX = -0.68;
      // Trail the rune greatsword heroically behind during sprint
      tRShX = 0.58;
      tRShZ = -0.45;
      tRElX = -0.25;
      tWepX = Math.PI * 0.92;
      tCape1X = 0.68 + Math.sin(p * 2) * 0.14;
      tCape2X = 0.45 + Math.cos(p * 2) * 0.18;
      tCoatSwing = 0.52;
    } else if (animState === 'turn') {
      const dir = Math.sin(elapsed * 5.0);
      tTorsoY = dir * 0.55;
      tTorsoZ = -dir * 0.22;
      tHeadY = -dir * 0.25;
      tLShX = 0.15;
      tLShZ = 0.35;
      tRShX = 0.25;
      tRShZ = -0.35;
      tLHipX = -dir * 0.22;
      tRHipX = dir * 0.22;
      tLKneeX = 0.22;
      tRKneeX = 0.22;
      tCape1X = 0.42;
      tCape2X = 0.38;
    } else if (animState === 'attack') {
      const t = actionTimer / ONE_SHOT_DURATIONS.attack!;
      if (t < 0.32) {
        // Wind-up coil
        tTorsoY = -0.78;
        tTorsoX = -0.05;
        tRShX = -0.65;
        tRShZ = -0.95;
        tRElX = -0.45;
        tWepX = Math.PI * 0.3;
        tLHipX = -0.25;
        tRHipX = 0.28;
      } else if (t < 0.72) {
        // Fast sweeping horizontal slash
        const s = (t - 0.32) / 0.4;
        tBodyZ = 0.28 * Math.sin(s * Math.PI);
        tTorsoY = THREE.MathUtils.lerp(-0.78, 0.92, s);
        tTorsoX = 0.22;
        tRShX = -0.25;
        tRShZ = THREE.MathUtils.lerp(-0.95, 0.65, s);
        tRElX = -0.15;
        tWepX = Math.PI * 0.48;
        tWepY = -0.5;
        tLShX = 0.35;
        tLShZ = 0.48;
        tLHipX = 0.42;
        tLKneeX = 0.28;
        tRHipX = -0.38;
        tCape1X = 0.65;
        tGlowIntensity = 4.6;
        desiredSlashOpacity = Math.sin(s * Math.PI) * 0.88;
        slashRotZ = THREE.MathUtils.lerp(-1.2, 1.4, s);
      } else {
        // Follow-through recovery
        tTorsoY = 0.45;
        tRShX = -0.05;
        tRShZ = 0.35;
        tWepX = Math.PI * 0.55;
      }
    } else if (animState === 'heavy') {
      const t = actionTimer / ONE_SHOT_DURATIONS.heavy!;
      if (t < 0.42) {
        // Leap overhead wind-up
        const w = t / 0.42;
        tBodyY = 0.96 + Math.sin(w * Math.PI) * 0.58;
        tTorsoX = -0.25;
        tRShX = -2.25;
        tRShZ = -0.18;
        tRElX = -0.25;
        tLShX = -2.0;
        tLShZ = 0.22;
        tLElX = -0.35;
        tWepX = Math.PI * 0.22;
        tLHipX = 0.35;
        tLKneeX = 0.72;
        tRHipX = -0.22;
        tRKneeX = 0.6;
        tGlowIntensity = 4.2;
      } else if (t < 0.68) {
        // Devastating slam cleave
        const s = (t - 0.42) / 0.26;
        tBodyY = 0.86;
        tBodyZ = 0.36;
        tTorsoX = 0.45;
        tRShX = THREE.MathUtils.lerp(-2.25, 0.35, s);
        tRShZ = -0.08;
        tRElX = -0.1;
        tLShX = -0.2;
        tWepX = Math.PI * 0.62;
        tLHipX = 0.58;
        tLKneeX = 0.48;
        tRHipX = -0.5;
        tRKneeX = 0.25;
        tCape1X = 0.88;
        tGlowIntensity = 5.4;
        desiredSlashOpacity = Math.sin(s * Math.PI) * 0.96;
        slashRotZ = THREE.MathUtils.lerp(-0.5, 2.2, s);
      } else {
        tBodyY = 0.9;
        tTorsoX = 0.28;
        tRShX = 0.3;
        tLHipX = 0.35;
        tRHipX = -0.25;
      }
    } else if (animState === 'skill') {
      const t = actionTimer / ONE_SHOT_DURATIONS.skill!;
      // Shadow Commander Raise Spell pose
      tBodyY = 1.0 + Math.sin(t * Math.PI) * 0.14;
      tTorsoX = -0.14;
      tHeadX = -0.12;
      tRShX = -2.1;
      tRShZ = -0.28;
      tRElX = -0.18;
      tWepX = Math.PI * 0.12;
      tLShX = -0.95;
      tLShZ = 0.42;
      tLElX = -0.2;
      tLHipX = -0.12;
      tRHipX = 0.14;
      tCape1X = 0.72;
      tCape2X = 0.48;
      tGlowIntensity = 5.6;
      skillRingScale = THREE.MathUtils.lerp(0.28, 1.55, Math.min(t * 1.15, 1));
      skillRingOpacity = Math.sin(t * Math.PI) * 0.95;
    } else if (animState === 'dodge') {
      const t = actionTimer / ONE_SHOT_DURATIONS.dodge!;
      tBodyY = 0.78;
      tBodyZ = Math.sin(t * Math.PI) * 0.8;
      tTorsoX = 0.72;
      tTorsoZ = 0.24;
      tRShX = 0.9;
      tRShZ = -0.5;
      tLShX = -0.75;
      tLHipX = 0.65;
      tLKneeX = 0.92;
      tRHipX = -0.68;
      tRKneeX = 0.62;
      tCape1X = 1.05;
      tCape2X = 0.65;
      tCoatSwing = 0.85;
      tGlowIntensity = 3.8;
    } else if (animState === 'hit') {
      const t = actionTimer / ONE_SHOT_DURATIONS.hit!;
      const recoil = Math.sin(t * Math.PI);
      tTorsoX = -0.36 * recoil;
      tHeadX = -0.28 * recoil;
      tLShX = -0.6 * recoil;
      tLShZ = 0.65 * recoil;
      tRShX = -0.3 * recoil;
      tRShZ = -0.55 * recoil;
      tLHipX = -0.25 * recoil;
      tRHipX = 0.18 * recoil;
      tCape1X = -0.2;
      tBodyZ = -0.18 * recoil;
    } else if (animState === 'victory') {
      const t = actionTimer / ONE_SHOT_DURATIONS.victory!;
      tBodyY = 0.96 + Math.sin(elapsed * 2.4) * 0.015;
      tTorsoX = -0.06;
      tTorsoY = 0.2;
      tHeadX = -0.08;
      tRShX = -1.65 + Math.sin(t * Math.PI) * 0.18;
      tRShZ = -0.45;
      tRElX = -0.42;
      tWepX = Math.PI * 0.1;
      tLShX = 0.18;
      tLShZ = 0.36;
      tLElX = -0.82;
      tLHipX = -0.16;
      tRHipX = 0.16;
      tCape1X = 0.38;
      tGlowIntensity = 3.6 + Math.sin(elapsed * 6.0) * 0.5;
    }

    // Apply smooth exponential damping to all articulated joints
    bodyPivot.position.y = dampJoint(bodyPivot.position.y, tBodyY, blendSpeed, dt);
    bodyPivot.position.z = dampJoint(bodyPivot.position.z, tBodyZ, blendSpeed, dt);

    torso.rotation.x = dampJoint(torso.rotation.x, tTorsoX, blendSpeed, dt);
    torso.rotation.y = dampJoint(torso.rotation.y, tTorsoY, blendSpeed, dt);
    torso.rotation.z = dampJoint(torso.rotation.z, tTorsoZ, blendSpeed, dt);

    head.rotation.x = dampJoint(head.rotation.x, tHeadX, blendSpeed, dt);
    head.rotation.y = dampJoint(head.rotation.y, tHeadY, blendSpeed, dt);

    leftArm.shoulder.rotation.x = dampJoint(leftArm.shoulder.rotation.x, tLShX, blendSpeed, dt);
    leftArm.shoulder.rotation.z = dampJoint(leftArm.shoulder.rotation.z, tLShZ, blendSpeed, dt);
    leftArm.elbow.rotation.x = dampJoint(leftArm.elbow.rotation.x, tLElX, blendSpeed, dt);

    rightArm.shoulder.rotation.x = dampJoint(rightArm.shoulder.rotation.x, tRShX, blendSpeed, dt);
    rightArm.shoulder.rotation.z = dampJoint(rightArm.shoulder.rotation.z, tRShZ, blendSpeed, dt);
    rightArm.elbow.rotation.x = dampJoint(rightArm.elbow.rotation.x, tRElX, blendSpeed, dt);

    weaponPivot.rotation.x = dampJoint(weaponPivot.rotation.x, tWepX, blendSpeed + 2, dt);
    weaponPivot.rotation.y = dampJoint(weaponPivot.rotation.y, tWepY, blendSpeed + 2, dt);
    weaponPivot.rotation.z = dampJoint(weaponPivot.rotation.z, tWepZ, blendSpeed + 2, dt);

    leftLeg.hip.rotation.x = dampJoint(leftLeg.hip.rotation.x, tLHipX, blendSpeed, dt);
    leftLeg.knee.rotation.x = dampJoint(leftLeg.knee.rotation.x, tLKneeX, blendSpeed, dt);
    rightLeg.hip.rotation.x = dampJoint(rightLeg.hip.rotation.x, tRHipX, blendSpeed, dt);
    rightLeg.knee.rotation.x = dampJoint(rightLeg.knee.rotation.x, tRKneeX, blendSpeed, dt);

    capeSeg1.rotation.x = dampJoint(capeSeg1.rotation.x, tCape1X, 9, dt);
    capeSeg2.rotation.x = dampJoint(capeSeg2.rotation.x, tCape2X, 8, dt);

    coatFrontL.rotation.x = dampJoint(coatFrontL.rotation.x, -tCoatSwing * 0.45, 9, dt);
    coatFrontR.rotation.x = dampJoint(coatFrontR.rotation.x, -tCoatSwing * 0.45, 9, dt);
    coatBackL.rotation.x = dampJoint(coatBackL.rotation.x, tCoatSwing, 9, dt);
    coatBackR.rotation.x = dampJoint(coatBackR.rotation.x, tCoatSwing, 9, dt);

    bladeGlowMat.emissiveIntensity = dampJoint(
      bladeGlowMat.emissiveIntensity,
      tGlowIntensity,
      10,
      dt,
    );

    // Update energy slash arc visual
    slashOpacity = dampJoint(slashOpacity, desiredSlashOpacity, 18, dt);
    slashArcMat.opacity = slashOpacity;
    if (desiredSlashOpacity > 0.05) {
      slashArc.rotation.z = slashRotZ;
      slashArc.scale.setScalar(animState === 'heavy' ? 1.28 : 1.0);
    }

    // Update expanding ground rune circle on skill cast
    if (animState !== 'skill') {
      skillRingOpacity = dampJoint(skillRingOpacity, 0, 6, dt);
    }
    skillRingMat.opacity = skillRingOpacity;
    skillRing.scale.setScalar(skillRingScale);
    skillRing.rotation.z = elapsed * 0.85;

    // Animate subtle rotating Monarch Shadow Halo & floating Voidfang blade shards
    monarchHalo.rotation.z = elapsed * 0.65;
    haloInner.rotation.z = -elapsed * 1.15;
    haloMat.opacity = animState === 'skill' ? 0.88 : animState === 'heavy' ? 0.72 : 0.44 + Math.sin(elapsed * 2.6) * 0.12;
    for (let i = 0; i < bladeShards.length; i++) {
      const sh = bladeShards[i];
      const side = i % 2 === 0 ? -1 : 1;
      sh.position.y = 0.65 + i * 0.22 + Math.sin(elapsed * 3.1 + i * 1.4) * 0.045;
      sh.rotation.y = elapsed * 2.2 + i;
      sh.position.x = side * (0.175 + Math.sin(elapsed * 2.4 + i) * 0.018);
    }

    return { currentState: animState, actionFinished };
  };

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    weaponPivot,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    capeSeg1,
    capeSeg2,
    coatFrontL,
    coatFrontR,
    coatBackL,
    coatBackR,
    slashArc,
    slashArcMat,
    skillRing,
    skillRingMat,
    bladeGlowMat,
    contactShadow,
    setAnimState,
    updateAnimation,
    setArmorVisual: (primaryHex, steelHex, trimHex, clothHex, glowHex) => {
      obsidianArmorMat.color.setHex(primaryHex);
      steelMat.color.setHex(steelHex);
      goldTrimMat.color.setHex(trimHex);
      coatClothMat.color.setHex(clothHex);
      coatLiningMat.color.setHex(glowHex);
      coatLiningMat.emissive.setHex(glowHex);
      bladeGlowMat.color.setHex(glowHex).lerp(new THREE.Color(0xffffff), 0.45);
      bladeGlowMat.emissive.setHex(glowHex);
      haloMat.color.setHex(glowHex);
      irisGlowMat.color.setHex(glowHex);
    },
    getAnimState: () => animState,
  };
}
