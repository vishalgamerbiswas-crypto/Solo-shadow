import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ARMOR_STORE_CATALOG,
  ArmorId,
  BossHudState,
  BossLootDrop,
  BossThreatLevel,
  CameraPreset,
  DamageNumberMarker,
  EnemyHudMarker,
  EngineSnapshot,
  GEM_STORE_CATALOG,
  GameMode,
  GamePhase,
  GemId,
  GraphicsQuality,
  HeroAnimState,
  MinimapBlip,
  OwnedGemLevels,
  OwnedPowerLevels,
  OwnedShadowCounts,
  OwnedStoneCounts,
  POWER_STORE_CATALOG,
  PowerItemId,
  REALM_STONE_CATALOG,
  RealmStoneId,
  SHADOW_STORE_CATALOG,
  ShadowClass,
  Vector2Input,
  WorldClearReward,
  WorldId,
  getShadowCost,
} from '../types';
import { createProceduralTextures } from '../textures';
import { buildCastleWorld } from '../world/castleWorld';
import { buildOpenWorld } from '../world/openWorld';
import { EnemySpawnSpec, WORLD_THEMES, pickRandomBossIdentity } from '../world/worldThemes';
import { createShadowHunter } from '../characters/shadowHunter';
import { createShadowArmy, ShadowEnemyTarget } from '../characters/shadowArmy';
import { buildEnemyMesh, EnemyUnit, ProjectileUnit } from '../characters/enemies';
import { createVfxSystem } from '../vfx/vfxSystem';

export interface DarkSystemController {
  triggerAnim: (state: HeroAnimState) => void;
  toggleShadows: () => void;
  buyShadow: (shadowClass: ShadowClass) => void;
  buyPowerItem: (id: PowerItemId) => void;
  buyGem: (id: GemId) => void;
  buyArmor: (id: ArmorId) => void;
  equipArmor: (id: ArmorId) => void;
  buyRealmStone: (id: RealmStoneId) => void;
  sellItem: (category: 'gem' | 'power' | 'stone' | 'armor' | 'shadow', itemId: string) => void;
  setQuality: (quality: GraphicsQuality) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setCameraDistance: (distance: number) => void;
  setCameraYawDeg: (deg: number) => void;
  resetCamera: () => void;
  setJoystickInput: (vec: Vector2Input) => void;
  enterPortal: () => void;
  enterLobby: () => void;
  selectLobbyWorld: (worldId: WorldId) => void;
  selectLobbyMode: (mode: GameMode) => void;
  startOpenWorld: () => void;
  setHunterName: (name: string) => void;
  startGameFromLobby: (worldId?: WorldId) => void;
  retryCurrentWorld: () => void;
  restartCampaign: () => void;
  jumpToWorld: (worldId: WorldId) => void;
  dispose: () => void;
}

const SAVE_KEY = 'dark_system_save_v2';
const WALLET_SAVE_KEY = 'dark_system_wallet_v1';

function generateHunterId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let partA = '';
  let partB = '';
  for (let i = 0; i < 4; i++) partA += chars[Math.floor(Math.random() * chars.length)];
  for (let i = 0; i < 2; i++) partB += chars[Math.floor(Math.random() * chars.length)];
  return `DS-${partA}-${partB}`;
}

const DEFAULT_OWNED_SHADOWS = (): OwnedShadowCounts => ({
  infantry: 0,
  knight: 0,
  assassin: 0,
  archer: 0,
  mage: 0,
});

const DEFAULT_OWNED_POWER = (): OwnedPowerLevels => ({
  blade_forge: 0,
  monarch_armor: 0,
  arcane_core: 0,
  stride_boots: 0,
  vitality_elixir: 0,
  mana_flask: 0,
});

const DEFAULT_OWNED_GEMS = (): OwnedGemLevels => ({
  crimson_ruby: 0,
  sapphire_core: 0,
  amethyst_sovereign: 0,
  obsidian_guardian: 0,
  topaz_gale: 0,
  diamond_apex: 0,
  emerald_vitality: 0,
  solar_amber: 0,
  lunar_opal: 0,
  bloodstone_fang: 0,
  astral_prism: 0,
  void_onyx: 0,
});

const VALID_ARMOR_IDS = new Set<ArmorId>(ARMOR_STORE_CATALOG.map((a) => a.id));

function sanitizeOwnedArmors(raw: unknown): ArmorId[] {
  const set = new Set<ArmorId>(['hunter_coat']);
  if (Array.isArray(raw)) {
    for (const id of raw) {
      if (typeof id === 'string' && VALID_ARMOR_IDS.has(id as ArmorId)) {
        set.add(id as ArmorId);
      }
    }
  }
  return Array.from(set);
}

function sanitizeEquippedArmor(raw: unknown, owned: ArmorId[]): ArmorId {
  if (typeof raw === 'string' && VALID_ARMOR_IDS.has(raw as ArmorId) && owned.includes(raw as ArmorId)) {
    return raw as ArmorId;
  }
  return 'hunter_coat';
}

const DEFAULT_OWNED_STONES = (): OwnedStoneCounts => ({
  buy_crystals: 0,
  sell_crystals: 0,
  essence_stone: 0,
  rift_stone: 0,
  sovereign_stone: 0,
  void_gate_heart: 0,
  awakening_elixir: 0,
});

interface SavedProgress {
  tokens: number;
  crystals: number;
  ownedShadows: OwnedShadowCounts;
  ownedPower: OwnedPowerLevels;
  ownedGems: OwnedGemLevels;
  ownedStones: OwnedStoneCounts;
  ownedArmors: ArmorId[];
  equippedArmor: ArmorId;
  level: number;
  xp: number;
  maxXp: number;
  maxHp: number;
  maxMp: number;
  baseAttack: number;
  totalKills: number;
  openWorldKills: number;
  hunterId: string;
  hunterName: string;
  unlockedWorld: WorldId;
  clearedWorlds: WorldId[];
}

function clampWorldId(value: unknown): WorldId {
  const n = Math.floor(Number(value));
  if (n >= 3) return 3;
  if (n === 2) return 2;
  return 1;
}

function loadSavedProgress(): SavedProgress | null {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<SavedProgress>;
    if (typeof p.tokens !== 'number' || typeof p.level !== 'number') return null;
    const clearedRaw = Array.isArray(p.clearedWorlds) ? p.clearedWorlds : [];
    const clearedSet = new Set<WorldId>();
    for (const w of clearedRaw) {
      if (w === 1 || w === 2 || w === 3) clearedSet.add(w);
    }
    let unlockedWorld = clampWorldId(p.unlockedWorld ?? 1);
    if (clearedSet.has(1) && unlockedWorld < 2) unlockedWorld = 2;
    if (clearedSet.has(2) && unlockedWorld < 3) unlockedWorld = 3;
    const powerDefaults = DEFAULT_OWNED_POWER();
    const gemDefaults = DEFAULT_OWNED_GEMS();
    const stoneDefaults = DEFAULT_OWNED_STONES();
    return {
      tokens: Math.max(0, Math.floor(p.tokens)),
      crystals: Math.max(0, Math.floor(p.crystals ?? 0)),
      ownedShadows: {
        infantry: Math.max(0, Number(p.ownedShadows?.infantry ?? 0)),
        knight: Math.max(0, Number(p.ownedShadows?.knight ?? 0)),
        assassin: Math.max(0, Number(p.ownedShadows?.assassin ?? 0)),
        archer: Math.max(0, Number(p.ownedShadows?.archer ?? 0)),
        mage: Math.max(0, Number(p.ownedShadows?.mage ?? 0)),
      },
      ownedPower: {
        blade_forge: Math.max(0, Number(p.ownedPower?.blade_forge ?? powerDefaults.blade_forge)),
        monarch_armor: Math.max(0, Number(p.ownedPower?.monarch_armor ?? powerDefaults.monarch_armor)),
        arcane_core: Math.max(0, Number(p.ownedPower?.arcane_core ?? powerDefaults.arcane_core)),
        stride_boots: Math.max(0, Number(p.ownedPower?.stride_boots ?? powerDefaults.stride_boots)),
        vitality_elixir: Math.max(0, Number(p.ownedPower?.vitality_elixir ?? 0)),
        mana_flask: Math.max(0, Number(p.ownedPower?.mana_flask ?? 0)),
      },
      ownedGems: {
        crimson_ruby: Math.max(0, Number(p.ownedGems?.crimson_ruby ?? gemDefaults.crimson_ruby)),
        sapphire_core: Math.max(0, Number(p.ownedGems?.sapphire_core ?? gemDefaults.sapphire_core)),
        amethyst_sovereign: Math.max(0, Number(p.ownedGems?.amethyst_sovereign ?? gemDefaults.amethyst_sovereign)),
        obsidian_guardian: Math.max(0, Number(p.ownedGems?.obsidian_guardian ?? gemDefaults.obsidian_guardian)),
        topaz_gale: Math.max(0, Number(p.ownedGems?.topaz_gale ?? gemDefaults.topaz_gale)),
        diamond_apex: Math.max(0, Number(p.ownedGems?.diamond_apex ?? gemDefaults.diamond_apex)),
        emerald_vitality: Math.max(0, Number(p.ownedGems?.emerald_vitality ?? gemDefaults.emerald_vitality)),
        solar_amber: Math.max(0, Number(p.ownedGems?.solar_amber ?? gemDefaults.solar_amber)),
        lunar_opal: Math.max(0, Number(p.ownedGems?.lunar_opal ?? gemDefaults.lunar_opal)),
        bloodstone_fang: Math.max(0, Number(p.ownedGems?.bloodstone_fang ?? gemDefaults.bloodstone_fang)),
        astral_prism: Math.max(0, Number(p.ownedGems?.astral_prism ?? gemDefaults.astral_prism)),
        void_onyx: Math.max(0, Number(p.ownedGems?.void_onyx ?? gemDefaults.void_onyx)),
      },
      ownedStones: {
        buy_crystals: Math.max(0, Number(p.ownedStones?.buy_crystals ?? stoneDefaults.buy_crystals)),
        sell_crystals: Math.max(0, Number(p.ownedStones?.sell_crystals ?? stoneDefaults.sell_crystals)),
        essence_stone: Math.max(0, Number(p.ownedStones?.essence_stone ?? stoneDefaults.essence_stone)),
        rift_stone: Math.max(0, Number(p.ownedStones?.rift_stone ?? stoneDefaults.rift_stone)),
        sovereign_stone: Math.max(0, Number(p.ownedStones?.sovereign_stone ?? stoneDefaults.sovereign_stone)),
        void_gate_heart: Math.max(0, Number(p.ownedStones?.void_gate_heart ?? stoneDefaults.void_gate_heart)),
        awakening_elixir: Math.max(0, Number(p.ownedStones?.awakening_elixir ?? 0)),
      },
      ownedArmors: sanitizeOwnedArmors(p.ownedArmors),
      equippedArmor: sanitizeEquippedArmor(p.equippedArmor, sanitizeOwnedArmors(p.ownedArmors)),
      level: Math.max(1, Math.floor(p.level)),
      xp: Math.max(0, Number(p.xp ?? 0)),
      maxXp: Math.max(100, Number(p.maxXp ?? 100)),
      maxHp: Math.max(150, Number(p.maxHp ?? 150)),
      maxMp: Math.max(100, Number(p.maxMp ?? 100)),
      baseAttack: Math.max(26, Number(p.baseAttack ?? 26)),
      totalKills: Math.max(0, Math.floor(p.totalKills ?? 0)),
      openWorldKills: Math.max(0, Math.floor(p.openWorldKills ?? 0)),
      hunterId: typeof p.hunterId === 'string' && p.hunterId.length >= 4 ? p.hunterId : generateHunterId(),
      hunterName:
        typeof p.hunterName === 'string' && p.hunterName.trim().length > 0
          ? p.hunterName.trim().slice(0, 18)
          : 'Shadow Hunter',
      unlockedWorld,
      clearedWorlds: Array.from(clearedSet).sort((a, b) => a - b) as WorldId[],
    };
  } catch {
    return null;
  }
}

interface SavedWallet {
  tokens: number;
  crystals: number;
  ownedShadows: OwnedShadowCounts;
  ownedPower: OwnedPowerLevels;
  ownedGems: OwnedGemLevels;
  ownedStones: OwnedStoneCounts;
  ownedArmors: ArmorId[];
  equippedArmor: ArmorId;
}

function loadSavedWallet(): SavedWallet | null {
  try {
    const raw = window.localStorage.getItem(WALLET_SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<SavedWallet>;
    if (typeof p.tokens !== 'number') return null;
    const powerDefaults = DEFAULT_OWNED_POWER();
    const gemDefaults = DEFAULT_OWNED_GEMS();
    const stoneDefaults = DEFAULT_OWNED_STONES();
    return {
      tokens: Math.max(0, Math.floor(p.tokens)),
      crystals: Math.max(0, Math.floor(p.crystals ?? 0)),
      ownedShadows: {
        infantry: Math.max(0, Number(p.ownedShadows?.infantry ?? 0)),
        knight: Math.max(0, Number(p.ownedShadows?.knight ?? 0)),
        assassin: Math.max(0, Number(p.ownedShadows?.assassin ?? 0)),
        archer: Math.max(0, Number(p.ownedShadows?.archer ?? 0)),
        mage: Math.max(0, Number(p.ownedShadows?.mage ?? 0)),
      },
      ownedPower: {
        blade_forge: Math.max(0, Number(p.ownedPower?.blade_forge ?? powerDefaults.blade_forge)),
        monarch_armor: Math.max(0, Number(p.ownedPower?.monarch_armor ?? powerDefaults.monarch_armor)),
        arcane_core: Math.max(0, Number(p.ownedPower?.arcane_core ?? powerDefaults.arcane_core)),
        stride_boots: Math.max(0, Number(p.ownedPower?.stride_boots ?? powerDefaults.stride_boots)),
        vitality_elixir: Math.max(0, Number(p.ownedPower?.vitality_elixir ?? 0)),
        mana_flask: Math.max(0, Number(p.ownedPower?.mana_flask ?? 0)),
      },
      ownedGems: {
        crimson_ruby: Math.max(0, Number(p.ownedGems?.crimson_ruby ?? gemDefaults.crimson_ruby)),
        sapphire_core: Math.max(0, Number(p.ownedGems?.sapphire_core ?? gemDefaults.sapphire_core)),
        amethyst_sovereign: Math.max(0, Number(p.ownedGems?.amethyst_sovereign ?? gemDefaults.amethyst_sovereign)),
        obsidian_guardian: Math.max(0, Number(p.ownedGems?.obsidian_guardian ?? gemDefaults.obsidian_guardian)),
        topaz_gale: Math.max(0, Number(p.ownedGems?.topaz_gale ?? gemDefaults.topaz_gale)),
        diamond_apex: Math.max(0, Number(p.ownedGems?.diamond_apex ?? gemDefaults.diamond_apex)),
        emerald_vitality: Math.max(0, Number(p.ownedGems?.emerald_vitality ?? gemDefaults.emerald_vitality)),
        solar_amber: Math.max(0, Number(p.ownedGems?.solar_amber ?? gemDefaults.solar_amber)),
        lunar_opal: Math.max(0, Number(p.ownedGems?.lunar_opal ?? gemDefaults.lunar_opal)),
        bloodstone_fang: Math.max(0, Number(p.ownedGems?.bloodstone_fang ?? gemDefaults.bloodstone_fang)),
        astral_prism: Math.max(0, Number(p.ownedGems?.astral_prism ?? gemDefaults.astral_prism)),
        void_onyx: Math.max(0, Number(p.ownedGems?.void_onyx ?? gemDefaults.void_onyx)),
      },
      ownedStones: {
        buy_crystals: Math.max(0, Number(p.ownedStones?.buy_crystals ?? stoneDefaults.buy_crystals)),
        sell_crystals: Math.max(0, Number(p.ownedStones?.sell_crystals ?? stoneDefaults.sell_crystals)),
        essence_stone: Math.max(0, Number(p.ownedStones?.essence_stone ?? stoneDefaults.essence_stone)),
        rift_stone: Math.max(0, Number(p.ownedStones?.rift_stone ?? stoneDefaults.rift_stone)),
        sovereign_stone: Math.max(0, Number(p.ownedStones?.sovereign_stone ?? stoneDefaults.sovereign_stone)),
        void_gate_heart: Math.max(0, Number(p.ownedStones?.void_gate_heart ?? stoneDefaults.void_gate_heart)),
        awakening_elixir: Math.max(0, Number(p.ownedStones?.awakening_elixir ?? 0)),
      },
      ownedArmors: sanitizeOwnedArmors(p.ownedArmors),
      equippedArmor: sanitizeEquippedArmor(p.equippedArmor, sanitizeOwnedArmors(p.ownedArmors)),
    };
  } catch {
    return null;
  }
}

function persistWallet(wallet: SavedWallet) {
  try {
    window.localStorage.setItem(WALLET_SAVE_KEY, JSON.stringify(wallet));
  } catch {
    // ignore storage quota errors
  }
}

function persistProgress(data: SavedProgress) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    // Also mirror Gold (Tokens), Diamonds (Crystals) & Store items into the permanent vault
    persistWallet({
      tokens: data.tokens,
      crystals: data.crystals,
      ownedShadows: data.ownedShadows,
      ownedPower: data.ownedPower,
      ownedGems: data.ownedGems,
      ownedStones: data.ownedStones,
      ownedArmors: data.ownedArmors,
      equippedArmor: data.equippedArmor,
    });
  } catch {
    // ignore storage quota errors
  }
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { distance: number; pitchRad: number; yawOffsetRad: number; targetY: number }
> = {
  isometric: { distance: 23.0, pitchRad: 0.68, yawOffsetRad: 0.56, targetY: 1.2 },
  combat: { distance: 15.0, pitchRad: 0.52, yawOffsetRad: 0.42, targetY: 1.25 },
  hero: { distance: 7.2, pitchRad: 0.24, yawOffsetRad: 0.22, targetY: 1.3 },
  overview: { distance: 39.0, pitchRad: 0.8, yawOffsetRad: 0.62, targetY: 0.8 },
};

