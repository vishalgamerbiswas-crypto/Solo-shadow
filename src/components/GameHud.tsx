import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Gem,
  Home,
  RotateCcw,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Wind,
  Zap,
} from 'lucide-react';
import {
  ArmorId,
  BossThreatLevel,
  CameraPreset,
  EngineSnapshot,
  GameMode,
  GemId,
  GraphicsQuality,
  HeroAnimState,
  PowerItemId,
  RealmStoneId,
  ShadowClass,
  SharedHunterProfile,
  Vector2Input,
  WorldId,
} from '../game/types';
import { VirtualJoystick } from './VirtualJoystick';
import { ShadowStoreModal } from './ShadowStoreModal';
import { ArmorModal } from './ArmorModal';
import { LobbyScreen } from './LobbyScreen';
import {
  decodeHunterProfile,
  HunterIdModal,
  saveHunterProfileToRegistry,
} from './HunterIdModal';

interface GameHudProps {
  snapshot: EngineSnapshot;
  onTriggerAnim: (state: HeroAnimState) => void;
  onToggleShadows: () => void;
  onBuyShadow: (shadowClass: ShadowClass) => void;
  onBuyPower: (id: PowerItemId) => void;
  onBuyGem: (id: GemId) => void;
  onBuyArmor: (id: ArmorId) => void;
  onEquipArmor: (id: ArmorId) => void;
  onBuyStone: (id: RealmStoneId) => void;
  onSellItem: (category: 'gem' | 'power' | 'stone' | 'armor' | 'shadow', itemId: string) => void;
  onQualityChange: (quality: GraphicsQuality) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onCameraDistance: (distance: number) => void;
  onCameraYawDeg: (deg: number) => void;
  onResetCamera: () => void;
  onJoystickChange: (vec: Vector2Input) => void;
  onEnterPortal: () => void;
  onEnterLobby: () => void;
  onSelectLobbyWorld: (worldId: WorldId) => void;
  onSelectLobbyMode: (mode: GameMode) => void;
  onStartOpenWorld: () => void;
  onSetHunterName: (name: string) => void;
  onStartFromLobby: (worldId?: WorldId) => void;
  onRetryWorld: () => void;
  onRestartCampaign: () => void;
  onJumpWorld: (worldId: WorldId) => void;
}

const ANIM_PREVIEW_LIST: { id: HeroAnimState; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'victory', label: 'Victory' },
];

const CAMERA_PRESET_LIST: { id: CameraPreset; label: string }[] = [
  { id: 'isometric', label: 'Iso' },
  { id: 'combat', label: 'Combat' },
  { id: 'hero', label: 'Hero' },
  { id: 'overview', label: 'Wide' },
];

const DMG_COLOR_CLASS: Record<string, string> = {
  normal: 'text-white text-sm',
  heavy: 'text-amber-300 text-lg font-extrabold',
  skill: 'text-fuchsia-300 text-lg font-extrabold',
  shadow: 'text-violet-300 text-xs font-semibold',
  player: 'text-rose-400 text-base font-bold',
  heal: 'text-emerald-300 text-base font-extrabold',
  token: 'text-amber-300 text-xs font-bold',
  crystal: 'text-sky-300 text-xs font-bold',
};

const BOSS_THREAT_STYLES: Record<
  BossThreatLevel,
  {
    badgeBg: string;
    nameText: string;
    border: string;
    barBg: string;
    barFill: string;
    tagLabel: string;
    shadow: string;
  }
> = {
  strong: {
    badgeBg: 'bg-red-600 text-white',
    nameText: 'text-red-400',
    border: 'border-red-500/80',
    barBg: 'border-red-500/75',
    barFill: 'bg-gradient-to-r from-red-700 via-red-500 to-rose-400',
    tagLabel: 'STRONGER',
    shadow: '0 0 12px rgba(239,68,68,0.55)',
  },
  equal: {
    badgeBg: 'bg-yellow-400 text-slate-950',
    nameText: 'text-yellow-300',
    border: 'border-yellow-400/80',
    barBg: 'border-yellow-400/75',
    barFill: 'bg-gradient-to-r from-amber-500 via-yellow-400 to-yellow-200',
    tagLabel: 'EQUAL',
    shadow: '0 0 12px rgba(250,204,21,0.55)',
  },
  weak: {
    badgeBg: 'bg-green-500 text-slate-950',
    nameText: 'text-green-400',
    border: 'border-green-500/80',
    barBg: 'border-green-500/75',
    barFill: 'bg-gradient-to-r from-emerald-600 via-green-500 to-lime-300',
    tagLabel: 'WEAKER',
    shadow: '0 0 12px rgba(34,197,94,0.55)',
  },
};

