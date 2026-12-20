export type GraphicsQuality = 'low' | 'medium' | 'high';

export type HeroAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'turn'
  | 'attack'
  | 'heavy'
  | 'skill'
  | 'dodge'
  | 'hit'
  | 'victory';

export type ShadowClass =
  | 'infantry'
  | 'knight'
  | 'assassin'
  | 'archer'
  | 'mage';

export type CameraPreset = 'isometric' | 'combat' | 'hero' | 'overview';

export type WorldId = 1 | 2 | 3;

export type GameMode = 'dungeon' | 'openworld';

export type EnemyKind = 'raider' | 'brute' | 'caster' | 'boss';

export type GamePhase = 'lobby' | 'playing' | 'dead' | 'victory';

export interface MinimapBlip {
  id: number;
  x: number;
  z: number;
  kind: EnemyKind;
}

export interface SharedHunterProfile {
  id: string;
  name: string;
  level: number;
  rank: string;
  xp: number;
  maxXp: number;
  atk: number;
  maxHp: number;
  maxMp: number;
  kills: number;
  shadows: number;
  cleared: number;
  unlockedWorld: WorldId;
}

export interface ShadowStoreItem {
  shadowClass: ShadowClass;
  name: string;
  role: string;
  cost: number;
  costStep: number;
  currency: StoreCurrency;
  minLevel: number;
  damage: number;
  maxOwned: number;
  attackType: 'Melee' | 'Ranged';
}

export function getShadowCost(item: ShadowStoreItem, ownedCount: number): number {
  return item.cost + ownedCount * item.costStep;
}

export const SHADOW_STORE_CATALOG: ShadowStoreItem[] = [
  {
    shadowClass: 'infantry',
    name: 'Shadow Infantry',
    role: 'Frontline blade & shield guard',
    cost: 120,
    costStep: 260,
    currency: 'tokens',
    minLevel: 1,
    damage: 8,
    maxOwned: 4,
    attackType: 'Melee',
  },
  {
    shadowClass: 'archer',
    name: 'Shadow Archer',
    role: 'Long-range violet bow hunter',
    cost: 140,
    costStep: 120,
    currency: 'crystals',
    minLevel: 3,
    damage: 11,
    maxOwned: 2,
    attackType: 'Ranged',
  },
  {
    shadowClass: 'assassin',
    name: 'Shadow Assassin',
    role: 'Fast twin-dagger striker',
    cost: 220,
    costStep: 180,
    currency: 'crystals',
    minLevel: 4,
    damage: 14,
    maxOwned: 2,
    attackType: 'Melee',
  },
  {
    shadowClass: 'mage',
    name: 'Shadow Mage',
    role: 'High-damage arcane caster',
    cost: 320,
    costStep: 240,
    currency: 'crystals',
    minLevel: 5,
    damage: 16,
    maxOwned: 2,
    attackType: 'Ranged',
  },
  {
    shadowClass: 'knight',
    name: 'Shadow Knight',
    role: 'Heavy armored vanguard',
    cost: 480,
    costStep: 360,
    currency: 'crystals',
    minLevel: 7,
    damage: 18,
    maxOwned: 2,
    attackType: 'Melee',
  },
];

export type StoreCategory = 'shadows' | 'power' | 'gems' | 'armor' | 'stones' | 'sell';
export type StoreCurrency = 'tokens' | 'crystals';

export type PowerItemId =
  | 'blade_forge'
  | 'monarch_armor'
  | 'arcane_core'
  | 'stride_boots'
  | 'vitality_elixir'
  | 'mana_flask';

export type GemId =
  | 'crimson_ruby'
  | 'sapphire_core'
  | 'amethyst_sovereign'
  | 'obsidian_guardian'
  | 'topaz_gale'
  | 'diamond_apex'
  | 'emerald_vitality'
  | 'solar_amber'
  | 'lunar_opal'
  | 'bloodstone_fang'
  | 'astral_prism'
  | 'void_onyx';

export type ArmorId =
  | 'hunter_coat'
  | 'iron_vanguard'
  | 'shadow_stalker'
  | 'abyssal_knight'
  | 'crimson_warlord'
  | 'monarch_sovereign';

