import * as THREE from 'three';
import { OwnedShadowCounts, ShadowClass } from '../types';
import { ProceduralTextureSet } from '../textures';

export interface ShadowSoldierUnit {
  root: THREE.Group;
  body: THREE.Group;
  weaponArm: THREE.Group;
  shadowClass: ShadowClass;
  halo?: THREE.Mesh;
  summonSigil: THREE.Mesh;
  sigilMat: THREE.MeshBasicMaterial;
  localOffset: THREE.Vector3;
  phase: number;
  owned: boolean;
  currentScale: number;
  targetPos: THREE.Vector3;
  attackCooldown: number;
  swingTimer: number;
}

interface ShadowUnitInternal extends ShadowSoldierUnit {
  leftLeg?: THREE.Group;
  rightLeg?: THREE.Group;
  leftArm?: THREE.Group;
  cloakMesh?: THREE.Mesh;
  secondaryHalo?: THREE.Mesh;
  staffOrb?: THREE.Mesh;
  castRing?: THREE.Mesh;
}

export interface ShadowEnemyTarget {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  hp: number;
  alive: boolean;
}

export interface ShadowArmySystem {
  group: THREE.Group;
  units: ShadowSoldierUnit[];
  isSummoned: () => boolean;
  setSummoned: (summoned: boolean) => void;
  setOwnedCounts: (counts: OwnedShadowCounts) => number;
  getOwnedTotal: () => number;
  update: (
    dt: number,
    elapsed: number,
    heroX: number,
    heroZ: number,
    heroYaw: number,
    enemies: ShadowEnemyTarget[],
    onShadowAttack: (
      enemyId: number,
      damage: number,
      fromX: number,
      fromY: number,
      fromZ: number,
      isRanged: boolean,
    ) => void,
    groundHeightAt: (x: number, z: number) => number,
    clampToWalkable: (x: number, z: number, r?: number) => { x: number; z: number },
  ) => void;
}

interface FormationSlot {
  shadowClass: ShadowClass;
  offsetX: number;
  offsetZ: number;
}

// 12-shadow regal battle formation flanking and backing the main hero
const FORMATION_SLOTS: FormationSlot[] = [
  { shadowClass: 'knight', offsetX: -2.4, offsetZ: -1.6 },
  { shadowClass: 'knight', offsetX: 2.4, offsetZ: -1.6 },
  { shadowClass: 'assassin', offsetX: -4.1, offsetZ: -0.5 },
  { shadowClass: 'assassin', offsetX: 4.1, offsetZ: -0.5 },
  { shadowClass: 'infantry', offsetX: -1.8, offsetZ: -3.2 },
  { shadowClass: 'infantry', offsetX: 0.0, offsetZ: -3.5 },
  { shadowClass: 'infantry', offsetX: 1.8, offsetZ: -3.2 },
  { shadowClass: 'infantry', offsetX: -3.4, offsetZ: -2.8 },
  { shadowClass: 'archer', offsetX: -2.9, offsetZ: -5.1 },
  { shadowClass: 'archer', offsetX: 2.9, offsetZ: -5.1 },
  { shadowClass: 'mage', offsetX: -1.2, offsetZ: -5.5 },
  { shadowClass: 'mage', offsetX: 1.2, offsetZ: -5.5 },
];

function createBeveledShape(
  pts: [number, number][],
  depth: number,
  bevelSize = 0.012,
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
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function buildShadowLeg(
  xOffset: number,
  armorMat: THREE.Material,
  darkUnderMat: THREE.Material,
  trimMat: THREE.Material,
  glowMat: THREE.Material,
  scaleX = 1,
  scaleY = 1,
  hipY = 0.72,
): THREE.Group {
  const hip = new THREE.Group();
  hip.position.set(xOffset, hipY, 0);

  const thigh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088 * scaleX, 0.072 * scaleX, 0.34 * scaleY, 10),
    darkUnderMat,
  );
  thigh.position.y = -0.17 * scaleY;
  thigh.castShadow = true;
  hip.add(thigh);

  const cuisse = new THREE.Mesh(
    new THREE.BoxGeometry(0.11 * scaleX, 0.22 * scaleY, 0.048 * scaleX),
    armorMat,
  );
  cuisse.position.set(0, -0.17 * scaleY, 0.056 * scaleX);
  hip.add(cuisse);

  const knee = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.068 * scaleX, 1),
    trimMat,
  );
  knee.position.set(0, -0.35 * scaleY, 0.068 * scaleX);
  knee.scale.set(0.95, 1.15, 0.72);
  hip.add(knee);

  const shin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.074 * scaleX, 0.058 * scaleX, 0.34 * scaleY, 10),
    armorMat,
  );
  shin.position.y = -0.51 * scaleY;
  shin.castShadow = true;
  hip.add(shin);

  // Subtle glowing vein stripe down shin armor
  const shinGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.014 * scaleX, 0.22 * scaleY, 0.016),
    glowMat,
  );
  shinGlow.position.set(0, -0.5 * scaleY, 0.07 * scaleX);
  hip.add(shinGlow);

  // Heavy beveled sabaton boot
  const boot = new THREE.Mesh(
    createBeveledShape(
      [
        [-0.065 * scaleX, -0.052 * scaleX],
        [0.065 * scaleX, -0.052 * scaleX],
        [0.072 * scaleX, 0.08 * scaleX],
        [0.04 * scaleX, 0.165 * scaleX],
        [-0.04 * scaleX, 0.165 * scaleX],
        [-0.072 * scaleX, 0.08 * scaleX],
      ],
      0.092 * scaleY,
      0.01,
    ),
    armorMat,
  );
  boot.rotation.x = Math.PI / 2;
  boot.position.set(0, -0.66 * scaleY, 0.065 * scaleX);
  boot.castShadow = true;
  hip.add(boot);

  return hip;
}

