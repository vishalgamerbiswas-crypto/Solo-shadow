import { EnemyKind, WorldId } from '../types';

export interface EnemySpawnSpec {
  kind: EnemyKind;
  name: string;
  title?: string;
  x: number;
  z: number;
  hp: number;
  damage: number;
  speed: number;
  attackRange: number;
  xpReward: number;
  tokenReward: number;
  scale?: number;
}

export interface WorldThemeConfig {
  id: WorldId;
  name: string;
  nextPortalLabel: string;
  arenaScale: number; // Horizontal world scale so World 1, 2, 3 feel progressively larger!
  clearXpReward: number;
  clearTokenReward: number;
  clearCrystalReward: number;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  keyColor: number;
  keyIntensity: number;
  rimColor: number;
  runeColor: number;
  flameOuterColor: number;
  flameInnerColor: number;
  portalUnlockedColor: number;
  portalRingColor: number;
  floorTint: number;
  wallTint: number;
  mistColor: number;
  enemies: EnemySpawnSpec[];
}

export interface BossIdentity {
  name: string;
  title: string;
}

export const BOSS_NAME_POOL: BossIdentity[] = [
  { name: 'Igris', title: 'Blood-Red Commander' },
  { name: 'Vaelor', title: 'Courtyard Warden' },
  { name: 'Kragor', title: 'Crimson Executioner' },
  { name: 'Malakor', title: 'Sovereign of Ash' },
  { name: 'Nyxara', title: 'Soulreaper Matron' },
  { name: 'Draven', title: 'Voidwarden Knight' },
  { name: 'Thalor', title: 'Ruinborn Colossus' },
  { name: 'Zarek', title: 'Duskbreaker Warlord' },
  { name: 'Soren', title: 'Grimhelm Reaver' },
  { name: 'Orin', title: 'Shadowbane Tyrant' },
];

export function pickRandomBossIdentity(): BossIdentity {
  return BOSS_NAME_POOL[Math.floor(Math.random() * BOSS_NAME_POOL.length)];
}