export interface ArmorStoreItem {
  id: ArmorId;
  name: string;
  tier: string;
  description: string;
  cost: number;
  currency: StoreCurrency;
  bonusAtk: number;
  bonusHp: number;
  bonusMp: number;
  bonusDmgRedPct: number;
  primaryHex: number;
  steelHex: number;
  trimHex: number;
  clothHex: number;
  glowHex: number;
  accentCss: string;
}

export interface BossLootDrop {
  bossName: string;
  tokens: number;
  crystals: number;
  bonusItemName?: string;
}

export type RealmStoneId =
  | 'buy_crystals'
  | 'sell_crystals'
  | 'essence_stone'
  | 'rift_stone'
  | 'sovereign_stone'
  | 'void_gate_heart'
  | 'awakening_elixir';

export interface PowerStoreItem {
  id: PowerItemId;
  name: string;
  effect: string;
  cost: number;
  currency: StoreCurrency;
  maxLevel: number;
  isConsumable?: boolean;
}

export interface GemStoreItem {
  id: GemId;
  name: string;
  tier: string;
  effect: string;
  colorHex: string;
  cost: number;
  currency: StoreCurrency;
  maxLevel: number;
}

export interface RealmStoneStoreItem {
  id: RealmStoneId;
  name: string;
  rankLabel: string;
  effect: string;
  colorHex: string;
  cost: number;
  currency: StoreCurrency;
  maxOwned: number;
  isExchange?: boolean;
  isConsumable?: boolean;
}

export const POWER_STORE_CATALOG: PowerStoreItem[] = [
  {
    id: 'blade_forge',
    name: 'Void Blade Forge',
    effect: '+10 ATK permanent per level',
    cost: 30,
    currency: 'tokens',
    maxLevel: 10,
  },
  {
    id: 'monarch_armor',
    name: 'Monarch Armor Plate',
    effect: '+40 Max HP & heal per level',
    cost: 28,
    currency: 'tokens',
    maxLevel: 10,
  },
  {
    id: 'arcane_core',
    name: 'Arcane Core Coil',
    effect: '+25 Max MP & +15% Mana Regen',
    cost: 25,
    currency: 'tokens',
    maxLevel: 10,
  },
  {
    id: 'stride_boots',
    name: 'Shadow Stride Boots',
    effect: '+8% Move Speed permanent',
    cost: 35,
    currency: 'tokens',
    maxLevel: 5,
  },
  {
    id: 'vitality_elixir',
    name: 'Crimson Vitality Elixir',
    effect: 'Instantly restore 100% HP',
    cost: 15,
    currency: 'tokens',
    maxLevel: 99,
    isConsumable: true,
  },
  {
    id: 'mana_flask',
    name: 'Aether Mana Flask',
    effect: 'Instantly restore 100% MP',
    cost: 12,
    currency: 'tokens',
    maxLevel: 99,
    isConsumable: true,
  },
];