function buildShadowArm(
  side: -1 | 1,
  shoulderX: number,
  shoulderY: number,
  armorMat: THREE.Material,
  darkUnderMat: THREE.Material,
  trimMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const arm = new THREE.Group();
  arm.position.set(side * shoulderX, shoulderY, 0.05);

  const upper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07 * scale, 0.06 * scale, 0.26 * scale, 10),
    darkUnderMat,
  );
  upper.position.y = -0.12 * scale;
  arm.add(upper);

  const elbow = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.064 * scale, 1),
    trimMat,
  );
  elbow.position.set(0, -0.25 * scale, -0.015 * scale);
  arm.add(elbow);

  const bracer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068 * scale, 0.054 * scale, 0.24 * scale, 10),
    armorMat,
  );
  bracer.position.set(0, -0.36 * scale, 0.03 * scale);
  bracer.rotation.x = -0.22;
  bracer.castShadow = true;
  arm.add(bracer);

  const gauntlet = new THREE.Mesh(
    new THREE.BoxGeometry(0.09 * scale, 0.095 * scale, 0.1 * scale),
    trimMat,
  );
  gauntlet.position.set(0, -0.48 * scale, 0.07 * scale);
  arm.add(gauntlet);

  return arm;
}

function buildRunicSword(
  bladeMat: THREE.Material,
  glowMat: THREE.Material,
  trimMat: THREE.Material,
  darkMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const sword = new THREE.Group();
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028 * scale, 0.032 * scale, 0.34 * scale, 8), darkMat);
  grip.position.y = -0.08 * scale;
  sword.add(grip);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.052 * scale, 0), trimMat);
  pommel.position.y = -0.27 * scale;
  sword.add(pommel);

  const guard = new THREE.Mesh(
    createBeveledShape(
      [
        [-0.24 * scale, -0.028 * scale],
        [0.24 * scale, -0.028 * scale],
        [0.28 * scale, 0.06 * scale],
        [0.09 * scale, 0.042 * scale],
        [0, 0.095 * scale],
        [-0.09 * scale, 0.042 * scale],
        [-0.28 * scale, 0.06 * scale],
      ],
      0.048 * scale,
      0.01,
    ),
    trimMat,
  );
  guard.position.y = 0.1 * scale;
  sword.add(guard);

  const blade = new THREE.Mesh(
    createBeveledShape(
      [
        [-0.068 * scale, 0],
        [0.068 * scale, 0],
        [0.086 * scale, 0.62 * scale],
        [0.055 * scale, 1.12 * scale],
        [0, 1.38 * scale],
        [-0.055 * scale, 1.12 * scale],
        [-0.086 * scale, 0.62 * scale],
      ],
      0.026 * scale,
      0.01,
    ),
    bladeMat,
  );
  blade.position.y = 0.78 * scale;
  blade.castShadow = true;
  sword.add(blade);

  const coreGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.032 * scale, 1.05 * scale, 0.046 * scale),
    glowMat,
  );
  coreGlow.position.y = 0.68 * scale;
  sword.add(coreGlow);

  return sword;
}