const COOLDOWN_ATTACK = 0.42;
const COOLDOWN_HEAVY = 2.4;
const COOLDOWN_SKILL = 4.2;
const COOLDOWN_DODGE = 1.25;

const RANK_BY_LEVEL = (lvl: number): string => {
  if (lvl >= 10) return 'Special Rank';
  if (lvl >= 8) return 'S Rank';
  if (lvl >= 6) return 'A Rank';
  if (lvl >= 5) return 'B Rank';
  if (lvl >= 3) return 'C Rank';
  if (lvl >= 2) return 'D Rank';
  return 'E Rank';
};

interface InternalDamageNum {
  id: number;
  x: number;
  y: number;
  z: number;
  text: string;
  color: DamageNumberMarker['color'];
  age: number;
  maxAge: number;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createDarkSystemEngine(
  mountEl: HTMLElement,
  onSnapshot: (snap: EngineSnapshot) => void,
): DarkSystemController {
  const isSoftwareGl = detectSoftwareGl();

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch {
    onSnapshot({
      animState: 'idle',
      shadowsSummoned: false,
      shadowCount: 0,
      ownedShadowTotal: 0,
      maxShadows: 12,
      ownedShadows: DEFAULT_OWNED_SHADOWS(),
      ownedPower: DEFAULT_OWNED_POWER(),
      ownedGems: DEFAULT_OWNED_GEMS(),
      ownedStones: DEFAULT_OWNED_STONES(),
      ownedArmors: ['hunter_coat'],
      equippedArmor: 'hunter_coat',
      tokens: 0,
      crystals: 0,
      quality: 'medium',
      cameraPreset: 'isometric',
      cameraDistance: CAMERA_PRESETS.isometric.distance,
      cameraYawDeg: Math.round(THREE.MathUtils.radToDeg(CAMERA_PRESETS.isometric.yawOffsetRad)),
      playerHp: 150,
      playerMaxHp: 150,
      playerMp: 100,
      playerMaxMp: 100,
      playerXp: 0,
      playerMaxXp: 100,
      playerLevel: 1,
      playerRank: 'E Rank',
      playerAttack: 26,
      shadowDmgBonusPct: 0,
      dmgReductionPct: 0,
      lifestealPct: 0,
      isMoving: false,
      heroX: 0,
      heroY: 0,
      heroZ: 10,
      zoneLabel: 'Ancient Castle Courtyard',
      fpsEstimate: 0,
      webglError: 'WebGL could not be initialized on this browser or device.',
      gamePhase: 'lobby',
      gameMode: 'dungeon',
      selectedLobbyMode: 'dungeon',
      hunterId: 'DS-0000-00',
      hunterName: 'Shadow Hunter',
      worldId: 1,
      unlockedWorld: 1,
      clearedWorlds: [],
      selectedLobbyWorld: 1,
      worldName: WORLD_THEMES[1].name,
      worldScale: WORLD_THEMES[1].arenaScale,
      enemiesRemaining: WORLD_THEMES[1].enemies.length,
      enemiesTotal: WORLD_THEMES[1].enemies.length,
      totalKills: 0,
      openWorldKills: 0,
      openWorldRadius: 72,
      minimapBlips: [],
      portalUnlocked: false,
      nearPortal: false,
      portalDistance: 36,
      portalBanner: null,
      worldClearReward: null,
      bossLootBanner: null,
      storeFeedback: null,
      boss: null,
      cooldowns: { attack: 0, heavy: 0, skill: 0, dodge: 0 },
      enemyMarkers: [],
      damageNumbers: [],
      levelUpBanner: false,
    });
    return {
      triggerAnim: () => undefined,
      toggleShadows: () => undefined,
      buyShadow: () => undefined,
      buyPowerItem: () => undefined,
      buyGem: () => undefined,
      buyArmor: () => undefined,
      equipArmor: () => undefined,
      buyRealmStone: () => undefined,
      sellItem: () => undefined,
      setQuality: () => undefined,
      setCameraPreset: () => undefined,
      setCameraDistance: () => undefined,
      setCameraYawDeg: () => undefined,
      resetCamera: () => undefined,
      setJoystickInput: () => undefined,
      enterPortal: () => undefined,
      enterLobby: () => undefined,
      selectLobbyWorld: () => undefined,
      selectLobbyMode: () => undefined,
      startOpenWorld: () => undefined,
      setHunterName: () => undefined,
      startGameFromLobby: () => undefined,
      retryCurrentWorld: () => undefined,
      restartCampaign: () => undefined,
      jumpToWorld: () => undefined,
      dispose: () => undefined,
    };
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.8));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(mountEl.clientWidth || window.innerWidth, mountEl.clientHeight || window.innerHeight);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  mountEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#131426');
  const fog = new THREE.FogExp2('#1c1934', 0.012);
  scene.fog = fog;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.72;
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(
    42,
    (mountEl.clientWidth || window.innerWidth) / (mountEl.clientHeight || window.innerHeight),
    0.5,
    300,
  );

