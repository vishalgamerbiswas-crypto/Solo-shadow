import * as THREE from 'three';
import { EnemyKind } from '../types';
import { EnemySpawnSpec } from '../world/worldThemes';
import { ProceduralTextureSet } from '../textures';

export interface EnemyUnit {
  id: number;
  kind: EnemyKind;
  name: string;
  title?: string;
  root: THREE.Group;
  body: THREE.Group;
  weaponArm: THREE.Group;
  leftArm?: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  capeMesh?: THREE.Mesh;
  slashFlash?: THREE.Mesh;
  armorMat: THREE.MeshStandardMaterial;
  glowMat: THREE.MeshStandardMaterial;
  telegraphRing: THREE.Mesh;
  auraRing?: THREE.Mesh;
  updateVisuals?: (elapsed: number) => void;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  attackRange: number;
  xpReward: number;
  tokenReward: number;
  alive: boolean;
  dying: boolean;
  deathTimer: number;
  attackCooldown: number;
  attackWindup: number;
  hasDealtSwingDamage: boolean;
  hitFlashTimer: number;
  hitRecoilTimer: number;
  slashFlashTimer: number;
  knockbackVx: number;
  knockbackVz: number;
  baseColorHex: number;
  baseEmissiveHex: number;
  homeX: number;
  homeZ: number;
  patrolTargetX: number;
  patrolTargetZ: number;
  patrolTimer: number;
  phase: number;
  radius: number;
}

export interface ProjectileUnit {
  active: boolean;
  fromPlayerTeam: boolean;
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
}

let nextEnemyId = 1;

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

function buildArticulatedLeg(
  xOffset: number,
  armorMat: THREE.Material,
  darkClothMat: THREE.Material,
  trimMat: THREE.Material,
  scaleX = 1,
  scaleY = 1,
  legLength = 0.72,
): THREE.Mesh {
  // Pivot mesh anchored at hip (y = legLength) so .rotation.x swings the whole leg naturally!
  const hipPivot = new THREE.Mesh(
    new THREE.SphereGeometry(0.08 * scaleX, 8, 6),
    darkClothMat,
  );
  hipPivot.position.set(xOffset, legLength, 0);

  const thigh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.092 * scaleX, 0.074 * scaleX, 0.34 * scaleY, 10),
    darkClothMat,
  );
  thigh.position.y = -0.17 * scaleY;
  thigh.castShadow = true;
  hipPivot.add(thigh);

  // Armored cuisse (front thigh plate)
  const cuisse = new THREE.Mesh(
    new THREE.BoxGeometry(0.115 * scaleX, 0.22 * scaleY, 0.05 * scaleX),
    armorMat,
  );
  cuisse.position.set(0, -0.17 * scaleY, 0.058 * scaleX);
  hipPivot.add(cuisse);

  // Knee poleyn guard
  const knee = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.072 * scaleX, 1),
    trimMat,
  );
  knee.position.set(0, -0.35 * scaleY, 0.068 * scaleX);
  knee.scale.set(0.95, 1.1, 0.72);
  hipPivot.add(knee);

  // Steel shin greave
  const shin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.076 * scaleX, 0.06 * scaleX, 0.34 * scaleY, 10),
    armorMat,
  );
  shin.position.y = -0.51 * scaleY;
  shin.castShadow = true;
  hipPivot.add(shin);

  // Heavy iron sabaton boot grounded at bottom
  const boot = new THREE.Mesh(
    createBeveledShape(
      [
        [-0.068 * scaleX, -0.055 * scaleX],
        [0.068 * scaleX, -0.055 * scaleX],
        [0.076 * scaleX, 0.08 * scaleX],
        [0.045 * scaleX, 0.16 * scaleX],
        [-0.045 * scaleX, 0.16 * scaleX],
        [-0.076 * scaleX, 0.08 * scaleX],
      ],
      0.095 * scaleY,
      0.01,
    ),
    armorMat,
  );
  boot.rotation.x = Math.PI / 2;
  boot.position.set(0, -0.66 * scaleY, 0.065 * scaleX);
  boot.castShadow = true;
  hipPivot.add(boot);

  const bootRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.115 * scaleX, 0.025, 0.095 * scaleX),
    trimMat,
  );
  bootRim.position.set(0, -0.6 * scaleY, 0.02);
  hipPivot.add(bootRim);

  return hipPivot;
}

