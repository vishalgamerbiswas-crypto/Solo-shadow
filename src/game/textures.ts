import * as THREE from 'three';

export interface ProceduralTextureSet {
  flagstoneAlbedo: THREE.CanvasTexture;
  flagstoneBump: THREE.CanvasTexture;
  flagstoneRoughness: THREE.CanvasTexture;
  masonryAlbedo: THREE.CanvasTexture;
  masonryBump: THREE.CanvasTexture;
  runeCircle: THREE.CanvasTexture;
  bannerAlbedo: THREE.CanvasTexture;
  shadowBlob: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  cliffAlbedo: THREE.CanvasTexture;
  disposeAll: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  wrap: THREE.Wrapping = THREE.RepeatWrapping,
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(
  maxAnisotropy: number,
): ProceduralTextureSet {
  const allTextures: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    allTextures.push(t);
    return t;
  };

  // 1. Courtyard Stone Flagstones (Albedo + Bump + Roughness)
  const fsSize = 512;
  const fsColor = document.createElement('canvas');
  fsColor.width = fsSize;
  fsColor.height = fsSize;
  const fc = fsColor.getContext('2d')!;

  const fsBump = document.createElement('canvas');
  fsBump.width = fsSize;
  fsBump.height = fsSize;
  const fb = fsBump.getContext('2d')!;

  const fsRough = document.createElement('canvas');
  fsRough.width = fsSize;
  fsRough.height = fsSize;
  const fr = fsRough.getContext('2d')!;

  const rand1 = seededRand(1337);
  fc.fillStyle = '#181c28';
  fc.fillRect(0, 0, fsSize, fsSize);
  fb.fillStyle = '#202020';
  fb.fillRect(0, 0, fsSize, fsSize);
  fr.fillStyle = '#d8d8d8';
  fr.fillRect(0, 0, fsSize, fsSize);

  const rows = 4;
  const tileH = fsSize / rows;
  for (let r = 0; r < rows; r++) {
    const cols = r % 2 === 0 ? 4 : 4;
    const offset = r % 2 === 0 ? 0 : tileH * 0.5;
    const tileW = fsSize / cols;
    for (let c = -1; c <= cols; c++) {
      const x = c * tileW + offset;
      const y = r * tileH;
      const pad = 4;
      const w = tileW - pad * 2;
      const h = tileH - pad * 2;

      const shade = 48 + Math.floor(rand1() * 24);
      const blueTint = 14 + Math.floor(rand1() * 14);
      const purpleTint = rand1() > 0.72 ? 6 : 0;

      fc.fillStyle = `rgb(${shade + purpleTint}, ${shade + 4}, ${shade + blueTint + purpleTint})`;
      fc.fillRect(x + pad, y + pad, w, h);

      // Subtle bevel edge highlight on top-left
      fc.fillStyle = `rgba(175, 188, 220, ${0.08 + rand1() * 0.08})`;
      fc.fillRect(x + pad, y + pad, w, 4);
      fc.fillRect(x + pad, y + pad, 4, h);

      // Subtle shadow edge bottom-right
      fc.fillStyle = 'rgba(10, 12, 20, 0.34)';
      fc.fillRect(x + pad, y + pad + h - 5, w, 5);
      fc.fillRect(x + pad + w - 5, y + pad, 5, h);

      // Surface grain speckles
      for (let s = 0; s < 26; s++) {
        const sx = x + pad + rand1() * w;
        const sy = y + pad + rand1() * h;
        const sr = 1 + rand1() * 3;
        fc.fillStyle =
          rand1() > 0.5 ? 'rgba(200,210,235,0.06)' : 'rgba(12,15,24,0.12)';
        fc.fillRect(sx, sy, sr, sr);
      }

      // Occasional carved crack
      if (rand1() > 0.65) {
        fc.strokeStyle = 'rgba(14, 16, 24, 0.42)';
        fc.lineWidth = 1.5;
        fc.beginPath();
        const cx = x + pad + rand1() * w * 0.7;
        const cy = y + pad + rand1() * h * 0.3;
        fc.moveTo(cx, cy);
        fc.lineTo(cx + (rand1() - 0.5) * 32, cy + 16 + rand1() * 20);
        fc.lineTo(cx + (rand1() - 0.5) * 44, cy + 36 + rand1() * 26);
        fc.stroke();
      }

      // Bump height
      const bh = 165 + Math.floor(rand1() * 55);
      fb.fillStyle = `rgb(${bh},${bh},${bh})`;
      fb.fillRect(x + pad, y + pad, w, h);

      // Roughness variation (some flagstones smoother/sheened from rain & combat)
      const rv = 155 + Math.floor(rand1() * 65);
      fr.fillStyle = `rgb(${rv},${rv},${rv})`;
      fr.fillRect(x + pad, y + pad, w, h);
    }
  }