  // Balanced 3-point lighting rig
  const hemiLight = new THREE.HemisphereLight(0x8fa4e6, 0x261f36, 0.92);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffebd1, 2.35);
  keyLight.position.set(16, 26, 18);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 85;
  const shadowSpan = 26;
  keyLight.shadow.camera.left = -shadowSpan;
  keyLight.shadow.camera.right = shadowSpan;
  keyLight.shadow.camera.top = shadowSpan;
  keyLight.shadow.camera.bottom = -shadowSpan;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(0xa78bfa, 1.45);
  rimLight.position.set(-18, 16, -24);
  scene.add(rimLight);

  const heroAuraLight = new THREE.PointLight(0xa855f7, 7.5, 9.5, 1.8);
  scene.add(heroAuraLight);

  // World, Open World, Hero, Shadow Army & VFX
  const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
  const castle = buildCastleWorld(textures);
  scene.add(castle.group);
  const openWorld = buildOpenWorld(textures);
  openWorld.group.visible = false;
  scene.add(openWorld.group);

  const hero = createShadowHunter(textures);
  scene.add(hero.root);

  const shadowArmy = createShadowArmy(textures);
  scene.add(shadowArmy.group);

  const vfx = createVfxSystem(textures);
  scene.add(vfx.group);

  const enemyGroup = new THREE.Group();
  enemyGroup.name = 'EnemiesGroup';
  scene.add(enemyGroup);

  const projectileGroup = new THREE.Group();
  projectileGroup.name = 'ProjectilesGroup';
  scene.add(projectileGroup);

  const projGeo = new THREE.OctahedronGeometry(0.22, 0);
  const enemyProjMat = new THREE.MeshBasicMaterial({ color: 0xff6b2b });
  const shadowProjMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });

  // ── 3D Free Fire-Style Waiting Lobby Pedestal ────────────────────────────
  const lobbyPedestalGroup = new THREE.Group();
  lobbyPedestalGroup.name = 'LobbyPedestal';
  const pedBaseMat = new THREE.MeshStandardMaterial({
    color: 0x16192a,
    metalness: 0.55,
    roughness: 0.42,
  });
  const pedTrimMat = new THREE.MeshStandardMaterial({
    color: 0x9b6df5,
    emissive: 0x7c3aed,
    emissiveIntensity: 0.65,
    metalness: 0.7,
    roughness: 0.25,
  });
  const pedGoldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    metalness: 0.85,
    roughness: 0.28,
  });

  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.75, 0.24, 8), pedBaseMat);
  pedBase.position.y = 0.12;
  pedBase.receiveShadow = true;
  lobbyPedestalGroup.add(pedBase);

  const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.05, 0.18, 8), pedBaseMat);
  pedTop.position.y = 0.33;
  pedTop.receiveShadow = true;
  lobbyPedestalGroup.add(pedTop);

  const pedOuterRing = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.045, 8, 40), pedTrimMat);
  pedOuterRing.rotation.x = Math.PI / 2;
  pedOuterRing.position.y = 0.25;
  lobbyPedestalGroup.add(pedOuterRing);

  const pedInnerRing = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.032, 8, 36), pedGoldMat);
  pedInnerRing.rotation.x = Math.PI / 2;
  pedInnerRing.position.y = 0.43;
  lobbyPedestalGroup.add(pedInnerRing);

  const lobbyRuneRingOuter = new THREE.Mesh(
    new THREE.RingGeometry(2.68, 2.86, 48),
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    }),
  );
  lobbyRuneRingOuter.rotation.x = -Math.PI / 2;
  lobbyRuneRingOuter.position.y = 0.06;
  lobbyPedestalGroup.add(lobbyRuneRingOuter);

  const lobbyRuneRingInner = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.46, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    }),
  );
  lobbyRuneRingInner.rotation.x = -Math.PI / 2;
  lobbyRuneRingInner.position.y = 0.435;
  lobbyPedestalGroup.add(lobbyRuneRingInner);

  const lobbySpot = new THREE.PointLight(0xc084fc, 14, 14, 1.5);
  lobbySpot.position.set(0, 3.8, 2.6);
  lobbyPedestalGroup.add(lobbySpot);

  lobbyPedestalGroup.visible = false;
  scene.add(lobbyPedestalGroup);

  const LOBBY_PEDESTAL_HEIGHT = 0.42;
  const LOBBY_CAM_DIST = 6.6;
  const LOBBY_CAM_PITCH = 0.17;
  const LOBBY_CAM_DEFAULT_YAW = 0.24;

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // ── Restore Saved Progress (Permanent Wallet & Store Vault Never Reset!) ─
  const saved = loadSavedProgress();
  const savedWallet = loadSavedWallet();
  let tokens = savedWallet?.tokens ?? saved?.tokens ?? 0;
  let crystals = savedWallet?.crystals ?? saved?.crystals ?? 0;
  let ownedShadows: OwnedShadowCounts =
    savedWallet?.ownedShadows ?? saved?.ownedShadows ?? DEFAULT_OWNED_SHADOWS();
  let ownedPower: OwnedPowerLevels =
    savedWallet?.ownedPower ?? saved?.ownedPower ?? DEFAULT_OWNED_POWER();
  let ownedGems: OwnedGemLevels =
    savedWallet?.ownedGems ?? saved?.ownedGems ?? DEFAULT_OWNED_GEMS();
  let ownedStones: OwnedStoneCounts =
    savedWallet?.ownedStones ?? saved?.ownedStones ?? DEFAULT_OWNED_STONES();
  let ownedArmors: ArmorId[] = sanitizeOwnedArmors(
    savedWallet?.ownedArmors ?? saved?.ownedArmors ?? ['hunter_coat'],
  );
  let equippedArmor: ArmorId = sanitizeEquippedArmor(
    savedWallet?.equippedArmor ?? saved?.equippedArmor ?? 'hunter_coat',
    ownedArmors,
  );
  if (!savedWallet && saved) {
    // Immediately back up legacy saves into the permanent vault
    persistWallet({
      tokens,
      crystals,
      ownedShadows,
      ownedPower,
      ownedGems,
      ownedStones,
      ownedArmors,
      equippedArmor,
    });
  }
  let level = saved?.level ?? 1;
  let xp = saved?.xp ?? 0;
  let maxXp = saved?.maxXp ?? 100;
  let maxHp = saved?.maxHp ?? 150;
  let hp = maxHp;
  let maxMp = saved?.maxMp ?? 100;
  let mana = maxMp;
  let baseAttack = saved?.baseAttack ?? 26;
  let totalKills = saved?.totalKills ?? 0;
  let openWorldKills = saved?.openWorldKills ?? 0;
  let hunterId = saved?.hunterId ?? generateHunterId();
  let hunterName = saved?.hunterName ?? 'Shadow Hunter';
  let unlockedWorld: WorldId = saved?.unlockedWorld ?? 1;
  let clearedWorlds: WorldId[] = saved?.clearedWorlds ?? [];
  let selectedLobbyWorld: WorldId = unlockedWorld;
  let gameMode: GameMode = 'dungeon';
  let selectedLobbyMode: GameMode = 'dungeon';
  const OPEN_WORLD_TARGET_MOBS = 18;
  const openWorldRespawnTimers: number[] = [];

  // Persist freshly generated ID immediately if first visit
  if (!saved) {
    persistProgress({
      tokens,
      crystals,
      ownedShadows,
      ownedPower,
      ownedGems,
      ownedStones,
      ownedArmors,
      equippedArmor,
      level,
      xp,
      maxXp,
      maxHp,
      maxMp,
      baseAttack,
      totalKills,
      openWorldKills,
      hunterId,
      hunterName,
      unlockedWorld,
      clearedWorlds,
    });
  }

  // Active world spatial delegates (seamlessly switches between Dungeon & Open World!)
  const activeGroundHeightAt = (x: number, z: number): number =>
    gameMode === 'openworld' ? openWorld.groundHeightAt(x, z) : castle.groundHeightAt(x, z);
  const activeClampToWalkable = (x: number, z: number, radius = 0.55) =>
    gameMode === 'openworld' ? openWorld.clampToWalkable(x, z, radius) : castle.clampToWalkable(x, z, radius);
  const activeZoneLabel = (x: number, z: number): string =>
    gameMode === 'openworld' ? openWorld.getZoneLabel(x, z) : castle.getZoneLabel(x, z);

  const getEquippedArmorItem = () =>
    ARMOR_STORE_CATALOG.find((a) => a.id === equippedArmor) ?? ARMOR_STORE_CATALOG[0];
  const getEffectiveMaxHp = () => maxHp + getEquippedArmorItem().bonusHp;
  const getEffectiveMaxMp = () => maxMp + getEquippedArmorItem().bonusMp;
  const getEffectiveAttack = () => baseAttack + getEquippedArmorItem().bonusAtk;
  const applyEquippedArmorVisual = () => {
    const a = getEquippedArmorItem();
    hero.setArmorVisual(a.primaryHex, a.steelHex, a.trimHex, a.clothHex, a.glowHex);
  };
  applyEquippedArmorVisual();
  hp = getEffectiveMaxHp();
  mana = getEffectiveMaxMp();

  // Derived RPG bonuses from Power Store, Gems, Armor, and Realm Stones
  const getShadowDmgMult = () =>
    1 +
    ownedGems.amethyst_sovereign * 0.18 +
    ownedGems.astral_prism * 0.15 +
    ownedStones.sovereign_stone * 0.2 +
    ownedStones.void_gate_heart * 0.25;
  const getAllDmgMult = () => 1 + ownedStones.essence_stone * 0.06;
  const getHeavySkillMult = () =>
    1 + ownedGems.topaz_gale * 0.1 + ownedGems.solar_amber * 0.08;
  const getLifestealPct = () =>
    ownedGems.crimson_ruby * 3 +
    ownedGems.emerald_vitality * 2 +
    ownedGems.bloodstone_fang * 4;
  const getDmgReductionPct = () =>
    Math.min(
      65,
      ownedGems.obsidian_guardian * 6 +
        ownedGems.void_onyx * 5 +
        getEquippedArmorItem().bonusDmgRedPct,
    );
  const getSkillCdMult = () => Math.max(0.45, 1 - ownedGems.sapphire_core * 0.08);
  const getManaRegenMult = () => 1 + ownedPower.arcane_core * 0.15;
  const getMoveSpeedMult = () => 1 + ownedPower.stride_boots * 0.08;
  const getXpMult = () =>
    1 + ownedGems.diamond_apex * 0.12 + ownedGems.astral_prism * 0.1;
  const getDropMult = () =>
    1 + ownedStones.rift_stone * 0.14 + ownedGems.lunar_opal * 0.1;

  let ownedTotal = shadowArmy.setOwnedCounts(ownedShadows);
  if (ownedTotal > 0) {
    shadowArmy.setSummoned(true);
  }

  const saveState = () => {
    persistProgress({
      tokens,
      crystals,
      ownedShadows,
      ownedPower,
      ownedGems,
      ownedStones,
      ownedArmors,
      equippedArmor,
      level,
      xp,
      maxXp,
      maxHp,
      maxMp,
      baseAttack,
      totalKills,
      openWorldKills,
      hunterId,
      hunterName,
      unlockedWorld,
      clearedWorlds,
    });
  };

  // ── Combat & Campaign State ──────────────────────────────────────────────
  let quality: GraphicsQuality = isSoftwareGl ? 'low' : 'medium';
  let cameraPreset: CameraPreset = 'isometric';
  let targetCamDist = CAMERA_PRESETS.isometric.distance;
  let currentCamDist = CAMERA_PRESETS.isometric.distance;
  let targetCamPitch = CAMERA_PRESETS.isometric.pitchRad;
  let currentCamPitch = CAMERA_PRESETS.isometric.pitchRad;
  let targetCamYaw = CAMERA_PRESETS.isometric.yawOffsetRad;
  let currentCamYaw = CAMERA_PRESETS.isometric.yawOffsetRad;
  let targetLookY = CAMERA_PRESETS.isometric.targetY;
  const camLookAt = new THREE.Vector3(0, 1.2, 10);

  let heroYaw = Math.PI;
  let prevHeroYaw = Math.PI;
  let dodgeDirX = 0;
  let dodgeDirZ = -1;
  let dodgeRemaining = 0;
  let invulnTimer = 0;
  let screenShake = 0;

  let gamePhase: GamePhase = 'lobby';
  let worldId: WorldId = unlockedWorld;
  let lobbyYawBase = LOBBY_CAM_DEFAULT_YAW;
  let lobbyIdleTime = 0;
  let enemies: EnemyUnit[] = [];
  let projectiles: ProjectileUnit[] = [];
  let enemyTargetsScratch: ShadowEnemyTarget[] = [];
  let portalUnlocked = false;
  let portalBanner: string | null = null;
  let portalBannerTimer = 0;
  let portalTransitionLock = 0;
  let worldClearReward: WorldClearReward | null = null;
  let bossLootBanner: BossLootDrop | null = null;
  let bossLootTimer = 0;
  let storeFeedback: string | null = null;
  let storeFeedbackTimer = 0;
  let levelUpBannerTimer = 0;

  let cdAttack = 0;
  let cdHeavy = 0;
  let cdSkill = 0;
  let cdDodge = 0;

  const damageNums: InternalDamageNum[] = [];
  let nextDamageNumId = 1;

  let manualPreviewState: HeroAnimState | null = null;
  const keys = new Set<string>();
  const joystick: Vector2Input = { x: 0, y: 0 };
  let isDragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let activePinchDist = 0;

  const spawnDamageNum = (
    x: number,
    y: number,
    z: number,
    text: string,
    color: DamageNumberMarker['color'],
  ) => {
    damageNums.push({
      id: nextDamageNumId++,
      x: x + (Math.random() - 0.5) * 0.5,
      y,
      z,
      text,
      color,
      age: 0,
      maxAge: 1.0,
    });
    if (damageNums.length > 30) {
      damageNums.shift();
    }
  };

  const clearEnemiesAndProjectiles = () => {
    for (const e of enemies) {
      enemyGroup.remove(e.root);
      e.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
    }
    enemies = [];
    enemyTargetsScratch = [];

    for (const p of projectiles) {
      projectileGroup.remove(p.mesh);
    }
    projectiles = [];
    damageNums.length = 0;
  };

  const positionLobbyShadows = () => {
    const ownedUnits = shadowArmy.units.filter((u) => u.owned);
    const total = ownedUnits.length;
    for (let i = 0; i < total; i++) {
      const u = ownedUnits[i];
      const row = Math.floor(i / 4);
      const colIdx = i % 4;
      const inRow = Math.min(4, total - row * 4);
      const spreadX = (colIdx - (inRow - 1) / 2) * 1.95;
      const arcZ = -2.85 - row * 1.55 - Math.abs(spreadX) * 0.28;
      u.root.position.set(spreadX, activeGroundHeightAt(spreadX, arcZ), arcZ);
      u.root.rotation.y = Math.atan2(-spreadX * 0.2, 4.0);
    }
  };

  const applyOpenWorldVisualTheme = () => {
    castle.group.visible = false;
    openWorld.group.visible = true;
    scene.background = new THREE.Color('#142233');
    fog.color.set('#142233');
    fog.density = 0.0085;
    hemiLight.color.setHex(0x8ec5e6);
    hemiLight.groundColor.setHex(0x1f2e2b);
    keyLight.color.setHex(0xdff2ff);
    keyLight.intensity = 2.4;
    rimLight.color.setHex(0x38bdf8);
    pedTrimMat.emissive.setHex(0x38bdf8);
    lobbySpot.color.setHex(0x67e8f9);
  };

  const applyWorldVisualTheme = (targetWorld: WorldId) => {
    castle.group.visible = true;
    openWorld.group.visible = false;
    const theme = WORLD_THEMES[targetWorld];
    castle.applyTheme(theme);
    scene.background = new THREE.Color(theme.fogColor);
    fog.color.set(theme.fogColor);
    fog.density = theme.fogDensity;
    hemiLight.color.setHex(theme.hemiSky);
    hemiLight.groundColor.setHex(theme.hemiGround);
    keyLight.color.setHex(theme.keyColor);
    keyLight.intensity = theme.keyIntensity;
    rimLight.color.setHex(theme.rimColor);
    pedTrimMat.emissive.setHex(theme.runeColor);
    lobbySpot.color.setHex(theme.portalUnlockedColor);
  };

  const enterLobby = () => {
    clearEnemiesAndProjectiles();
    openWorldRespawnTimers.length = 0;
    gamePhase = 'lobby';
    selectedLobbyWorld = unlockedWorld;
    worldId = selectedLobbyWorld;
    gameMode = selectedLobbyMode;
    if (selectedLobbyMode === 'openworld') {
      applyOpenWorldVisualTheme();
    } else {
      applyWorldVisualTheme(selectedLobbyWorld);
    }

    lobbyPedestalGroup.visible = true;
    const pedY = activeGroundHeightAt(0, 0);
    lobbyPedestalGroup.position.set(0, pedY, 0);

    hero.root.position.set(0, pedY + LOBBY_PEDESTAL_HEIGHT, 0);
    heroYaw = 0.08;
    prevHeroYaw = 0.08;
    hero.root.rotation.y = heroYaw;
    hero.setAnimState('idle', true);
    manualPreviewState = null;

    hp = getEffectiveMaxHp();
    mana = getEffectiveMaxMp();
    portalUnlocked = false;
    portalBanner = null;
    portalBannerTimer = 0;
    worldClearReward = null;
    bossLootBanner = null;
    bossLootTimer = 0;

    positionLobbyShadows();

    // Frame the hero proudly in the center like a Free Fire waiting lobby!
    targetCamDist = LOBBY_CAM_DIST;
    targetCamPitch = LOBBY_CAM_PITCH;
    lobbyYawBase = LOBBY_CAM_DEFAULT_YAW;
    targetCamYaw = lobbyYawBase;
    targetLookY = 1.18;
    camLookAt.set(0, pedY + LOBBY_PEDESTAL_HEIGHT + 1.18, 0);
  };

  const selectLobbyWorld = (targetWorld: WorldId) => {
    if (targetWorld > unlockedWorld) return;
    selectedLobbyMode = 'dungeon';
    gameMode = 'dungeon';
    selectedLobbyWorld = targetWorld;
    worldId = targetWorld;
    if (gamePhase === 'lobby') {
      applyWorldVisualTheme(targetWorld);
      const pedY = activeGroundHeightAt(0, 0);
      lobbyPedestalGroup.position.set(0, pedY, 0);
      hero.root.position.set(0, pedY + LOBBY_PEDESTAL_HEIGHT, 0);
      positionLobbyShadows();
      vfx.emitBurst(hero.root.position, 18, WORLD_THEMES[targetWorld].runeColor, 4.0, 3.6);
    }
  };

  const selectLobbyMode = (mode: GameMode) => {
    selectedLobbyMode = mode;
    gameMode = mode;
    if (gamePhase === 'lobby') {
      if (mode === 'openworld') {
        applyOpenWorldVisualTheme();
      } else {
        applyWorldVisualTheme(selectedLobbyWorld);
      }
      const pedY = activeGroundHeightAt(0, 0);
      lobbyPedestalGroup.position.set(0, pedY, 0);
      hero.root.position.set(0, pedY + LOBBY_PEDESTAL_HEIGHT, 0);
      positionLobbyShadows();
      vfx.emitBurst(
        hero.root.position,
        18,
        mode === 'openworld' ? 0x38bdf8 : WORLD_THEMES[selectedLobbyWorld].runeColor,
        4.0,
        3.6,
      );
    }
  };

  const setHunterName = (rawName: string) => {
    const cleaned = rawName.trim().slice(0, 18);
    if (!cleaned) return;
    hunterName = cleaned;
    saveState();
  };

  const spawnOneOpenWorldMob = (avoidHero = true) => {
    let sx = 0;
    let sz = 0;
    for (let tries = 0; tries < 20; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 16 + Math.random() * 48;
      const candX = Math.cos(ang) * dist;
      const candZ = Math.sin(ang) * dist;
      const clamped = openWorld.clampToWalkable(candX, candZ, 0.85);
      if (
        !avoidHero ||
        Math.hypot(clamped.x - hero.root.position.x, clamped.z - hero.root.position.z) > 13.5
      ) {
        sx = clamped.x;
        sz = clamped.z;
        break;
      }
      sx = clamped.x;
      sz = clamped.z;
    }

    const distFromPlaza = Math.hypot(sx, sz);
    const tierMult = 1 + Math.max(0, distFromPlaza - 18) * 0.015;
    const roll = Math.random();
    let spec: EnemySpawnSpec;

    if (distFromPlaza > 44 && roll > 0.86) {
      spec = {
        kind: 'boss',
        name: 'Valley Warden',
        title: 'Open World Elite',
        x: sx,
        z: sz,
        hp: Math.round(280 * tierMult),
        damage: Math.round(16 * tierMult),
        speed: 3.1,
        attackRange: 2.8,
        xpReward: Math.round(85 * tierMult),
        tokenReward: Math.round(24 * tierMult),
        scale: 1.28,
      };
    } else if (roll < 0.48) {
      spec = {
        kind: 'raider',
        name: distFromPlaza > 40 ? 'Ash Marauder' : 'Valley Raider',
        x: sx,
        z: sz,
        hp: Math.round(75 * tierMult),
        damage: Math.round(8 * tierMult),
        speed: 3.55,
        attackRange: 2.0,
        xpReward: Math.round(26 * tierMult),
        tokenReward: Math.round(7 * tierMult),
      };
    } else if (roll < 0.78) {
      spec = {
        kind: 'brute',
        name: distFromPlaza > 40 ? 'Rift Ravager' : 'Iron Brute',
        x: sx,
        z: sz,
        hp: Math.round(135 * tierMult),
        damage: Math.round(13 * tierMult),
        speed: 2.75,
        attackRange: 2.35,
        xpReward: Math.round(42 * tierMult),
        tokenReward: Math.round(11 * tierMult),
      };
    } else {
      spec = {
        kind: 'caster',
        name: distFromPlaza > 40 ? 'Void Warlock' : 'Mist Acolyte',
        x: sx,
        z: sz,
        hp: Math.round(90 * tierMult),
        damage: Math.round(11 * tierMult),
        speed: 2.7,
        attackRange: 12.2,
        xpReward: Math.round(35 * tierMult),
        tokenReward: Math.round(10 * tierMult),
      };
    }

    const unit = buildEnemyMesh(spec, textures, 0x8be2ff);
    unit.root.position.set(sx, openWorld.groundHeightAt(sx, sz), sz);
    unit.patrolTargetX = sx;
    unit.patrolTargetZ = sz;
    enemyGroup.add(unit.root);
    enemies.push(unit);
    vfx.emitBurst(unit.root.position, 14, 0x38bdf8, 3.6, 2.8);
  };

  const startOpenWorld = () => {
    gameMode = 'openworld';
    selectedLobbyMode = 'openworld';
    clearEnemiesAndProjectiles();
    openWorldRespawnTimers.length = 0;
    lobbyPedestalGroup.visible = false;
    applyOpenWorldVisualTheme();

    hero.root.position.set(0, openWorld.groundHeightAt(0, 3.0), 3.0);
    heroYaw = 0;
    prevHeroYaw = 0;
    hero.root.rotation.y = heroYaw;
    hero.setAnimState('idle', true);
    hp = getEffectiveMaxHp();
    mana = getEffectiveMaxMp();
    gamePhase = 'playing';
    portalUnlocked = false;
    worldClearReward = null;
    bossLootBanner = null;
    bossLootTimer = 0;
    portalTransitionLock = 1.0;
    cdAttack = 0;
    cdHeavy = 0;
    cdSkill = 0;
    cdDodge = 0;

    // Scatter initial packs across near, mid, and far valley zones
    for (let i = 0; i < OPEN_WORLD_TARGET_MOBS; i++) {
      spawnOneOpenWorldMob(true);
    }

    const iso = CAMERA_PRESETS.isometric;
    cameraPreset = 'isometric';
    targetCamDist = iso.distance + 2.0;
    targetCamPitch = iso.pitchRad;
    targetCamYaw = iso.yawOffsetRad;
    targetLookY = iso.targetY;

    shadowArmy.units.forEach((u) => {
      if (u.owned) {
        const clamped = openWorld.clampToWalkable(u.localOffset.x, 3.0 - u.localOffset.z * 0.7, 0.55);
        u.root.position.set(clamped.x, openWorld.groundHeightAt(clamped.x, clamped.z), clamped.z);
      }
    });

    _vec3A.copy(hero.root.position);
    _vec3A.y += 1.0;
    vfx.emitBurst(_vec3A, 28, 0x38bdf8, 5.2, 4.0);
    portalBanner = 'Ashen Valley Open World — Roam & defeat respawning mobs to farm XP!';
    portalBannerTimer = 4.2;
  };

  const loadWorld = (targetWorld: WorldId, showBanner: boolean) => {
    gameMode = 'dungeon';
    selectedLobbyMode = 'dungeon';
    worldId = targetWorld;
    const theme = WORLD_THEMES[targetWorld];
    clearEnemiesAndProjectiles();
    openWorldRespawnTimers.length = 0;
    lobbyPedestalGroup.visible = false;

    // Dynamically scale & re-theme the castle world!
    applyWorldVisualTheme(targetWorld);

    const s = theme.arenaScale;
    // Spawn scaled enemies across the larger battlefield (with randomized Dungeon Boss names!)
    for (const spec of theme.enemies) {
      const scaledSpec: EnemySpawnSpec = {
        ...spec,
        x: spec.x * s,
        z: spec.z * s,
      };
      if (scaledSpec.kind === 'boss') {
        const randBoss = pickRandomBossIdentity();
        scaledSpec.name = randBoss.name;
        scaledSpec.title = randBoss.title;
      }
      const unit = buildEnemyMesh(scaledSpec, textures, theme.wallTint);
      unit.root.position.y = castle.groundHeightAt(scaledSpec.x, scaledSpec.z);
      enemyGroup.add(unit.root);
      enemies.push(unit);
    }

    // Spawn hero cleanly near the expanded courtyard entrance
    const spawnZ = 8.4 * s;
    hero.root.position.set(0, castle.groundHeightAt(0, spawnZ), spawnZ);
    heroYaw = Math.PI;
    prevHeroYaw = Math.PI;
    hero.root.rotation.y = heroYaw;
    hero.setAnimState('idle', true);
    hp = getEffectiveMaxHp();
    mana = getEffectiveMaxMp();
    gamePhase = 'playing';
    portalUnlocked = false;
    worldClearReward = null;
    bossLootBanner = null;
    bossLootTimer = 0;
    portalTransitionLock = 0.85;
    cdAttack = 0;
    cdHeavy = 0;
    cdSkill = 0;
    cdDodge = 0;

    // Reset camera smoothly to isometric battlefield framing
    const iso = CAMERA_PRESETS.isometric;
    cameraPreset = 'isometric';
    targetCamDist = iso.distance;
    targetCamPitch = iso.pitchRad;
    targetCamYaw = iso.yawOffsetRad;
    targetLookY = iso.targetY;

    // Position owned shadows behind hero cleanly
    shadowArmy.units.forEach((u) => {
      if (u.owned) {
        const sx = u.localOffset.x;
        const sz = spawnZ - u.localOffset.z * 0.7;
        const clamped = castle.clampToWalkable(sx, sz, 0.55);
        u.root.position.set(clamped.x, castle.groundHeightAt(clamped.x, clamped.z), clamped.z);
      }
    });

    _vec3A.copy(hero.root.position);
    _vec3A.y += 1.0;
    vfx.emitBurst(_vec3A, 28, theme.portalUnlockedColor, 5.2, 4.0);

    if (showBanner) {
      portalBanner =
        ownedTotal === 0
          ? `${theme.name} — Earn Tokens to buy Shadows in the Store!`
          : `Entered ${theme.name}`;
      portalBannerTimer = 3.6;
    }
  };

  const startGameFromLobby = (targetWorld?: WorldId) => {
    const requested = targetWorld ?? selectedLobbyWorld;
    const chosen: WorldId = requested <= unlockedWorld ? requested : unlockedWorld;
    selectedLobbyWorld = chosen;
    loadWorld(chosen, true);
  };

  // Start inside the 3D Waiting Lobby!
  enterLobby();

  const applyQuality = (q: GraphicsQuality) => {
    quality = q;
    vfx.setQuality(q);
    if (q === 'low') {
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.0));
      renderer.shadowMap.enabled = false;
      keyLight.castShadow = false;
      castle.brazierLights.forEach((l, i) => {
        l.visible = i < 2;
      });
    } else if (q === 'medium') {
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
      renderer.shadowMap.enabled = !isSoftwareGl;
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      castle.brazierLights.forEach((l, i) => {
        l.visible = i < 4;
      });
    } else {
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2.0));
      renderer.shadowMap.enabled = !isSoftwareGl;
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(2048, 2048);
      castle.brazierLights.forEach((l) => {
        l.visible = true;
      });
    }
    openWorld.setQuality(q);
    keyLight.shadow.map?.dispose();
    keyLight.shadow.map = null;
    renderer.setSize(mountEl.clientWidth || window.innerWidth, mountEl.clientHeight || window.innerHeight);
  };
  applyQuality(quality);

  const gainXp = (amount: number): number => {
    const scaled = Math.max(1, Math.round(amount * getXpMult()));
    xp += scaled;
    let gainedLevels = 0;

    while (xp >= maxXp) {
      xp -= maxXp;
      level += 1;
      gainedLevels += 1;
      maxXp = Math.round(maxXp * 1.35);
      maxHp += 28;
      hp = getEffectiveMaxHp();
      maxMp += 15;
      mana = getEffectiveMaxMp();
      baseAttack += 7;
      levelUpBannerTimer = 2.8;
      spawnDamageNum(hero.root.position.x, hero.root.position.y + 2.5, hero.root.position.z, `LV ${level}!`, 'heal');
      vfx.emitBurst(hero.root.position, 32, 0xfbbf24, 5.6, 4.8);
    }
    return gainedLevels;
  };

  const buyShadow = (shadowClass: ShadowClass) => {
    const item = SHADOW_STORE_CATALOG.find((c) => c.shadowClass === shadowClass);
    if (!item) return;

    const currentOwned = ownedShadows[shadowClass] ?? 0;
    if (currentOwned >= item.maxOwned) {
      storeFeedback = `${item.name} is already at max (${item.maxOwned}/${item.maxOwned}).`;
      storeFeedbackTimer = 2.6;
      return;
    }
    if (level < item.minLevel) {
      storeFeedback = `Reach Hunter Level ${item.minLevel} to unlock ${item.name} (Current: Lv.${level}).`;
      storeFeedbackTimer = 3.0;
      return;
    }
    const price = getShadowCost(item, currentOwned);
    const currencyLabel = item.currency === 'tokens' ? 'Tokens' : 'Crystals';
    const balance = item.currency === 'tokens' ? tokens : crystals;
    if (balance < price) {
      storeFeedback = `Need ${price} ${currencyLabel} for ${item.name} (you have ${balance}).`;
      storeFeedbackTimer = 2.8;
      return;
    }

    if (item.currency === 'tokens') {
      tokens -= price;
    } else {
      crystals -= price;
    }
    ownedShadows = {
      ...ownedShadows,
      [shadowClass]: currentOwned + 1,
    };
    ownedTotal = shadowArmy.setOwnedCounts(ownedShadows);
    shadowArmy.setSummoned(true);

    // Spawn the newly purchased shadow near the hero immediately with purple burst!
    const newlyOwned = shadowArmy.units.find(
      (u) => u.shadowClass === shadowClass && u.owned && u.currentScale < 0.05,
    );
    if (newlyOwned) {
      if (gamePhase === 'lobby') {
        positionLobbyShadows();
      } else {
        const clamped = activeClampToWalkable(
          hero.root.position.x + (Math.random() - 0.5) * 3.0,
          hero.root.position.z + (Math.random() - 0.5) * 3.0,
          0.55,
        );
        newlyOwned.root.position.set(
          clamped.x,
          activeGroundHeightAt(clamped.x, clamped.z),
          clamped.z,
        );
      }
      vfx.emitBurst(newlyOwned.root.position, 18, 0xc084fc, 4.0, 3.8);
    }

    saveState();
    storeFeedback = `Recruited ${item.name}! Army: ${ownedTotal}/12`;
    storeFeedbackTimer = 3.0;
    if (gamePhase === 'playing') {
      spawnDamageNum(hero.root.position.x, hero.root.position.y + 2.4, hero.root.position.z, `+1 ${item.name.replace('Shadow ', '')}`, 'shadow');
    }
  };

  const buyPowerItem = (id: PowerItemId) => {
    const item = POWER_STORE_CATALOG.find((c) => c.id === id);
    if (!item) return;
    const currentLv = ownedPower[id] ?? 0;
    if (!item.isConsumable && currentLv >= item.maxLevel) {
      storeFeedback = `${item.name} is already maxed (${item.maxLevel}/${item.maxLevel}).`;
      storeFeedbackTimer = 2.6;
      return;
    }
    const scaledCost = item.isConsumable ? item.cost : item.cost + currentLv * 12;
    const balance = item.currency === 'tokens' ? tokens : crystals;
    if (balance < scaledCost) {
      storeFeedback = `Need ${scaledCost} ${item.currency === 'tokens' ? 'Tokens' : 'Crystals'} for ${item.name}.`;
      storeFeedbackTimer = 2.6;
      return;
    }
    if (item.currency === 'tokens') tokens -= scaledCost;
    else crystals -= scaledCost;

    ownedPower = { ...ownedPower, [id]: currentLv + 1 };

    if (id === 'blade_forge') {
      baseAttack += 10;
      storeFeedback = `Void Blade forged! +10 ATK (Total ${getEffectiveAttack()}).`;
    } else if (id === 'monarch_armor') {
      maxHp += 40;
      hp = Math.min(getEffectiveMaxHp(), hp + 40);
      storeFeedback = `Armor reinforced! +40 Max HP (${getEffectiveMaxHp()}).`;
    } else if (id === 'arcane_core') {
      maxMp += 25;
      mana = getEffectiveMaxMp();
      storeFeedback = `Arcane Core upgraded! +25 MP & faster regen.`;
    } else if (id === 'stride_boots') {
      storeFeedback = `Stride Boots upgraded! +8% Move Speed.`;
    } else if (id === 'vitality_elixir') {
      hp = getEffectiveMaxHp();
      storeFeedback = `Crimson Vitality Elixir consumed — HP restored to ${getEffectiveMaxHp()}!`;
    } else if (id === 'mana_flask') {
      mana = getEffectiveMaxMp();
      storeFeedback = `Aether Mana Flask consumed — MP restored to ${getEffectiveMaxMp()}!`;
    }

    vfx.emitBurst(hero.root.position, 22, 0xfbbf24, 4.4, 3.8);
    storeFeedbackTimer = 3.0;
    saveState();
  };

  const buyGem = (id: GemId) => {
    const item = GEM_STORE_CATALOG.find((c) => c.id === id);
    if (!item) return;
    const currentLv = ownedGems[id] ?? 0;
    if (currentLv >= item.maxLevel) {
      storeFeedback = `${item.name} is already maxed (${item.maxLevel}/${item.maxLevel}).`;
      storeFeedbackTimer = 2.6;
      return;
    }
    const scaledCost = item.cost + currentLv * 10;
    const balance = item.currency === 'crystals' ? crystals : tokens;
    if (balance < scaledCost) {
      storeFeedback = `Need ${scaledCost} ${item.currency === 'crystals' ? 'Crystals' : 'Tokens'} for ${item.name}.`;
      storeFeedbackTimer = 2.6;
      return;
    }
    if (item.currency === 'crystals') crystals -= scaledCost;
    else tokens -= scaledCost;

    ownedGems = { ...ownedGems, [id]: currentLv + 1 };

    if (id === 'crimson_ruby') {
      baseAttack += 6;
      storeFeedback = `Crimson Ruby socketed! +6 ATK & +3% Lifesteal.`;
    } else if (id === 'sapphire_core') {
      maxMp += 20;
      mana = Math.min(getEffectiveMaxMp(), mana + 20);
      storeFeedback = `Sapphire Core socketed! +20 MP & faster Skill CD.`;
    } else if (id === 'amethyst_sovereign') {
      storeFeedback = `Amethyst Sovereign socketed! +18% Shadow Army DMG.`;
    } else if (id === 'obsidian_guardian') {
      maxHp += 35;
      hp = Math.min(getEffectiveMaxHp(), hp + 35);
      storeFeedback = `Obsidian Guardian socketed! +35 HP & -6% DMG Taken.`;
    } else if (id === 'topaz_gale') {
      storeFeedback = `Topaz Gale socketed! +10% Heavy & Skill Power.`;
    } else if (id === 'diamond_apex') {
      baseAttack += 8;
      maxHp += 25;
      hp = Math.min(getEffectiveMaxHp(), hp + 25);
      storeFeedback = `Diamond Apex socketed! +8 ATK, +25 HP & +12% XP.`;
    } else if (id === 'emerald_vitality') {
      maxHp += 45;
      hp = Math.min(getEffectiveMaxHp(), hp + 45);
      storeFeedback = `Emerald Vitality socketed! +45 HP & +2% Lifesteal.`;
    } else if (id === 'solar_amber') {
      baseAttack += 9;
      storeFeedback = `Solar Amber socketed! +9 ATK & +8% Heavy/Skill Power.`;
    } else if (id === 'lunar_opal') {
      maxMp += 30;
      mana = Math.min(getEffectiveMaxMp(), mana + 30);
      storeFeedback = `Lunar Opal socketed! +30 MP & +10% Drop Rates.`;
    } else if (id === 'bloodstone_fang') {
      baseAttack += 11;
      storeFeedback = `Bloodstone Fang socketed! +11 ATK & +4% Lifesteal.`;
    } else if (id === 'astral_prism') {
      storeFeedback = `Astral Prism socketed! +15% Army DMG & +10% XP.`;
    } else if (id === 'void_onyx') {
      baseAttack += 10;
      maxHp += 40;
      hp = Math.min(getEffectiveMaxHp(), hp + 40);
      storeFeedback = `Void Onyx socketed! +10 ATK, +40 HP & -5% DMG Taken.`;
    }

    vfx.emitBurst(hero.root.position, 24, 0x38bdf8, 4.6, 4.0);
    storeFeedbackTimer = 3.0;
    saveState();
  };

  const equipArmor = (id: ArmorId) => {
    if (!ownedArmors.includes(id)) {
      storeFeedback = `Purchase this armor in the Store before equipping it.`;
      storeFeedbackTimer = 2.6;
      return;
    }
    const item = ARMOR_STORE_CATALOG.find((a) => a.id === id);
    if (!item) return;
    equippedArmor = id;
    applyEquippedArmorVisual();
    hp = getEffectiveMaxHp();
    mana = getEffectiveMaxMp();
    vfx.emitBurst(hero.root.position, 26, item.glowHex, 4.5, 4.0);
    storeFeedback = `Equipped ${item.name}! (+${item.bonusAtk} ATK · +${item.bonusHp} HP)`;
    storeFeedbackTimer = 3.0;
    saveState();
  };

  const buyArmor = (id: ArmorId) => {
    const item = ARMOR_STORE_CATALOG.find((a) => a.id === id);
    if (!item) return;
    if (ownedArmors.includes(id)) {
      equipArmor(id);
      return;
    }
    const balance = item.currency === 'tokens' ? tokens : crystals;
    const label = item.currency === 'tokens' ? 'Tokens' : 'Crystals';
    if (balance < item.cost) {
      storeFeedback = `Need ${item.cost} ${label} for ${item.name} (you have ${balance}).`;
      storeFeedbackTimer = 2.8;
      return;
    }
    if (item.currency === 'tokens') tokens -= item.cost;
    else crystals -= item.cost;

    ownedArmors = [...ownedArmors, id];
    equippedArmor = id;
    applyEquippedArmorVisual();
    hp = getEffectiveMaxHp();
    mana = getEffectiveMaxMp();
    vfx.emitBurst(hero.root.position, 30, item.glowHex, 5.2, 4.4);
    storeFeedback = `Forged & equipped ${item.name}!`;
    storeFeedbackTimer = 3.2;
    saveState();
  };

  const buyRealmStone = (id: RealmStoneId) => {
    const item = REALM_STONE_CATALOG.find((c) => c.id === id);
    if (!item) return;
    const currentCount = ownedStones[id] ?? 0;
    if (!item.isExchange && !item.isConsumable && currentCount >= item.maxOwned) {
      storeFeedback = `${item.name} is already maxed (${item.maxOwned}/${item.maxOwned}).`;
      storeFeedbackTimer = 2.6;
      return;
    }

    if (item.currency === 'tokens') {
      if (tokens < item.cost) {
        storeFeedback = `Need ${item.cost} Tokens (you have ${tokens}).`;
        storeFeedbackTimer = 2.6;
        return;
      }
      tokens -= item.cost;
    } else {
      if (crystals < item.cost) {
        storeFeedback = `Need ${item.cost} Crystals (you have ${crystals}).`;
        storeFeedbackTimer = 2.6;
        return;
      }
      crystals -= item.cost;
    }

    ownedStones = { ...ownedStones, [id]: currentCount + 1 };

    if (id === 'buy_crystals') {
      crystals += 12;
      storeFeedback = `Refined +12 Mana Crystals (Total: ${crystals}).`;
    } else if (id === 'sell_crystals') {
      tokens += 22;
      storeFeedback = `Exchanged +22 Tokens (Total: ${tokens}).`;
    } else if (id === 'essence_stone') {
      storeFeedback = `Essence Stone absorbed! +6% All Damage permanent.`;
    } else if (id === 'rift_stone') {
      storeFeedback = `Rift Mana Stone absorbed! +14% Token & Crystal Drops.`;
    } else if (id === 'sovereign_stone') {
      baseAttack += 18;
      maxHp += 60;
      hp = Math.min(getEffectiveMaxHp(), hp + 60);
      storeFeedback = `Sovereign Stone absorbed! +18 ATK, +60 HP, +20% Shadow DMG!`;
    } else if (id === 'void_gate_heart') {
      baseAttack += 30;
      maxHp += 100;
      hp = Math.min(getEffectiveMaxHp(), hp + 100);
      maxMp += 30;
      mana = getEffectiveMaxMp();
      storeFeedback = `Void Gate Heart fused! +30 ATK, +100 HP, +30 MP, +25% Army!`;
    } else if (id === 'awakening_elixir') {
      const gained = gainXp(180);
      storeFeedback =
        gained > 0
          ? `Awakening Crystal surged! +${gained} Level Up (Lv.${level})!`
          : `Awakening Crystal absorbed! +180 XP granted!`;
    }

    vfx.emitBurst(hero.root.position, 28, 0xc084fc, 5.2, 4.4);
    storeFeedbackTimer = 3.2;
    saveState();
  };

  const sellItem = (
    category: 'gem' | 'power' | 'stone' | 'armor' | 'shadow',
    itemId: string,
  ) => {
    if (category === 'gem') {
      const id = itemId as GemId;
      const item = GEM_STORE_CATALOG.find((g) => g.id === id);
      const count = ownedGems[id] ?? 0;
      if (!item || count <= 0) return;
      const refund = Math.max(1, Math.round((item.cost + (count - 1) * 10) * 0.6));
      ownedGems = { ...ownedGems, [id]: count - 1 };
      if (item.currency === 'crystals') crystals += refund;
      else tokens += refund;
      if (id === 'crimson_ruby') baseAttack = Math.max(26, baseAttack - 6);
      else if (id === 'sapphire_core') maxMp = Math.max(100, maxMp - 20);
      else if (id === 'obsidian_guardian') maxHp = Math.max(150, maxHp - 35);
      else if (id === 'diamond_apex') {
        baseAttack = Math.max(26, baseAttack - 8);
        maxHp = Math.max(150, maxHp - 25);
      } else if (id === 'emerald_vitality') maxHp = Math.max(150, maxHp - 45);
      else if (id === 'solar_amber') baseAttack = Math.max(26, baseAttack - 9);
      else if (id === 'lunar_opal') maxMp = Math.max(100, maxMp - 30);
      else if (id === 'bloodstone_fang') baseAttack = Math.max(26, baseAttack - 11);
      else if (id === 'void_onyx') {
        baseAttack = Math.max(26, baseAttack - 10);
        maxHp = Math.max(150, maxHp - 40);
      }
      hp = Math.min(hp, getEffectiveMaxHp());
      mana = Math.min(mana, getEffectiveMaxMp());
      storeFeedback = `Sold ${item.name} for +${refund} ${item.currency === 'crystals' ? 'Crystals' : 'Tokens'}!`;
    } else if (category === 'power') {
      const id = itemId as PowerItemId;
      const item = POWER_STORE_CATALOG.find((p) => p.id === id);
      const count = ownedPower[id] ?? 0;
      if (!item || count <= 0 || item.isConsumable) return;
      const refund = Math.max(1, Math.round((item.cost + (count - 1) * 12) * 0.6));
      ownedPower = { ...ownedPower, [id]: count - 1 };
      if (item.currency === 'tokens') tokens += refund;
      else crystals += refund;
      if (id === 'blade_forge') baseAttack = Math.max(26, baseAttack - 10);
      else if (id === 'monarch_armor') maxHp = Math.max(150, maxHp - 40);
      else if (id === 'arcane_core') maxMp = Math.max(100, maxMp - 25);
      hp = Math.min(hp, getEffectiveMaxHp());
      mana = Math.min(mana, getEffectiveMaxMp());
      storeFeedback = `Sold ${item.name} for +${refund} ${item.currency === 'tokens' ? 'Tokens' : 'Crystals'}!`;
    } else if (category === 'stone') {
      const id = itemId as RealmStoneId;
      const item = REALM_STONE_CATALOG.find((s) => s.id === id);
      const count = ownedStones[id] ?? 0;
      if (!item || count <= 0 || item.isExchange || item.isConsumable) return;
      const refund = Math.max(1, Math.round(item.cost * 0.6));
      ownedStones = { ...ownedStones, [id]: count - 1 };
      if (item.currency === 'crystals') crystals += refund;
      else tokens += refund;
      if (id === 'sovereign_stone') {
        baseAttack = Math.max(26, baseAttack - 18);
        maxHp = Math.max(150, maxHp - 60);
      } else if (id === 'void_gate_heart') {
        baseAttack = Math.max(26, baseAttack - 30);
        maxHp = Math.max(150, maxHp - 100);
        maxMp = Math.max(100, maxMp - 30);
      }
      hp = Math.min(hp, getEffectiveMaxHp());
      mana = Math.min(mana, getEffectiveMaxMp());
      storeFeedback = `Sold ${item.name} for +${refund} ${item.currency === 'crystals' ? 'Crystals' : 'Tokens'}!`;
    } else if (category === 'armor') {
      const id = itemId as ArmorId;
      const item = ARMOR_STORE_CATALOG.find((a) => a.id === id);
      if (!item || id === 'hunter_coat' || !ownedArmors.includes(id)) return;
      if (equippedArmor === id) {
        storeFeedback = `Unequip ${item.name} in the Lobby Armor menu before selling it.`;
        storeFeedbackTimer = 3.0;
        return;
      }
      const refund = Math.max(1, Math.round(item.cost * 0.6));
      ownedArmors = ownedArmors.filter((a) => a !== id);
      if (item.currency === 'crystals') crystals += refund;
      else tokens += refund;
      storeFeedback = `Sold ${item.name} for +${refund} ${item.currency === 'crystals' ? 'Crystals' : 'Tokens'}!`;
    } else if (category === 'shadow') {
      const sc = itemId as ShadowClass;
      const item = SHADOW_STORE_CATALOG.find((s) => s.shadowClass === sc);
      const count = ownedShadows[sc] ?? 0;
      if (!item || count <= 0) return;
      const refund = Math.max(1, Math.round(getShadowCost(item, count - 1) * 0.6));
      ownedShadows = { ...ownedShadows, [sc]: count - 1 };
      ownedTotal = shadowArmy.setOwnedCounts(ownedShadows);
      if (ownedTotal === 0) shadowArmy.setSummoned(false);
      if (gamePhase === 'lobby') positionLobbyShadows();
      if (item.currency === 'crystals') crystals += refund;
      else tokens += refund;
      storeFeedback = `Dismissed 1 ${item.name} for +${refund} ${item.currency === 'crystals' ? 'Crystals' : 'Tokens'}!`;
    } else {
      return;
    }

    vfx.emitBurst(hero.root.position, 20, 0xfbbf24, 4.0, 3.4);
    storeFeedbackTimer = 3.2;
    saveState();
  };

  const damageEnemy = (
    enemy: EnemyUnit,
    rawAmount: number,
    style: DamageNumberMarker['color'],
    knockStrength: number,
    sourceX: number,
    sourceZ: number,
  ) => {
    if (!enemy.alive || enemy.dying) return;
    const allMult = getAllDmgMult();
    const dmg = Math.max(1, Math.round(rawAmount * allMult * (0.92 + Math.random() * 0.16)));
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hitFlashTimer = 0.14;
    enemy.hitRecoilTimer = 0.22;

    // Lifesteal from Crimson Ruby gems (on hero hits)
    const lifesteal = getLifestealPct();
    if (lifesteal > 0 && style !== 'shadow' && gamePhase === 'playing') {
      hp = Math.min(getEffectiveMaxHp(), hp + Math.max(1, Math.round((dmg * lifesteal) / 100)));
    }

    const dx = enemy.root.position.x - sourceX;
    const dz = enemy.root.position.z - sourceZ;
    const dist = Math.hypot(dx, dz) || 1;
    const kbResist = enemy.kind === 'boss' ? 0.25 : enemy.kind === 'brute' ? 0.55 : 1.0;
    enemy.knockbackVx += (dx / dist) * knockStrength * kbResist;
    enemy.knockbackVz += (dz / dist) * knockStrength * kbResist;

    spawnDamageNum(
      enemy.root.position.x,
      enemy.root.position.y + (enemy.kind === 'boss' ? 2.8 : 1.85),
      enemy.root.position.z,
      `${dmg}`,
      style,
    );

    _vec3A.set(enemy.root.position.x, enemy.root.position.y + 1.15, enemy.root.position.z);
    vfx.emitBurst(
      _vec3A,
      style === 'heavy' || style === 'skill' ? 14 : 7,
      style === 'shadow' ? 0xc084fc : style === 'heavy' ? 0xfbbf24 : 0xe9d5ff,
      style === 'heavy' ? 4.8 : 3.4,
      2.6,
    );

    if (enemy.hp <= 0) {
      enemy.dying = true;
      enemy.deathTimer = 0.55;
      enemy.alive = false;
      totalKills += 1;

      // Grant kill XP + Tokens + Mana Crystals (scaled by Rift Mana Stone)!
      const dropMult = getDropMult();
      const tokenDrop = Math.max(1, Math.round(enemy.tokenReward * dropMult));
      const baseCrystals =
        enemy.kind === 'boss' ? 20 : enemy.kind === 'brute' ? 6 : enemy.kind === 'caster' ? 5 : 3;
      const crystalDrop = Math.max(1, Math.round(baseCrystals * dropMult));

      tokens += tokenDrop;
      crystals += crystalDrop;
      hp = Math.min(getEffectiveMaxHp(), hp + 9);
      mana = Math.min(getEffectiveMaxMp(), mana + 11);
      gainXp(enemy.xpReward);
      spawnDamageNum(
        enemy.root.position.x - 0.35,
        enemy.root.position.y + 2.3,
        enemy.root.position.z,
        `+${tokenDrop}T`,
        'token',
      );
      spawnDamageNum(
        enemy.root.position.x + 0.35,
        enemy.root.position.y + 2.65,
        enemy.root.position.z,
        `+${crystalDrop}C`,
        'crystal',
      );

      vfx.emitBurst(_vec3A, enemy.kind === 'boss' ? 38 : 18, 0xa855f7, 5.8, 4.4);
      if (enemy.kind === 'boss') {
        screenShake = Math.max(screenShake, 0.55);
        // Random Boss Loot Drop: bonus gold, diamonds & rare gem/stone!
        const lootTokens = Math.round((45 + Math.random() * 55) * worldId * dropMult);
        const lootCrystals = Math.round((25 + Math.random() * 35) * worldId * dropMult);
        tokens += lootTokens;
        crystals += lootCrystals;
        let bonusItemName: string | undefined;
        if (Math.random() < 0.72) {
          const eligibleGems = GEM_STORE_CATALOG.filter((g) => (ownedGems[g.id] ?? 0) < g.maxLevel);
          if (eligibleGems.length > 0) {
            const pick = eligibleGems[Math.floor(Math.random() * eligibleGems.length)];
            ownedGems = { ...ownedGems, [pick.id]: (ownedGems[pick.id] ?? 0) + 1 };
            if (pick.id === 'crimson_ruby') baseAttack += 6;
            else if (pick.id === 'sapphire_core') maxMp += 20;
            else if (pick.id === 'obsidian_guardian') maxHp += 35;
            else if (pick.id === 'diamond_apex') {
              baseAttack += 8;
              maxHp += 25;
            } else if (pick.id === 'emerald_vitality') maxHp += 45;
            else if (pick.id === 'solar_amber') baseAttack += 9;
            else if (pick.id === 'lunar_opal') maxMp += 30;
            else if (pick.id === 'bloodstone_fang') baseAttack += 11;
            else if (pick.id === 'void_onyx') {
              baseAttack += 10;
              maxHp += 40;
            }
            bonusItemName = pick.name;
          }
        } else {
          const stonePool: RealmStoneId[] = ['essence_stone', 'rift_stone', 'awakening_elixir'];
          const pickId = stonePool[Math.floor(Math.random() * stonePool.length)];
          const stone = REALM_STONE_CATALOG.find((s) => s.id === pickId);
          if (stone) {
            ownedStones = { ...ownedStones, [pickId]: (ownedStones[pickId] ?? 0) + 1 };
            if (pickId === 'awakening_elixir') gainXp(180);
            bonusItemName = stone.name;
          }
        }
        bossLootBanner = {
          bossName: enemy.name,
          tokens: lootTokens,
          crystals: lootCrystals,
          bonusItemName,
        };
        bossLootTimer = 6.5;
        vfx.emitBurst(_vec3A, 48, 0xfbbf24, 6.4, 5.2);
      }

      if (gameMode === 'openworld') {
        openWorldKills += 1;
        // Queue a fresh respawning mob somewhere else in the Open World
        openWorldRespawnTimers.push(3.6 + Math.random() * 1.8);
      } else {
        // Check if entire Dungeon wave is cleared -> Award BIG World Clear XP + Tokens + Mana Crystals!
        const stillAlive = enemies.some((e) => e.alive);
        if (!stillAlive) {
          const theme = WORLD_THEMES[worldId];
          tokens += theme.clearTokenReward;
          crystals += theme.clearCrystalReward;
          const levelsGained = gainXp(theme.clearXpReward);
          worldClearReward = {
            worldId,
            xpEarned: Math.round(theme.clearXpReward * getXpMult()),
            tokensEarned: theme.clearTokenReward,
            crystalsEarned: theme.clearCrystalReward,
            levelsGained,
          };
          portalUnlocked = true;

          if (!clearedWorlds.includes(worldId)) {
            clearedWorlds = [...clearedWorlds, worldId].sort((a, b) => a - b) as WorldId[];
          }
          if (worldId === 1 && unlockedWorld < 2) {
            unlockedWorld = 2;
            selectedLobbyWorld = 2;
          } else if (worldId === 2 && unlockedWorld < 3) {
            unlockedWorld = 3;
            selectedLobbyWorld = 3;
          }

          if (worldId < 3) {
            portalBanner = `${theme.name} Cleared! +${theme.clearXpReward} XP · +${theme.clearTokenReward}T · +${theme.clearCrystalReward} Crystals`;
            portalBannerTimer = 8.0;
            vfx.emitBurst(castle.portalPosition, 45, theme.portalUnlockedColor, 6.2, 5.8);
          } else {
            gamePhase = 'victory';
            hero.setAnimState('victory', true);
            portalBanner = `All 3 Worlds Conquered! +${theme.clearTokenReward}T · +${theme.clearCrystalReward} Crystals`;
            portalBannerTimer = 999;
          }
        }
      }

      saveState();
    }
  };

  const damageHero = (amount: number) => {
    if (gamePhase !== 'playing' || invulnTimer > 0) return;
    const reduction = getDmgReductionPct() / 100;
    const dmg = Math.max(1, Math.round(amount * (1 - reduction)));
    hp = Math.max(0, hp - dmg);
    invulnTimer = 0.42;
    screenShake = Math.max(screenShake, 0.25);
    spawnDamageNum(hero.root.position.x, hero.root.position.y + 2.1, hero.root.position.z, `-${dmg}`, 'player');
    _vec3A.set(hero.root.position.x, hero.root.position.y + 1.0, hero.root.position.z);
    vfx.emitBurst(_vec3A, 10, 0xef4444, 3.8, 2.2);

    if (hp <= 0) {
      gamePhase = 'dead';
      hero.setAnimState('hit', true);
      // Immediately persist Gold, Diamonds, Store items & progress on Game Over
      saveState();
    } else {
      hero.setAnimState('hit', true);
    }
  };

  const findNearestAliveEnemy = (maxRange: number): EnemyUnit | null => {
    let best: EnemyUnit | null = null;
    let bestSq = maxRange * maxRange;
    for (const e of enemies) {
      if (!e.alive || e.dying) continue;
      const dx = e.root.position.x - hero.root.position.x;
      const dz = e.root.position.z - hero.root.position.z;
      const sq = dx * dx + dz * dz;
      if (sq < bestSq) {
        bestSq = sq;
        best = e;
      }
    }
    return best;
  };

  const spawnProjectile = (
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    speed: number,
    damage: number,
    fromPlayerTeam: boolean,
  ) => {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dz = toZ - fromZ;
    const len = Math.hypot(dx, dy, dz) || 1;
    const mesh = new THREE.Mesh(projGeo, fromPlayerTeam ? shadowProjMat : enemyProjMat);
    mesh.position.set(fromX, fromY, fromZ);
    projectileGroup.add(mesh);

    projectiles.push({
      active: true,
      fromPlayerTeam,
      mesh,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      vz: (dz / len) * speed,
      damage,
      life: 2.3,
    });
  };

  const performHeroAttackHit = (
    range: number,
    coneCos: number,
    dmgMult: number,
    knockback: number,
    style: DamageNumberMarker['color'],
  ) => {
    const forwardX = Math.sin(heroYaw);
    const forwardZ = Math.cos(heroYaw);
    for (const e of enemies) {
      if (!e.alive || e.dying) continue;
      const dx = e.root.position.x - hero.root.position.x;
      const dz = e.root.position.z - hero.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + e.radius) continue;
      if (coneCos > -1 && dist > 0.2) {
        const dot = (dx * forwardX + dz * forwardZ) / dist;
        if (dot < coneCos) continue;
      }
      damageEnemy(e, getEffectiveAttack() * dmgMult, style, knockback, hero.root.position.x, hero.root.position.z);
    }
  };

  const triggerAnim = (state: HeroAnimState) => {
    if (gamePhase === 'lobby') {
      if (state === 'idle' || state === 'victory') {
        hero.setAnimState(state, true);
        if (state === 'victory') {
          _vec3A.copy(hero.root.position);
          _vec3A.y += 1.0;
          vfx.emitBurst(_vec3A, 22, 0xd8b4fe, 4.2, 4.0);
        }
      }
      return;
    }
    if (gamePhase !== 'playing' && state !== 'victory') return;
    manualPreviewState = null;

    if (state === 'walk' || state === 'run' || state === 'turn') {
      manualPreviewState = state;
      hero.setAnimState(state, true);
      return;
    }

    if (state === 'attack') {
      if (cdAttack > 0) return;
      cdAttack = COOLDOWN_ATTACK;
      const near = findNearestAliveEnemy(5.5);
      if (near) {
        heroYaw = Math.atan2(
          near.root.position.x - hero.root.position.x,
          near.root.position.z - hero.root.position.z,
        );
      }
      hero.setAnimState('attack', true);
      _vec3A.copy(hero.root.position);
      _vec3A.y += 1.0;
      vfx.emitBurst(_vec3A, 14, 0xc084fc, 4.5, 2.0);
      performHeroAttackHit(4.3, -0.35, 1.0, 4.5, 'normal');
      return;
    }

    if (state === 'heavy') {
      if (cdHeavy > 0) return;
      cdHeavy = COOLDOWN_HEAVY * getSkillCdMult();
      const near = findNearestAliveEnemy(6.2);
      if (near) {
        heroYaw = Math.atan2(
          near.root.position.x - hero.root.position.x,
          near.root.position.z - hero.root.position.z,
        );
      }
      hero.setAnimState('heavy', true);
      screenShake = Math.max(screenShake, 0.28);
      _vec3A.copy(hero.root.position);
      _vec3A.y += 1.0;
      vfx.emitBurst(_vec3A, 26, 0xa855f7, 6.2, 3.4);
      vfx.emitBurst(hero.root.position, 14, 0xfbbf24, 4.0, 2.5);
      performHeroAttackHit(5.2, -0.65, 2.05 * getHeavySkillMult(), 8.2, 'heavy');
      return;
    }

    if (state === 'skill') {
      if (cdSkill > 0 || mana < 20) return;
      cdSkill = COOLDOWN_SKILL * getSkillCdMult();
      mana = Math.max(0, mana - 20);
      hero.setAnimState('skill', true);
      screenShake = Math.max(screenShake, 0.36);
      vfx.emitBurst(hero.root.position, 34, 0xc084fc, 5.8, 4.6);
      _vec3A.copy(hero.root.position);
      _vec3A.y += 1.0;
      vfx.emitBurst(_vec3A, 18, 0xe9d5ff, 4.2, 3.8);
      performHeroAttackHit(6.8, -1.1, 2.4 * getHeavySkillMult(), 9.6, 'skill');
      return;
    }

    if (state === 'dodge') {
      if (cdDodge > 0) return;
      cdDodge = COOLDOWN_DODGE;
      dodgeDirX = Math.sin(heroYaw);
      dodgeDirZ = Math.cos(heroYaw);
      dodgeRemaining = 0.42;
      invulnTimer = 0.52;
      hero.setAnimState('dodge', true);
      vfx.emitBurst(hero.root.position, 14, 0x9333ea, 3.6, 1.8);
      return;
    }

    hero.setAnimState(state, true);
    if (state === 'victory') {
      _vec3A.copy(hero.root.position);
      _vec3A.y += 1.0;
      vfx.emitBurst(_vec3A, 22, 0xd8b4fe, 4.2, 4.0);
    }
  };

  const toggleShadows = () => {
    if (ownedTotal <= 0) {
      portalBanner = 'No shadows owned yet! Kill enemies for Tokens, then buy Shadows in the Store.';
      portalBannerTimer = 3.6;
      return;
    }
    const next = !shadowArmy.isSummoned();
    shadowArmy.setSummoned(next);
    const burstColor = next ? 0xa855f7 : 0x581c87;
    for (const u of shadowArmy.units) {
      if (u.owned) vfx.emitBurst(u.root.position, 6, burstColor, 2.8, 3.2);
    }
    if (next) {
      mana = Math.max(0, mana - 10);
    }
  };

  const enterPortal = () => {
    if (!portalUnlocked || portalTransitionLock > 0 || gamePhase !== 'playing') return;
    if (worldId === 1) loadWorld(2, true);
    else if (worldId === 2) loadWorld(3, true);
  };

  const retryCurrentWorld = () => {
    if (gameMode === 'openworld') {
      startOpenWorld();
    } else {
      loadWorld(worldId, true);
    }
  };

  const restartCampaign = () => {
    // Never reset Gold (Tokens), Diamonds (Crystals), Shadows, Armors, or any Store purchases!
    const storeBonusAtk =
      (ownedPower.blade_forge ?? 0) * 10 +
      (ownedGems.crimson_ruby ?? 0) * 6 +
      (ownedGems.diamond_apex ?? 0) * 8 +
      (ownedGems.solar_amber ?? 0) * 9 +
      (ownedGems.bloodstone_fang ?? 0) * 11 +
      (ownedGems.void_onyx ?? 0) * 10 +
      (ownedStones.sovereign_stone ?? 0) * 18 +
      (ownedStones.void_gate_heart ?? 0) * 30;
    const storeBonusHp =
      (ownedPower.monarch_armor ?? 0) * 40 +
      (ownedGems.obsidian_guardian ?? 0) * 35 +
      (ownedGems.diamond_apex ?? 0) * 25 +
      (ownedGems.emerald_vitality ?? 0) * 45 +
      (ownedGems.void_onyx ?? 0) * 40 +
      (ownedStones.sovereign_stone ?? 0) * 60 +
      (ownedStones.void_gate_heart ?? 0) * 100;
    const storeBonusMp =
      (ownedPower.arcane_core ?? 0) * 25 +
      (ownedGems.sapphire_core ?? 0) * 20 +
      (ownedGems.lunar_opal ?? 0) * 30 +
      (ownedStones.void_gate_heart ?? 0) * 30;

    ownedTotal = shadowArmy.setOwnedCounts(ownedShadows);
    shadowArmy.setSummoned(ownedTotal > 0);
    level = 1;
    xp = 0;
    maxXp = 100;
    maxHp = 150 + storeBonusHp;
    hp = getEffectiveMaxHp();
    maxMp = 100 + storeBonusMp;
    mana = getEffectiveMaxMp();
    baseAttack = 26 + storeBonusAtk;
    totalKills = 0;
    openWorldKills = 0;
    unlockedWorld = 1;
    clearedWorlds = [];
    selectedLobbyWorld = 1;
    selectedLobbyMode = 'dungeon';
    gameMode = 'dungeon';
    saveState();
    enterLobby();
  };

  const jumpToWorld = (targetWorld: WorldId) => {
    loadWorld(targetWorld, true);
  };

  const setCameraPreset = (preset: CameraPreset) => {
    cameraPreset = preset;
    const cfg = CAMERA_PRESETS[preset];
    targetCamDist = cfg.distance;
    targetCamPitch = cfg.pitchRad;
    targetCamYaw = cfg.yawOffsetRad;
    targetLookY = cfg.targetY;
  };

  const setCameraDistance = (distance: number) => {
    targetCamDist = THREE.MathUtils.clamp(distance, 5.5, 48.0);
  };

  const setCameraYawDeg = (deg: number) => {
    targetCamYaw = THREE.MathUtils.degToRad(deg);
  };

  const resetCamera = () => setCameraPreset('isometric');

  // ── Input Listeners ──────────────────────────────────────────────────────
  const onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (gamePhase === 'lobby') {
      if (code === 'KeyR' && !e.repeat) toggleShadows();
      return;
    }
    keys.add(code);
    if (code === 'Space' && !e.repeat) {
      e.preventDefault();
      triggerAnim('dodge');
    } else if (code === 'KeyJ' && !e.repeat) {
      triggerAnim('attack');
    } else if (code === 'KeyK' && !e.repeat) {
      triggerAnim('heavy');
    } else if (code === 'KeyL' && !e.repeat) {
      triggerAnim('skill');
    } else if (code === 'KeyR' && !e.repeat) {
      toggleShadows();
    } else if (code === 'KeyF' && !e.repeat) {
      enterPortal();
    }
  };

  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

  const canvasEl = renderer.domElement;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerMoved = false;

  const onPointerDown = (e: PointerEvent) => {
    if (e.button === 0 || e.pointerType === 'touch') {
      isDragging = true;
      pointerMoved = false;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) > 7) {
      pointerMoved = true;
    }
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    if (gamePhase === 'lobby') {
      lobbyYawBase -= dx * 0.0085;
      targetCamYaw = lobbyYawBase;
      targetCamPitch = THREE.MathUtils.clamp(targetCamPitch + dy * 0.0035, 0.04, 0.55);
    } else {
      targetCamYaw -= dx * 0.0065;
      targetCamPitch = THREE.MathUtils.clamp(targetCamPitch + dy * 0.0045, 0.2, 1.08);
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (
      gamePhase === 'playing' &&
      isDragging &&
      !pointerMoved &&
      e.pointerType === 'mouse' &&
      e.button === 0
    ) {
      triggerAnim('attack');
    }
    isDragging = false;
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (gamePhase === 'lobby') {
      targetCamDist = THREE.MathUtils.clamp(targetCamDist + e.deltaY * 0.01, 4.2, 12.5);
    } else {
      targetCamDist = THREE.MathUtils.clamp(targetCamDist + e.deltaY * 0.015, 5.5, 48.0);
    }
  };

  const onTouchMove = (e: TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (activePinchDist > 0) {
        const delta = activePinchDist - dist;
        targetCamDist = THREE.MathUtils.clamp(targetCamDist + delta * 0.06, 5.5, 48.0);
      }
      activePinchDist = dist;
    }
  };

  const onTouchEnd = () => {
    activePinchDist = 0;
  };

  const onContextLost = (e: Event) => e.preventDefault();

  const onResize = () => {
    const w = mountEl.clientWidth || window.innerWidth;
    const h = mountEl.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onResize);
  canvasEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvasEl.addEventListener('wheel', onWheel, { passive: false });
  canvasEl.addEventListener('touchmove', onTouchMove, { passive: true });
  canvasEl.addEventListener('touchend', onTouchEnd);
  canvasEl.addEventListener('webglcontextlost', onContextLost);

  // ── Simulation & Projection Helpers ──────────────────────────────────────
  const clock = new THREE.Clock();
  let frameId = 0;
  let disposed = false;
  let snapshotTimer = 0;
  let fpsSmooth = 60;
  let elapsedTotal = 0;

  function projectToScreenPercent(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    _projVec.set(x, y, z);
    _projVec.project(camera);
    if (_projVec.z < -1 || _projVec.z > 1) return { x: -50, y: -50, visible: false };
    return {
      x: (_projVec.x * 0.5 + 0.5) * 100,
      y: (-_projVec.y * 0.5 + 0.5) * 100,
      visible: true,
    };
  }

  function updateCamera(dt: number) {
    currentCamDist = THREE.MathUtils.damp(currentCamDist, targetCamDist, 7.5, dt);
    currentCamPitch = THREE.MathUtils.damp(currentCamPitch, targetCamPitch, 7.5, dt);
    currentCamYaw = THREE.MathUtils.damp(currentCamYaw, targetCamYaw, 7.5, dt);

    _vec3B.set(hero.root.position.x, hero.root.position.y + targetLookY, hero.root.position.z);
    camLookAt.x = THREE.MathUtils.damp(camLookAt.x, _vec3B.x, 8.0, dt);
    camLookAt.y = THREE.MathUtils.damp(camLookAt.y, _vec3B.y, 8.0, dt);
    camLookAt.z = THREE.MathUtils.damp(camLookAt.z, _vec3B.z, 8.0, dt);

    const horizDist = Math.cos(currentCamPitch) * currentCamDist;
    const vertDist = Math.sin(currentCamPitch) * currentCamDist;

    let shakeX = 0;
    let shakeY = 0;
    if (screenShake > 0.01) {
      shakeX = (Math.random() - 0.5) * screenShake;
      shakeY = (Math.random() - 0.5) * screenShake;
      screenShake = THREE.MathUtils.damp(screenShake, 0, 12, dt);
    }

    camera.position.set(
      camLookAt.x + Math.sin(currentCamYaw) * horizDist + shakeX,
      camLookAt.y + vertDist + shakeY,
      camLookAt.z + Math.cos(currentCamYaw) * horizDist,
    );
    camera.lookAt(camLookAt);

    keyLight.position.set(camLookAt.x + 16, camLookAt.y + 26, camLookAt.z + 18);
    keyLight.target.position.copy(camLookAt);
  }

  function updateEnemies(dt: number) {
    // Handle Open World continuous mob respawning & prune dead mesh objects
    if (gameMode === 'openworld' && gamePhase === 'playing') {
      for (let i = openWorldRespawnTimers.length - 1; i >= 0; i--) {
        openWorldRespawnTimers[i] -= dt;
        if (openWorldRespawnTimers[i] <= 0) {
          openWorldRespawnTimers.splice(i, 1);
          spawnOneOpenWorldMob(true);
        }
      }
      // Clean up fully vanished dead corpses to keep memory light
      for (let i = enemies.length - 1; i >= 0; i--) {
        const deadMob = enemies[i];
        if (!deadMob.alive && !deadMob.dying && !deadMob.root.visible) {
          enemyGroup.remove(deadMob.root);
          enemies.splice(i, 1);
        }
      }
    }

    enemyTargetsScratch.length = 0;
    const hx = hero.root.position.x;
    const hz = hero.root.position.z;

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dying) {
        e.deathTimer -= dt;
        const t = Math.max(0, e.deathTimer / 0.55);
        e.body.scale.setScalar(Math.max(0.01, t));
        e.body.rotation.x = -((1 - t) * 0.85);
        e.root.position.y += dt * 0.6;
        (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
        if (e.auraRing) (e.auraRing.material as THREE.MeshBasicMaterial).opacity = 0;
        if (e.slashFlash) (e.slashFlash.material as THREE.MeshBasicMaterial).opacity = 0;
        if (e.deathTimer <= 0) {
          e.dying = false;
          e.root.visible = false;
        }
        continue;
      }
      if (!e.alive) continue;
      e.updateVisuals?.(elapsedTotal);

      enemyTargetsScratch.push({
        id: e.id,
        x: e.root.position.x,
        y: e.root.position.y,
        z: e.root.position.z,
        radius: e.radius,
        hp: e.hp,
        alive: true,
      });

      if (Math.abs(e.knockbackVx) > 0.05 || Math.abs(e.knockbackVz) > 0.05) {
        const clampedKb = activeClampToWalkable(
          e.root.position.x + e.knockbackVx * dt,
          e.root.position.z + e.knockbackVz * dt,
          e.radius,
        );
        e.root.position.x = clampedKb.x;
        e.root.position.z = clampedKb.z;
        e.knockbackVx = THREE.MathUtils.damp(e.knockbackVx, 0, 9, dt);
        e.knockbackVz = THREE.MathUtils.damp(e.knockbackVz, 0, 9, dt);
      }

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        e.armorMat.emissive.setHex(0xffffff);
        e.armorMat.emissiveIntensity = 0.85;
      } else {
        e.armorMat.emissive.setHex(0x000000);
        e.armorMat.emissiveIntensity = 0;
      }

      // Hit stagger recoil
      let targetBodyTiltX = 0;
      if (e.hitRecoilTimer > 0) {
        e.hitRecoilTimer -= dt;
        targetBodyTiltX = -0.28 * Math.sin((e.hitRecoilTimer / 0.22) * Math.PI);
      }

      // Additive melee slash arc fade-out
      if (e.slashFlash) {
        const slashMat = e.slashFlash.material as THREE.MeshBasicMaterial;
        if (e.slashFlashTimer > 0) {
          e.slashFlashTimer -= dt;
          const st = Math.max(0, e.slashFlashTimer / 0.22);
          slashMat.opacity = st * 0.85;
          e.slashFlash.rotation.z = THREE.MathUtils.lerp(-1.1, 1.35, 1 - st);
        } else {
          slashMat.opacity = 0;
        }
      }

      // Dynamic Boss threat color (Red = stronger, Yellow = equal, Green = weaker)
      if (e.kind === 'boss') {
        const playerPower = Math.round(
          getEffectiveAttack() * 4.2 +
            getEffectiveMaxHp() * 0.45 +
            ownedTotal * 18 +
            getDmgReductionPct() * 2.5,
        );
        const bossPower = Math.round(e.damage * 6.5 + e.maxHp * 0.52);
        const threatHex =
          bossPower > playerPower * 1.15
            ? 0xef4444
            : bossPower < playerPower * 0.85
            ? 0x22c55e
            : 0xfacc15;
        e.glowMat.color.setHex(threatHex);
        e.glowMat.emissive.setHex(threatHex);
        if (e.auraRing) {
          const aMat = e.auraRing.material as THREE.MeshBasicMaterial;
          aMat.color.setHex(threatHex);
          aMat.opacity = 0.46 + Math.sin(elapsedTotal * 3.2 + e.phase) * 0.08;
        }
      } else if (e.auraRing) {
        const aMat = e.auraRing.material as THREE.MeshBasicMaterial;
        const baseOp = e.kind === 'caster' ? 0.26 : 0.16;
        aMat.opacity = baseOp + Math.sin(elapsedTotal * 3.2 + e.phase) * 0.06;
      }

      // Ambient idle cape flutter
      if (e.capeMesh) {
        e.capeMesh.rotation.x = 0.18 + Math.sin(elapsedTotal * 3.4 + e.phase) * 0.09;
      }

      if (gamePhase !== 'playing') {
        e.root.position.y = activeGroundHeightAt(e.root.position.x, e.root.position.z);
        continue;
      }

      const dx = hx - e.root.position.x;
      const dz = hz - e.root.position.z;
      const dist = Math.hypot(dx, dz) || 0.01;
      const aggroRange = gameMode === 'openworld'
        ? e.kind === 'boss' ? 22.0 : 16.5
        : e.kind === 'boss' ? 30.0 : 21.0;

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      let isWalking = false;
      let moveSpeedRatio = 0;
      let targetLeftArmX = Math.sin(elapsedTotal * 2.2 + e.phase) * 0.08;
      let targetRightArmX = Math.sin(elapsedTotal * 2.4 + e.phase) * 0.12;
      let targetBodyY = Math.sin(elapsedTotal * 2.6 + e.phase) * 0.035;

      if (e.attackWindup > 0) {
        e.attackWindup -= dt;
        const telMat = e.telegraphRing.material as THREE.MeshBasicMaterial;
        telMat.opacity = 0.55 + Math.sin(elapsedTotal * 26) * 0.22;
        targetRightArmX = -1.78;
        targetLeftArmX = -0.55;
        targetBodyTiltX -= 0.14;

        if (e.attackWindup <= 0.16 && !e.hasDealtSwingDamage) {
          e.hasDealtSwingDamage = true;
          e.weaponArm.rotation.x = 0.92;
          targetRightArmX = 0.92;
          targetBodyTiltX = 0.24;
          if (e.kind === 'caster') {
            spawnProjectile(
              e.root.position.x,
              e.root.position.y + 1.45,
              e.root.position.z,
              hx,
              hero.root.position.y + 1.05,
              hz,
              11.5,
              e.damage,
              false,
            );
          } else {
            e.slashFlashTimer = 0.22;
            const hitReach = e.attackRange + (e.kind === 'boss' ? 1.1 : 0.65);
            if (dist <= hitReach) damageHero(e.damage);
          }
          if (e.kind === 'boss') {
            screenShake = Math.max(screenShake, 0.2);
            vfx.emitBurst(e.root.position, 14, 0xef4444, 4.5, 2.2);
          }
        }
        if (e.attackWindup <= 0) {
          telMat.opacity = 0;
          e.attackCooldown = e.kind === 'boss' ? 1.55 : e.kind === 'caster' ? 2.15 : 1.45;
        }
      } else {
        (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;

        if (dist < aggroRange) {
          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - e.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          e.root.rotation.y += diff * Math.min(1, dt * 8.0);

          const stopDist = e.kind === 'caster' ? 9.2 : e.attackRange * 0.85;
          if (dist > stopDist) {
            const stepX = (dx / dist) * e.speed * dt;
            const stepZ = (dz / dist) * e.speed * dt;
            const clamped = activeClampToWalkable(
              e.root.position.x + stepX,
              e.root.position.z + stepZ,
              e.radius,
            );
            e.root.position.x = clamped.x;
            e.root.position.z = clamped.z;
            isWalking = true;
            moveSpeedRatio = 1.0;
            targetBodyTiltX += 0.14;
          } else {
            if (e.attackCooldown <= 0) {
              e.attackWindup = e.kind === 'boss' ? 0.72 : e.kind === 'brute' ? 0.65 : 0.48;
              e.hasDealtSwingDamage = false;
            }
          }
        } else if (gameMode === 'openworld') {
          // Lively idle roaming patrol within camp radius so Open World feels alive!
          e.patrolTimer -= dt;
          const pdx = e.patrolTargetX - e.root.position.x;
          const pdz = e.patrolTargetZ - e.root.position.z;
          const pDist = Math.hypot(pdx, pdz);
          if (e.patrolTimer <= 0 || pDist < 0.8) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 2.0 + Math.random() * 6.5;
            const cand = activeClampToWalkable(
              e.homeX + Math.cos(ang) * rad,
              e.homeZ + Math.sin(ang) * rad,
              e.radius,
            );
            e.patrolTargetX = cand.x;
            e.patrolTargetZ = cand.z;
            e.patrolTimer = 2.5 + Math.random() * 3.5;
          } else {
            const pSpeed = e.speed * 0.42;
            const desiredYaw = Math.atan2(pdx, pdz);
            let diff = desiredYaw - e.root.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            e.root.rotation.y += diff * Math.min(1, dt * 4.2);
            const clamped = activeClampToWalkable(
              e.root.position.x + (pdx / pDist) * pSpeed * dt,
              e.root.position.z + (pdz / pDist) * pSpeed * dt,
              e.radius,
            );
            e.root.position.x = clamped.x;
            e.root.position.z = clamped.z;
            isWalking = true;
            moveSpeedRatio = 0.55;
          }
        }
      }

      if (isWalking) {
        const strideFreq = moveSpeedRatio > 0.7 ? 10.2 : 6.2;
        const strideAmp = moveSpeedRatio > 0.7 ? 0.56 : 0.34;
        const stride = Math.sin(elapsedTotal * strideFreq + e.phase) * strideAmp;
        e.leftLeg.rotation.x = THREE.MathUtils.damp(e.leftLeg.rotation.x, stride, 14, dt);
        e.rightLeg.rotation.x = THREE.MathUtils.damp(e.rightLeg.rotation.x, -stride, 14, dt);
        targetLeftArmX = -stride * 0.65;
        targetRightArmX = stride * 0.5 - 0.14;
        targetBodyY += Math.abs(Math.sin(elapsedTotal * strideFreq + e.phase)) * 0.08 * moveSpeedRatio;
        e.body.rotation.z = THREE.MathUtils.damp(
          e.body.rotation.z,
          Math.sin(elapsedTotal * strideFreq + e.phase) * 0.05 * moveSpeedRatio,
          10,
          dt,
        );
      } else {
        e.leftLeg.rotation.x = THREE.MathUtils.damp(e.leftLeg.rotation.x, 0, 10, dt);
        e.rightLeg.rotation.x = THREE.MathUtils.damp(e.rightLeg.rotation.x, 0, 10, dt);
        e.body.rotation.z = THREE.MathUtils.damp(e.body.rotation.z, 0, 8, dt);
      }

      e.weaponArm.rotation.x = THREE.MathUtils.damp(e.weaponArm.rotation.x, targetRightArmX, 11, dt);
      if (e.leftArm) {
        e.leftArm.rotation.x = THREE.MathUtils.damp(e.leftArm.rotation.x, targetLeftArmX, 10, dt);
      }
      e.body.rotation.x = THREE.MathUtils.damp(e.body.rotation.x, targetBodyTiltX, 11, dt);
      e.body.position.y = THREE.MathUtils.damp(e.body.position.y, targetBodyY, 12, dt);

      e.root.position.y = activeGroundHeightAt(e.root.position.x, e.root.position.z);
    }
  }

  function updateProjectiles(dt: number) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.life -= dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.y += dt * 7;

      let remove = p.life <= 0;
      if (!remove) {
        if (p.fromPlayerTeam) {
          for (const e of enemies) {
            if (!e.alive || e.dying) continue;
            const d = Math.hypot(
              p.mesh.position.x - e.root.position.x,
              p.mesh.position.z - e.root.position.z,
            );
            if (d < e.radius + 0.6) {
              damageEnemy(e, p.damage, 'shadow', 1.8, p.mesh.position.x, p.mesh.position.z);
              remove = true;
              break;
            }
          }
        } else {
          const d = Math.hypot(
            p.mesh.position.x - hero.root.position.x,
            p.mesh.position.z - hero.root.position.z,
          );
          if (d < 0.85) {
            damageHero(p.damage);
            remove = true;
          }
        }
      }

      if (remove) {
        projectileGroup.remove(p.mesh);
        projectiles.splice(i, 1);
      }
    }
  }

  function stepSimulation(dt: number) {
    elapsedTotal += dt;
    if (dt > 0.001) {
      fpsSmooth = THREE.MathUtils.lerp(fpsSmooth, Math.min(120, 1 / dt), 0.1);
    }

    cdAttack = Math.max(0, cdAttack - dt);
    cdHeavy = Math.max(0, cdHeavy - dt);
    cdSkill = Math.max(0, cdSkill - dt);
    cdDodge = Math.max(0, cdDodge - dt);
    invulnTimer = Math.max(0, invulnTimer - dt);
    portalTransitionLock = Math.max(0, portalTransitionLock - dt);
    levelUpBannerTimer = Math.max(0, levelUpBannerTimer - dt);
    if (storeFeedbackTimer > 0) {
      storeFeedbackTimer -= dt;
      if (storeFeedbackTimer <= 0) storeFeedback = null;
    }
    if (bossLootTimer > 0) {
      bossLootTimer -= dt;
      if (bossLootTimer <= 0) bossLootBanner = null;
    }
    if (portalBannerTimer > 0 && portalBannerTimer < 500) {
      portalBannerTimer -= dt;
      if (portalBannerTimer <= 0) portalBanner = null;
    }

    mana = Math.min(getEffectiveMaxMp(), mana + dt * 7.5 * getManaRegenMult());

    if (keys.has('KeyQ')) targetCamYaw += dt * 1.45;
    if (keys.has('KeyE')) targetCamYaw -= dt * 1.45;

    let inX = joystick.x;
    let inZ = joystick.y;
    if (keys.has('KeyW') || keys.has('ArrowUp')) inZ -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) inZ += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) inX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) inX += 1;

    const inputMag = gamePhase === 'playing' ? Math.min(1, Math.hypot(inX, inZ)) : 0;
    const isMoving = inputMag > 0.08;
    const walkMod = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (isMoving) manualPreviewState = null;

    let moveSpeedRatio = 0;
    if (gamePhase === 'playing') {
      if (dodgeRemaining > 0) {
        dodgeRemaining = Math.max(0, dodgeRemaining - dt);
        const clamped = activeClampToWalkable(
          hero.root.position.x + dodgeDirX * 13.0 * dt,
          hero.root.position.z + dodgeDirZ * 13.0 * dt,
          0.6,
        );
        hero.root.position.x = clamped.x;
        hero.root.position.z = clamped.z;
      } else if (isMoving) {
        const normX = inX / Math.max(1, Math.hypot(inX, inZ));
        const normZ = inZ / Math.max(1, Math.hypot(inX, inZ));
        const sinC = Math.sin(currentCamYaw);
        const cosC = Math.cos(currentCamYaw);
        const worldMoveX = normX * cosC + normZ * sinC;
        const worldMoveZ = -normX * sinC + normZ * cosC;

        const isRun = !walkMod && inputMag > 0.48;
        const moveSpeed = (isRun ? 8.6 : 4.2) * getMoveSpeedMult() * Math.max(0.45, inputMag);
        moveSpeedRatio = isRun ? 1.0 : 0.4;

        const currAnim = hero.getAnimState();
        const lockedAction =
          currAnim === 'attack' ||
          currAnim === 'heavy' ||
          currAnim === 'skill' ||
          currAnim === 'hit';

        const actualSpeed = lockedAction ? moveSpeed * 0.34 : moveSpeed;
        const clamped = activeClampToWalkable(
          hero.root.position.x + worldMoveX * actualSpeed * dt,
          hero.root.position.z + worldMoveZ * actualSpeed * dt,
          0.58,
        );
        hero.root.position.x = clamped.x;
        hero.root.position.z = clamped.z;

        const desiredYaw = Math.atan2(worldMoveX, worldMoveZ);
        let diff = desiredYaw - heroYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        heroYaw += diff * Math.min(1, dt * 11.5);

        if (!lockedAction && currAnim !== 'dodge') {
          hero.setAnimState(isRun ? 'run' : 'walk');
        }
      } else {
        const currAnim = hero.getAnimState();
        if (!manualPreviewState && (currAnim === 'walk' || currAnim === 'run')) {
          hero.setAnimState('idle');
        }
      }
    }

    if (gamePhase === 'lobby') {
      lobbyIdleTime += dt;
      if (!isDragging) {
        targetCamYaw = lobbyYawBase + Math.sin(lobbyIdleTime * 0.35) * 0.14;
      }
      const pedY = activeGroundHeightAt(0, 0);
      hero.root.position.y = pedY + LOBBY_PEDESTAL_HEIGHT;
      lobbyRuneRingOuter.rotation.z = elapsedTotal * 0.38;
      lobbyRuneRingInner.rotation.z = -elapsedTotal * 0.6;
      pedTrimMat.emissiveIntensity = 0.58 + Math.sin(elapsedTotal * 2.4) * 0.22;
      lobbySpot.intensity = 12.5 + Math.sin(elapsedTotal * 2.1) * 2.5;
      positionLobbyShadows();
      shadowArmy.units.forEach((u, idx) => {
        if (!u.owned) return;
        const targetScale = shadowArmy.isSummoned() ? 1 : 0;
        u.currentScale = THREE.MathUtils.damp(u.currentScale, targetScale, 8, dt);
        u.root.visible = u.currentScale > 0.02;
        u.root.scale.setScalar(Math.max(0.01, u.currentScale));
        u.body.position.y = Math.sin(elapsedTotal * 2.3 + idx * 0.9) * 0.05;
        if (u.halo) u.halo.rotation.z = elapsedTotal * 1.4;
      });
    } else {
      const targetGroundY = activeGroundHeightAt(hero.root.position.x, hero.root.position.z);
      hero.root.position.y = THREE.MathUtils.damp(hero.root.position.y, targetGroundY, 18, dt);
    }
    hero.root.rotation.y = heroYaw;

    const turnRate = (heroYaw - prevHeroYaw) / Math.max(0.008, dt);
    prevHeroYaw = heroYaw;

    heroAuraLight.position.set(
      hero.root.position.x + Math.sin(heroYaw + 0.5) * 0.85,
      hero.root.position.y + 1.45,
      hero.root.position.z + Math.cos(heroYaw + 0.5) * 0.85,
    );

    const animRes = hero.updateAnimation(dt, elapsedTotal, moveSpeedRatio, turnRate);
    if (animRes.actionFinished) manualPreviewState = null;

    if (gamePhase !== 'lobby') {
      updateEnemies(dt);
      updateProjectiles(dt);

      shadowArmy.update(
        dt,
        elapsedTotal,
        hero.root.position.x,
        hero.root.position.z,
        heroYaw,
        enemyTargetsScratch,
        (enemyId, damage, fromX, fromY, fromZ, isRanged) => {
          const target = enemies.find((e) => e.id === enemyId && e.alive && !e.dying);
          if (!target) return;
          if (isRanged) {
            spawnProjectile(
              fromX,
              fromY,
              fromZ,
              target.root.position.x,
              target.root.position.y + 1.15,
              target.root.position.z,
              15.5,
              (damage + level * 1.5) * getShadowDmgMult(),
              true,
            );
          } else {
            damageEnemy(target, (damage + level * 1.5) * getShadowDmgMult(), 'shadow', 2.0, fromX, fromZ);
          }
        },
        activeGroundHeightAt,
        activeClampToWalkable,
      );
    }

    const portalDist =
      gameMode === 'openworld'
        ? Math.hypot(
            hero.root.position.x - openWorld.returnPortalPosition.x,
            hero.root.position.z - openWorld.returnPortalPosition.z,
          )
        : Math.hypot(
            hero.root.position.x - castle.portalPosition.x,
            hero.root.position.z - castle.portalPosition.z,
          );
    const nearPortal =
      gameMode === 'dungeon' && portalUnlocked && portalDist < 6.5 && worldId < 3;
    if (
      gameMode === 'dungeon' &&
      portalUnlocked &&
      worldId < 3 &&
      portalTransitionLock <= 0 &&
      gamePhase === 'playing' &&
      portalDist < 3.0
    ) {
      enterPortal();
    }

    if (gameMode === 'openworld') {
      openWorld.updateVisuals(elapsedTotal);
      vfx.update(dt, elapsedTotal, []);
    } else {
      for (let i = 0; i < castle.braziers.length; i++) {
        const b = castle.braziers[i];
        const f = 0.86 + Math.sin(elapsedTotal * 11.5 + b.phase) * 0.14 + Math.cos(elapsedTotal * 19 + b.phase) * 0.08;
        b.flameOuter.scale.set(0.92 + f * 0.12, f, 0.92 + f * 0.12);
        b.flameInner.scale.set(0.9 + f * 0.1, f * 0.95, 0.9 + f * 0.1);
        if (b.light && b.light.visible) b.light.intensity = 10.5 + f * 4.2;
      }
      for (const bn of castle.banners) {
        bn.mesh.rotation.x = bn.baseRotX + Math.sin(elapsedTotal * 2.1 + bn.phase) * 0.085;
      }
      castle.centerRune.rotation.z = elapsedTotal * 0.16;
      castle.setPortalUnlocked(portalUnlocked, elapsedTotal);
      vfx.update(dt, elapsedTotal, castle.getBrazierWorldPositions());
    }
    updateCamera(dt);

    for (let i = damageNums.length - 1; i >= 0; i--) {
      damageNums[i].age += dt;
      damageNums[i].y += dt * 1.65;
      if (damageNums[i].age >= damageNums[i].maxAge) {
        damageNums.splice(i, 1);
      }
    }

    snapshotTimer += dt;
    if (snapshotTimer >= 0.065) {
      snapshotTimer = 0;

      const enemyMarkers: EnemyHudMarker[] = [];
      let bossHud: BossHudState | null = null;
      let enemiesAliveCount = 0;

      const playerPowerNow = Math.round(
        getEffectiveAttack() * 4.2 +
          getEffectiveMaxHp() * 0.45 +
          ownedTotal * 18 +
          getDmgReductionPct() * 2.5,
      );

      for (const e of enemies) {
        if (!e.alive || e.dying) continue;
        enemiesAliveCount += 1;
        if (e.kind === 'boss') {
          const bossPowerNow = Math.round(e.damage * 6.5 + e.maxHp * 0.52);
          const threat: BossThreatLevel =
            bossPowerNow > playerPowerNow * 1.15
              ? 'strong'
              : bossPowerNow < playerPowerNow * 0.85
              ? 'weak'
              : 'equal';

          bossHud = {
            name: e.name,
            title: e.title ?? 'Guardian',
            hp: e.hp,
            maxHp: e.maxHp,
            threat,
            bossPower: bossPowerNow,
            playerPower: playerPowerNow,
          };

          // Also project floating BOSS nameplate & HP bar directly ABOVE the boss's head!
          const bossPos = projectToScreenPercent(
            e.root.position.x,
            e.root.position.y + 3.85 * Math.max(1, e.root.scale.y),
            e.root.position.z,
          );
          if (bossPos.visible && bossPos.x > -10 && bossPos.x < 110 && bossPos.y > -10 && bossPos.y < 110) {
            enemyMarkers.push({
              id: e.id,
              screenX: Math.max(10, Math.min(90, bossPos.x)),
              screenY: Math.max(10, Math.min(90, bossPos.y)),
              hp: e.hp,
              maxHp: e.maxHp,
              isBoss: true,
              name: e.name,
              title: e.title ?? 'Guardian',
              threat,
              bossPower: bossPowerNow,
              playerPower: playerPowerNow,
            });
          }
        } else {
          const pos = projectToScreenPercent(
            e.root.position.x,
            e.root.position.y + (e.kind === 'brute' ? 2.45 : 2.1),
            e.root.position.z,
          );
          if (pos.visible && pos.x > -5 && pos.x < 105 && pos.y > -5 && pos.y < 105) {
            enemyMarkers.push({
              id: e.id,
              screenX: pos.x,
              screenY: pos.y,
              hp: e.hp,
              maxHp: e.maxHp,
              isBoss: false,
              name: e.name,
            });
          }
        }
      }

      const projectedDmgNums: DamageNumberMarker[] = [];
      for (const dn of damageNums) {
        const pos = projectToScreenPercent(dn.x, dn.y, dn.z);
        if (!pos.visible) continue;
        projectedDmgNums.push({
          id: dn.id,
          screenX: pos.x,
          screenY: pos.y,
          text: dn.text,
          color: dn.color,
          alpha: Math.max(0, 1 - dn.age / dn.maxAge),
        });
      }

      const minimapBlips: MinimapBlip[] = [];
      if (gameMode === 'openworld') {
        for (const e of enemies) {
          if (!e.alive || e.dying) continue;
          minimapBlips.push({
            id: e.id,
            x: Math.round(e.root.position.x * 10) / 10,
            z: Math.round(e.root.position.z * 10) / 10,
            kind: e.kind,
          });
        }
      }

      const yawDeg = (((THREE.MathUtils.radToDeg(targetCamYaw) % 360) + 540) % 360) - 180;
      onSnapshot({
        animState: hero.getAnimState(),
        shadowsSummoned: shadowArmy.isSummoned(),
        shadowCount: shadowArmy.isSummoned() ? ownedTotal : 0,
        ownedShadowTotal: ownedTotal,
        maxShadows: shadowArmy.units.length,
        ownedShadows: { ...ownedShadows },
        ownedPower: { ...ownedPower },
        ownedGems: { ...ownedGems },
        ownedStones: { ...ownedStones },
        ownedArmors: [...ownedArmors],
        equippedArmor,
        tokens,
        crystals,
        quality,
        cameraPreset,
        cameraDistance: Math.round(targetCamDist * 10) / 10,
        cameraYawDeg: Math.round(yawDeg),
        playerHp: Math.round(hp),
        playerMaxHp: getEffectiveMaxHp(),
        playerMp: Math.round(mana),
        playerMaxMp: getEffectiveMaxMp(),
        playerXp: Math.round(xp),
        playerMaxXp: maxXp,
        playerLevel: level,
        playerRank: RANK_BY_LEVEL(level),
        playerAttack: getEffectiveAttack(),
        shadowDmgBonusPct: Math.round((getShadowDmgMult() - 1) * 100),
        dmgReductionPct: getDmgReductionPct(),
        lifestealPct: getLifestealPct(),
        isMoving,
        heroX: Math.round(hero.root.position.x * 10) / 10,
        heroY: Math.round(hero.root.position.y * 10) / 10,
        heroZ: Math.round(hero.root.position.z * 10) / 10,
        zoneLabel: activeZoneLabel(hero.root.position.x, hero.root.position.z),
        fpsEstimate: Math.round(fpsSmooth),
        webglError: null,
        gamePhase,
        gameMode,
        selectedLobbyMode,
        hunterId,
        hunterName,
        worldId,
        unlockedWorld,
        clearedWorlds: [...clearedWorlds],
        selectedLobbyWorld,
        worldName:
          gameMode === 'openworld'
            ? 'Open World · Ashen Valley'
            : WORLD_THEMES[worldId].name,
        worldScale: gameMode === 'openworld' ? 1 : castle.getArenaScale(),
        enemiesRemaining: enemiesAliveCount,
        enemiesTotal: gameMode === 'openworld' ? OPEN_WORLD_TARGET_MOBS : enemies.length,
        totalKills,
        openWorldKills,
        openWorldRadius: openWorld.radiusLimit,
        minimapBlips,
        portalUnlocked,
        nearPortal,
        portalDistance: Math.round(portalDist),
        portalBanner,
        worldClearReward,
        bossLootBanner,
        storeFeedback,
        boss: bossHud,
        cooldowns: {
          attack: cdAttack / COOLDOWN_ATTACK,
          heavy: cdHeavy / COOLDOWN_HEAVY,
          skill: cdSkill / COOLDOWN_SKILL,
          dodge: cdDodge / COOLDOWN_DODGE,
        },
        enemyMarkers,
        damageNumbers: projectedDmgNums,
        levelUpBanner: levelUpBannerTimer > 0,
      });
    }
  }

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 90);
    }
  }

  function tick() {
    if (disposed) return;
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    stepSimulation(dt);
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  updateCamera(1);
  tick();

  return {
    triggerAnim,
    toggleShadows,
    buyShadow,
    buyPowerItem,
    buyGem,
    buyArmor,
    equipArmor,
    buyRealmStone,
    sellItem,
    setQuality: applyQuality,
    setCameraPreset,
    setCameraDistance,
    setCameraYawDeg,
    resetCamera,
    setJoystickInput: (vec: Vector2Input) => {
      joystick.x = vec.x;
      joystick.y = vec.y;
    },
    enterPortal,
    enterLobby,
    selectLobbyWorld,
    selectLobbyMode,
    startOpenWorld,
    setHunterName,
    startGameFromLobby,
    retryCurrentWorld,
    restartCampaign,
    jumpToWorld,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvasEl.removeEventListener('wheel', onWheel);
      canvasEl.removeEventListener('touchmove', onTouchMove);
      canvasEl.removeEventListener('touchend', onTouchEnd);
      canvasEl.removeEventListener('webglcontextlost', onContextLost);

      clearEnemiesAndProjectiles();
      textures.disposeAll();
      envTex.dispose();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material?.dispose();
        }
      });

      renderer.dispose();
      if (canvasEl.parentNode === mountEl) {
        mountEl.removeChild(canvasEl);
      }
    },
  };
}