export const GEM_STORE_CATALOG: GemStoreItem[] = [
  {
    id: 'crimson_ruby',
    name: 'Crimson Ruby',
    tier: 'Blood Gem',
    effect: '+6 ATK · +3% Lifesteal on hit',
    colorHex: '#f43f5e',
    cost: 18,
    currency: 'crystals',
    maxLevel: 5,
  },
  {
    id: 'sapphire_core',
    name: 'Sapphire Core',
    tier: 'Frost Gem',
    effect: '+20 Max MP · -8% Skill CD',
    colorHex: '#38bdf8',
    cost: 18,
    currency: 'crystals',
    maxLevel: 5,
  },
  {
    id: 'amethyst_sovereign',
    name: 'Amethyst Sovereign',
    tier: 'Shadow Gem',
    effect: '+18% Shadow Army Damage',
    colorHex: '#c084fc',
    cost: 22,
    currency: 'crystals',
    maxLevel: 5,
  },
  {
    id: 'obsidian_guardian',
    name: 'Obsidian Guardian',
    tier: 'Aegis Gem',
    effect: '+35 Max HP · -6% Damage Taken',
    colorHex: '#94a3b8',
    cost: 20,
    currency: 'crystals',
    maxLevel: 5,
  },
  {
    id: 'topaz_gale',
    name: 'Topaz Gale',
    tier: 'Tempest Gem',
    effect: '+10% Heavy & Skill Power',
    colorHex: '#facc15',
    cost: 20,
    currency: 'crystals',
    maxLevel: 5,
  },
  {
    id: 'diamond_apex',
    name: 'Diamond Apex',
    tier: 'Mythic Gem',
    effect: '+8 ATK · +25 HP · +12% XP Gain',
    colorHex: '#e0f2fe',
    cost: 35,
    currency: 'crystals',
    maxLevel: 5,
  },
  {
    id: 'emerald_vitality',
    name: 'Emerald Vitality',
    tier: 'Life Gem',
    effect: '+45 Max HP · +2% Lifesteal on hit',
    colorHex: '#34d399',
    cost: 24,
    currency: 'crystals',
    maxLevel: 5,
  },
  {
    id: 'solar_amber',
    name: 'Solar Amber',
    tier: 'Radiant Gem',
    effect: '+9 ATK · +8% Heavy & Skill Power',
    colorHex: '#fb923c',
    cost: 26,
    currency: 'crystals',
    maxLevel: 5,
  },
  {
    id: 'lunar_opal',
    name: 'Lunar Opal',
    tier: 'Spirit Gem',
    effect: '+30 Max MP · +10% Token & Crystal Drops',
    colorHex: '#a5b4fc',
    cost: 28,
    currency: 'crystals',
    maxLevel: 5,
  },
  {
    id: 'bloodstone_fang',
    name: 'Bloodstone Fang',
    tier: 'Hunter Gem',
    effect: '+11 ATK · +4% Lifesteal on hit',
    colorHex: '#be123c',
    cost: 34,
    currency: 'crystals',
    maxLevel: 5,
  },
  {
    id: 'astral_prism',
    name: 'Astral Prism',
    tier: 'Celestial Gem',
    effect: '+15% Shadow Army DMG · +10% XP Gain',
    colorHex: '#22d3ee',
    cost: 38,
    currency: 'crystals',
    maxLevel: 5,
  },
  {
    id: 'void_onyx',
    name: 'Void Onyx',
    tier: 'Monarch Gem',
    effect: '+10 ATK · +40 HP · -5% DMG Taken',
    colorHex: '#818cf8',
    cost: 44,
    currency: 'crystals',
    maxLevel: 5,
  },
];