  // Subtle violet-tinted dust/moss crevices
  for (let m = 0; m < 18; m++) {
    const mx = rand1() * fsSize;
    const my = rand1() * fsSize;
    const mr = 14 + rand1() * 28;
    const g = fc.createRadialGradient(mx, my, 2, mx, my, mr);
    g.addColorStop(0, 'rgba(65, 55, 92, 0.16)');
    g.addColorStop(1, 'rgba(65, 55, 92, 0)');
    fc.fillStyle = g;
    fc.beginPath();
    fc.arc(mx, my, mr, 0, Math.PI * 2);
    fc.fill();
  }

  const flagstoneAlbedo = track(
    configureTexture(new THREE.CanvasTexture(fsColor), true, maxAnisotropy, 1, 1),
  );
  const flagstoneBump = track(
    configureTexture(new THREE.CanvasTexture(fsBump), false, maxAnisotropy, 1, 1),
  );
  const flagstoneRoughness = track(
    configureTexture(new THREE.CanvasTexture(fsRough), false, maxAnisotropy, 1, 1),
  );

  // 2. Fortress Wall Masonry (Albedo + Bump)
  const mwSize = 512;
  const mwColor = document.createElement('canvas');
  mwColor.width = mwSize;
  mwColor.height = mwSize;
  const mc = mwColor.getContext('2d')!;
  const mwBump = document.createElement('canvas');
  mwBump.width = mwSize;
  mwBump.height = mwSize;
  const mb = mwBump.getContext('2d')!;

  const rand2 = seededRand(4242);
  mc.fillStyle = '#151824';
  mc.fillRect(0, 0, mwSize, mwSize);
  mb.fillStyle = '#252525';
  mb.fillRect(0, 0, mwSize, mwSize);

  const bRows = 8;
  const bH = mwSize / bRows;
  for (let r = 0; r < bRows; r++) {
    const bCols = 4;
    const bW = mwSize / bCols;
    const off = r % 2 === 0 ? 0 : bW * 0.5;
    for (let c = -1; c <= bCols; c++) {
      const x = c * bW + off + 3;
      const y = r * bH + 3;
      const w = bW - 6;
      const h = bH - 6;
      const v = 50 + Math.floor(rand2() * 26);
      mc.fillStyle = `rgb(${v}, ${v + 4}, ${v + 16})`;
      mc.fillRect(x, y, w, h);

      mc.fillStyle = 'rgba(185, 198, 232, 0.1)';
      mc.fillRect(x, y, w, 3);
      mc.fillStyle = 'rgba(8, 10, 16, 0.35)';
      mc.fillRect(x, y + h - 4, w, 4);

      const bv = 170 + Math.floor(rand2() * 60);
      mb.fillStyle = `rgb(${bv},${bv},${bv})`;
      mb.fillRect(x, y, w, h);
    }
  }
  const masonryAlbedo = track(
    configureTexture(new THREE.CanvasTexture(mwColor), true, maxAnisotropy, 1, 1),
  );
  const masonryBump = track(
    configureTexture(new THREE.CanvasTexture(mwBump), false, maxAnisotropy, 1, 1),
  );

