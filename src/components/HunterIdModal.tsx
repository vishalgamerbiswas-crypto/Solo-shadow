import React, { useEffect, useState } from 'react';
import {
  Edit3,
  Search,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { EngineSnapshot, SharedHunterProfile, WorldId } from '../game/types';

const REGISTRY_KEY = 'dark_system_hunter_registry_v1';

export function encodeHunterProfile(profile: SharedHunterProfile): string {
  try {
    const json = JSON.stringify(profile);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

export function decodeHunterProfile(rawInput: string): SharedHunterProfile | null {
  try {
    let code = rawInput.trim();
    const hashIdx = code.indexOf('#hunter=');
    if (hashIdx !== -1) code = code.slice(hashIdx + '#hunter='.length);
    const ampIdx = code.indexOf('&');
    if (ampIdx !== -1) code = code.slice(0, ampIdx);
    code = code.replace(/-/g, '+').replace(/_/g, '/');
    while (code.length % 4) code += '=';
    const bin = atob(code);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<SharedHunterProfile>;
    if (!parsed || typeof parsed.id !== 'string' || typeof parsed.level !== 'number') {
      return null;
    }
    const uw = parsed.unlockedWorld === 3 ? 3 : parsed.unlockedWorld === 2 ? 2 : 1;
    return {
      id: parsed.id.slice(0, 16),
      name:
        typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name.trim().slice(0, 18)
          : 'Hunter',
      level: Math.max(1, Math.floor(parsed.level)),
      rank: typeof parsed.rank === 'string' ? parsed.rank.slice(0, 16) : 'E Rank',
      xp: Math.max(0, Math.floor(parsed.xp ?? 0)),
      maxXp: Math.max(1, Math.floor(parsed.maxXp ?? 100)),
      atk: Math.max(1, Math.floor(parsed.atk ?? 26)),
      maxHp: Math.max(1, Math.floor(parsed.maxHp ?? 150)),
      maxMp: Math.max(1, Math.floor(parsed.maxMp ?? 100)),
      kills: Math.max(0, Math.floor(parsed.kills ?? 0)),
      shadows: Math.max(0, Math.floor(parsed.shadows ?? 0)),
      cleared: Math.max(0, Math.min(3, Math.floor(parsed.cleared ?? 0))),
      unlockedWorld: uw as WorldId,
    };
  } catch {
    return null;
  }
}

function readRegistry(): Record<string, SharedHunterProfile> {
  try {
    const raw = window.localStorage.getItem(REGISTRY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, SharedHunterProfile>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveHunterProfileToRegistry(profile: SharedHunterProfile): void {
  try {
    const registry = readRegistry();
    registry[profile.id.trim().toUpperCase()] = profile;
    window.localStorage.setItem(REGISTRY_KEY, JSON.stringify(registry));
  } catch {
    // Ignore storage quota errors
  }
}

function buildSnapshotProfile(snap: EngineSnapshot): SharedHunterProfile {
  return {
    id: snap.hunterId,
    name: snap.hunterName,
    level: snap.playerLevel,
    rank: snap.playerRank,
    xp: snap.playerXp,
    maxXp: snap.playerMaxXp,
    atk: snap.playerAttack,
    maxHp: snap.playerMaxHp,
    maxMp: snap.playerMaxMp,
    kills: snap.totalKills,
    shadows: snap.ownedShadowTotal,
    cleared: snap.clearedWorlds.length,
    unlockedWorld: snap.unlockedWorld,
  };
}

interface HunterIdModalProps {
  open: boolean;
  snapshot: EngineSnapshot;
  inspectedProfile: SharedHunterProfile | null;
  onSetHunterName: (name: string) => void;
  onInspectProfile: (profile: SharedHunterProfile | null) => void;
  onClose: () => void;
}

export const HunterIdModal: React.FC<HunterIdModalProps> = ({
  open,
  snapshot,
  inspectedProfile,
  onSetHunterName,
  onInspectProfile,
  onClose,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(snapshot.hunterName);
  const [searchUid, setSearchUid] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(snapshot.hunterName);
  }, [snapshot.hunterName]);

  // Keep player's own live UID profile indexed locally for instant search
  useEffect(() => {
    if (!open || !snapshot.hunterId || snapshot.hunterId === 'DS-0000-00') return;
    saveHunterProfileToRegistry(buildSnapshotProfile(snapshot));
  }, [
    open,
    snapshot.hunterId,
    snapshot.hunterName,
    snapshot.playerLevel,
    snapshot.playerRank,
    snapshot.playerXp,
    snapshot.playerMaxXp,
    snapshot.playerAttack,
    snapshot.playerMaxHp,
    snapshot.playerMaxMp,
    snapshot.totalKills,
    snapshot.ownedShadowTotal,
    snapshot.clearedWorlds.length,
    snapshot.unlockedWorld,
  ]);

  if (!open) return null;

  const isViewingFriend = Boolean(inspectedProfile);
  const activeProfile = inspectedProfile ?? buildSnapshotProfile(snapshot);
  const xpPct = Math.max(
    0,
    Math.min(100, (activeProfile.xp / Math.max(1, activeProfile.maxXp)) * 100),
  );
  const xpNeeded = Math.max(0, activeProfile.maxXp - activeProfile.xp);

  const handleSaveName = () => {
    const trimmed = nameDraft.trim();
    if (trimmed.length >= 2) {
      onSetHunterName(trimmed);
    }
    setEditingName(false);
  };

  const handleUidSearch = () => {
    const query = searchUid.trim();
    if (!query) {
      setSearchError('Enter a Hunter UID to search (e.g. DS-1234-AB).');
      return;
    }

    const normalized = query.toUpperCase();
    const ownProfile = buildSnapshotProfile(snapshot);

    if (normalized === ownProfile.id.toUpperCase()) {
      setSearchError(null);
      setSearchUid('');
      onInspectProfile(null);
      return;
    }

    const registry = readRegistry();
    const found = registry[normalized];
    if (found) {
      setSearchError(null);
      setSearchUid('');
      onInspectProfile(found);
      return;
    }

    setSearchError(`No Hunter profile found for UID "${query}".`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 sm:p-5 pointer-events-auto">
      <div className="hud-panel rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto border-violet-400/60 shadow-[0_0_48px_rgba(124,58,237,0.3)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <Shield className="w-5 h-5 text-violet-300 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold tracking-wider text-white truncate">
                {isViewingFriend ? 'HUNTER PROFILE' : 'HUNTER ID CARD'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {isViewingFriend
                  ? `Showing ${activeProfile.name}'s UID, level & stats`
                  : 'Check your level progress or search any Hunter by UID'}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setSearchError(null);
              if (isViewingFriend) onInspectProfile(null);
              onClose();
            }}
            className="hud-btn rounded-lg p-1.5 text-slate-300 hover:text-white cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Showcase Card */}
        <div className="p-4 sm:p-5 space-y-4">
          <div
            className="relative overflow-hidden rounded-2xl p-4 sm:p-5 border border-violet-300/45"
            style={{
              background:
                'linear-gradient(135deg, rgba(28,19,54,0.96) 0%, rgba(15,20,38,0.98) 58%, rgba(36,24,64,0.95) 100%)',
            }}
          >
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500 via-amber-300 to-sky-400"
            />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-violet-600/80 to-indigo-950 border border-amber-300/60 flex flex-col items-center justify-center shrink-0">
                  <span className="font-numeric text-[10px] text-amber-200 uppercase leading-none">
                    LV
                  </span>
                  <span className="font-display text-2xl font-bold text-white leading-none mt-0.5">
                    {activeProfile.level}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  {!isViewingFriend && editingName ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={nameDraft}
                        maxLength={18}
                        onChange={(e) => setNameDraft(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                        className="w-full max-w-[170px] rounded-lg bg-slate-900 border border-violet-400/70 px-2 py-1 text-sm font-bold text-white outline-none"
                        autoFocus
                      />
                      <button
                        onClick={handleSaveName}
                        className="rounded-lg px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                        {activeProfile.name}
                      </h3>
                      {!isViewingFriend && (
                        <button
                          onClick={() => setEditingName(true)}
                          className="p-1 text-slate-400 hover:text-amber-300 cursor-pointer"
                          title="Edit Hunter Name"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="rounded px-2 py-0.5 bg-amber-500/20 border border-amber-400/50 font-numeric text-[10px] font-bold text-amber-200">
                      {activeProfile.rank}
                    </span>
                    <span className="rounded px-2 py-0.5 bg-violet-500/20 border border-violet-300/40 text-xs font-numeric font-bold text-violet-100 select-all">
                      UID: {activeProfile.id}
                    </span>
                  </div>
                </div>
              </div>

              <div className="hidden sm:flex flex-col items-end shrink-0 text-right">
                <span className="text-[10px] uppercase tracking-wider text-slate-400">
                  World Access
                </span>
                <span className="font-numeric text-xs font-bold text-sky-300 mt-0.5">
                  World {activeProfile.unlockedWorld}/3
                </span>
              </div>
            </div>

            {/* Level & Exact Next-Level XP Bar */}
            <div className="mt-4 rounded-xl bg-black/40 border border-white/10 p-3">
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Next Level Progress (Lv.{activeProfile.level + 1})
                </span>
                <span className="font-numeric text-xs text-slate-200">
                  {activeProfile.xp} / {activeProfile.maxXp} XP
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-900 rounded-full overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-200 transition-all duration-300"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] font-numeric">
                <span className="text-slate-400">{Math.round(xpPct)}% complete</span>
                <span className="text-emerald-300 font-semibold">
                  {xpNeeded} XP needed for Lv.{activeProfile.level + 1}
                </span>
              </div>
            </div>

            {/* Core Combat Stats */}
            <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2">
              {[
                { label: 'ATK', value: activeProfile.atk, icon: Swords, cls: 'text-amber-300' },
                { label: 'HP', value: activeProfile.maxHp, icon: Shield, cls: 'text-rose-300' },
                { label: 'MP', value: activeProfile.maxMp, icon: Sparkles, cls: 'text-sky-300' },
                { label: 'Kills', value: activeProfile.kills, icon: Skull, cls: 'text-slate-200' },
                { label: 'Shadows', value: activeProfile.shadows, icon: Users, cls: 'text-violet-300' },
                { label: 'Cleared', value: `${activeProfile.cleared}/3`, icon: Trophy, cls: 'text-emerald-300' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl bg-[#0d1221]/90 border border-white/10 px-2 py-2 text-center"
                >
                  <stat.icon className={`w-3.5 h-3.5 mx-auto mb-0.5 ${stat.cls}`} />
                  <div className="font-numeric text-xs font-bold text-white leading-none">
                    {stat.value}
                  </div>
                  <div className="text-[9px] text-slate-400 mt-1 uppercase tracking-wide">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {isViewingFriend ? (
            <button
              onClick={() => onInspectProfile(null)}
              className="w-full rounded-xl py-2.5 bg-violet-600 hover:bg-violet-500 text-sm font-bold text-white transition-colors cursor-pointer"
            >
              Back to My Hunter ID
            </button>
          ) : (
            <div className="rounded-xl bg-black/40 border border-violet-400/30 p-3.5">
              <div className="text-xs font-semibold text-violet-100 mb-2 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-sky-300" />
                Search Hunter UID
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={searchUid}
                  onChange={(e) => {
                    setSearchUid(e.target.value);
                    if (searchError) setSearchError(null);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && handleUidSearch()}
                  placeholder="Enter UID (e.g. DS-1234-AB)"
                  className="flex-1 min-w-0 rounded-lg bg-[#0d111d] border border-white/15 focus:border-sky-400/70 px-3 py-2 text-xs sm:text-sm font-numeric text-white placeholder:text-slate-500 outline-none"
                />
                <button
                  onClick={handleUidSearch}
                  className="rounded-lg px-4 py-2 bg-sky-600 hover:bg-sky-500 text-xs sm:text-sm font-bold text-white flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Search</span>
                </button>
              </div>
              {searchError && (
                <p className="mt-2 text-[11px] text-rose-300">{searchError}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