export const ARMOR_STORE_CATALOG: ArmorStoreItem[] = [
  {
    id: 'hunter_coat',
    name: 'Hunter Coat',
    tier: 'Standard',
    description: 'Balanced dark trench armor issued to awakened hunters',
    cost: 0,
    currency: 'tokens',
    bonusAtk: 0,
    bonusHp: 0,
    bonusMp: 0,
    bonusDmgRedPct: 0,
    primaryHex: 0x1d2336,
    steelHex: 0x7a88a8,
    trimHex: 0xd8b366,
    clothHex: 0x181326,
    glowHex: 0x9333ea,
    accentCss: '#a855f7',
  },
  {
    id: 'iron_vanguard',
    name: 'Iron Vanguard Plate',
    tier: 'C-Rank',
    description: 'Forged steel chestplate with reinforced pauldrons',
    cost: 110,
    currency: 'tokens',
    bonusAtk: 8,
    bonusHp: 60,
    bonusMp: 0,
    bonusDmgRedPct: 6,
    primaryHex: 0x3b4252,
    steelHex: 0xb8c4d8,
    trimHex: 0xc29b61,
    clothHex: 0x1f2937,
    glowHex: 0x38bdf8,
    accentCss: '#38bdf8',
  },
  {
    id: 'shadow_stalker',
    name: 'Shadow Stalker Mail',
    tier: 'B-Rank',
    description: 'Lightweight obsidian-weave coat tuned for lethal strikes',
    cost: 220,
    currency: 'tokens',
    bonusAtk: 18,
    bonusHp: 90,
    bonusMp: 25,
    bonusDmgRedPct: 9,
    primaryHex: 0x141326,
    steelHex: 0x6d5fa8,
    trimHex: 0xa78bfa,
    clothHex: 0x110b24,
    glowHex: 0xc084fc,
    accentCss: '#c084fc',
  },
  {
    id: 'abyssal_knight',
    name: 'Abyssal Knight Armor',
    tier: 'A-Rank',
    description: 'Frost-tempered cobalt plate granting high guard & mana',
    cost: 120,
    currency: 'crystals',
    bonusAtk: 24,
    bonusHp: 160,
    bonusMp: 45,
    bonusDmgRedPct: 14,
    primaryHex: 0x102840,
    steelHex: 0x7dd3fc,
    trimHex: 0xe0f2fe,
    clothHex: 0x0b1a2d,
    glowHex: 0x06b6d4,
    accentCss: '#22d3ee',
  },
  {
    id: 'crimson_warlord',
    name: 'Crimson Warlord Aegis',
    tier: 'S-Rank',
    description: 'Blood-forged war armor radiating blazing combat might',
    cost: 210,
    currency: 'crystals',
    bonusAtk: 38,
    bonusHp: 220,
    bonusMp: 50,
    bonusDmgRedPct: 18,
    primaryHex: 0x3b1019,
    steelHex: 0xd4a373,
    trimHex: 0xfbbf24,
    clothHex: 0x450a18,
    glowHex: 0xf43f5e,
    accentCss: '#f43f5e',
  },
  {
    id: 'monarch_sovereign',
    name: 'Monarch Sovereign Plate',
    tier: 'Mythic',
    description: 'Royal gold & void-steel regalia of the Shadow Monarch',
    cost: 340,
    currency: 'crystals',
    bonusAtk: 56,
    bonusHp: 320,
    bonusMp: 90,
    bonusDmgRedPct: 24,
    primaryHex: 0x11101d,
    steelHex: 0xfde68a,
    trimHex: 0xf59e0b,
    clothHex: 0x220f38,
    glowHex: 0xfbbf24,
    accentCss: '#fbbf24',
  },
];

export const REALM_STONE_CATALOG: RealmStoneStoreItem[] = [
  {
    id: 'buy_crystals',
    name: 'Refine Mana Crystals',
    rankLabel: 'Exchange',
    effect: 'Swap 25 Tokens → +12 Crystals',
    colorHex: '#38bdf8',
    cost: 25,
    currency: 'tokens',
    maxOwned: 999,
    isExchange: true,
  },
  {
    id: 'sell_crystals',
    name: 'Cash Out Crystals',
    rankLabel: 'Exchange',
    effect: 'Swap 10 Crystals → +22 Tokens',
    colorHex: '#fbbf24',
    cost: 10,
    currency: 'crystals',
    maxOwned: 999,
    isExchange: true,
  },
  {
    id: 'essence_stone',
    name: 'Essence Stone',
    rankLabel: 'B-Rank Stone',
    effect: '+6% All Combat Damage permanent',
    colorHex: '#a855f7',
    cost: 24,
    currency: 'crystals',
    maxOwned: 10,
  },
  {
    id: 'rift_stone',
    name: 'Rift Mana Stone',
    rankLabel: 'A-Rank Stone',
    effect: '+14% Token & Crystal Drops',
    colorHex: '#22d3ee',
    cost: 32,
    currency: 'crystals',
    maxOwned: 6,
  },
  {
    id: 'sovereign_stone',
    name: 'Sovereign Stone',
    rankLabel: 'S-Rank Stone',
    effect: '+18 ATK · +60 HP · +20% Shadow DMG',
    colorHex: '#f59e0b',
    cost: 55,
    currency: 'crystals',
    maxOwned: 5,
  },
  {
    id: 'void_gate_heart',
    name: 'Void Gate Heart',
    rankLabel: 'Mythic Core',
    effect: '+30 ATK · +100 HP · +30 MP · +25% Army',
    colorHex: '#ec4899',
    cost: 90,
    currency: 'crystals',
    maxOwned: 3,
  },
  {
    id: 'awakening_elixir',
    name: 'Awakening Crystal',
    rankLabel: 'Instant XP',
    effect: 'Grant +180 XP immediately (Level Up!)',
    colorHex: '#34d399',
    cost: 20,
    currency: 'crystals',
    maxOwned: 99,
    isConsumable: true,
  },
];