  // 3. Summoning Rune Circle (Emissive + Alpha)
  const rnSize = 512;
  const rnCanvas = document.createElement('canvas');
  rnCanvas.width = rnSize;
  rnCanvas.height = rnSize;
  const rc = rnCanvas.getContext('2d')!;
  const half = rnSize / 2;

  rc.clearRect(0, 0, rnSize, rnSize);

  const glowGrad = rc.createRadialGradient(half, half, 20, half, half, half * 0.96);
  glowGrad.addColorStop(0, 'rgba(167, 139, 250, 0.34)');
  glowGrad.addColorStop(0.55, 'rgba(124, 58, 237, 0.18)');
  glowGrad.addColorStop(0.84, 'rgba(192, 132, 252, 0.25)');
  glowGrad.addColorStop(1, 'rgba(124, 58, 237, 0)');
  rc.fillStyle = glowGrad;
  rc.beginPath();
  rc.arc(half, half, half * 0.96, 0, Math.PI * 2);
  rc.fill();

  rc.strokeStyle = 'rgba(216, 180, 254, 0.95)';
  rc.lineWidth = 5;
  rc.beginPath();
  rc.arc(half, half, 214, 0, Math.PI * 2);
  rc.stroke();

  rc.strokeStyle = 'rgba(167, 139, 250, 0.85)';
  rc.lineWidth = 2.5;
  rc.beginPath();
  rc.arc(half, half, 192, 0, Math.PI * 2);
  rc.stroke();

  rc.beginPath();
  rc.arc(half, half, 140, 0, Math.PI * 2);
  rc.stroke();