function buildEnemySword(
  steelBladeMat: THREE.Material,
  darkSteelMat: THREE.Material,
  trimMat: THREE.Material,
  leatherMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const sword = new THREE.Group();
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.34, 8), leatherMat);
  grip.position.y = -0.05;
  sword.add(grip);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), trimMat);
  pommel.position.y = -0.24;
  sword.add(pommel);

  // Clear wide steel crossguard
  const guard = new THREE.Mesh(
    createBeveledShape(
      [
        [-0.24, -0.03],
        [0.24, -0.03],
        [0.26, 0.05],
        [0.09, 0.04],
        [0, 0.08],
        [-0.09, 0.04],
        [-0.26, 0.05],
      ],
      0.055,
      0.012,
    ),
    trimMat,
  );
  guard.position.y = 0.14;
  guard.castShadow = true;
  sword.add(guard);

  // Broad gleaming steel sword blade (scaled clearly for isometric visibility!)
  const blade = new THREE.Mesh(
    createBeveledShape(
      [
        [-0.072, 0],
        [0.072, 0],
        [0.09, 0.6],
        [0.058, 1.08],
        [0, 1.32],
        [-0.058, 1.08],
        [-0.09, 0.6],
      ],
      0.028,
      0.012,
    ),
    steelBladeMat,
  );
  blade.position.y = 0.8;
  blade.castShadow = true;
  sword.add(blade);

  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.86, 0.05), darkSteelMat);
  fuller.position.y = 0.66;
  sword.add(fuller);

  // Glowing ember edge trim so blade pops dramatically
  const emberEdge = new THREE.Mesh(
    new THREE.BoxGeometry(0.185, 0.92, 0.014),
    glowMat,
  );
  emberEdge.position.y = 0.64;
  sword.add(emberEdge);

  return sword;
}

function buildEnemySpear(
  woodMat: THREE.Material,
  steelBladeMat: THREE.Material,
  trimMat: THREE.Material,
  glowMat: THREE.Material,
  clothMat: THREE.Material,
): { spear: THREE.Group; pennant: THREE.Mesh } {
  const spear = new THREE.Group();
  // Long sturdy war shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 2.35, 10), woodMat);
  shaft.position.y = 0.58;
  shaft.castShadow = true;
  spear.add(shaft);

  // Brass end cap & collar
  const buttCap = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 8), trimMat);
  buttCap.rotation.x = Math.PI;
  buttCap.position.y = -0.62;
  spear.add(buttCap);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.046, 0.14, 10), trimMat);
  collar.position.y = 1.66;
  spear.add(collar);

  // Broad leaf-shaped gleaming steel spearhead
  const tip = new THREE.Mesh(
    createBeveledShape(
      [
        [0, 0],
        [0.1, 0.18],
        [0.085, 0.38],
        [0, 0.66],
        [-0.085, 0.38],
        [-0.1, 0.18],
      ],
      0.028,
      0.012,
    ),
    steelBladeMat,
  );
  tip.position.y = 2.02;
  tip.castShadow = true;
  spear.add(tip);

  // Side halberd crescent hook blade for instant silhouette clarity
  const crescent = new THREE.Mesh(
    createBeveledShape(
      [
        [0, -0.14],
        [0.24, -0.18],
        [0.3, 0.0],
        [0.22, 0.18],
        [0, 0.14],
      ],
      0.024,
      0.01,
    ),
    steelBladeMat,
  );
  crescent.position.set(0.14, 1.68, 0);
  spear.add(crescent);

  const spearGlow = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.48, 0.056), glowMat);
  spearGlow.position.y = 1.98;
  spear.add(spearGlow);

  // Fluttering war pennant tied right beneath the blade
  const pennantGeo = new THREE.PlaneGeometry(0.28, 0.48, 2, 2);
  pennantGeo.translate(-0.14, -0.24, 0);
  const pennant = new THREE.Mesh(pennantGeo, clothMat);
  pennant.position.set(-0.04, 1.56, 0);
  spear.add(pennant);

  return { spear, pennant };
}

function buildEnemyMace(
  woodMat: THREE.Material,
  darkSteelMat: THREE.Material,
  steelBladeMat: THREE.Material,
  trimMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const mace = new THREE.Group();
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 1.52, 10), woodMat);
  haft.position.y = 0.28;
  haft.castShadow = true;
  mace.add(haft);

  const gripBand = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.28, 10), darkSteelMat);
  gripBand.position.y = -0.18;
  mace.add(gripBand);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.056, 0.14, 10), trimMat);
  collar.position.y = 0.96;
  mace.add(collar);

  // Glowing molten core cylinder at mace head center
  const headCore = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.42, 8), glowMat);
  headCore.position.y = 1.24;
  mace.add(headCore);

  // 6 heavy steel beveled flanges around the core (unmistakable flanged war mace!)
  const flangeGeo = createBeveledShape(
    [
      [0, -0.22],
      [0.14, -0.16],
      [0.24, 0.04],
      [0.12, 0.22],
      [0, 0.26],
    ],
    0.04,
    0.01,
  );
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const flange = new THREE.Mesh(flangeGeo, steelBladeMat);
    flange.position.set(Math.sin(angle) * 0.16, 1.24, Math.cos(angle) * 0.16);
    flange.rotation.y = angle + Math.PI / 2;
    flange.castShadow = true;
    mace.add(flange);
  }

  // Brutal top spike
  const topSpike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 6), trimMat);
  topSpike.position.y = 1.56;
  mace.add(topSpike);

  return mace;
}

