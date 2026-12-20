import React, { useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Gem,
  IdCard,
  Lock,
  Play,
  RotateCcw,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import {
  EngineSnapshot,
  GameMode,
  GraphicsQuality,
  HeroAnimState,
  WorldId,
  ARMOR_STORE_CATALOG,
} from '../game/types';
import { WORLD_THEMES } from '../game/world/worldThemes';
import earthGlobeImg from '../assets/images/earth_globe_icon_1797682125195.jpg';

interface LobbyScreenProps {
  snapshot: EngineSnapshot;
  onStartGame: (worldId?: WorldId) => void;
  onStartOpenWorld: () => void;
  onSelectWorld: (worldId: WorldId) => void;
  onSelectMode: (mode: GameMode) => void;
  onOpenStore: () => void;
  onOpenArmor: () => void;
  onOpenHunterId: () => void;
  onToggleShadows: () => void;
  onTriggerPose: (pose: HeroAnimState) => void;
  onQualityChange: (quality: GraphicsQuality) => void;
  onResetProgress: () => void;
}

const WORLD_IDS: WorldId[] = [1, 2, 3];

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  snapshot,
  onStartGame,
  onStartOpenWorld,
  onSelectWorld,
  onSelectMode,
  onOpenStore,
  onOpenArmor,
  onOpenHunterId,
  onToggleShadows,
  onTriggerPose,
  onQualityChange,
  onResetProgress,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const equippedArmorInfo =
    ARMOR_STORE_CATALOG.find((a) => a.id === snapshot.equippedArmor) ?? ARMOR_STORE_CATALOG[0];

  const xpPct = Math.max(
    0,
    Math.min(100, (snapshot.playerXp / Math.max(1, snapshot.playerMaxXp)) * 100),
  );
  const isOpenWorldMode = snapshot.selectedLobbyMode === 'openworld';
  const selectedTheme = WORLD_THEMES[snapshot.selectedLobbyWorld];
  const isSelectedCleared = snapshot.clearedWorlds.includes(snapshot.selectedLobbyWorld);

  const handleSquadToggle = () => {
    if (snapshot.ownedShadowTotal <= 0) {
      onOpenStore();
      return;
    }
    onToggleShadows();
  };

  const handlePoseToggle = () => {
    const nextPose: HeroAnimState = snapshot.animState === 'victory' ? 'idle' : 'victory';
    onTriggerPose(nextPose);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Subtle dark vignette edges so the center 3D hero showcase pops cleanly */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none -z-10"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(11,13,20,0) 42%, rgba(8,10,18,0.58) 100%)',
        }}
      />

      {/* ── Top Bar: Clickable Hunter ID Profile (Left) & Currency/Quality (Right) ── */}
      <div className="flex items-start justify-between gap-3">
        <button
          onClick={onOpenHunterId}
          title="Tap to view & share your Hunter ID Card"
          className="hud-panel rounded-2xl px-3.5 py-2.5 flex items-center gap-3 pointer-events-auto max-w-[330px] text-left hover:border-violet-300/75 transition-colors cursor-pointer group"
        >
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-700/90 to-indigo-950 border border-violet-300/60 group-hover:border-amber-300/80 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-violet-100" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm sm:text-base font-bold tracking-wider text-white truncate">
                {snapshot.hunterName}
              </span>
              <span className="rounded px-1.5 py-0.5 bg-violet-500/25 border border-violet-400/50 font-numeric text-[10px] font-bold text-violet-200 whitespace-nowrap flex items-center gap-1">
                <IdCard className="w-2.5 h-2.5" />
                {snapshot.playerRank}
              </span>
            </div>

            <div className="mt-1 flex items-center gap-2">
              <span className="font-numeric text-[11px] font-bold text-amber-300 shrink-0">
                Lv.{snapshot.playerLevel}
              </span>
              <div className="h-1.5 flex-1 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-yellow-300"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <span className="font-numeric text-[10px] text-slate-300 shrink-0">
                {snapshot.playerXp}/{snapshot.playerMaxXp}
              </span>
            </div>

            <div className="mt-1 flex items-center gap-2 text-[10px] font-numeric text-slate-300">
              <span className="text-violet-200">{snapshot.hunterId}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>ATK {snapshot.playerAttack}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-emerald-300">View ID</span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onOpenStore}
            className="rounded-xl px-2.5 sm:px-3 py-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/65 text-amber-100 flex items-center gap-1.5 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
            title="Open Store (Tokens)"
          >
            <Coins className="w-4 h-4 text-amber-300" />
            <span className="font-numeric">{snapshot.tokens}</span>
          </button>
          <button
            onClick={onOpenStore}
            className="rounded-xl px-2.5 sm:px-3 py-2 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/65 text-sky-100 flex items-center gap-1.5 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
            title="Open Gem & Realm Stones Store (Crystals)"
          >
            <Gem className="w-4 h-4 text-sky-300" />
            <span className="font-numeric">{snapshot.crystals}</span>
          </button>

          <div className="hidden md:flex hud-panel rounded-xl p-1 items-center gap-0.5">
            {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                onClick={() => onQualityChange(q)}
                className={`px-2.5 py-1 text-[10px] font-semibold rounded-lg capitalize whitespace-nowrap transition-colors ${
                  snapshot.quality === q
                    ? 'bg-violet-600/85 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {q === 'medium' ? 'Med' : q}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Middle Row: Left Vertical Menu Rail & Right World Selector ── */}
      <div className="flex items-center justify-between gap-3 my-auto py-2">
        {/* Left Vertical Menu Rail (Free Fire Lobby Style) */}
        <div className="pointer-events-auto flex flex-col gap-2 w-[132px] sm:w-[158px]">
          <button
            onClick={onOpenStore}
            className="hud-btn rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-left border-amber-400/45 hover:border-amber-300/80"
          >
            <span className="flex items-center gap-2 min-w-0">
              <ShoppingBag className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="text-xs font-bold text-white truncate">Store</span>
            </span>
            <span className="font-numeric text-[10px] text-amber-200 shrink-0">
              {snapshot.ownedShadowTotal}/12
            </span>
          </button>

          <button
            onClick={onOpenArmor}
            className="hud-btn rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-left border-sky-400/45 hover:border-sky-300/80"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Shield className="w-4 h-4 text-sky-300 shrink-0" />
              <span className="text-xs font-bold text-white truncate">Armor</span>
            </span>
            <span className="text-[10px] text-sky-200 shrink-0">
              {equippedArmorInfo.tier === 'Standard' ? `${snapshot.ownedArmors.length}/6` : equippedArmorInfo.tier}
            </span>
          </button>

          <button
            onClick={handleSquadToggle}
            className={`hud-btn rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-left ${
              snapshot.shadowsSummoned && snapshot.ownedShadowTotal > 0 ? 'hud-btn-active' : ''
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Users className="w-4 h-4 text-violet-300 shrink-0" />
              <span className="text-xs font-semibold text-white truncate">
                {snapshot.ownedShadowTotal === 0 ? 'Buy Squad' : 'Squad'}
              </span>
            </span>
            <span className="font-numeric text-[10px] text-slate-300 shrink-0">
              {snapshot.ownedShadowTotal === 0
                ? '0'
                : snapshot.shadowsSummoned
                ? 'ON'
                : 'OFF'}
            </span>
          </button>

          <button
            onClick={handlePoseToggle}
            className={`hud-btn rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-left ${
              snapshot.animState === 'victory' ? 'hud-btn-active' : ''
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-fuchsia-300 shrink-0" />
              <span className="text-xs font-semibold text-white truncate">Pose</span>
            </span>
            <span className="text-[10px] text-slate-300 shrink-0 capitalize">
              {snapshot.animState === 'victory' ? 'Hero' : 'Idle'}
            </span>
          </button>

          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="hud-btn rounded-xl px-3 py-2 flex items-center gap-2 text-left text-slate-300 hover:text-rose-200"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[11px] font-medium truncate">Reset Save</span>
            </button>
          ) : (
            <div className="hud-panel rounded-xl p-2 border-rose-500/50 flex flex-col gap-1.5">
              <span className="text-[10px] font-semibold text-rose-200 text-center">
                Reset worlds? (Gold, Diamonds &amp; Store items stay safe)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    setConfirmReset(false);
                    onResetProgress();
                  }}
                  className="flex-1 rounded-lg py-1 bg-rose-600 hover:bg-rose-500 text-[10px] font-bold text-white"
                >
                  Yes
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 hud-btn rounded-lg py-1 text-[10px] font-medium text-slate-200"
                >
                  No
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Mode Switcher (Dungeon vs Open World Map) */}
        <div className="pointer-events-auto hidden sm:flex flex-col gap-2 w-[262px] lg:w-[286px]">
          <div className="hud-panel rounded-2xl p-3 border-violet-400/35">
            {/* Dual-Mode Tabs: Dungeon vs World Map */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/45 border border-white/10 mb-2.5">
              <button
                onClick={() => onSelectMode('dungeon')}
                className={`rounded-lg py-1.5 px-2 text-[11px] font-display font-bold tracking-wide flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  !isOpenWorldMode
                    ? 'bg-violet-600/90 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Dungeon</span>
              </button>
              <button
                onClick={() => onSelectMode('openworld')}
                className={`rounded-lg py-1.5 px-2 text-[11px] font-display font-bold tracking-wide flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  isOpenWorldMode
                    ? 'bg-sky-600/90 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <img
                  src={earthGlobeImg}
                  alt="Earth"
                  className="w-4 h-4 rounded-full object-cover border border-sky-300/75 shrink-0"
                />
                <span>World Map</span>
              </button>
            </div>

            {isOpenWorldMode ? (
              <div className="rounded-xl p-3 bg-gradient-to-br from-sky-950/85 via-[#0f192b] to-indigo-950/80 border border-sky-400/55">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-sky-100 flex items-center gap-2">
                    <img
                      src={earthGlobeImg}
                      alt="Earth"
                      className="w-6 h-6 rounded-full object-cover border border-sky-300/80 shadow-[0_0_10px_rgba(56,189,248,0.5)] shrink-0"
                    />
                    Ashen Valley
                  </span>
                  <span className="rounded px-1.5 py-0.5 bg-sky-500/25 border border-sky-400/50 text-[10px] font-bold text-sky-200">
                    Open World
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-300 leading-snug">
                  Free-roam valley with scattered packs of roaming enemies that keep respawning for endless XP, Token &amp; Crystal farming.
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[10px] font-numeric">
                  <div className="rounded-lg bg-black/40 border border-white/10 px-2 py-1.5">
                    <div className="text-slate-400">Active Mobs</div>
                    <div className="text-amber-300 font-bold">18 Respawning</div>
                  </div>
                  <div className="rounded-lg bg-black/40 border border-white/10 px-2 py-1.5">
                    <div className="text-slate-400">Valley Kills</div>
                    <div className="text-emerald-300 font-bold">{snapshot.openWorldKills}</div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-display text-xs font-bold tracking-wider text-white uppercase">
                    Dungeon Worlds
                  </span>
                  <span className="font-numeric text-[10px] text-violet-300">
                    Unlocked {snapshot.unlockedWorld}/3
                  </span>
                </div>

                {snapshot.unlockedWorld > 1 && (
                  <div className="mb-2 rounded-lg bg-emerald-500/15 border border-emerald-400/40 px-2.5 py-1.5 text-[10px] font-medium text-emerald-200">
                    Resume ready at <strong className="text-white">World {snapshot.unlockedWorld}</strong>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  {WORLD_IDS.map((wId) => {
                    const theme = WORLD_THEMES[wId];
                    const isUnlocked = wId <= snapshot.unlockedWorld;
                    const isCleared = snapshot.clearedWorlds.includes(wId);
                    const isSelected = snapshot.selectedLobbyWorld === wId;
                    const shortTitle = theme.name.replace(`World ${wId} · `, '');

                    return (
                      <button
                        key={wId}
                        onClick={() => isUnlocked && onSelectWorld(wId)}
                        disabled={!isUnlocked}
                        className={`rounded-xl px-3 py-2.5 text-left border transition-all ${
                          isSelected
                            ? 'bg-violet-700/45 border-violet-300/85 shadow-[0_0_16px_rgba(139,92,246,0.3)]'
                            : isUnlocked
                            ? 'bg-[#121626]/90 border-white/12 hover:border-violet-400/55 cursor-pointer'
                            : 'bg-[#0b0e18]/80 border-white/5 opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isCleared ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : !isUnlocked ? (
                              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            ) : (
                              <Swords className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                            )}
                            <span className="text-xs font-bold text-white truncate">
                              W{wId} · {shortTitle}
                            </span>
                          </div>
                          <span
                            className={`text-[10px] font-semibold shrink-0 ${
                              isCleared
                                ? 'text-emerald-300'
                                : isUnlocked
                                ? 'text-amber-300'
                                : 'text-slate-400'
                            }`}
                          >
                            {isCleared ? 'Cleared' : isUnlocked ? 'Ready' : 'Locked'}
                          </span>
                        </div>

                        <div className="mt-1 flex items-center justify-between text-[10px] font-numeric text-slate-300">
                          <span>{theme.enemies.length} Enemies</span>
                          <span>
                            +{theme.clearXpReward} XP · +{theme.clearTokenReward}T
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── Bottom Row: Helper Hint & Mobile World Pills (Left) + Big PLAY Button (Right) ── */}
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          {/* Mobile compact mode & world selector pills */}
          <div className="flex sm:hidden flex-wrap items-center gap-1.5 pointer-events-auto">
            <button
              onClick={() => onSelectMode('openworld')}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1.5 border ${
                isOpenWorldMode
                  ? 'bg-sky-600/90 border-sky-300 text-white'
                  : 'hud-panel text-sky-200 border-sky-400/35'
              }`}
            >
              <img
                src={earthGlobeImg}
                alt="Earth"
                className="w-4 h-4 rounded-full object-cover border border-sky-300/75 shrink-0"
              />
              <span>Open World</span>
            </button>
            {WORLD_IDS.map((wId) => {
              const isUnlocked = wId <= snapshot.unlockedWorld;
              const isSelected = !isOpenWorldMode && snapshot.selectedLobbyWorld === wId;
              return (
                <button
                  key={wId}
                  onClick={() => isUnlocked && onSelectWorld(wId)}
                  disabled={!isUnlocked}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1 border ${
                    isSelected
                      ? 'bg-violet-600/85 border-violet-300 text-white'
                      : isUnlocked
                      ? 'hud-panel text-slate-200 border-white/15'
                      : 'bg-black/60 text-slate-500 border-white/5'
                  }`}
                >
                  {!isUnlocked && <Lock className="w-3 h-3" />}
                  <span>W{wId}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-300/90 hud-panel rounded-xl px-3 py-1.5 w-fit">
            <span>Drag horizontally to rotate hero</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-violet-200 font-medium">
              {snapshot.ownedShadowTotal > 0
                ? `${snapshot.ownedShadowTotal} Shadow${snapshot.ownedShadowTotal === 1 ? '' : 's'} Ready`
                : 'No Shadows Yet'}
            </span>
          </div>
        </div>

        {/* Free Fire Signature Bold PLAY / START Button */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="text-[11px] font-medium text-slate-200/90 pr-1">
            {isOpenWorldMode ? (
              <>
                Mode: <span className="text-sky-300 font-semibold">Open World · Ashen Valley</span>
              </>
            ) : (
              <>
                {isSelectedCleared ? 'Replay' : 'Continue'}:{' '}
                <span className="text-amber-200 font-semibold">{selectedTheme.name}</span>
              </>
            )}
          </div>
          <button
            onClick={() =>
              isOpenWorldMode
                ? onStartOpenWorld()
                : onStartGame(snapshot.selectedLobbyWorld)
            }
            className={`group relative rounded-2xl px-7 sm:px-10 py-3.5 sm:py-4 font-display font-bold tracking-wider transition-transform active:scale-95 flex items-center gap-2.5 cursor-pointer ${
              isOpenWorldMode
                ? 'bg-gradient-to-r from-sky-500 via-cyan-400 to-teal-300 hover:from-sky-400 hover:to-teal-200 text-slate-950 shadow-[0_0_28px_rgba(56,189,248,0.48)]'
                : 'bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 hover:from-amber-400 hover:to-yellow-200 text-slate-950 shadow-[0_0_28px_rgba(245,158,11,0.48)]'
            }`}
          >
            <Play className="w-5 h-5 fill-slate-950" />
            <span className="text-base sm:text-xl leading-none">
              {isOpenWorldMode ? 'ENTER WORLD' : 'START'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