// Note: x/z spawn coordinates below are authored in canonical courtyard coordinates
// and automatically scaled by arenaScale at runtime so every enemy spawns cleanly inside the bigger world!
export const WORLD_THEMES: Record<WorldId, WorldThemeConfig> = {
  1: {
    id: 1,
    name: 'World 1 · Ancient Castle',
    nextPortalLabel: 'World 2: Crimson Citadel',
    arenaScale: 1.32,
    clearXpReward: 150,
    clearTokenReward: 65,
    clearCrystalReward: 40,
    skyTop: '#090b16',
    skyMid: '#191a34',
    skyHorizon: '#30264c',
    fogColor: '#1c1934',
    fogDensity: 0.012,
    hemiSky: 0x8fa4e6,
    hemiGround: 0x261f36,
    keyColor: 0xffebd1,
    keyIntensity: 2.35,
    rimColor: 0xa78bfa,
    runeColor: 0xa855f7,
    flameOuterColor: 0xff8a1e,
    flameInnerColor: 0xffe48a,
    portalUnlockedColor: 0x38bdf8,
    portalRingColor: 0x67e8f9,
    floorTint: 0xffffff,
    wallTint: 0xffffff,
    mistColor: 0x2e1f4d,
    enemies: [
      { kind: 'raider', name: 'Iron Raider', x: -6.5, z: 2.2, hp: 70, damage: 8, speed: 3.3, attackRange: 1.9, xpReward: 20, tokenReward: 6 },
      { kind: 'raider', name: 'Iron Raider', x: 6.5, z: 2.2, hp: 70, damage: 8, speed: 3.4, attackRange: 1.9, xpReward: 20, tokenReward: 6 },
      { kind: 'raider', name: 'Ash Stalker', x: -3.2, z: -1.8, hp: 78, damage: 9, speed: 3.6, attackRange: 1.9, xpReward: 22, tokenReward: 7 },
      { kind: 'raider', name: 'Ash Stalker', x: 3.2, z: -1.8, hp: 78, damage: 9, speed: 3.6, attackRange: 1.9, xpReward: 22, tokenReward: 7 },
      { kind: 'brute', name: 'Gate Crusher', x: -7.5, z: -5.4, hp: 135, damage: 13, speed: 2.5, attackRange: 2.3, xpReward: 34, tokenReward: 10 },
      { kind: 'brute', name: 'Gate Crusher', x: 7.5, z: -5.4, hp: 135, damage: 13, speed: 2.5, attackRange: 2.3, xpReward: 34, tokenReward: 10 },
      { kind: 'caster', name: 'Rift Acolyte', x: -11.2, z: -6.2, hp: 85, damage: 11, speed: 2.6, attackRange: 11.5, xpReward: 28, tokenReward: 9 },
      { kind: 'caster', name: 'Rift Acolyte', x: 11.2, z: -6.2, hp: 85, damage: 11, speed: 2.6, attackRange: 11.5, xpReward: 28, tokenReward: 9 },
      { kind: 'brute', name: 'Terrace Guard', x: 0.0, z: -16.8, hp: 145, damage: 14, speed: 2.7, attackRange: 2.3, xpReward: 36, tokenReward: 12 },
      {
        kind: 'boss',
        name: 'Vaelor',
        title: 'Courtyard Warden',
        x: 0.0,
        z: -19.2,
        hp: 250,
        damage: 18,
        speed: 2.9,
        attackRange: 2.9,
        xpReward: 75,
        tokenReward: 28,
        scale: 1.32,
      },
    ],
  },
  2: {
    id: 2,
    name: 'World 2 · Crimson Citadel',
    nextPortalLabel: 'World 3: Shadow Throne',
    arenaScale: 1.52,
    clearXpReward: 280,
    clearTokenReward: 110,
    clearCrystalReward: 75,
    skyTop: '#16070d',
    skyMid: '#311020',
    skyHorizon: '#591d2b',
    fogColor: '#2d111c',
    fogDensity: 0.0115,
    hemiSky: 0xd98aa0,
    hemiGround: 0x331418,
    keyColor: 0xffd2b8,
    keyIntensity: 2.25,
    rimColor: 0xf43f5e,
    runeColor: 0xf43f5e,
    flameOuterColor: 0xff4518,
    flameInnerColor: 0xffcf70,
    portalUnlockedColor: 0xc084fc,
    portalRingColor: 0xf5d0fe,
    floorTint: 0xe6cfd4,
    wallTint: 0xdcbdc4,
    mistColor: 0x4c1726,
    enemies: [
      { kind: 'raider', name: 'Blood Fang', x: -8.0, z: 3.0, hp: 105, damage: 12, speed: 3.9, attackRange: 2.0, xpReward: 28, tokenReward: 9 },
      { kind: 'raider', name: 'Blood Fang', x: 8.0, z: 3.0, hp: 105, damage: 12, speed: 3.9, attackRange: 2.0, xpReward: 28, tokenReward: 9 },
      { kind: 'raider', name: 'Blood Fang', x: 0.0, z: 1.2, hp: 115, damage: 13, speed: 4.0, attackRange: 2.0, xpReward: 30, tokenReward: 10 },
      { kind: 'raider', name: 'Red Blade', x: -4.6, z: -2.6, hp: 115, damage: 13, speed: 4.0, attackRange: 2.0, xpReward: 30, tokenReward: 10 },
      { kind: 'raider', name: 'Red Blade', x: 4.6, z: -2.6, hp: 115, damage: 13, speed: 4.0, attackRange: 2.0, xpReward: 30, tokenReward: 10 },
      { kind: 'brute', name: 'Dread Knight', x: -8.8, z: -5.8, hp: 195, damage: 18, speed: 2.8, attackRange: 2.4, xpReward: 48, tokenReward: 14 },
      { kind: 'brute', name: 'Dread Knight', x: 8.8, z: -5.8, hp: 195, damage: 18, speed: 2.8, attackRange: 2.4, xpReward: 48, tokenReward: 14 },
      { kind: 'brute', name: 'Iron Bastion', x: -3.8, z: -17.0, hp: 210, damage: 19, speed: 2.9, attackRange: 2.4, xpReward: 50, tokenReward: 15 },
      { kind: 'brute', name: 'Iron Bastion', x: 3.8, z: -17.0, hp: 210, damage: 19, speed: 2.9, attackRange: 2.4, xpReward: 50, tokenReward: 15 },
      { kind: 'caster', name: 'Pyre Weaver', x: -12.0, z: -2.0, hp: 125, damage: 15, speed: 2.8, attackRange: 13.0, xpReward: 38, tokenReward: 12 },
      { kind: 'caster', name: 'Pyre Weaver', x: 12.0, z: -2.0, hp: 125, damage: 15, speed: 2.8, attackRange: 13.0, xpReward: 38, tokenReward: 12 },
      { kind: 'caster', name: 'Pyre Weaver', x: 0.0, z: -7.5, hp: 130, damage: 15, speed: 2.8, attackRange: 12.5, xpReward: 40, tokenReward: 13 },
      {
        kind: 'boss',
        name: 'Kragor',
        title: 'Crimson Executioner',
        x: 0.0,
        z: -19.2,
        hp: 440,
        damage: 24,
        speed: 3.3,
        attackRange: 3.2,
        xpReward: 115,
        tokenReward: 40,
        scale: 1.46,
      },
    ],
  },
  3: {
    id: 3,
    name: 'World 3 · Shadow Throne',
    nextPortalLabel: 'Victory Altar',
    arenaScale: 1.72,
    clearXpReward: 450,
    clearTokenReward: 200,
    clearCrystalReward: 140,
    skyTop: '#05040f',
    skyMid: '#18103a',
    skyHorizon: '#3c216e',
    fogColor: '#160d2d',
    fogDensity: 0.01,
    hemiSky: 0xc4b5fd,
    hemiGround: 0x1e1330,
    keyColor: 0xfff3c4,
    keyIntensity: 2.5,
    rimColor: 0xf59e0b,
    runeColor: 0xfbbf24,
    flameOuterColor: 0xa855f7,
    flameInnerColor: 0xfef08a,
    portalUnlockedColor: 0xfbbf24,
    portalRingColor: 0xfef08a,
    floorTint: 0xd9d2ea,
    wallTint: 0xc9c0df,
    mistColor: 0x311459,
    enemies: [
      { kind: 'raider', name: 'Night Reaper', x: -7.2, z: 4.5, hp: 145, damage: 16, speed: 4.2, attackRange: 2.1, xpReward: 42, tokenReward: 13 },
      { kind: 'raider', name: 'Night Reaper', x: 7.2, z: 4.5, hp: 145, damage: 16, speed: 4.2, attackRange: 2.1, xpReward: 42, tokenReward: 13 },
      { kind: 'raider', name: 'Night Reaper', x: -3.4, z: 0.8, hp: 150, damage: 17, speed: 4.3, attackRange: 2.1, xpReward: 44, tokenReward: 14 },
      { kind: 'raider', name: 'Night Reaper', x: 3.4, z: 0.8, hp: 150, damage: 17, speed: 4.3, attackRange: 2.1, xpReward: 44, tokenReward: 14 },
      { kind: 'raider', name: 'Void Dancer', x: 0.0, z: -2.4, hp: 155, damage: 18, speed: 4.4, attackRange: 2.1, xpReward: 46, tokenReward: 14 },
      { kind: 'brute', name: 'Abyssal Guard', x: -10.0, z: -3.2, hp: 245, damage: 21, speed: 3.0, attackRange: 2.4, xpReward: 64, tokenReward: 18 },
      { kind: 'brute', name: 'Abyssal Guard', x: 10.0, z: -3.2, hp: 245, damage: 21, speed: 3.0, attackRange: 2.4, xpReward: 64, tokenReward: 18 },
      { kind: 'brute', name: 'Throne Sentinel', x: -5.2, z: -7.0, hp: 255, damage: 22, speed: 3.1, attackRange: 2.4, xpReward: 66, tokenReward: 19 },
      { kind: 'brute', name: 'Throne Sentinel', x: 5.2, z: -7.0, hp: 255, damage: 22, speed: 3.1, attackRange: 2.4, xpReward: 66, tokenReward: 19 },
      { kind: 'brute', name: 'Obsidian Titan', x: 0.0, z: -16.8, hp: 290, damage: 24, speed: 3.1, attackRange: 2.6, xpReward: 74, tokenReward: 22 },
      { kind: 'caster', name: 'Void Oracle', x: -12.6, z: -6.8, hp: 165, damage: 19, speed: 3.0, attackRange: 14.0, xpReward: 52, tokenReward: 16 },
      { kind: 'caster', name: 'Void Oracle', x: 12.6, z: -6.8, hp: 165, damage: 19, speed: 3.0, attackRange: 14.0, xpReward: 52, tokenReward: 16 },
      { kind: 'caster', name: 'Eclipse Mage', x: -9.5, z: -17.6, hp: 175, damage: 20, speed: 3.0, attackRange: 13.5, xpReward: 54, tokenReward: 16 },
      { kind: 'caster', name: 'Eclipse Mage', x: 9.5, z: -17.6, hp: 175, damage: 20, speed: 3.0, attackRange: 13.5, xpReward: 54, tokenReward: 16 },
      { kind: 'caster', name: 'Soul Herald', x: 0.0, z: -7.8, hp: 170, damage: 19, speed: 3.1, attackRange: 13.0, xpReward: 54, tokenReward: 16 },
      {
        kind: 'boss',
        name: 'Malakor',
        title: 'Sovereign of Ash',
        x: 0.0,
        z: -19.5,
        hp: 680,
        damage: 30,
        speed: 3.5,
        attackRange: 3.4,
        xpReward: 220,
        tokenReward: 75,
        scale: 1.65,
      },
    ],
  },
};