  // Inner hexagram star
  rc.strokeStyle = 'rgba(196, 181, 253, 0.9)';
  rc.lineWidth = 3;
  for (let pass = 0; pass < 2; pass++) {
    rc.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = (i * Math.PI * 2) / 3 + pass * Math.PI + Math.PI / 6;
      const px = half + Math.cos(a) * 140;
      const py = half + Math.sin(a) * 140;
      if (i === 0) rc.moveTo(px, py);
      else rc.lineTo(px, py);
    }
    rc.stroke();
  }

  // Outer angular glyph marks (clean geometric, no text)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x1 = half + Math.cos(a) * 198;
    const y1 = half + Math.sin(a) * 198;
    const x2 = half + Math.cos(a) * 209;
    const y2 = half + Math.sin(a) * 209;
    rc.strokeStyle = i % 2 === 0 ? 'rgba(243, 232, 255, 0.95)' : 'rgba(168, 85, 247, 0.8)';
    rc.lineWidth = i % 2 === 0 ? 4 : 2.5;
    rc.beginPath();
    rc.moveTo(x1, y1);
    rc.lineTo(x2, y2);
    rc.stroke();

    if (i % 2 === 0) {
      const gx = half + Math.cos(a) * 166;
      const gy = half + Math.sin(a) * 166;
      rc.save();
      rc.translate(gx, gy);
      rc.rotate(a + Math.PI / 2);
      rc.beginPath();
      rc.moveTo(0, -10);
      rc.lineTo(7, 0);
      rc.lineTo(0, 10);
      rc.lineTo(-7, 0);
      rc.closePath();
      rc.strokeStyle = 'rgba(233, 213, 255, 0.92)';
      rc.lineWidth = 2;
      rc.stroke();
      rc.restore();
    }
  }

  const runeCircle = track(
    configureTexture(
      new THREE.CanvasTexture(rnCanvas),
      true,
      maxAnisotropy,
      1,
      1,
      THREE.ClampToEdgeWrapping,
    ),
  );

  // 4. Tattered War Banner Texture
  const bnCanvas = document.createElement('canvas');
  bnCanvas.width = 128;
  bnCanvas.height = 256;
  const bc = bnCanvas.getContext('2d')!;
  const bnGrad = bc.createLinearGradient(0, 0, 0, 256);
  bnGrad.addColorStop(0, '#2e1549');
  bnGrad.addColorStop(0.65, '#1d1030');
  bnGrad.addColorStop(1, '#120a1f');
  bc.fillStyle = bnGrad;
  bc.fillRect(0, 0, 128, 256);

  // Gold side trim
  bc.fillStyle = '#a88446';
  bc.fillRect(6, 0, 5, 256);
  bc.fillRect(117, 0, 5, 256);
  bc.fillRect(0, 0, 128, 12);

  // Center diamond crest
  bc.strokeStyle = '#c084fc';
  bc.lineWidth = 4;
  bc.beginPath();
  bc.moveTo(64, 52);
  bc.lineTo(96, 108);
  bc.lineTo(64, 164);
  bc.lineTo(32, 108);
  bc.closePath();
  bc.stroke();

  bc.fillStyle = '#d4af6a';
  bc.beginPath();
  bc.moveTo(64, 72);
  bc.lineTo(76, 108);
  bc.lineTo(64, 144);
  bc.lineTo(52, 108);
  bc.closePath();
  bc.fill();

  const bannerAlbedo = track(
    configureTexture(
      new THREE.CanvasTexture(bnCanvas),
      true,
      maxAnisotropy,
      1,
      1,
      THREE.ClampToEdgeWrapping,
    ),
  );

  // 5. Soft Ground Contact Shadow Sprite
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sc = shCanvas.getContext('2d')!;
  const sg = sc.createRadialGradient(64, 64, 6, 64, 64, 60);
  sg.addColorStop(0, 'rgba(6, 7, 14, 0.72)');
  sg.addColorStop(0.5, 'rgba(6, 7, 14, 0.34)');
  sg.addColorStop(1, 'rgba(6, 7, 14, 0)');
  sc.fillStyle = sg;
  sc.fillRect(0, 0, 128, 128);
  const shadowBlob = track(
    configureTexture(
      new THREE.CanvasTexture(shCanvas),
      true,
      maxAnisotropy,
      1,
      1,
      THREE.ClampToEdgeWrapping,
    ),
  );

  // 6. Soft Glow Particle Sprite
  const glCanvas = document.createElement('canvas');
  glCanvas.width = 64;
  glCanvas.height = 64;
  const gc = glCanvas.getContext('2d')!;
  const gg = gc.createRadialGradient(32, 32, 1, 32, 32, 31);
  gg.addColorStop(0, 'rgba(255,255,255,1)');
  gg.addColorStop(0.35, 'rgba(255,255,255,0.62)');
  gg.addColorStop(0.7, 'rgba(255,255,255,0.16)');
  gg.addColorStop(1, 'rgba(255,255,255,0)');
  gc.fillStyle = gg;
  gc.fillRect(0, 0, 64, 64);
  const glowSprite = track(
    configureTexture(
      new THREE.CanvasTexture(glCanvas),
      true,
      maxAnisotropy,
      1,
      1,
      THREE.ClampToEdgeWrapping,
    ),
  );

  // 7. Basalt Cliff Texture
  const cfCanvas = document.createElement('canvas');
  cfCanvas.width = 256;
  cfCanvas.height = 256;
  const cfc = cfCanvas.getContext('2d')!;
  const rand3 = seededRand(999);
  cfc.fillStyle = '#1b1f2d';
  cfc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const x = rand3() * 256;
    const y = rand3() * 256;
    const w = 12 + rand3() * 34;
    const h = 30 + rand3() * 75;
    const tone = 24 + Math.floor(rand3() * 28);
    cfc.fillStyle = `rgba(${tone}, ${tone + 4}, ${tone + 14}, 0.55)`;
    cfc.fillRect(x, y, w, h);
  }
  const cliffAlbedo = track(
    configureTexture(new THREE.CanvasTexture(cfCanvas), true, maxAnisotropy, 1, 1),
  );

  return {
    flagstoneAlbedo,
    flagstoneBump,
    flagstoneRoughness,
    masonryAlbedo,
    masonryBump,
    runeCircle,
    bannerAlbedo,
    shadowBlob,
    glowSprite,
    cliffAlbedo,
    disposeAll: () => {
      for (const tex of allTextures) {
        tex.dispose();
      }
    },
  };
}