export type OwnedShadowCounts = Record<ShadowClass, number>;
export type OwnedPowerLevels = Record<PowerItemId, number>;
export type OwnedGemLevels = Record<GemId, number>;
export type OwnedStoneCounts = Record<RealmStoneId, number>;

export interface WorldClearReward {
  worldId: WorldId;
  xpEarned: number;
  tokensEarned: number;
  crystalsEarned: number;
  levelsGained: number;
}

export type BossThreatLevel = 'strong' | 'equal' | 'weak';

export interface EnemyHudMarker {
  id: number;
  screenX: number;
  screenY: number;
  hp: number;
  maxHp: number;
  isBoss: boolean;
  name: string;
  title?: string;
  threat?: BossThreatLevel;
  bossPower?: number;
  playerPower?: number;
}

export interface DamageNumberMarker {
  id: number;
  screenX: number;
  screenY: number;
  text: string;
  color: 'normal' | 'heavy' | 'skill' | 'shadow' | 'player' | 'heal' | 'token' | 'crystal';
  alpha: number;
}

export interface BossHudState {
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  threat: BossThreatLevel;
  bossPower: number;
  playerPower: number;
}

export interface CooldownState {
  attack: number;
  heavy: number;
  skill: number;
  dodge: number;
}

export interface EngineSnapshot {
  animState: HeroAnimState;
  shadowsSummoned: boolean;
  shadowCount: number;
  ownedShadowTotal: number;
  maxShadows: number;
  ownedShadows: OwnedShadowCounts;
  ownedPower: OwnedPowerLevels;
  ownedGems: OwnedGemLevels;
  ownedStones: OwnedStoneCounts;
  ownedArmors: ArmorId[];
  equippedArmor: ArmorId;
  tokens: number;
  crystals: number;
  quality: GraphicsQuality;
  cameraPreset: CameraPreset;
  cameraDistance: number;
  cameraYawDeg: number;
  playerHp: number;
  playerMaxHp: number;
  playerMp: number;
  playerMaxMp: number;
  playerXp: number;
  playerMaxXp: number;
  playerLevel: number;
  playerRank: string;
  playerAttack: number;
  shadowDmgBonusPct: number;
  dmgReductionPct: number;
  lifestealPct: number;
  isMoving: boolean;
  heroX: number;
  heroY: number;
  heroZ: number;
  zoneLabel: string;
  fpsEstimate: number;
  webglError: string | null;

  // Combat, Enemies, Worlds, Rewards & Portal
  gamePhase: GamePhase;
  gameMode: GameMode;
  selectedLobbyMode: GameMode;
  hunterId: string;
  hunterName: string;
  worldId: WorldId;
  unlockedWorld: WorldId;
  clearedWorlds: WorldId[];
  selectedLobbyWorld: WorldId;
  worldName: string;
  worldScale: number;
  enemiesRemaining: number;
  enemiesTotal: number;
  totalKills: number;
  openWorldKills: number;
  openWorldRadius: number;
  minimapBlips: MinimapBlip[];
  portalUnlocked: boolean;
  nearPortal: boolean;
  portalDistance: number;
  portalBanner: string | null;
  worldClearReward: WorldClearReward | null;
  bossLootBanner: BossLootDrop | null;
  storeFeedback: string | null;
  boss: BossHudState | null;
  cooldowns: CooldownState;
  enemyMarkers: EnemyHudMarker[];
  damageNumbers: DamageNumberMarker[];
  levelUpBanner: boolean;
}

export interface Vector2Input {
  x: number;
  y: number;
}

export interface AssetRegistry {
  source: 'procedural' | 'gltf';
  getHeroAssetId(): string;
  getShadowAssetId(shadowClass: ShadowClass): string;
}

export const DEFAULT_ASSET_REGISTRY: AssetRegistry = {
  source: 'procedural',
  getHeroAssetId: () => 'hero_shadow_hunter_v1',
  getShadowAssetId: (shadowClass: ShadowClass) => `shadow_${shadowClass}_v1`,
};