function buildEnemyBattleaxe(
  woodMat: THREE.Material,
  steelBladeMat: THREE.Material,
  trimMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const axe = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.04, 1.72, 10), woodMat);
  shaft.position.y = 0.36;
  shaft.castShadow = true;
  axe.add(shaft);

  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.14), trimMat);
  hub.position.y = 1.16;
  axe.add(hub);

  const crescentGeo = createBeveledShape(
    [
      [0, -0.16],
      [0.26, -0.34],
      [0.44, -0.18],
      [0.48, 0.06],
      [0.36, 0.34],
      [0.18, 0.28],
      [0, 0.16],
    ],
    0.045,
    0.014,
  );

  for (const s of [-1, 1]) {
    const blade = new THREE.Mesh(crescentGeo, steelBladeMat);
    blade.position.set(s * 0.26, 1.16, 0);
    blade.scale.x = s;
    blade.castShadow = true;
    axe.add(blade);

    const edgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.07), glowMat);
    edgeGlow.position.set(s * 0.48, 1.16, 0);
    axe.add(edgeGlow);
  }

  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 6), steelBladeMat);
  spike.position.y = 1.44;
  axe.add(spike);

  return axe;
}

function buildIronShield(
  darkSteelMat: THREE.Material,
  steelBladeMat: THREE.Material,
  trimMat: THREE.Material,
): THREE.Group {
  const shield = new THREE.Group();
  const body = new THREE.Mesh(
    createBeveledShape(
      [
        [-0.26, 0.3],
        [0.26, 0.3],
        [0.28, -0.05],
        [0.18, -0.28],
        [0, -0.4],
        [-0.18, -0.28],
        [-0.28, -0.05],
      ],
      0.04,
      0.014,
    ),
    darkSteelMat,
  );
  body.castShadow = true;
  shield.add(body);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 20), trimMat);
  rim.position.z = 0.032;
  shield.add(rim);

  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), steelBladeMat);
  boss.position.z = 0.035;
  boss.scale.set(1, 1, 0.55);
  shield.add(boss);

  return shield;
}