export const GameHud: React.FC<GameHudProps> = ({
  snapshot,
  onTriggerAnim,
  onToggleShadows,
  onBuyShadow,
  onBuyPower,
  onBuyGem,
  onBuyArmor,
  onEquipArmor,
  onBuyStone,
  onSellItem,
  onQualityChange,
  onCameraPreset,
  onCameraDistance,
  onCameraYawDeg,
  onResetCamera,
  onJoystickChange,
  onEnterPortal,
  onEnterLobby,
  onSelectLobbyWorld,
  onSelectLobbyMode,
  onStartOpenWorld,
  onSetHunterName,
  onStartFromLobby,
  onRetryWorld,
  onRestartCampaign,
  onJumpWorld,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);
  const [armorOpen, setArmorOpen] = useState(false);
  const [hunterIdOpen, setHunterIdOpen] = useState(false);
  const [inspectedProfile, setInspectedProfile] = useState<SharedHunterProfile | null>(null);

  // Auto-open shared friend Hunter ID card if URL contains #hunter=...
  useEffect(() => {
    if (window.location.hash.includes('#hunter=')) {
      const decoded = decodeHunterProfile(window.location.hash);
      if (decoded) {
        saveHunterProfileToRegistry(decoded);
        setInspectedProfile(decoded);
        setHunterIdOpen(true);
      }
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH' && !e.repeat) {
        setHudHidden((prev) => !prev);
      } else if (e.code === 'KeyB' && !e.repeat) {
        setStoreOpen((prev) => !prev);
      } else if (e.code === 'Escape') {
        if (storeOpen) setStoreOpen(false);
        if (armorOpen) setArmorOpen(false);
        if (hunterIdOpen) {
          setHunterIdOpen(false);
          setInspectedProfile(null);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [storeOpen, armorOpen, hunterIdOpen]);

  if (snapshot.webglError) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d14] p-6">
        <div className="hud-panel max-w-md rounded-xl p-6 text-center">
          <h1 className="font-display text-xl font-bold text-white mb-2">
            DARK SYSTEM
          </h1>
          <p className="text-sm text-slate-300">{snapshot.webglError}</p>
        </div>
      </div>
    );
  }

  const hpPct = Math.max(0, Math.min(100, (snapshot.playerHp / Math.max(1, snapshot.playerMaxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (snapshot.playerMp / Math.max(1, snapshot.playerMaxMp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (snapshot.playerXp / Math.max(1, snapshot.playerMaxXp)) * 100));

  // Keep combat action cluster safe: Summon never auto-opens the Store mid-fight
  const handleSummonClick = () => {
    onToggleShadows();
  };

  if (snapshot.gamePhase === 'lobby') {
    return (
      <>
        <LobbyScreen
          snapshot={snapshot}
          onStartGame={onStartFromLobby}
          onStartOpenWorld={onStartOpenWorld}
          onSelectWorld={onSelectLobbyWorld}
          onSelectMode={onSelectLobbyMode}
          onOpenStore={() => setStoreOpen(true)}
          onOpenArmor={() => setArmorOpen(true)}
          onOpenHunterId={() => {
            setInspectedProfile(null);
            setHunterIdOpen(true);
          }}
          onToggleShadows={onToggleShadows}
          onTriggerPose={onTriggerAnim}
          onQualityChange={onQualityChange}
          onResetProgress={onRestartCampaign}
        />
        <ShadowStoreModal
          open={storeOpen}
          tokens={snapshot.tokens}
          crystals={snapshot.crystals}
          playerLevel={snapshot.playerLevel}
          ownedShadows={snapshot.ownedShadows}
          ownedPower={snapshot.ownedPower}
          ownedGems={snapshot.ownedGems}
          ownedStones={snapshot.ownedStones}
          ownedArmors={snapshot.ownedArmors}
          equippedArmor={snapshot.equippedArmor}
          playerAttack={snapshot.playerAttack}
          playerMaxHp={snapshot.playerMaxHp}
          shadowDmgBonusPct={snapshot.shadowDmgBonusPct}
          dmgReductionPct={snapshot.dmgReductionPct}
          lifestealPct={snapshot.lifestealPct}
          storeFeedback={snapshot.storeFeedback}
          onBuyShadow={onBuyShadow}
          onBuyPower={onBuyPower}
          onBuyGem={onBuyGem}
          onBuyArmor={onBuyArmor}
          onEquipArmor={onEquipArmor}
          onBuyStone={onBuyStone}
          onSellItem={onSellItem}
          onClose={() => setStoreOpen(false)}
        />
        <ArmorModal
          open={armorOpen}
          tokens={snapshot.tokens}
          crystals={snapshot.crystals}
          ownedArmors={snapshot.ownedArmors}
          equippedArmor={snapshot.equippedArmor}
          storeFeedback={snapshot.storeFeedback}
          onEquipArmor={onEquipArmor}
          onBuyArmor={onBuyArmor}
          onClose={() => setArmorOpen(false)}
        />
        <HunterIdModal
          open={hunterIdOpen}
          snapshot={snapshot}
          inspectedProfile={inspectedProfile}
          onSetHunterName={onSetHunterName}
          onInspectProfile={setInspectedProfile}
          onClose={() => {
            setHunterIdOpen(false);
            setInspectedProfile(null);
          }}
        />
      </>
    );
  }

  return (
    <>
      {/* ── World-Projected Enemy Floating Health Bars & Damage/Token Numbers ── */}
      <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
        {snapshot.enemyMarkers.map((m) => {
          const pct = Math.max(0, Math.min(100, (m.hp / Math.max(1, m.maxHp)) * 100));
          if (m.isBoss) {
            const st = BOSS_THREAT_STYLES[m.threat ?? 'strong'];
            return (
              <div
                key={m.id}
                style={{
                  left: `${m.screenX}%`,
                  top: `${m.screenY}%`,
                  transform: 'translate(-50%, -100%)',
                }}
                className="absolute flex flex-col items-center gap-1 z-10"
              >
                <div
                  className={`rounded-md bg-black/85 border ${st.border} px-2 py-0.5 flex items-center gap-1.5 whitespace-nowrap`}
                  style={{ boxShadow: st.shadow }}
                >
                  <span className={`${st.badgeBg} px-1.5 py-0.5 rounded text-[9px] font-extrabold tracking-wider uppercase leading-none`}>
                    BOSS
                  </span>
                  <span className={`font-display text-xs sm:text-sm font-extrabold tracking-wide leading-none ${st.nameText}`}>
                    {m.name}
                  </span>
                  <span className={`font-numeric text-[8px] font-bold uppercase opacity-90 ${st.nameText}`}>
                    ({st.tagLabel})
                  </span>
                </div>
                <div className={`w-28 sm:w-32 h-2 bg-black/85 rounded-full overflow-hidden border ${st.barBg}`}>
                  <div
                    className={`h-full transition-all duration-100 ${st.barFill}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          }
          return (
            <div
              key={m.id}
              style={{
                left: `${m.screenX}%`,
                top: `${m.screenY}%`,
                transform: 'translate(-50%, -100%)',
              }}
              className="absolute flex flex-col items-center gap-0.5"
            >
              <div className="w-14 h-1.5 bg-black/75 rounded-full overflow-hidden border border-red-900/70">
                <div
                  className="h-full bg-gradient-to-r from-red-600 to-orange-400"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}

        {snapshot.damageNumbers.map((dn) => (
          <div
            key={dn.id}
            style={{
              left: `${dn.screenX}%`,
              top: `${dn.screenY}%`,
              opacity: dn.alpha,
              transform: 'translate(-50%, -50%)',
            }}
            className={`absolute font-numeric drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${DMG_COLOR_CLASS[dn.color]}`}
          >
            {dn.text}
          </div>
        ))}
      </div>

      {/* ── Main HUD Layer ── */}
      {hudHidden ? (
        <div className="fixed top-4 right-4 z-20 pointer-events-auto">
          <button
            onClick={() => setHudHidden(false)}
            className="hud-btn rounded-lg px-3 py-1.5 text-xs font-medium text-slate-100 whitespace-nowrap"
          >
            Show Controls
          </button>
        </div>
      ) : (
        <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 md:p-4">
          {/* Top Row */}
          <div className="flex items-start justify-between gap-2">
            {/* Top-Left Profile, Vital Bars & Tucked Side Store Button (away from action buttons!) */}
            <div className="flex flex-col items-start gap-2 pointer-events-auto">
              <div className="hud-panel rounded-xl px-3 py-2 flex items-center gap-2.5 max-w-[275px] w-auto">
                <div className="w-9 h-9 shrink-0 rounded-lg bg-[#1d1433] border border-violet-400/50 flex items-center justify-center">
                  <Shield className="w-4 h-4 text-violet-300" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-xs sm:text-sm font-bold tracking-wide text-white truncate">
                      DARK SYSTEM
                    </span>
                    <span className="font-numeric text-[10px] font-semibold text-violet-300 whitespace-nowrap shrink-0">
                      Lv.{snapshot.playerLevel} · {snapshot.playerRank}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="font-numeric text-[10px] text-rose-300 w-4 shrink-0">HP</span>
                    <div className="h-1.5 flex-1 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-100"
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                    <span className="font-numeric text-[10px] text-slate-200 w-12 text-right shrink-0">
                      {snapshot.playerHp}/{snapshot.playerMaxHp}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="font-numeric text-[10px] text-violet-300 w-4 shrink-0">MP</span>
                    <div className="h-1.5 flex-1 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-violet-600 to-fuchsia-400 transition-all duration-100"
                        style={{ width: `${mpPct}%` }}
                      />
                    </div>
                    <span className="font-numeric text-[10px] text-slate-200 w-12 text-right shrink-0">
                      {snapshot.playerMp}/{snapshot.playerMaxMp}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="font-numeric text-[10px] text-amber-300 w-4 shrink-0">XP</span>
                    <div className="h-1.5 flex-1 bg-slate-900 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-400" style={{ width: `${xpPct}%` }} />
                    </div>
                    <span className="text-[10px] text-slate-300 font-numeric whitespace-nowrap w-12 text-right shrink-0">
                      {snapshot.playerXp}/{snapshot.playerMaxXp}
                    </span>
                  </div>
                </div>
              </div>

              {/* Compact side Store trigger tucked safely under the profile card */}
              <button
                onClick={() => setStoreOpen(true)}
                className="hud-btn rounded-lg px-2.5 py-1 flex items-center gap-2 text-[11px] font-semibold text-slate-200 opacity-85 hover:opacity-100"
                title="Open Store (B)"
              >
                <ShoppingBag className="w-3 h-3 text-violet-300" />
                <span>Store</span>
                <span className="flex items-center gap-0.5 text-amber-300 font-numeric text-[10px]">
                  <Coins className="w-2.5 h-2.5" />
                  {snapshot.tokens}
                </span>
                <span className="flex items-center gap-0.5 text-sky-300 font-numeric text-[10px]">
                  <Gem className="w-2.5 h-2.5" />
                  {snapshot.crystals}
                </span>
              </button>
            </div>

            {/* Top-Center: World Status, Boss Bar & Clear Banner */}
            <div className="hidden sm:flex flex-col items-center gap-1.5 flex-1 max-w-[400px]">
              <div className="hud-panel rounded-lg px-3.5 py-1.5 flex items-center gap-2 text-xs">
                <span className="font-display font-semibold text-white whitespace-nowrap">
                  {snapshot.worldName}
                </span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                {snapshot.gameMode === 'openworld' ? (
                  <span className="font-numeric text-sky-300 font-semibold whitespace-nowrap">
                    {snapshot.zoneLabel} · {snapshot.enemiesRemaining} Mobs
                  </span>
                ) : snapshot.portalUnlocked && snapshot.worldId < 3 ? (
                  <span className="text-sky-300 font-semibold whitespace-nowrap">
                    Portal Unlocked!
                  </span>
                ) : (
                  <span className="font-numeric text-rose-300 font-semibold whitespace-nowrap">
                    Enemies {snapshot.enemiesRemaining}/{snapshot.enemiesTotal}
                  </span>
                )}
              </div>

              {snapshot.boss && (() => {
                const st = BOSS_THREAT_STYLES[snapshot.boss.threat];
                return (
                  <div
                    className={`hud-panel rounded-lg px-3 py-1.5 w-full border ${st.border}`}
                    style={{ boxShadow: st.shadow }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`font-display text-xs font-bold truncate flex items-center gap-1.5 ${st.nameText}`}>
                        <span className={`${st.badgeBg} px-1.5 py-0.5 rounded text-[9px] font-extrabold tracking-wider uppercase shrink-0`}>
                          BOSS
                        </span>
                        <span className="truncate">
                          {snapshot.boss.name} · {snapshot.boss.title}
                        </span>
                      </span>
                      <span className={`font-numeric text-[10px] font-bold shrink-0 ${st.nameText}`}>
                        {snapshot.boss.hp}/{snapshot.boss.maxHp} · {st.tagLabel}
                      </span>
                    </div>
                    <div className={`h-2 w-full bg-black/80 rounded-full overflow-hidden border ${st.barBg}`}>
                      <div
                        className={`h-full transition-all duration-100 ${st.barFill}`}
                        style={{ width: `${Math.max(0, Math.min(100, (snapshot.boss.hp / Math.max(1, snapshot.boss.maxHp)) * 100))}%` }}
                      />
                    </div>
                  </div>
                );
              })()}

              {snapshot.bossLootBanner && (
                <div className="rounded-xl px-3.5 py-2 bg-[#1c112b]/95 border border-amber-400/75 text-center shadow-[0_0_20px_rgba(251,191,36,0.35)]">
                  <div className="font-display text-[11px] font-bold text-amber-200 uppercase tracking-wider">
                    BOSS LOOT · {snapshot.bossLootBanner.bossName}
                  </div>
                  <div className="text-[11px] font-numeric text-white mt-0.5">
                    <span className="text-amber-300">+{snapshot.bossLootBanner.tokens} Gold</span>
                    {' · '}
                    <span className="text-sky-300">+{snapshot.bossLootBanner.crystals} Diamonds</span>
                    {snapshot.bossLootBanner.bonusItemName && (
                      <>
                        {' · '}
                        <span className="text-fuchsia-300 font-bold">
                          +{snapshot.bossLootBanner.bonusItemName}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              )}

              {snapshot.portalBanner && snapshot.gamePhase === 'playing' && (
                <div className="rounded-lg px-3.5 py-1.5 bg-[#0f172a]/92 border border-sky-400/65 text-xs font-semibold text-sky-200 text-center">
                  {snapshot.portalBanner}
                </div>
              )}

              {snapshot.levelUpBanner && (
                <div className="rounded-lg px-3.5 py-1 bg-[#2b1a09]/95 border border-amber-400/80 text-xs font-bold text-amber-200">
                  Level Up! Level {snapshot.playerLevel} — Attack &amp; HP Increased
                </div>
              )}
            </div>

            {/* Top-Right: Lobby, Quality & Utility Controls (no Store button crowding combat!) */}
            <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
              <div className="flex items-center gap-1.5">
                <div className="hidden md:flex hud-panel rounded-lg p-0.5 items-center gap-0.5">
                  {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      onClick={() => onQualityChange(q)}
                      className={`px-2 py-1 text-[10px] font-medium rounded capitalize whitespace-nowrap ${
                        snapshot.quality === q
                          ? 'bg-violet-600/80 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {q === 'medium' ? 'Med' : q}
                    </button>
                  ))}
                </div>
                <button
                  onClick={onEnterLobby}
                  title="Return to Waiting Lobby"
                  className="hud-btn rounded-lg px-2 py-1.5 text-slate-200 flex items-center gap-1 text-[10px] font-semibold whitespace-nowrap"
                >
                  <Home className="w-3.5 h-3.5 text-violet-300" />
                  <span className="hidden sm:inline">Lobby</span>
                </button>
                <button
                  onClick={onResetCamera}
                  title="Reset Camera"
                  className="hud-btn rounded-lg p-1.5 text-slate-200"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setHudHidden(true)}
                  className="hidden lg:block hud-btn rounded-lg px-2 py-1.5 text-[10px] font-medium text-slate-200 whitespace-nowrap"
                >
                  Hide UI
                </button>
              </div>

              <div className="flex sm:hidden hud-panel rounded-lg px-2.5 py-1 text-[10px] font-numeric text-rose-200">
                {snapshot.gameMode === 'openworld'
                  ? `Open World · ${snapshot.enemiesRemaining} mobs`
                  : snapshot.portalUnlocked && snapshot.worldId < 3
                  ? `W${snapshot.worldId} Clear · Portal Open`
                  : `W${snapshot.worldId}/3 · ${snapshot.enemiesRemaining} left`}
              </div>

              <div className="hidden sm:flex items-center gap-1.5 text-[10px] text-slate-300 hud-panel rounded-lg px-2.5 py-1">
                <span>Owned</span>
                <span className="font-numeric text-violet-300 font-semibold">
                  {snapshot.ownedShadowTotal}/{snapshot.maxShadows}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-numeric text-amber-300">ATK {snapshot.playerAttack}</span>
                <span aria-hidden="true">·</span>
                <span className="font-numeric text-slate-300">Kills {snapshot.totalKills}</span>
              </div>

              {/* Open World Compact Radar Minimap showing Hero, Sanctuary Plaza & Roaming Mobs */}
              {snapshot.gameMode === 'openworld' && (
                <div className="hud-panel rounded-xl p-1.5 border-sky-400/45 flex flex-col items-center gap-1">
                  <div
                    className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#09121f] border border-sky-400/40 overflow-hidden"
                    title="Open World Radar — Blue: Sanctuary · Red: Mobs · Gold: Elite"
                  >
                    {/* Sanctuary safe plaza circle */}
                    <div
                      className="absolute rounded-full border border-sky-400/45 bg-sky-500/12"
                      style={{
                        left: '50%',
                        top: '50%',
                        width: '20%',
                        height: '20%',
                        transform: 'translate(-50%, -50%)',
                      }}
                    />
                    {/* Scattered roaming mobs */}
                    {snapshot.minimapBlips.map((b) => {
                      const r = snapshot.openWorldRadius || 72;
                      const px = 50 + (b.x / r) * 46;
                      const py = 50 + (b.z / r) * 46;
                      const dotCls =
                        b.kind === 'boss'
                          ? 'w-2 h-2 bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.9)]'
                          : b.kind === 'brute'
                          ? 'w-1.5 h-1.5 bg-orange-400'
                          : b.kind === 'caster'
                          ? 'w-1.5 h-1.5 bg-fuchsia-400'
                          : 'w-1 h-1 bg-rose-500';
                      return (
                        <span
                          key={b.id}
                          style={{
                            left: `${Math.max(4, Math.min(96, px))}%`,
                            top: `${Math.max(4, Math.min(96, py))}%`,
                            transform: 'translate(-50%, -50%)',
                          }}
                          className={`absolute rounded-full ${dotCls}`}
                        />
                      );
                    })}
                    {/* Hero live marker */}
                    <span
                      style={{
                        left: `${Math.max(4, Math.min(96, 50 + (snapshot.heroX / (snapshot.openWorldRadius || 72)) * 46))}%`,
                        top: `${Math.max(4, Math.min(96, 50 + (snapshot.heroZ / (snapshot.openWorldRadius || 72)) * 46))}%`,
                        transform: 'translate(-50%, -50%)',
                      }}
                      className="absolute w-2.5 h-2.5 rounded-full bg-white border border-sky-400 shadow-[0_0_8px_rgba(255,255,255,0.95)]"
                    />
                  </div>
                  <span className="text-[9px] font-numeric text-sky-200 uppercase tracking-wide">
                    {snapshot.zoneLabel}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* World Cleared Reward Prompt + Shadow Store Shortcut + Enter Portal */}
          {snapshot.portalUnlocked && snapshot.worldId < 3 && snapshot.gamePhase === 'playing' && (
            <div className="pointer-events-auto self-center mb-auto mt-5 flex flex-col items-center gap-2">
              {snapshot.worldClearReward && (
                <div className="hud-panel rounded-xl px-4 py-2.5 border-amber-400/60 text-center">
                  <div className="font-display text-sm font-bold text-amber-200">
                    World {snapshot.worldClearReward.worldId} Cleared!
                  </div>
                  <div className="text-xs text-slate-200 font-numeric mt-0.5">
                    +{snapshot.worldClearReward.xpEarned} XP · +{snapshot.worldClearReward.tokensEarned}T · +{snapshot.worldClearReward.crystalsEarned} Crystals
                    {snapshot.worldClearReward.levelsGained > 0
                      ? ` · +${snapshot.worldClearReward.levelsGained} Level Up!`
                      : ''}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={onEnterLobby}
                  className="hud-btn rounded-xl px-3.5 py-2.5 text-slate-100 font-display text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-transform active:scale-95"
                >
                  <Home className="w-4 h-4 text-violet-300" />
                  <span>Lobby</span>
                </button>
                <button
                  onClick={() => setStoreOpen(true)}
                  className="rounded-xl px-4 py-2.5 bg-amber-500/85 hover:bg-amber-400 text-slate-950 font-display text-xs sm:text-sm font-bold tracking-wide flex items-center gap-1.5 transition-transform active:scale-95"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Store ({snapshot.tokens}T · {snapshot.crystals}C)</span>
                </button>
                <button
                  onClick={onEnterPortal}
                  className="rounded-xl px-5 py-2.5 bg-sky-600/90 hover:bg-sky-500 border border-sky-200/80 text-white font-display text-xs sm:text-sm font-bold tracking-wide shadow-[0_0_24px_rgba(56,189,248,0.45)] transition-transform active:scale-95"
                >
                  {snapshot.nearPortal
                    ? `Enter Portal → World ${snapshot.worldId + 1} (F)`
                    : `Go to World ${snapshot.worldId + 1} (${snapshot.portalDistance}m)`}
                </button>
              </div>
            </div>
          )}

        </div>
      )}

      {/* ── Fixed Symmetrical Game Controls (Outside Top Flex Flow) ── */}
      {!hudHidden && (
        <>
          {/* Bottom-Left: Ergonomic Movement Joystick */}
          <div className="fixed left-5 bottom-5 sm:left-7 sm:bottom-6 z-20 pointer-events-none">
            <VirtualJoystick onChange={onJoystickChange} />
          </div>

          {/* Bottom-Center (Desktop): Collapsible Camera & Worlds Bar + Compact Key Hint */}
          <div className="hidden lg:flex fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex-col items-center gap-1 pointer-events-none max-w-[560px]">
            <button
              onClick={() => setDrawerOpen((prev) => !prev)}
              className="pointer-events-auto hud-btn rounded-t-lg rounded-b-none px-3 py-1 text-[10px] font-medium text-slate-200 flex items-center gap-1 border-b-0"
            >
              {drawerOpen ? (
                <>
                  <ChevronDown className="w-3 h-3" />
                  <span>Hide Camera Bar</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3 h-3" />
                  <span>Camera &amp; Worlds</span>
                </>
              )}
            </button>

            {drawerOpen && (
              <div className="pointer-events-auto hud-panel rounded-xl px-3 py-2 flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 justify-center">
                  {CAMERA_PRESET_LIST.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => onCameraPreset(preset.id)}
                      className={`hud-btn rounded-md px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                        snapshot.cameraPreset === preset.id ? 'hud-btn-active' : 'text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                  <div className="h-3.5 w-px bg-white/15 mx-1" />
                  <label className="flex items-center gap-1 text-[10px] text-slate-300 whitespace-nowrap">
                    <span>Zoom</span>
                    <input
                      type="range"
                      min={6}
                      max={44}
                      step={0.5}
                      value={snapshot.cameraDistance}
                      onChange={(e) => onCameraDistance(Number(e.target.value))}
                      className="hud-range w-16"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-[10px] text-slate-300 whitespace-nowrap">
                    <span>Orbit</span>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={1}
                      value={snapshot.cameraYawDeg}
                      onChange={(e) => onCameraYawDeg(Number(e.target.value))}
                      className="hud-range w-16"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-center gap-1">
                  {ANIM_PREVIEW_LIST.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => onTriggerAnim(a.id)}
                      className={`hud-btn rounded-md px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                        snapshot.animState === a.id ? 'hud-btn-active' : 'text-slate-300'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                  <div className="h-3.5 w-px bg-white/15 mx-1" />
                  {([1, 2, 3] as WorldId[]).map((w) => (
                    <button
                      key={w}
                      onClick={() => onJumpWorld(w)}
                      className={`hud-btn rounded-md px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                        snapshot.worldId === w ? 'hud-btn-active' : 'text-slate-300'
                      }`}
                    >
                      W{w}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <span className="text-[10px] text-slate-300/75 tracking-wide whitespace-nowrap">
              WASD Move · J Attack · K Heavy · L Skill · Space Dash · R Shadows
            </span>
          </div>

          {/* Bottom-Right: Thumb-Ergonomic Radial Action RPG Control Arc */}
          <div className="fixed right-5 bottom-5 sm:right-7 sm:bottom-6 z-20 pointer-events-none select-none w-[156px] h-[196px] sm:w-[166px] sm:h-[208px]">
            {/* Summon / Dismiss Shadows (R) — safely above the combat arc */}
            <button
              onClick={handleSummonClick}
              className={`pointer-events-auto touch-none absolute right-0 bottom-[158px] sm:bottom-[166px] hud-btn rounded-full px-3 py-1.5 flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold whitespace-nowrap ${
                snapshot.shadowsSummoned ? 'hud-btn-active' : 'text-slate-200'
              }`}
              title={
                snapshot.ownedShadowTotal === 0
                  ? 'Recruit shadows from the Store on the side or Lobby'
                  : 'Summon or Dismiss Owned Shadows (R)'
              }
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                {snapshot.ownedShadowTotal === 0
                  ? 'Shadows (0)'
                  : snapshot.shadowsSummoned
                  ? `Dismiss (${snapshot.shadowCount})`
                  : `Summon (${snapshot.ownedShadowTotal})`}
              </span>
            </button>

            {/* Dash / Dodge (Space) — upper right of thumb arc */}
            <button
              onClick={() => onTriggerAnim('dodge')}
              className="pointer-events-auto touch-none absolute right-[4px] sm:right-[6px] bottom-[90px] sm:bottom-[96px] overflow-hidden hud-btn rounded-full w-[52px] h-[52px] sm:w-[56px] sm:h-[56px] flex flex-col items-center justify-center text-sky-200 border-sky-400/45"
              title="Dodge / Dash (Space)"
            >
              {snapshot.cooldowns.dodge > 0 && (
                <div
                  className="absolute inset-x-0 bottom-0 bg-black/65 pointer-events-none"
                  style={{ height: `${snapshot.cooldowns.dodge * 100}%` }}
                />
              )}
              <Wind className="w-4 h-4 sm:w-[18px] sm:h-[18px] relative z-10" />
              <span className="text-[9px] font-semibold mt-0.5 relative z-10">Dash</span>
            </button>

            {/* Skill Burst AoE (L) — upper left of thumb arc */}
            <button
              onClick={() => onTriggerAnim('skill')}
              className="pointer-events-auto touch-none absolute right-[76px] sm:right-[82px] bottom-[80px] sm:bottom-[84px] overflow-hidden hud-btn rounded-full w-14 h-14 sm:w-[60px] sm:h-[60px] flex flex-col items-center justify-center text-violet-200 border-violet-400/55"
              title="Shadow Burst AoE (L · 20 MP)"
            >
              {snapshot.cooldowns.skill > 0 && (
                <div
                  className="absolute inset-x-0 bottom-0 bg-black/65 pointer-events-none"
                  style={{ height: `${snapshot.cooldowns.skill * 100}%` }}
                />
              )}
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 relative z-10" />
              <span className="text-[9px] font-semibold mt-0.5 relative z-10">Skill</span>
            </button>

            {/* Heavy Cleave (K) — left of Attack along thumb arc */}
            <button
              onClick={() => onTriggerAnim('heavy')}
              className="pointer-events-auto touch-none absolute right-[90px] sm:right-[94px] bottom-[8px] sm:bottom-[10px] overflow-hidden hud-btn rounded-full w-14 h-14 sm:w-[60px] sm:h-[60px] flex flex-col items-center justify-center text-amber-200 border-amber-400/55"
              title="Heavy Cleave (K)"
            >
              {snapshot.cooldowns.heavy > 0 && (
                <div
                  className="absolute inset-x-0 bottom-0 bg-black/65 pointer-events-none"
                  style={{ height: `${snapshot.cooldowns.heavy * 100}%` }}
                />
              )}
              <Zap className="w-4 h-4 sm:w-5 sm:h-5 relative z-10" />
              <span className="text-[9px] font-semibold mt-0.5 relative z-10">Heavy</span>
            </button>

            {/* Primary Normal Attack (J / Left Click) — bottom-right anchor */}
            <button
              onClick={() => onTriggerAnim('attack')}
              className="pointer-events-auto touch-none absolute right-0 bottom-0 overflow-hidden hud-btn rounded-full w-[76px] h-[76px] sm:w-[82px] sm:h-[82px] flex flex-col items-center justify-center text-white border-2 border-violet-300/85 bg-violet-700/75 hover:bg-violet-600/85 shadow-[0_0_24px_rgba(139,92,246,0.45)]"
              title="Normal Attack (J / Left Click)"
            >
              {snapshot.cooldowns.attack > 0 && (
                <div
                  className="absolute inset-x-0 bottom-0 bg-black/45 pointer-events-none"
                  style={{ height: `${snapshot.cooldowns.attack * 100}%` }}
                />
              )}
              <Swords className="w-7 h-7 sm:w-8 sm:h-8 relative z-10" />
              <span className="text-[10px] sm:text-[11px] font-bold mt-0.5 relative z-10 tracking-wide">
                Attack
              </span>
            </button>
          </div>
        </>
      )}

      {/* ── Dark System Store Modal ── */}
      <ShadowStoreModal
        open={storeOpen}
        tokens={snapshot.tokens}
        crystals={snapshot.crystals}
        playerLevel={snapshot.playerLevel}
        ownedShadows={snapshot.ownedShadows}
        ownedPower={snapshot.ownedPower}
        ownedGems={snapshot.ownedGems}
        ownedStones={snapshot.ownedStones}
        ownedArmors={snapshot.ownedArmors}
        equippedArmor={snapshot.equippedArmor}
        playerAttack={snapshot.playerAttack}
        playerMaxHp={snapshot.playerMaxHp}
        shadowDmgBonusPct={snapshot.shadowDmgBonusPct}
        dmgReductionPct={snapshot.dmgReductionPct}
        lifestealPct={snapshot.lifestealPct}
        storeFeedback={snapshot.storeFeedback}
        onBuyShadow={onBuyShadow}
        onBuyPower={onBuyPower}
        onBuyGem={onBuyGem}
        onBuyArmor={onBuyArmor}
        onEquipArmor={onEquipArmor}
        onBuyStone={onBuyStone}
        onSellItem={onSellItem}
        onClose={() => setStoreOpen(false)}
      />

      <HunterIdModal
        open={hunterIdOpen}
        snapshot={snapshot}
        inspectedProfile={inspectedProfile}
        onSetHunterName={onSetHunterName}
        onInspectProfile={setInspectedProfile}
        onClose={() => {
          setHunterIdOpen(false);
          setInspectedProfile(null);
        }}
      />

      {/* ── Fallen / Defeat Overlay ── */}
      {snapshot.gamePhase === 'dead' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4 pointer-events-auto">
          <div className="hud-panel rounded-2xl p-6 max-w-md w-full text-center border-rose-500/50">
            <Skull className="w-10 h-10 text-rose-400 mx-auto mb-2" />
            <h2 className="font-display text-2xl font-bold text-white mb-1">
              You Have Fallen
            </h2>
            <p className="text-sm text-slate-300 mb-1">
              {snapshot.worldName} · Lv.{snapshot.playerLevel} · {snapshot.tokens}T · {snapshot.crystals}C
            </p>
            <p className="text-xs text-emerald-300 mb-4">
              {snapshot.unlockedWorld > 1
                ? `Progress saved — resume from World ${snapshot.unlockedWorld} in the Lobby.`
                : 'Visit the Store to upgrade Power, Gems, Realm Stones & Shadows.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={onEnterLobby}
                className="rounded-lg px-5 py-2.5 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 text-sm font-bold flex items-center gap-1.5 transition-colors"
              >
                <Home className="w-4 h-4" />
                <span>Return to Lobby</span>
              </button>
              <button
                onClick={onRetryWorld}
                className="rounded-lg px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white transition-colors"
              >
                {snapshot.gameMode === 'openworld'
                  ? 'Re-enter Open World'
                  : `Retry World ${snapshot.worldId}`}
              </button>
              <button
                onClick={() => setStoreOpen(true)}
                className="hud-btn rounded-lg px-4 py-2.5 text-sm font-medium text-amber-200"
              >
                Open Store
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Victory Overlay (All 3 Worlds Cleared!) ── */}
      {snapshot.gamePhase === 'victory' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 pointer-events-auto">
          <div className="hud-panel rounded-2xl p-6 max-w-sm w-full text-center border-amber-400/60">
            <Trophy className="w-11 h-11 text-amber-300 mx-auto mb-2" />
            <h2 className="font-display text-2xl font-bold text-amber-100 mb-1">
              Victory!
            </h2>
            <p className="text-sm text-slate-200 mb-2">
              All 3 Worlds Conquered — Level {snapshot.playerLevel} ({snapshot.playerRank}) · {snapshot.totalKills} Kills
            </p>
            {snapshot.worldClearReward && (
              <p className="text-xs text-amber-300 font-numeric mb-4">
                Reward: +{snapshot.worldClearReward.xpEarned} XP · +{snapshot.worldClearReward.tokensEarned}T · +{snapshot.worldClearReward.crystalsEarned} Crystals
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={onEnterLobby}
                className="rounded-lg px-5 py-2.5 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 text-sm font-bold flex items-center gap-1.5 transition-colors"
              >
                <Home className="w-4 h-4" />
                <span>Return to Lobby</span>
              </button>
              <button
                onClick={() => setStoreOpen(true)}
                className="rounded-lg px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors"
              >
                Open Store ({snapshot.tokens}T · {snapshot.crystals}C)
              </button>
              <button
                onClick={onRestartCampaign}
                className="hud-btn rounded-lg px-4 py-2.5 text-sm font-medium text-slate-200"
              >
                New Game
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