export function createShadowArmy(textures: ProceduralTextureSet): ShadowArmySystem {
  const group = new THREE.Group();
  group.name = 'ShadowArmyGroup';

  // High-contrast Solo-Leveling inspired obsidian + amethyst/cyan PBR materials
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x131424,
    roughness: 0.25,
    metalness: 0.88,
    envMapIntensity: 1.5,
  });

  const darkUnderMat = new THREE.MeshStandardMaterial({
    color: 0x0b0c16,
    roughness: 0.56,
    metalness: 0.48,
    envMapIntensity: 0.9,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    color: 0x1a1030,
    roughness: 0.82,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });

  const metalEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x6d6199,
    roughness: 0.2,
    metalness: 0.94,
    envMapIntensity: 1.6,
  });

  const bladeSteelMat = new THREE.MeshStandardMaterial({
    color: 0x262040,
    roughness: 0.16,
    metalness: 0.95,
    envMapIntensity: 1.65,
  });

  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
  });

  const weaponGlowMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0x9333ea,
    emissiveIntensity: 2.35,
    roughness: 0.18,
    metalness: 0.35,
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x0891b2,
    emissiveIntensity: 2.1,
    roughness: 0.2,
    metalness: 0.3,
  });

  const contactMat = new THREE.MeshBasicMaterial({
    map: textures.shadowBlob,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const units: ShadowUnitInternal[] = [];
  let summoned = false;

  FORMATION_SLOTS.forEach((slot, idx) => {
    const root = new THREE.Group();
    root.name = `Shadow_${slot.shadowClass}_${idx}`;

    const body = new THREE.Group();
    root.add(body);

    let weaponArm: THREE.Group = new THREE.Group();
    let leftArm: THREE.Group | undefined;
    let leftLeg: THREE.Group | undefined;
    let rightLeg: THREE.Group | undefined;
    let cloakMesh: THREE.Mesh | undefined;
    let halo: THREE.Mesh | undefined;
    let secondaryHalo: THREE.Mesh | undefined;
    let staffOrb: THREE.Mesh | undefined;
    let castRing: THREE.Mesh | undefined;

    // Grounded soft contact shadow
    const blobSize = slot.shadowClass === 'knight' ? 1.85 : slot.shadowClass === 'mage' ? 1.45 : 1.35;
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(blobSize, blobSize), contactMat);
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.025;
    root.add(blob);

    // Glowing arcane summon sigil beneath each shadow
    const sigilMat = new THREE.MeshBasicMaterial({
      map: textures.runeCircle,
      color: slot.shadowClass === 'knight' ? 0xc084fc : 0x7c3aed,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const summonSigil = new THREE.Mesh(
      new THREE.PlaneGeometry(slot.shadowClass === 'knight' ? 2.15 : 1.75, slot.shadowClass === 'knight' ? 2.15 : 1.75),
      sigilMat,
    );
    summonSigil.rotation.x = -Math.PI / 2;
    summonSigil.position.y = 0.04;
    root.add(summonSigil);

    const addEyes = (y: number, z: number, spacing = 0.056) => {
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.018, 0.022), eyeGlowMat);
        eye.position.set(s * spacing, y, z);
        eye.rotation.z = s * -0.2;
        body.add(eye);
      }
    };

    const addWaistConnector = (y: number, rTop: number, rBot: number, h: number) => {
      const abd = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 10), darkUnderMat);
      abd.position.y = y;
      body.add(abd);

      const belt = new THREE.Mesh(new THREE.CylinderGeometry(rBot * 1.06, rBot * 1.08, 0.09, 10), metalEdgeMat);
      belt.position.y = y - h * 0.32;
      body.add(belt);

      const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), cyanGlowMat);
      buckle.position.set(0, y - h * 0.32, rBot * 1.06);
      body.add(buckle);
    };

    const addTatteredCloak = (y: number, z: number, width: number, height: number) => {
      const geo = createBeveledShape(
        [
          [-width * 0.42, height * 0.5],
          [width * 0.42, height * 0.5],
          [width * 0.62, -height * 0.42],
          [width * 0.22, -height * 0.3],
          [0, -height * 0.55],
          [-width * 0.22, -height * 0.3],
          [-width * 0.62, -height * 0.42],
        ],
        0.022,
        0.005,
      );
      const cloak = new THREE.Mesh(geo, cloakMat);
      cloak.position.set(0, y, z);
      cloak.rotation.x = 0.16;
      cloak.castShadow = true;
      cloakMesh = cloak;
      body.add(cloak);
    };

    if (slot.shadowClass === 'knight') {
      // Towering Sovereign Vanguard Knight
      leftLeg = buildShadowLeg(-0.175, armorMat, darkUnderMat, metalEdgeMat, weaponGlowMat, 1.16, 1.12, 0.8);
      rightLeg = buildShadowLeg(0.175, armorMat, darkUnderMat, metalEdgeMat, weaponGlowMat, 1.16, 1.12, 0.8);
      body.add(leftLeg, rightLeg);

      addWaistConnector(0.92, 0.24, 0.25, 0.28);

      // Layered armor tassets over hips
      for (const s of [-1, 1]) {
        const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.05), armorMat);
        tasset.position.set(s * 0.19, 0.72, 0.16);
        tasset.rotation.x = -0.14;
        tasset.rotation.z = s * 0.08;
        body.add(tasset);
      }

      // Sculpted beveled cuirass
      const chest = new THREE.Mesh(
        createBeveledShape(
          [
            [-0.22, -0.26],
            [0.22, -0.26],
            [0.34, 0.16],
            [0.19, 0.29],
            [-0.19, 0.29],
            [-0.34, 0.16],
          ],
          0.3,
          0.026,
        ),
        armorMat,
      );
      chest.position.y = 1.28;
      chest.castShadow = true;
      body.add(chest);

      // Glowing monarch chest sigil core
      const coreFrame = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 14), metalEdgeMat);
      coreFrame.position.set(0, 1.32, 0.18);
      body.add(coreFrame);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), weaponGlowMat);
      core.position.set(0, 1.32, 0.18);
      body.add(core);

      // Gorget neck guard
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.16, 10), darkUnderMat);
      neck.position.y = 1.59;
      body.add(neck);

      // Flowing tattered shadow cloak
      addTatteredCloak(1.06, -0.26, 0.78, 1.48);

      // Winged multi-tier shoulder pauldrons
      for (const s of [-1, 1]) {
        const pMain = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), armorMat);
        pMain.position.set(s * 0.42, 1.52, 0);
        pMain.rotation.z = -s * 0.45;
        pMain.castShadow = true;
        body.add(pMain);

        const pTrim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.02, 6, 18), metalEdgeMat);
        pTrim.position.set(s * 0.44, 1.45, 0);
        pTrim.rotation.x = Math.PI / 2;
        pTrim.rotation.y = s * 0.45;
        body.add(pTrim);

        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.34, 4), weaponGlowMat);
        fin.position.set(s * 0.54, 1.72, -0.02);
        fin.rotation.z = -s * 0.58;
        body.add(fin);
      }

      // Crested horned greathelm
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), armorMat);
      helm.position.y = 1.78;
      helm.scale.set(0.94, 1.12, 1.06);
      helm.castShadow = true;
      body.add(helm);

      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.14), darkUnderMat);
      visor.position.set(0, 1.75, 0.14);
      body.add(visor);

      const crest = new THREE.Mesh(
        createBeveledShape(
          [
            [-0.03, 0],
            [0.03, 0],
            [0.12, 0.28],
            [0, 0.48],
            [-0.12, 0.28],
          ],
          0.032,
          0.008,
        ),
        weaponGlowMat,
      );
      crest.position.set(0, 2.08, -0.06);
      crest.rotation.x = -0.35;
      body.add(crest);

      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.36, 6), metalEdgeMat);
        horn.position.set(s * 0.19, 1.98, 0.02);
        horn.rotation.z = -s * 0.42;
        body.add(horn);
      }

      addEyes(1.76, 0.21, 0.062);

      // Rotating Sovereign Halo behind shoulders
      halo = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.022, 8, 28), weaponGlowMat);
      halo.position.set(0, 1.74, -0.26);
      body.add(halo);
      secondaryHalo = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.012, 6, 28), cyanGlowMat);
      secondaryHalo.position.set(0, 1.74, -0.26);
      body.add(secondaryHalo);

      // Left arm with ornate Tower Shield
      leftArm = buildShadowArm(-1, 0.42, 1.44, armorMat, darkUnderMat, metalEdgeMat, 1.12);
      const shield = new THREE.Group();
      const shieldPlate = new THREE.Mesh(
        createBeveledShape(
          [
            [-0.28, 0.48],
            [0.28, 0.48],
            [0.32, -0.08],
            [0.2, -0.44],
            [0, -0.58],
            [-0.2, -0.44],
            [-0.32, -0.08],
          ],
          0.055,
          0.014,
        ),
        armorMat,
      );
      shieldPlate.castShadow = true;
      shield.add(shieldPlate);
      const shieldCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.84, 0.085), weaponGlowMat);
      shield.add(shieldCrossV);
      const shieldCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.065, 0.085), metalEdgeMat);
      shieldCrossH.position.y = 0.14;
      shield.add(shieldCrossH);
      shield.position.set(-0.08, -0.22, 0.22);
      shield.rotation.y = -0.35;
      leftArm.add(shield);
      body.add(leftArm);

      // Right arm holding colossal Runic Shadow Greatblade
      weaponArm = buildShadowArm(1, 0.44, 1.46, armorMat, darkUnderMat, metalEdgeMat, 1.12);
      const blade = buildRunicSword(bladeSteelMat, weaponGlowMat, metalEdgeMat, darkUnderMat, 1.18);
      blade.position.set(0, -0.38, 0.16);
      blade.rotation.x = 0.65;
      weaponArm.add(blade);
      body.add(weaponArm);
    } else if (slot.shadowClass === 'assassin') {
      // Sleek agile crouched Shadow Assassin with twin glowing Void Daggers
      leftLeg = buildShadowLeg(-0.145, armorMat, darkUnderMat, metalEdgeMat, cyanGlowMat, 0.96, 0.96, 0.68);
      rightLeg = buildShadowLeg(0.145, armorMat, darkUnderMat, metalEdgeMat, cyanGlowMat, 0.96, 0.96, 0.68);
      body.add(leftLeg, rightLeg);

      addWaistConnector(0.8, 0.18, 0.19, 0.22);

      const torso = new THREE.Mesh(
        createBeveledShape(
          [
            [-0.16, -0.2],
            [0.16, -0.2],
            [0.24, 0.15],
            [0.14, 0.23],
            [-0.14, 0.23],
            [-0.24, 0.15],
          ],
          0.21,
          0.02,
        ),
        armorMat,
      );
      torso.position.set(0, 1.1, 0.05);
      torso.rotation.x = 0.2;
      torso.castShadow = true;
      body.add(torso);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.14, 8), cloakMat);
      neck.position.set(0, 1.35, 0.08);
      body.add(neck);

      // Deep sharp assassin hood
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.44, 10), cloakMat);
      hood.position.set(0, 1.54, 0.09);
      hood.rotation.x = 0.22;
      hood.castShadow = true;
      body.add(hood);

      const mask = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), darkUnderMat);
      mask.position.set(0, 1.44, 0.11);
      body.add(mask);

      addEyes(1.45, 0.235, 0.05);

      // Twin trailing shadow scarf ribbons
      for (const s of [-1, 1]) {
        const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.85, 0.028), cloakMat);
        ribbon.position.set(s * 0.09, 1.08, -0.24);
        ribbon.rotation.x = 0.62;
        ribbon.rotation.z = s * 0.18;
        if (s === 1) cloakMesh = ribbon;
        body.add(ribbon);

        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), metalEdgeMat);
        pauldron.position.set(s * 0.27, 1.24, 0.04);
        pauldron.rotation.z = -s * 0.55;
        body.add(pauldron);
      }

      // Twin curved glowing Void Daggers
      const buildVoidDagger = () => {
        const d = new THREE.Group();
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.2, 6), darkUnderMat);
        d.add(grip);
        const blade = new THREE.Mesh(
          createBeveledShape(
            [
              [-0.032, 0],
              [0.038, 0.04],
              [0.055, 0.34],
              [0.015, 0.66],
              [-0.04, 0.42],
              [-0.032, 0.18],
            ],
            0.018,
            0.006,
          ),
          cyanGlowMat,
        );
        blade.position.set(0.01, 0.4, 0);
        d.add(blade);
        return d;
      };

      leftArm = buildShadowArm(-1, 0.29, 1.18, armorMat, darkUnderMat, metalEdgeMat, 0.92);
      const dLeft = buildVoidDagger();
      dLeft.position.set(0, -0.4, 0.16);
      dLeft.rotation.x = Math.PI * 0.55;
      leftArm.add(dLeft);
      body.add(leftArm);

      weaponArm = buildShadowArm(1, 0.29, 1.18, armorMat, darkUnderMat, metalEdgeMat, 0.92);
      const dRight = buildVoidDagger();
      dRight.position.set(0, -0.4, 0.16);
      dRight.rotation.x = Math.PI * 0.48;
      weaponArm.add(dRight);
      body.add(weaponArm);
    } else if (slot.shadowClass === 'archer') {
      // Hooded Shadow Ranger with Quiver & Recurve Energy Bow
      leftLeg = buildShadowLeg(-0.14, armorMat, darkUnderMat, metalEdgeMat, weaponGlowMat, 0.92, 0.98, 0.7);
      rightLeg = buildShadowLeg(0.14, armorMat, darkUnderMat, metalEdgeMat, weaponGlowMat, 0.92, 0.98, 0.7);
      body.add(leftLeg, rightLeg);

      addWaistConnector(0.84, 0.18, 0.2, 0.24);
      addTatteredCloak(0.95, -0.18, 0.58, 1.2);

      const chest = new THREE.Mesh(
        createBeveledShape(
          [
            [-0.17, -0.22],
            [0.17, -0.22],
            [0.24, 0.14],
            [0.14, 0.23],
            [-0.14, 0.23],
            [-0.24, 0.14],
          ],
          0.22,
          0.018,
        ),
        armorMat,
      );
      chest.position.y = 1.16;
      chest.castShadow = true;
      body.add(chest);

      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 10), cloakMat);
      hood.position.set(0, 1.56, 0.02);
      hood.castShadow = true;
      body.add(hood);

      const faceShadow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), darkUnderMat);
      faceShadow.position.set(0, 1.46, 0.05);
      body.add(faceShadow);
      addEyes(1.47, 0.17, 0.048);

      // Angled arrow quiver with glowing feathered arrows on back
      const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.58, 8), metalEdgeMat);
      quiver.position.set(-0.15, 1.28, -0.19);
      quiver.rotation.z = 0.44;
      body.add(quiver);
      for (let k = -1; k <= 1; k++) {
        const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.12, 4), cyanGlowMat);
        fletch.position.set(-0.27 + k * 0.03, 1.58, -0.19);
        fletch.rotation.z = 0.44;
        body.add(fletch);
      }

      // Left arm holding Recurve Energy Bow + glowing bowstring + spectral arrow
      leftArm = buildShadowArm(-1, 0.28, 1.24, armorMat, darkUnderMat, metalEdgeMat, 0.9);
      const bow = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.028, 8, 20, Math.PI * 1.28),
        weaponGlowMat,
      );
      bow.position.set(0, -0.34, 0.26);
      bow.rotation.y = Math.PI / 2;
      bow.rotation.z = -Math.PI * 0.64;
      leftArm.add(bow);

      const bowString = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.84, 4), eyeGlowMat);
      bowString.position.set(0, -0.34, 0.04);
      leftArm.add(bowString);

      const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.68, 6), cyanGlowMat);
      arrow.rotation.x = Math.PI / 2;
      arrow.position.set(0, -0.34, 0.34);
      leftArm.add(arrow);
      body.add(leftArm);

      weaponArm = buildShadowArm(1, 0.28, 1.24, armorMat, darkUnderMat, metalEdgeMat, 0.9);
      body.add(weaponArm);
    } else if (slot.shadowClass === 'mage') {
      // Regal floating Sovereign Arcanist Mage
      const robe = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.48, 14), cloakMat);
      robe.position.y = 0.78;
      robe.castShadow = true;
      body.add(robe);

      const stole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.18, 0.05), metalEdgeMat);
      stole.position.set(0, 0.84, 0.22);
      stole.rotation.x = -0.22;
      body.add(stole);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.28, 10), armorMat);
      collar.position.y = 1.42;
      body.add(collar);

      const collarTrim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.02, 6, 18), weaponGlowMat);
      collarTrim.rotation.x = Math.PI / 2;
      collarTrim.position.y = 1.3;
      body.add(collarTrim);

      const helm = new THREE.Mesh(new THREE.OctahedronGeometry(0.175, 1), armorMat);
      helm.position.y = 1.66;
      helm.castShadow = true;
      body.add(helm);

      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 6, 18), metalEdgeMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 1.78;
      body.add(crown);
      addEyes(1.66, 0.16, 0.055);

      // Rotating dual arcane shoulder halo
      halo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.022, 8, 28), weaponGlowMat);
      halo.position.set(0, 1.56, -0.24);
      body.add(halo);
      secondaryHalo = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.014, 6, 20), cyanGlowMat);
      secondaryHalo.position.set(0, 1.56, -0.24);
      body.add(secondaryHalo);

      // Raised left casting arm holding luminous Spell Ring + Orb
      leftArm = buildShadowArm(-1, 0.34, 1.36, armorMat, cloakMat, metalEdgeMat, 0.94);
      leftArm.rotation.x = -0.85;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 1), cyanGlowMat);
      orb.position.set(0, -0.46, 0.28);
      leftArm.add(orb);
      castRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.016, 6, 20), weaponGlowMat);
      castRing.position.set(0, -0.46, 0.28);
      leftArm.add(castRing);
      body.add(leftArm);

      // Right arm holding Ornate Dragon-Pronged Staff
      weaponArm = buildShadowArm(1, 0.34, 1.36, armorMat, cloakMat, metalEdgeMat, 0.94);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 1.88, 10), metalEdgeMat);
      shaft.position.set(0, -0.02, 0.12);
      weaponArm.add(shaft);

      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.32, 6), armorMat);
        prong.position.set(Math.sin(ang) * 0.1, 0.94, 0.12 + Math.cos(ang) * 0.1);
        prong.rotation.z = -Math.sin(ang) * 0.42;
        prong.rotation.x = Math.cos(ang) * 0.42;
        weaponArm.add(prong);
      }

      staffOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), weaponGlowMat);
      staffOrb.position.set(0, 1.02, 0.12);
      weaponArm.add(staffOrb);
      body.add(weaponArm);
    } else {
      // Classic horned Shadow Infantry Soldier
      leftLeg = buildShadowLeg(-0.15, armorMat, darkUnderMat, metalEdgeMat, weaponGlowMat, 1.0, 1.0, 0.72);
      rightLeg = buildShadowLeg(0.15, armorMat, darkUnderMat, metalEdgeMat, weaponGlowMat, 1.0, 1.0, 0.72);
      body.add(leftLeg, rightLeg);

      addWaistConnector(0.84, 0.2, 0.21, 0.24);
      addTatteredCloak(0.95, -0.2, 0.56, 1.12);

      for (const s of [-1, 1]) {
        const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.25, 0.042), armorMat);
        tasset.position.set(s * 0.15, 0.65, 0.14);
        tasset.rotation.x = -0.14;
        body.add(tasset);
      }

      const chest = new THREE.Mesh(
        createBeveledShape(
          [
            [-0.18, -0.22],
            [0.18, -0.22],
            [0.27, 0.14],
            [0.15, 0.25],
            [-0.15, 0.25],
            [-0.27, 0.14],
          ],
          0.25,
          0.022,
        ),
        armorMat,
      );
      chest.position.y = 1.14;
      chest.castShadow = true;
      body.add(chest);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.13, 8), darkUnderMat);
      neck.position.y = 1.41;
      body.add(neck);

      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), armorMat);
        p.position.set(s * 0.31, 1.32, 0);
        p.rotation.z = -s * 0.48;
        body.add(p);
      }

      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.168, 12, 10), armorMat);
      helm.position.y = 1.56;
      helm.scale.set(0.95, 1.08, 1.04);
      helm.castShadow = true;
      body.add(helm);

      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.28, 6), metalEdgeMat);
        horn.position.set(s * 0.15, 1.72, 0);
        horn.rotation.z = -s * 0.48;
        body.add(horn);
      }
      addEyes(1.56, 0.175, 0.052);

      // Left arm with beveled Kite Shield
      leftArm = buildShadowArm(-1, 0.33, 1.24, armorMat, darkUnderMat, metalEdgeMat, 0.96);
      const shieldPlate = new THREE.Mesh(
        createBeveledShape(
          [
            [-0.22, 0.3],
            [0.22, 0.3],
            [0.24, -0.04],
            [0.14, -0.28],
            [0, -0.38],
            [-0.14, -0.28],
            [-0.24, -0.04],
          ],
          0.04,
          0.01,
        ),
        armorMat,
      );
      shieldPlate.position.set(-0.06, -0.18, 0.18);
      shieldPlate.rotation.y = -0.32;
      leftArm.add(shieldPlate);

      const shieldGlow = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.48, 0.06), weaponGlowMat);
      shieldGlow.position.set(-0.06, -0.18, 0.19);
      shieldGlow.rotation.y = -0.32;
      leftArm.add(shieldGlow);
      body.add(leftArm);

      // Right arm holding Runic Longsword
      weaponArm = buildShadowArm(1, 0.33, 1.24, armorMat, darkUnderMat, metalEdgeMat, 0.96);
      const sword = buildRunicSword(bladeSteelMat, weaponGlowMat, metalEdgeMat, darkUnderMat, 0.9);
      sword.position.set(0, -0.34, 0.14);
      sword.rotation.x = 0.68;
      weaponArm.add(sword);
      body.add(weaponArm);
    }

    root.position.set(slot.offsetX, 0, slot.offsetZ);
    root.visible = false;
    group.add(root);

    units.push({
      root,
      body,
      weaponArm,
      leftArm,
      leftLeg,
      rightLeg,
      cloakMesh,
      halo,
      secondaryHalo,
      staffOrb,
      castRing,
      shadowClass: slot.shadowClass,
      summonSigil,
      sigilMat,
      localOffset: new THREE.Vector3(slot.offsetX, 0, slot.offsetZ),
      phase: idx * 0.92,
      owned: false,
      currentScale: 0,
      targetPos: new THREE.Vector3(slot.offsetX, 0, slot.offsetZ),
      attackCooldown: 0.4 + Math.random() * 0.9,
      swingTimer: 0,
    });
  });

  const setOwnedCounts = (counts: OwnedShadowCounts): number => {
    const used: OwnedShadowCounts = {
      infantry: 0,
      knight: 0,
      assassin: 0,
      archer: 0,
      mage: 0,
    };
    let total = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      const allowed = counts[u.shadowClass] ?? 0;
      if (used[u.shadowClass] < allowed) {
        u.owned = true;
        used[u.shadowClass] += 1;
        total += 1;
      } else {
        u.owned = false;
        u.currentScale = 0;
        u.root.visible = false;
      }
    }
    return total;
  };

  const getOwnedTotal = (): number => {
    let total = 0;
    for (let i = 0; i < units.length; i++) {
      if (units[i].owned) total += 1;
    }
    return total;
  };

  const update = (
    dt: number,
    elapsed: number,
    heroX: number,
    heroZ: number,
    heroYaw: number,
    enemies: ShadowEnemyTarget[],
    onShadowAttack: (
      enemyId: number,
      damage: number,
      fromX: number,
      fromY: number,
      fromZ: number,
      isRanged: boolean,
    ) => void,
    groundHeightAt: (x: number, z: number) => number,
    clampToWalkable: (x: number, z: number, r?: number) => { x: number; z: number },
  ) => {
    const cosY = Math.cos(heroYaw);
    const sinY = Math.sin(heroYaw);

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.owned) {
        u.root.visible = false;
        continue;
      }
      const scaleTarget = summoned ? 1 : 0;
      u.currentScale = THREE.MathUtils.damp(u.currentScale, scaleTarget, 6.2, dt);

      if (u.currentScale < 0.02 && !summoned) {
        u.root.visible = false;
        continue;
      }
      u.root.visible = true;

      const isRanged = u.shadowClass === 'archer' || u.shadowClass === 'mage';
      const engageRange = isRanged ? 12.0 : 9.0;
      const attackRange = isRanged ? 8.6 : 1.75;

      let bestTarget: ShadowEnemyTarget | null = null;
      let bestDistSq = engageRange * engageRange;
      if (summoned && u.currentScale > 0.7) {
        for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
          const e = enemies[eIdx];
          if (!e.alive || e.hp <= 0) continue;
          const edx = e.x - heroX;
          const edz = e.z - heroZ;
          const distHeroSq = edx * edx + edz * edz;
          if (distHeroSq < bestDistSq) {
            bestDistSq = distHeroSq;
            bestTarget = e;
          }
        }
      }

      let desiredYaw = heroYaw;
      let moving = false;

      if (bestTarget) {
        const toX = bestTarget.x - u.root.position.x;
        const toZ = bestTarget.z - u.root.position.z;
        const toDist = Math.hypot(toX, toZ);
        desiredYaw = Math.atan2(toX, toZ);

        const stopDist = isRanged ? 6.2 : bestTarget.radius + 1.05;
        if (toDist > stopDist) {
          moving = true;
          const stepSpd = u.shadowClass === 'assassin' ? 6.1 : u.shadowClass === 'knight' ? 4.6 : 5.1;
          const nx = u.root.position.x + (toX / Math.max(0.01, toDist)) * stepSpd * dt;
          const nz = u.root.position.z + (toZ / Math.max(0.01, toDist)) * stepSpd * dt;
          const clamped = clampToWalkable(nx, nz, 0.45);
          u.root.position.x = clamped.x;
          u.root.position.z = clamped.z;
        }

        u.attackCooldown = Math.max(0, u.attackCooldown - dt);
        if (toDist <= attackRange + bestTarget.radius && u.attackCooldown <= 0) {
          const dmg =
            u.shadowClass === 'knight'
              ? 18
              : u.shadowClass === 'mage'
              ? 16
              : u.shadowClass === 'assassin'
              ? 14
              : u.shadowClass === 'archer'
              ? 11
              : 8;
          u.attackCooldown =
            u.shadowClass === 'assassin'
              ? 1.0
              : u.shadowClass === 'mage'
              ? 1.75
              : u.shadowClass === 'archer'
              ? 1.55
              : 1.4;
          u.swingTimer = 0.32;
          onShadowAttack(
            bestTarget.id,
            dmg,
            u.root.position.x,
            u.root.position.y + 1.2,
            u.root.position.z,
            isRanged,
          );
        }
      } else {
        const rawX = heroX + u.localOffset.x * cosY + u.localOffset.z * sinY;
        const rawZ = heroZ - u.localOffset.x * sinY + u.localOffset.z * cosY;
        const clamped = clampToWalkable(rawX, rawZ, 0.55);
        u.targetPos.set(clamped.x, groundHeightAt(clamped.x, clamped.z), clamped.z);

        u.root.position.x = THREE.MathUtils.damp(u.root.position.x, u.targetPos.x, 3.8 + (i % 3) * 0.4, dt);
        u.root.position.z = THREE.MathUtils.damp(u.root.position.z, u.targetPos.z, 3.8 + (i % 3) * 0.4, dt);

        const dx = u.targetPos.x - u.root.position.x;
        const dz = u.targetPos.z - u.root.position.z;
        const dist = Math.hypot(dx, dz);
        moving = dist > 0.25;
        desiredYaw = moving ? Math.atan2(dx, dz) : heroYaw;
      }

      u.root.position.y = groundHeightAt(u.root.position.x, u.root.position.z);

      let diff = desiredYaw - u.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      u.root.rotation.y += diff * Math.min(1, dt * 8.5);

      const popY = summoned
        ? THREE.MathUtils.clamp(u.currentScale, 0.01, 1)
        : Math.max(0.01, u.currentScale);
      u.body.scale.set(0.85 + 0.15 * popY, popY, 0.85 + 0.15 * popY);

      const bobSpeed = u.shadowClass === 'mage' ? 2.4 : moving ? 9.6 : 2.8;
      const bobAmp = u.shadowClass === 'mage' ? 0.16 : moving ? 0.075 : 0.036;
      u.body.position.y =
        (u.shadowClass === 'mage' ? 0.18 : 0) + Math.sin(elapsed * bobSpeed + u.phase) * bobAmp;

      // Leg stride animation for grounded soldiers
      if (u.leftLeg && u.rightLeg) {
        const stride = moving ? Math.sin(elapsed * 9.6 + u.phase) * 0.48 : 0;
        u.leftLeg.rotation.x = THREE.MathUtils.damp(u.leftLeg.rotation.x, stride, 10, dt);
        u.rightLeg.rotation.x = THREE.MathUtils.damp(u.rightLeg.rotation.x, -stride, 10, dt);
      }

      // Cloak billowing
      if (u.cloakMesh) {
        u.cloakMesh.rotation.x =
          (moving ? 0.36 : 0.16) + Math.sin(elapsed * (moving ? 7.5 : 2.4) + u.phase) * 0.08;
      }

      // Weapon arm & shield/casting hand animations
      if (u.swingTimer > 0) {
        u.swingTimer = Math.max(0, u.swingTimer - dt);
        const s = Math.sin((u.swingTimer / 0.32) * Math.PI);
        u.weaponArm.rotation.x = -1.35 * s;
        if (u.leftArm && u.shadowClass === 'assassin') {
          u.leftArm.rotation.x = -1.1 * s;
        }
      } else {
        u.weaponArm.rotation.x = Math.sin(elapsed * 2.2 + u.phase) * 0.09;
        if (u.leftArm && u.shadowClass !== 'mage') {
          u.leftArm.rotation.x = (moving ? -0.18 : 0) + Math.cos(elapsed * 2.2 + u.phase) * 0.06;
        }
      }

      // Halo & arcane crystal spinning
      if (u.halo) {
        u.halo.rotation.z = elapsed * 1.15 + u.phase;
      }
      if (u.secondaryHalo) {
        u.secondaryHalo.rotation.z = -elapsed * 1.65 + u.phase;
      }
      if (u.staffOrb) {
        u.staffOrb.rotation.y = elapsed * 2.8;
        u.staffOrb.position.y = 1.02 + Math.sin(elapsed * 3.5 + u.phase) * 0.04;
      }
      if (u.castRing) {
        u.castRing.rotation.z = -elapsed * 3.2;
      }

      const transitionGlow = Math.sin(u.currentScale * Math.PI) * 0.72;
      u.sigilMat.opacity = summoned ? 0.24 + transitionGlow : transitionGlow;
      u.summonSigil.rotation.z = elapsed * 0.72 + u.phase;
    }
  };

  return {
    group,
    units,
    isSummoned: () => summoned,
    setSummoned: (next: boolean) => {
      summoned = next && getOwnedTotal() > 0;
    },
    setOwnedCounts,
    getOwnedTotal,
    update,
  };
}