export function buildEnemyMesh(
  spec: EnemySpawnSpec,
  textures: ProceduralTextureSet,
  worldTint: number,
): EnemyUnit {
  const id = nextEnemyId++;
  const root = new THREE.Group();
  root.name = `Enemy_${spec.kind}_${id}`;
  const body = new THREE.Group();
  root.add(body);

  const scale = spec.scale ?? 1.0;
  body.scale.setScalar(scale);

  const isBoss = spec.kind === 'boss';
  const baseArmorHex =
    spec.kind === 'boss'
      ? 0x201019
      : spec.kind === 'brute'
      ? 0x2f282a
      : spec.kind === 'caster'
      ? 0x301125
      : 0x3b3536;
  const glowHex =
    spec.kind === 'boss'
      ? 0xff3b2f
      : spec.kind === 'caster'
      ? 0xf97316
      : spec.kind === 'brute'
      ? 0xef4444
      : 0xf59e0b;

  // High-contrast realistic brushed metal & cloth PBR materials
  const armorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(baseArmorHex).lerp(new THREE.Color(worldTint), 0.16),
    roughness: spec.kind === 'caster' ? 0.68 : 0.26,
    metalness: spec.kind === 'caster' ? 0.18 : 0.88,
    envMapIntensity: 1.4,
  });

  const steelBladeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.96,
    envMapIntensity: 1.6,
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x222733,
    roughness: 0.32,
    metalness: 0.88,
    envMapIntensity: 1.25,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0xf2c96b : spec.kind === 'caster' ? 0xd9ad52 : 0xb8967c,
    roughness: 0.2,
    metalness: 0.94,
    envMapIntensity: 1.45,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x452c1e,
    roughness: 0.82,
    metalness: 0.06,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x2c1b18,
    roughness: 0.74,
    metalness: 0.08,
  });

  const clothMat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0x5c0f1f : spec.kind === 'caster' ? 0x451232 : 0x6b1d1d,
    roughness: 0.9,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    color: glowHex,
    emissive: glowHex,
    emissiveIntensity: isBoss ? 2.5 : 1.75,
    roughness: 0.2,
    metalness: 0.25,
  });

  const eyeMat = new THREE.MeshBasicMaterial({
    color: isBoss ? 0xfef08a : 0xffedd5,
  });

  // Ground contact shadow
  const shSize = spec.kind === 'boss' ? 3.2 : spec.kind === 'brute' ? 2.15 : 1.5;
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(shSize, shSize),
    new THREE.MeshBasicMaterial({
      map: textures.shadowBlob,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.03;
  root.add(contact);

  // Telegraph ring flashes bright red right before enemy strikes
  const telegraphRadius = spec.kind === 'boss' ? 3.0 : spec.kind === 'brute' ? 1.85 : 1.35;
  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(telegraphRadius * 0.74, telegraphRadius, 32),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.06;
  root.add(telegraphRing);

  const legScaleX = spec.kind === 'boss' ? 1.38 : spec.kind === 'brute' ? 1.28 : 1.0;
  const legScaleY = spec.kind === 'boss' ? 1.18 : spec.kind === 'brute' ? 1.08 : 1.0;
  const legHipY = 0.72 * legScaleY;

  const leftLeg = buildArticulatedLeg(-0.16 * legScaleX, armorMat, leatherMat, trimMat, legScaleX, legScaleY, legHipY);
  const rightLeg = buildArticulatedLeg(0.16 * legScaleX, armorMat, leatherMat, trimMat, legScaleX, legScaleY, legHipY);
  body.add(leftLeg);
  body.add(rightLeg);

  // Subtle ground aura ring so every warrior reads crisply against terrain & grass
  const auraRadius = spec.kind === 'boss' ? 1.55 : spec.kind === 'brute' ? 1.05 : 0.72;
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(auraRadius * 0.78, auraRadius, 28),
    new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: spec.kind === 'boss' ? 0.45 : spec.kind === 'caster' ? 0.28 : 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.045;
  root.add(auraRing);

  // Additive slash flash arc for crisp melee weapon strikes
  const slashRadius = spec.kind === 'boss' ? 2.55 : spec.kind === 'brute' ? 1.75 : 1.35;
  const slashFlash = new THREE.Mesh(
    new THREE.RingGeometry(slashRadius * 0.52, slashRadius, 18, 1, -Math.PI * 0.45, Math.PI * 0.95),
    new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  slashFlash.rotation.x = -Math.PI / 2;
  slashFlash.position.set(0, spec.kind === 'boss' ? 1.65 : 1.15, 0.25);
  body.add(slashFlash);

  const weaponArm = new THREE.Group();
  let leftArmRef: THREE.Group | undefined;
  let capeMeshRef: THREE.Mesh | undefined;
  let updateVisuals: ((elapsed: number) => void) | undefined;

  const addEyes = (y: number, z: number, spacing = 0.056) => {
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.022, 0.022), eyeMat);
      eye.position.set(s * spacing, y, z);
      eye.rotation.z = s * -0.18;
      body.add(eye);
    }
  };

  const addArmSegments = (
    targetArm: THREE.Group,
    scale: number,
    primaryMat: THREE.Material,
    underMat: THREE.Material,
    accentMat: THREE.Material,
  ) => {
    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072 * scale, 0.062 * scale, 0.25 * scale, 10),
      underMat,
    );
    upper.position.y = -0.11 * scale;
    targetArm.add(upper);

    const elbow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.064 * scale, 1),
      accentMat,
    );
    elbow.position.set(0, -0.23 * scale, -0.015 * scale);
    targetArm.add(elbow);

    const bracer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068 * scale, 0.055 * scale, 0.24 * scale, 10),
      primaryMat,
    );
    bracer.position.set(0, -0.34 * scale, 0.025 * scale);
    bracer.rotation.x = -0.22;
    bracer.castShadow = true;
    targetArm.add(bracer);

    const gauntlet = new THREE.Mesh(
      new THREE.BoxGeometry(0.095 * scale, 0.095 * scale, 0.105 * scale),
      accentMat,
    );
    gauntlet.position.set(0, -0.46 * scale, 0.065 * scale);
    targetArm.add(gauntlet);
  };

  const addWaistAndNeck = (
    waistY: number,
    waistR: number,
    neckY: number,
    neckR: number,
    underMat: THREE.Material,
    accentMat: THREE.Material,
  ) => {
    const abdomen = new THREE.Mesh(
      new THREE.CylinderGeometry(waistR * 0.96, waistR * 1.05, 0.26, 10),
      underMat,
    );
    abdomen.position.y = waistY;
    body.add(abdomen);

    const abPlate = new THREE.Mesh(
      new THREE.BoxGeometry(waistR * 1.15, 0.14, 0.08),
      accentMat,
    );
    abPlate.position.set(0, waistY + 0.02, waistR * 0.85);
    body.add(abPlate);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(neckR * 0.82, neckR * 1.18, 0.16, 10),
      underMat,
    );
    neck.position.y = neckY;
    body.add(neck);

    const gorget = new THREE.Mesh(
      new THREE.TorusGeometry(neckR * 1.08, 0.024, 6, 18),
      accentMat,
    );
    gorget.rotation.x = Math.PI / 2;
    gorget.position.y = neckY - 0.05;
    body.add(gorget);
  };

  if (spec.kind === 'raider') {
    const useSpear = id % 2 === 0;

    // Waist belt + seamless abdomen/neck connectors + multi-plate tassets
    addWaistAndNeck(0.84, 0.2, 1.32, 0.14, leatherMat, trimMat);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.14, 10), leatherMat);
    belt.position.y = 0.76;
    body.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.05), trimMat);
    buckle.position.set(0, 0.76, 0.21);
    body.add(buckle);

    for (let ti = -1; ti <= 1; ti++) {
      const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.24, 0.036), armorMat);
      tasset.position.set(ti * 0.16, 0.64, ti === 0 ? 0.19 : 0.14);
      tasset.rotation.x = -0.16;
      tasset.rotation.y = ti * 0.35;
      body.add(tasset);
    }

    // Sculpted iron cuirass
    const chest = new THREE.Mesh(
      createBeveledShape(
        [
          [-0.17, -0.22],
          [0.17, -0.22],
          [0.26, 0.14],
          [0.15, 0.24],
          [-0.15, 0.24],
          [-0.26, 0.14],
        ],
        0.24,
        0.022,
      ),
      armorMat,
    );
    chest.position.y = 1.06;
    chest.castShadow = true;
    body.add(chest);

    // Crossed chest strap & trim
    const chestStrap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.29), leatherMat);
    chestStrap.position.set(0, 1.06, 0);
    chestStrap.rotation.z = 0.65;
    body.add(chestStrap);

    // Short tattered war cloak behind shoulders
    const cape = new THREE.Mesh(
      createBeveledShape(
        [
          [-0.24, 0.42],
          [0.24, 0.42],
          [0.32, -0.32],
          [0.0, -0.44],
          [-0.32, -0.32],
        ],
        0.02,
        0.005,
      ),
      clothMat,
    );
    cape.position.set(0, 0.9, -0.2);
    cape.rotation.x = 0.18;
    cape.castShadow = true;
    capeMeshRef = cape;
    body.add(cape);

    // Multi-tier layered shoulder pauldrons
    for (const s of [-1, 1]) {
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65),
        armorMat,
      );
      pauldron.position.set(s * 0.31, 1.24, 0);
      pauldron.rotation.z = -s * 0.52;
      pauldron.castShadow = true;
      body.add(pauldron);

      const lowerLame = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.14, 0.075, 10, 1, true, 0, Math.PI * 1.4),
        darkSteelMat,
      );
      lowerLame.position.set(s * 0.34, 1.15, 0);
      lowerLame.rotation.z = -s * 0.45;
      body.add(lowerLame);

      const pTrim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 6, 16), trimMat);
      pTrim.position.set(s * 0.32, 1.19, 0);
      pTrim.rotation.x = Math.PI / 2;
      pTrim.rotation.y = s * 0.52;
      body.add(pTrim);
    }

    // Visored knight helmet with cheek guards & crest plume
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10), armorMat);
    helm.position.y = 1.48;
    helm.scale.set(0.95, 1.08, 1.05);
    helm.castShadow = true;
    body.add(helm);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.15), trimMat);
    brow.position.set(0, 1.54, 0.13);
    body.add(brow);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.12), darkSteelMat);
    visor.position.set(0, 1.47, 0.14);
    body.add(visor);

    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.14), armorMat);
      cheek.position.set(s * 0.125, 1.4, 0.1);
      body.add(cheek);
    }

    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.32), clothMat);
    crest.position.set(0, 1.68, -0.02);
    body.add(crest);

    addEyes(1.48, 0.195, 0.055);

    // Left arm with articulated elbow/gauntlet & iron buckler shield!
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.34, 1.16, 0.08);
    addArmSegments(leftArm, 0.94, armorMat, leatherMat, trimMat);
    const shield = buildIronShield(darkSteelMat, steelBladeMat, trimMat);
    shield.position.set(-0.08, -0.16, 0.2);
    shield.rotation.y = -0.35;
    leftArm.add(shield);
    leftArmRef = leftArm;
    body.add(leftArm);

    // Right weapon arm: articulated elbow/gauntlet holding Sword OR War Spear/Halberd!
    weaponArm.position.set(0.35, 1.18, 0.08);
    addArmSegments(weaponArm, 0.96, armorMat, leatherMat, trimMat);

    if (useSpear) {
      const { spear, pennant } = buildEnemySpear(woodMat, steelBladeMat, trimMat, glowMat, clothMat);
      spear.position.set(0, -0.28, 0.12);
      spear.rotation.x = 0.42;
      weaponArm.add(spear);
      updateVisuals = (elapsed) => {
        pennant.rotation.y = Math.sin(elapsed * 5.2 + id) * 0.25;
      };
    } else {
      const sword = buildEnemySword(steelBladeMat, darkSteelMat, trimMat, leatherMat, glowMat);
      sword.position.set(0, -0.32, 0.12);
      sword.rotation.x = 0.72;
      weaponArm.add(sword);
    }
    body.add(weaponArm);
  } else if (spec.kind === 'brute') {
    const useAxe = id % 2 === 0;

    // Massive dark iron warlord cuirass + seamless waist/neck connectors
    addWaistAndNeck(0.96, 0.3, 1.56, 0.2, leatherMat, trimMat);
    const torso = new THREE.Mesh(
      createBeveledShape(
        [
          [-0.28, -0.28],
          [0.28, -0.28],
          [0.42, 0.18],
          [0.24, 0.34],
          [-0.24, 0.34],
          [-0.42, 0.18],
        ],
        0.36,
        0.032,
      ),
      armorMat,
    );
    torso.position.y = 1.24;
    torso.castShadow = true;
    body.add(torso);

    // Furnace core embedded in chest
    const coreFrame = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 8, 12), trimMat);
    coreFrame.position.set(0, 1.26, 0.22);
    body.add(coreFrame);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), glowMat);
    core.position.set(0, 1.26, 0.22);
    body.add(core);

    // Thick fur mantle collar + belt skirt + armored tasset plates
    const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.095, 8, 16), leatherMat);
    furCollar.rotation.x = Math.PI / 2;
    furCollar.position.set(0, 1.54, -0.02);
    body.add(furCollar);

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.34, 10), darkSteelMat);
    skirt.position.y = 0.86;
    body.add(skirt);

    for (let ti = 0; ti < 4; ti++) {
      const ang = (ti / 4) * Math.PI * 2 + Math.PI / 4;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.055), armorMat);
      plate.position.set(Math.sin(ang) * 0.36, 0.8, Math.cos(ang) * 0.36);
      plate.rotation.y = ang;
      plate.rotation.x = -0.18;
      body.add(plate);
    }

    // Giant multi-tier spiked shoulder pauldrons
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), armorMat);
      p.position.set(s * 0.5, 1.48, 0);
      p.scale.set(1.05, 0.82, 1.0);
      p.castShadow = true;
      body.add(p);

      const pTrim = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.024, 8, 18), trimMat);
      pTrim.position.set(s * 0.52, 1.4, 0);
      pTrim.rotation.x = Math.PI / 2;
      body.add(pTrim);

      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 6), trimMat);
      spike.position.set(s * 0.62, 1.66, 0);
      spike.rotation.z = -s * 0.58;
      body.add(spike);
    }

    // Siege greathelm with horns, brow plate & iron visor bars
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.36, 12), armorMat);
    helm.position.set(0, 1.78, 0.04);
    helm.castShadow = true;
    body.add(helm);

    const visorBand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.14), darkSteelMat);
    visorBand.position.set(0, 1.84, 0.18);
    body.add(visorBand);

    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.38, 8), trimMat);
      horn.position.set(s * 0.22, 1.98, 0.04);
      horn.rotation.z = -s * 0.68;
      body.add(horn);
    }
    addEyes(1.78, 0.245, 0.072);

    // Heavy articulated left gauntlet arm
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.54, 1.38, 0.06);
    addArmSegments(leftArm, 1.26, armorMat, leatherMat, trimMat);
    const lFist = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.17, 0.19), trimMat);
    lFist.position.set(0, -0.58, 0.08);
    leftArm.add(lFist);
    leftArmRef = leftArm;
    body.add(leftArm);

    // Right weapon arm: articulated heavy gauntlet with Mace OR Battleaxe!
    weaponArm.position.set(0.56, 1.4, 0.08);
    addArmSegments(weaponArm, 1.26, armorMat, leatherMat, trimMat);

    if (useAxe) {
      const axe = buildEnemyBattleaxe(woodMat, steelBladeMat, trimMat, glowMat);
      axe.position.set(0, -0.34, 0.16);
      axe.rotation.x = 0.72;
      weaponArm.add(axe);
    } else {
      const mace = buildEnemyMace(woodMat, darkSteelMat, steelBladeMat, trimMat, glowMat);
      mace.position.set(0, -0.34, 0.16);
      mace.rotation.x = 0.78;
      weaponArm.add(mace);
    }
    body.add(weaponArm);
  } else if (spec.kind === 'caster') {
    leftLeg.visible = false;
    rightLeg.visible = false;

    // Flowing tall velvet mystic robe with gold front stole
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.44, 1.56, 14), armorMat);
    robe.position.y = 0.8;
    robe.castShadow = true;
    body.add(robe);

    const stole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.32, 0.06), trimMat);
    stole.position.set(0, 0.82, 0.24);
    stole.rotation.x = -0.24;
    body.add(stole);

    // Draped golden-trimmed shoulder mantle
    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.34, 12), clothMat);
    mantle.position.y = 1.42;
    body.add(mantle);

    const mantleTrim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.022, 8, 20), trimMat);
    mantleTrim.rotation.x = Math.PI / 2;
    mantleTrim.position.y = 1.3;
    body.add(mantleTrim);

    // Deep ominous hooded cowl
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 12), armorMat);
    hood.position.set(0, 1.74, -0.02);
    hood.rotation.x = -0.14;
    hood.castShadow = true;
    body.add(hood);

    const faceVoid = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), darkSteelMat);
    faceVoid.position.set(0, 1.62, 0.06);
    body.add(faceVoid);
    addEyes(1.63, 0.185, 0.052);

    // Floating arcane halo behind sorcerer's shoulders
    const backHalo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 8, 28), glowMat);
    backHalo.position.set(0, 1.56, -0.28);
    body.add(backHalo);

    // LEFT CASTING HAND raised forward holding a luminous glowing Magic Spell Ring + Orb!
    const castArm = new THREE.Group();
    castArm.position.set(-0.36, 1.28, 0.16);
    const castSleeve = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 10), clothMat);
    castSleeve.rotation.x = -1.15;
    castSleeve.position.set(0, -0.05, 0.16);
    castArm.add(castSleeve);

    const magicOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), glowMat);
    magicOrb.position.set(0, 0.06, 0.46);
    castArm.add(magicOrb);

    const castRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 6, 24), glowMat);
    castRing.position.set(0, 0.06, 0.46);
    castArm.add(castRing);
    leftArmRef = castArm;
    body.add(castArm);

    // RIGHT HAND: Ornate Mage Staff with gilded dragon prongs & spinning crystal orb!
    weaponArm.position.set(0.38, 1.28, 0.14);
    const rSleeve = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 10), clothMat);
    rSleeve.position.y = -0.1;
    weaponArm.add(rSleeve);

    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 1.98, 10), woodMat);
    staff.position.y = 0.02;
    staff.castShadow = true;
    weaponArm.add(staff);

    const staffCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.044, 0.14, 10), trimMat);
    staffCollar.position.y = 0.88;
    weaponArm.add(staffCollar);

    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.34, 6), trimMat);
      prong.position.set(Math.sin(ang) * 0.11, 1.04, Math.cos(ang) * 0.11);
      prong.rotation.z = -Math.sin(ang) * 0.42;
      prong.rotation.x = Math.cos(ang) * 0.42;
      weaponArm.add(prong);
    }

    const staffOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), glowMat);
    staffOrb.position.y = 1.12;
    weaponArm.add(staffOrb);

    const staffRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 6, 24), trimMat);
    staffRing.position.y = 1.12;
    weaponArm.add(staffRing);

    body.add(weaponArm);

    updateVisuals = (elapsed) => {
      backHalo.rotation.z = elapsed * 1.15 + id;
      staffOrb.rotation.y = elapsed * 2.8;
      staffOrb.position.y = 1.12 + Math.sin(elapsed * 3.5 + id) * 0.05;
      staffRing.rotation.x = elapsed * 1.8;
      staffRing.rotation.y = elapsed * 1.3;
      castRing.rotation.z = -elapsed * 3.2;
      magicOrb.rotation.y = -elapsed * 3.0;
    };
  } else {
    // Towering Sovereign Knight Boss with seamless waist/neck connectors!
    addWaistAndNeck(1.12, 0.34, 1.82, 0.22, darkSteelMat, trimMat);
    const chest = new THREE.Mesh(
      createBeveledShape(
        [
          [-0.32, -0.32],
          [0.32, -0.32],
          [0.48, 0.22],
          [0.26, 0.38],
          [-0.26, 0.38],
          [-0.48, 0.22],
        ],
        0.38,
        0.036,
      ),
      armorMat,
    );
    chest.position.y = 1.44;
    chest.castShadow = true;
    body.add(chest);

    const chestTrim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 8, 16), trimMat);
    chestTrim.position.set(0, 1.46, 0.24);
    body.add(chestTrim);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 1), glowMat);
    core.position.set(0, 1.46, 0.24);
    body.add(core);

    // Royal tattered cape
    const cape = new THREE.Mesh(
      createBeveledShape(
        [
          [-0.46, 0.72],
          [0.46, 0.72],
          [0.64, -0.68],
          [0.26, -0.52],
          [0.0, -0.82],
          [-0.26, -0.52],
          [-0.64, -0.68],
        ],
        0.035,
        0.01,
      ),
      clothMat,
    );
    cape.position.set(0, 1.06, -0.34);
    cape.rotation.x = 0.16;
    cape.castShadow = true;
    capeMeshRef = cape;
    body.add(cape);

    // Armored battle skirt + layered Sovereign tasset plates
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.42, 12), darkSteelMat);
    skirt.position.y = 0.96;
    body.add(skirt);

    for (let ti = 0; ti < 6; ti++) {
      const ang = (ti / 6) * Math.PI * 2;
      const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.4, 0.06), armorMat);
      tasset.position.set(Math.sin(ang) * 0.43, 0.9, Math.cos(ang) * 0.43);
      tasset.rotation.y = ang;
      tasset.rotation.x = -0.18;
      body.add(tasset);
    }

    // Giant gold-trimmed winged shoulder pauldrons
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), armorMat);
      p.position.set(s * 0.58, 1.72, 0);
      p.scale.set(1.12, 0.85, 1.05);
      p.castShadow = true;
      body.add(p);

      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.028, 8, 20), trimMat);
      trim.position.set(s * 0.62, 1.66, 0);
      trim.rotation.x = Math.PI / 2;
      body.add(trim);

      const wingSpike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.52, 6), glowMat);
      wingSpike.position.set(s * 0.76, 2.02, -0.04);
      wingSpike.rotation.z = -s * 0.52;
      body.add(wingSpike);
    }

    // Crowned Sovereign Greathelm
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.44, 12), armorMat);
    helm.position.y = 2.06;
    helm.castShadow = true;
    body.add(helm);

    const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 18), trimMat);
    crownBand.rotation.x = Math.PI / 2;
    crownBand.position.y = 2.22;
    body.add(crownBand);

    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.68, 8), trimMat);
      horn.position.set(s * 0.24, 2.48, 0.0);
      horn.rotation.z = -s * 0.44;
      body.add(horn);
    }
    const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), glowMat);
    crownGem.position.set(0, 2.34, 0.22);
    body.add(crownGem);

    addEyes(2.06, 0.24, 0.085);

    // Floating Sovereign Halo behind shoulders
    const bossHalo = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.034, 8, 36), trimMat);
    bossHalo.position.set(0, 2.06, -0.36);
    body.add(bossHalo);

    const bossHaloGlow = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.018, 6, 36), glowMat);
    bossHaloGlow.position.set(0, 2.06, -0.36);
    body.add(bossHaloGlow);

    // Articulated Left clawed Sovereign Gauntlet arm
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.66, 1.56, 0.08);
    addArmSegments(leftArm, 1.42, armorMat, darkSteelMat, trimMat);
    const lClaw = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat);
    lClaw.position.set(0, -0.68, 0.1);
    leftArm.add(lClaw);
    leftArmRef = leftArm;
    body.add(leftArm);

    // Articulated Right arm with Colossal Runic Boss Greatsword
    weaponArm.position.set(0.68, 1.58, 0.08);
    addArmSegments(weaponArm, 1.42, armorMat, darkSteelMat, trimMat);

    const bossSword = buildEnemySword(steelBladeMat, darkSteelMat, trimMat, leatherMat, glowMat);
    bossSword.scale.set(1.55, 1.55, 1.45);
    bossSword.position.set(0, -0.36, 0.18);
    bossSword.rotation.x = 0.68;
    weaponArm.add(bossSword);

    body.add(weaponArm);

    updateVisuals = (elapsed) => {
      bossHalo.rotation.z = elapsed * 0.65;
      bossHaloGlow.rotation.z = -elapsed * 1.1;
      core.rotation.y = elapsed * 1.6;
    };
  }

  root.position.set(spec.x, 0, spec.z);

  return {
    id,
    kind: spec.kind,
    name: spec.name,
    title: spec.title,
    root,
    body,
    weaponArm,
    leftArm: leftArmRef,
    leftLeg,
    rightLeg,
    capeMesh: capeMeshRef,
    slashFlash,
    armorMat,
    glowMat,
    telegraphRing,
    auraRing,
    updateVisuals,
    hp: spec.hp,
    maxHp: spec.hp,
    damage: spec.damage,
    speed: spec.speed,
    attackRange: spec.attackRange,
    xpReward: spec.xpReward,
    tokenReward: spec.tokenReward,
    alive: true,
    dying: false,
    deathTimer: 0,
    attackCooldown: 0.9 + Math.random() * 0.8,
    attackWindup: 0,
    hasDealtSwingDamage: false,
    hitFlashTimer: 0,
    hitRecoilTimer: 0,
    slashFlashTimer: 0,
    knockbackVx: 0,
    knockbackVz: 0,
    baseColorHex: armorMat.color.getHex(),
    baseEmissiveHex: glowHex,
    homeX: spec.x,
    homeZ: spec.z,
    patrolTargetX: spec.x,
    patrolTargetZ: spec.z,
    patrolTimer: 1.0 + Math.random() * 3.0,
    phase: Math.random() * Math.PI * 2,
    radius: spec.kind === 'boss' ? 1.15 : spec.kind === 'brute' ? 0.8 : 0.6,
  };
}
