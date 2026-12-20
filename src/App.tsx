/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createDarkSystemEngine,
  DarkSystemController,
} from './game/engine/darkSystemEngine';
import {
  ArmorId,
  CameraPreset,
  EngineSnapshot,
  GameMode,
  GemId,
  GraphicsQuality,
  HeroAnimState,
  PowerItemId,
  RealmStoneId,
  ShadowClass,
  Vector2Input,
  WorldId,
} from './game/types';
import { WORLD_THEMES } from './game/world/worldThemes';
import { GameHud } from './components/GameHud';

const INITIAL_SNAPSHOT: EngineSnapshot = {
  animState: 'idle',
  shadowsSummoned: false,
  shadowCount: 0,
  ownedShadowTotal: 0,
  maxShadows: 12,
  ownedShadows: {
    infantry: 0,
    knight: 0,
    assassin: 0,
    archer: 0,
    mage: 0,
  },
  ownedPower: {
    blade_forge: 0,
    monarch_armor: 0,
    arcane_core: 0,
    stride_boots: 0,
    vitality_elixir: 0,
    mana_flask: 0,
  },
  ownedGems: {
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
  },
  ownedStones: {
    buy_crystals: 0,
    sell_crystals: 0,
    essence_stone: 0,
    rift_stone: 0,
    sovereign_stone: 0,
    void_gate_heart: 0,
    awakening_elixir: 0,
  },
  ownedArmors: ['hunter_coat'],
  equippedArmor: 'hunter_coat',
  tokens: 0,
  crystals: 0,
  quality: 'medium',
  cameraPreset: 'isometric',
  cameraDistance: 23.0,
  cameraYawDeg: 32,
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
  heroZ: 11.1,
  zoneLabel: 'Ancient Castle Courtyard',
  fpsEstimate: 60,
  webglError: null,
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
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DarkSystemController | null>(null);
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(INITIAL_SNAPSHOT);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const engine = createDarkSystemEngine(mount, (next) => {
      setSnapshot(next);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleTriggerAnim = useCallback((state: HeroAnimState) => {
    engineRef.current?.triggerAnim(state);
  }, []);

  const handleToggleShadows = useCallback(() => {
    engineRef.current?.toggleShadows();
  }, []);

  const handleBuyShadow = useCallback((shadowClass: ShadowClass) => {
    engineRef.current?.buyShadow(shadowClass);
  }, []);

  const handleBuyPower = useCallback((id: PowerItemId) => {
    engineRef.current?.buyPowerItem(id);
  }, []);

  const handleBuyGem = useCallback((id: GemId) => {
    engineRef.current?.buyGem(id);
  }, []);

  const handleBuyArmor = useCallback((id: ArmorId) => {
    engineRef.current?.buyArmor(id);
  }, []);

  const handleEquipArmor = useCallback((id: ArmorId) => {
    engineRef.current?.equipArmor(id);
  }, []);

  const handleBuyStone = useCallback((id: RealmStoneId) => {
    engineRef.current?.buyRealmStone(id);
  }, []);

  const handleSellItem = useCallback(
    (category: 'gem' | 'power' | 'stone' | 'armor' | 'shadow', itemId: string) => {
      engineRef.current?.sellItem(category, itemId);
    },
    [],
  );

  const handleQualityChange = useCallback((quality: GraphicsQuality) => {
    engineRef.current?.setQuality(quality);
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleCameraDistance = useCallback((distance: number) => {
    engineRef.current?.setCameraDistance(distance);
  }, []);

  const handleCameraYawDeg = useCallback((deg: number) => {
    engineRef.current?.setCameraYawDeg(deg);
  }, []);

  const handleResetCamera = useCallback(() => {
    engineRef.current?.resetCamera();
  }, []);

  const handleJoystickChange = useCallback((vec: Vector2Input) => {
    engineRef.current?.setJoystickInput(vec);
  }, []);

  const handleEnterPortal = useCallback(() => {
    engineRef.current?.enterPortal();
  }, []);

  const handleEnterLobby = useCallback(() => {
    engineRef.current?.enterLobby();
  }, []);

  const handleSelectLobbyWorld = useCallback((worldId: WorldId) => {
    engineRef.current?.selectLobbyWorld(worldId);
  }, []);

  const handleSelectLobbyMode = useCallback((mode: GameMode) => {
    engineRef.current?.selectLobbyMode(mode);
  }, []);

  const handleStartOpenWorld = useCallback(() => {
    engineRef.current?.startOpenWorld();
  }, []);

  const handleSetHunterName = useCallback((name: string) => {
    engineRef.current?.setHunterName(name);
  }, []);

  const handleStartFromLobby = useCallback((worldId?: WorldId) => {
    engineRef.current?.startGameFromLobby(worldId);
  }, []);

  const handleRetryWorld = useCallback(() => {
    engineRef.current?.retryCurrentWorld();
  }, []);

  const handleRestartCampaign = useCallback(() => {
    engineRef.current?.restartCampaign();
  }, []);

  const handleJumpWorld = useCallback((worldId: WorldId) => {
    engineRef.current?.jumpToWorld(worldId);
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b0d14]">
      <div
        ref={canvasMountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      <GameHud
        snapshot={snapshot}
        onTriggerAnim={handleTriggerAnim}
        onToggleShadows={handleToggleShadows}
        onBuyShadow={handleBuyShadow}
        onBuyPower={handleBuyPower}
        onBuyGem={handleBuyGem}
        onBuyArmor={handleBuyArmor}
        onEquipArmor={handleEquipArmor}
        onBuyStone={handleBuyStone}
        onSellItem={handleSellItem}
        onQualityChange={handleQualityChange}
        onCameraPreset={handleCameraPreset}
        onCameraDistance={handleCameraDistance}
        onCameraYawDeg={handleCameraYawDeg}
        onResetCamera={handleResetCamera}
        onJoystickChange={handleJoystickChange}
        onEnterPortal={handleEnterPortal}
        onEnterLobby={handleEnterLobby}
        onSelectLobbyWorld={handleSelectLobbyWorld}
        onSelectLobbyMode={handleSelectLobbyMode}
        onStartOpenWorld={handleStartOpenWorld}
        onSetHunterName={handleSetHunterName}
        onStartFromLobby={handleStartFromLobby}
        onRetryWorld={handleRetryWorld}
        onRestartCampaign={handleRestartCampaign}
        onJumpWorld={handleJumpWorld}
      />
    </main>
  );
}
