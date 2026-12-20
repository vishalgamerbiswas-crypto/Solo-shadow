import * as THREE from 'three';
import { GraphicsQuality } from '../types';
import { ProceduralTextureSet } from '../textures';

interface BurstParticle {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface VfxSystem {
  group: THREE.Group;
  emitBurst: (
    origin: THREE.Vector3,
    count: number,
    colorHex: number,
    speed?: number,
    upward?: number,
  ) => void;
  setQuality: (quality: GraphicsQuality) => void;
  update: (dt: number, elapsed: number, brazierPositions: THREE.Vector3[]) => void;
}

const AMBIENT_MAX = 140;
const BURST_MAX = 120;

export function createVfxSystem(textures: ProceduralTextureSet): VfxSystem {
  const group = new THREE.Group();
  group.name = 'DarkSystemVFX';

  // 1. Ambient drifting violet shadow motes & twilight embers
  const ambPos = new Float32Array(AMBIENT_MAX * 3);
  const ambCol = new Float32Array(AMBIENT_MAX * 3);
  const ambSpeed = new Float32Array(AMBIENT_MAX);
  const ambPhase = new Float32Array(AMBIENT_MAX);

  const tmpColor = new THREE.Color();
  for (let i = 0; i < AMBIENT_MAX; i++) {
    ambPos[i * 3] = (Math.random() - 0.5) * 42;
    ambPos[i * 3 + 1] = 0.2 + Math.random() * 14;
    ambPos[i * 3 + 2] = (Math.random() - 0.5) * 46 + 2;
    ambSpeed[i] = 0.35 + Math.random() * 0.75;
    ambPhase[i] = Math.random() * Math.PI * 2;

    if (i % 4 === 0) {
      tmpColor.setHex(0xfbbf24); // Warm ember contrast
    } else if (i % 2 === 0) {
      tmpColor.setHex(0xc084fc); // Luminous amethyst
    } else {
      tmpColor.setHex(0x7c3aed); // Deep violet
    }
    ambCol[i * 3] = tmpColor.r;
    ambCol[i * 3 + 1] = tmpColor.g;
    ambCol[i * 3 + 2] = tmpColor.b;
  }

  const ambGeo = new THREE.BufferGeometry();
  ambGeo.setAttribute('position', new THREE.BufferAttribute(ambPos, 3));
  ambGeo.setAttribute('color', new THREE.BufferAttribute(ambCol, 3));
  const ambMat = new THREE.PointsMaterial({
    size: 0.42,
    map: textures.glowSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const ambPoints = new THREE.Points(ambGeo, ambMat);
  group.add(ambPoints);

  // 2. Pre-allocated burst particle pool (zero GC during attacks, dodges, summons!)
  const burstPos = new Float32Array(BURST_MAX * 3);
  const burstCol = new Float32Array(BURST_MAX * 3);
  const burstState: BurstParticle[] = [];

  for (let i = 0; i < BURST_MAX; i++) {
    burstPos[i * 3 + 1] = -999; // Parked out of view
    burstState.push({ active: false, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0 });
  }

  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
  burstGeo.setAttribute('color', new THREE.BufferAttribute(burstCol, 3));
  const burstMat = new THREE.PointsMaterial({
    size: 0.52,
    map: textures.glowSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const burstPoints = new THREE.Points(burstGeo, burstMat);
  burstPoints.frustumCulled = false;
  group.add(burstPoints);

  let activeAmbCount = AMBIENT_MAX;
  let burstCursor = 0;
  let emberTimer = 0;

  const emitBurst = (
    origin: THREE.Vector3,
    count: number,
    colorHex: number,
    speed = 4.2,
    upward = 3.0,
  ) => {
    tmpColor.setHex(colorHex);
    const posAttr = burstGeo.attributes.position as THREE.BufferAttribute;
    const colAttr = burstGeo.attributes.color as THREE.BufferAttribute;

    for (let i = 0; i < count; i++) {
      const idx = burstCursor;
      burstCursor = (burstCursor + 1) % BURST_MAX;
      const p = burstState[idx];
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;

      p.active = true;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.55;
      p.vx = Math.cos(ang) * spd;
      p.vy = (0.3 + Math.random() * 0.9) * upward;
      p.vz = Math.sin(ang) * spd;

      posAttr.setXYZ(idx, origin.x + (Math.random() - 0.5) * 0.45, origin.y + 0.15, origin.z + (Math.random() - 0.5) * 0.45);
      colAttr.setXYZ(idx, tmpColor.r, tmpColor.g, tmpColor.b);
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  };

  const setQuality = (quality: GraphicsQuality) => {
    if (quality === 'low') {
      activeAmbCount = 55;
      ambGeo.setDrawRange(0, activeAmbCount);
    } else if (quality === 'medium') {
      activeAmbCount = 95;
      ambGeo.setDrawRange(0, activeAmbCount);
    } else {
      activeAmbCount = AMBIENT_MAX;
      ambGeo.setDrawRange(0, activeAmbCount);
    }
  };

  const update = (dt: number, elapsed: number, brazierPositions: THREE.Vector3[]) => {
    // Animate ambient floating embers & violet shadow motes
    const ambAttr = ambGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < activeAmbCount; i++) {
      let y = ambAttr.getY(i) + ambSpeed[i] * dt;
      const x = ambAttr.getX(i) + Math.sin(elapsed * 0.8 + ambPhase[i]) * 0.16 * dt;
      const z = ambAttr.getZ(i) + Math.cos(elapsed * 0.7 + ambPhase[i]) * 0.14 * dt;
      if (y > 14.5) y = 0.25;
      ambAttr.setXYZ(i, x, y, z);
    }
    ambAttr.needsUpdate = true;

    // Gentle rising embers from fire braziers
    emberTimer += dt;
    if (emberTimer > 0.16 && brazierPositions.length > 0) {
      emberTimer = 0;
      const bp = brazierPositions[Math.floor(Math.random() * brazierPositions.length)];
      emitBurst(bp, 1, 0xffaa3b, 0.75, 2.2);
    }

    // Update active burst sparks
    const posAttr = burstGeo.attributes.position as THREE.BufferAttribute;
    let dirty = false;
    for (let i = 0; i < BURST_MAX; i++) {
      const p = burstState[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        posAttr.setY(i, -999);
        dirty = true;
        continue;
      }
      p.vy -= 2.4 * dt;
      posAttr.setXYZ(
        i,
        posAttr.getX(i) + p.vx * dt,
        posAttr.getY(i) + p.vy * dt,
        posAttr.getZ(i) + p.vz * dt,
      );
      dirty = true;
    }
    if (dirty) posAttr.needsUpdate = true;
  };

  return {
    group,
    emitBurst,
    setQuality,
    update,
  };
}
