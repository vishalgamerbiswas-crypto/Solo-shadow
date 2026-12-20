import React, { useState } from 'react';
import {
  Check,
  Coins,
  Flame,
  Gem,
  Lock,
  Shield,
  Sparkles,
  Tag,
  Users,
  X,
} from 'lucide-react';
import {
  ARMOR_STORE_CATALOG,
  ArmorId,
  GEM_STORE_CATALOG,
  GemId,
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
  StoreCategory,
  StoreCurrency,
  getShadowCost,
} from '../game/types';
import { StoreItemArt, StoreArtId } from './StoreItemArt';

interface ShadowStoreModalProps {
  open: boolean;
  initialTab?: StoreCategory;
  tokens: number;
  crystals: number;
  playerLevel: number;
  ownedShadows: OwnedShadowCounts;
  ownedPower: OwnedPowerLevels;
  ownedGems: OwnedGemLevels;
  ownedStones: OwnedStoneCounts;
  ownedArmors: ArmorId[];
  equippedArmor: ArmorId;
  playerAttack: number;
  playerMaxHp: number;
  shadowDmgBonusPct: number;
  dmgReductionPct: number;
  lifestealPct: number;
  storeFeedback: string | null;
  onBuyShadow: (shadowClass: ShadowClass) => void;
  onBuyPower: (id: PowerItemId) => void;
  onBuyGem: (id: GemId) => void;
  onBuyArmor: (id: ArmorId) => void;
  onEquipArmor: (id: ArmorId) => void;
  onBuyStone: (id: RealmStoneId) => void;
  onSellItem: (category: 'gem' | 'power' | 'stone' | 'armor' | 'shadow', itemId: string) => void;
  onClose: () => void;
}

const TABS: { id: StoreCategory; label: string; icon: React.ReactNode }[] = [
  { id: 'shadows', label: 'Shadows', icon: <Users className="w-3.5 h-3.5" /> },
  { id: 'power', label: 'Power Store', icon: <Flame className="w-3.5 h-3.5" /> },
  { id: 'gems', label: 'Gem Store', icon: <Gem className="w-3.5 h-3.5" /> },
  { id: 'armor', label: 'Armor', icon: <Shield className="w-3.5 h-3.5" /> },
  { id: 'stones', label: 'Realm Stones', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { id: 'sell', label: 'Sell', icon: <Tag className="w-3.5 h-3.5" /> },
];

export const ShadowStoreModal: React.FC<ShadowStoreModalProps> = ({
  open,
  initialTab = 'shadows',
  tokens,
  crystals,
  playerLevel,
  ownedShadows,
  ownedPower,
  ownedGems,
  ownedStones,
  ownedArmors,
  equippedArmor,
  playerAttack,
  playerMaxHp,
  shadowDmgBonusPct,
  dmgReductionPct,
  lifestealPct,
  storeFeedback,
  onBuyShadow,
  onBuyPower,
  onBuyGem,
  onBuyArmor,
  onEquipArmor,
  onBuyStone,
  onSellItem,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<StoreCategory>(initialTab);

  if (!open) return null;

  const totalOwnedShadows = Object.values(ownedShadows).reduce((sum, n) => sum + n, 0);

  const sellableEntries: {
    key: string;
    category: 'gem' | 'power' | 'stone' | 'armor' | 'shadow';
    itemId: string;
    artId: StoreArtId;
    name: string;
    badge: string;
    countLabel: string;
    refund: number;
    currency: StoreCurrency;
    blockedReason?: string;
  }[] = [];

  for (const g of GEM_STORE_CATALOG) {
    const count = ownedGems[g.id] ?? 0;
    if (count > 0) {
      sellableEntries.push({
        key: `gem_${g.id}`,
        category: 'gem',
        itemId: g.id,
        artId: g.id,
        name: g.name,
        badge: 'Gem',
        countLabel: `x${count}`,
        refund: Math.max(1, Math.round((g.cost + (count - 1) * 10) * 0.6)),
        currency: g.currency,
      });
    }
  }
  for (const p of POWER_STORE_CATALOG) {
    const count = ownedPower[p.id] ?? 0;
    if (count > 0 && !p.isConsumable) {
      sellableEntries.push({
        key: `power_${p.id}`,
        category: 'power',
        itemId: p.id,
        artId: p.id,
        name: p.name,
        badge: 'Power',
        countLabel: `Lv.${count}`,
        refund: Math.max(1, Math.round((p.cost + (count - 1) * 12) * 0.6)),
        currency: p.currency,
      });
    }
  }
  for (const s of REALM_STONE_CATALOG) {
    const count = ownedStones[s.id] ?? 0;
    if (count > 0 && !s.isExchange && !s.isConsumable) {
      sellableEntries.push({
        key: `stone_${s.id}`,
        category: 'stone',
        itemId: s.id,
        artId: s.id,
        name: s.name,
        badge: 'Stone',
        countLabel: `x${count}`,
        refund: Math.max(1, Math.round(s.cost * 0.6)),
        currency: s.currency,
      });
    }
  }
  for (const a of ARMOR_STORE_CATALOG) {
    if (a.id !== 'hunter_coat' && ownedArmors.includes(a.id)) {
      sellableEntries.push({
        key: `armor_${a.id}`,
        category: 'armor',
        itemId: a.id,
        artId: a.id,
        name: a.name,
        badge: 'Armor',
        countLabel: a.tier,
        refund: Math.max(1, Math.round(a.cost * 0.6)),
        currency: a.currency,
        blockedReason: equippedArmor === a.id ? 'Equipped' : undefined,
      });
    }
  }
  for (const sh of SHADOW_STORE_CATALOG) {
    const count = ownedShadows[sh.shadowClass] ?? 0;
    if (count > 0) {
      sellableEntries.push({
        key: `shadow_${sh.shadowClass}`,
        category: 'shadow',
        itemId: sh.shadowClass,
        artId: sh.shadowClass,
        name: sh.name,
        badge: 'Shadow',
        countLabel: `x${count}`,
        refund: Math.max(1, Math.round(getShadowCost(sh, count - 1) * 0.6)),
        currency: sh.currency,
      });
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 sm:p-4 pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="hud-panel rounded-2xl max-w-3xl w-full border border-violet-400/45 overflow-hidden shadow-2xl flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Dual Currency (Tokens & Mana Crystals) */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-white tracking-wide">
              DARK SYSTEM STORE
            </h2>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Shadows, Power, 12 Gems, Armor Sets, Realm Stones &amp; Item Sell Desk
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 rounded-lg bg-amber-500/15 border border-amber-400/50 px-2.5 py-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span className="font-numeric text-xs sm:text-sm font-bold text-amber-200">
                {tokens}
              </span>
              <span className="text-[10px] text-amber-300/85 hidden sm:inline">Tokens</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-sky-500/15 border border-sky-400/50 px-2.5 py-1.5">
              <Gem className="w-3.5 h-3.5 text-sky-300" />
              <span className="font-numeric text-xs sm:text-sm font-bold text-sky-200">
                {crystals}
              </span>
              <span className="text-[10px] text-sky-300/85 hidden sm:inline">Crystals</span>
            </div>
            <button
              onClick={onClose}
              aria-label="Close Store"
              className="hud-btn rounded-lg p-1.5 text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 px-4 sm:px-5 pt-3 pb-2 border-b border-white/10 overflow-x-auto no-scrollbar">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap border transition-colors cursor-pointer ${
                  active
                    ? 'bg-violet-600/80 border-violet-300/80 text-white'
                    : 'bg-[#111524] border-white/10 text-slate-300 hover:border-violet-400/50 hover:text-white'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Compact Live Stats Strip */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 sm:px-5 py-2 bg-[#0d111d] border-b border-white/5 text-[10px] sm:text-[11px] font-numeric text-slate-300">
          <span>
            ATK <strong className="text-amber-200">{playerAttack}</strong>
          </span>
          <span>
            HP <strong className="text-rose-200">{playerMaxHp}</strong>
          </span>
          <span>
            Army <strong className="text-violet-200">{totalOwnedShadows}/12</strong>
          </span>
          {shadowDmgBonusPct > 0 && (
            <span>
              Shadow DMG <strong className="text-fuchsia-300">+{shadowDmgBonusPct}%</strong>
            </span>
          )}
          {dmgReductionPct > 0 && (
            <span>
              Guard <strong className="text-slate-100">-{dmgReductionPct}%</strong>
            </span>
          )}
          {lifestealPct > 0 && (
            <span>
              Lifesteal <strong className="text-emerald-300">{lifestealPct}%</strong>
            </span>
          )}
        </div>

        {/* Feedback Banner */}
        {storeFeedback && (
          <div className="mx-4 sm:mx-5 mt-3 rounded-lg bg-violet-600/25 border border-violet-400/50 px-3 py-2 text-xs font-medium text-violet-100">
            {storeFeedback}
          </div>
        )}

        {/* Active Category Content Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 sm:p-5 overflow-y-auto flex-1">
          {activeTab === 'shadows' && (
            <div className="sm:col-span-2 rounded-xl bg-violet-950/40 border border-violet-400/30 px-3 py-2 text-[11px] text-violet-100/90 flex items-center justify-between gap-2">
              <span>
                Shadows are rare monarchs&apos; relics: prices rise sharply with each extra summon. Elite classes require higher Hunter Level &amp; Mana Crystals.
              </span>
              <span className="font-numeric text-amber-200 whitespace-nowrap shrink-0">
                Lv.{playerLevel}
              </span>
            </div>
          )}

          {activeTab === 'shadows' &&
            SHADOW_STORE_CATALOG.map((item) => {
              const owned = ownedShadows[item.shadowClass] ?? 0;
              const maxed = owned >= item.maxOwned;
              const locked = playerLevel < item.minLevel;
              const price = getShadowCost(item, owned);
              const isTokensCost = item.currency === 'tokens';
              const canAfford = (isTokensCost ? tokens : crystals) >= price;

              return (
                <div
                  key={item.shadowClass}
                  className={`rounded-xl bg-[#111524] border transition-colors p-3 flex items-center gap-3 ${
                    locked
                      ? 'border-white/10 opacity-85'
                      : 'border-white/10 hover:border-violet-400/45'
                  }`}
                >
                  <div className="relative shrink-0">
                    <StoreItemArt id={item.shadowClass} className="w-16 h-16 sm:w-[70px] sm:h-[70px]" />
                    {locked && (
                      <div className="absolute inset-0 rounded-xl bg-black/62 flex flex-col items-center justify-center text-amber-200">
                        <Lock className="w-4 h-4" />
                        <span className="font-numeric text-[9px] font-bold mt-0.5">
                          LV.{item.minLevel}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-white truncate">
                            {item.name}
                          </span>
                          {locked ? (
                            <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40 shrink-0">
                              Lv.{item.minLevel} Req
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-200 shrink-0">
                              {isTokensCost ? 'Starter' : 'Elite'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {item.role}
                        </div>
                      </div>
                      <span className="font-numeric text-[11px] text-violet-200 whitespace-nowrap shrink-0">
                        {owned}/{item.maxOwned}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                      <span>
                        {item.attackType} · DMG{' '}
                        <strong className="font-numeric text-violet-200">
                          {item.damage}+
                        </strong>
                      </span>
                      <button
                        onClick={() => onBuyShadow(item.shadowClass)}
                        disabled={maxed || locked || !canAfford}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                          maxed
                            ? 'bg-emerald-900/40 border border-emerald-500/40 text-emerald-300 cursor-default'
                            : locked
                            ? 'bg-slate-800/90 border border-amber-400/30 text-amber-200/80 cursor-not-allowed'
                            : canAfford
                            ? isTokensCost
                              ? 'bg-violet-600 hover:bg-violet-500 text-white cursor-pointer'
                              : 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800/80 border border-white/10 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {maxed ? (
                          <span>Maxed</span>
                        ) : locked ? (
                          <>
                            <Lock className="w-3 h-3" />
                            <span>Lv.{item.minLevel}</span>
                          </>
                        ) : (
                          <>
                            {isTokensCost ? (
                              <Coins className="w-3.5 h-3.5 text-amber-300" />
                            ) : (
                              <Gem className="w-3.5 h-3.5" />
                            )}
                            <span className="font-numeric">{price}</span>
                            <span>Buy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

          {activeTab === 'power' &&
            POWER_STORE_CATALOG.map((item) => {
              const lv = ownedPower[item.id] ?? 0;
              const maxed = !item.isConsumable && lv >= item.maxLevel;
              const price = item.isConsumable ? item.cost : item.cost + lv * 12;
              const canAfford = (item.currency === 'tokens' ? tokens : crystals) >= price;

              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-[#111524] border border-white/10 hover:border-amber-400/40 transition-colors p-3 flex items-center gap-3"
                >
                  <StoreItemArt id={item.id} className="w-16 h-16 sm:w-[70px] sm:h-[70px]" />
                  <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-slate-400 leading-tight">
                          {item.effect}
                        </div>
                      </div>
                      <span className="font-numeric text-[11px] text-amber-200/90 whitespace-nowrap shrink-0">
                        {item.isConsumable ? `x${lv}` : `Lv.${lv}/${item.maxLevel}`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                      <span className="text-slate-400 truncate">
                        {item.isConsumable ? 'Instant Use' : 'Permanent'}
                      </span>
                      <button
                        onClick={() => onBuyPower(item.id)}
                        disabled={maxed || !canAfford}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                          maxed
                            ? 'bg-emerald-900/40 border border-emerald-500/40 text-emerald-300 cursor-default'
                            : canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800/80 border border-white/10 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {maxed ? (
                          <span>Maxed</span>
                        ) : (
                          <>
                            <Coins className="w-3.5 h-3.5" />
                            <span className="font-numeric">{price}</span>
                            <span>{item.isConsumable ? 'Use' : 'Upgrade'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

          {activeTab === 'gems' &&
            GEM_STORE_CATALOG.map((item) => {
              const lv = ownedGems[item.id] ?? 0;
              const maxed = lv >= item.maxLevel;
              const price = item.cost + lv * 10;
              const canAfford = crystals >= price;

              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-[#111524] border border-white/10 hover:border-sky-400/40 transition-colors p-3 flex items-center gap-3"
                >
                  <StoreItemArt id={item.id} className="w-16 h-16 sm:w-[70px] sm:h-[70px]" />
                  <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-white truncate">
                            {item.name}
                          </span>
                          <span
                            className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded shrink-0"
                            style={{
                              backgroundColor: `${item.colorHex}20`,
                              color: item.colorHex,
                            }}
                          >
                            {item.tier}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 leading-tight">
                          {item.effect}
                        </div>
                      </div>
                      <span className="font-numeric text-[11px] text-sky-200 whitespace-nowrap shrink-0">
                        T{lv}/{item.maxLevel}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                      <span className="text-slate-400 truncate">Permanent Gem</span>
                      <button
                        onClick={() => onBuyGem(item.id)}
                        disabled={maxed || !canAfford}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                          maxed
                            ? 'bg-emerald-900/40 border border-emerald-500/40 text-emerald-300 cursor-default'
                            : canAfford
                            ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800/80 border border-white/10 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {maxed ? (
                          <span>Maxed</span>
                        ) : (
                          <>
                            <Gem className="w-3.5 h-3.5" />
                            <span className="font-numeric">{price}</span>
                            <span>Socket</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

          {activeTab === 'stones' &&
            REALM_STONE_CATALOG.map((item) => {
              const count = ownedStones[item.id] ?? 0;
              const maxed = !item.isExchange && !item.isConsumable && count >= item.maxOwned;
              const isTokensCost = item.currency === 'tokens';
              const canAfford = (isTokensCost ? tokens : crystals) >= item.cost;

              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-[#111524] border border-white/10 hover:border-fuchsia-400/40 transition-colors p-3 flex items-center gap-3"
                >
                  <StoreItemArt id={item.id} className="w-16 h-16 sm:w-[70px] sm:h-[70px]" />
                  <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-white truncate">
                            {item.name}
                          </span>
                          <span
                            className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded shrink-0"
                            style={{
                              backgroundColor: `${item.colorHex}22`,
                              color: item.colorHex,
                            }}
                          >
                            {item.rankLabel}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 leading-tight">
                          {item.effect}
                        </div>
                      </div>
                      {!item.isExchange && !item.isConsumable && (
                        <span className="font-numeric text-[11px] text-violet-200 whitespace-nowrap shrink-0">
                          {count}/{item.maxOwned}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                      <span className="text-slate-400 truncate">
                        {item.isExchange
                          ? 'Currency Swap'
                          : item.isConsumable
                          ? 'Instant Power'
                          : 'Realm Relic'}
                      </span>
                      <button
                        onClick={() => onBuyStone(item.id)}
                        disabled={maxed || !canAfford}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                          maxed
                            ? 'bg-emerald-900/40 border border-emerald-500/40 text-emerald-300 cursor-default'
                            : canAfford
                            ? isTokensCost
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                              : 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white cursor-pointer'
                            : 'bg-slate-800/80 border border-white/10 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {maxed ? (
                          <span>Maxed</span>
                        ) : (
                          <>
                            {isTokensCost ? (
                              <Coins className="w-3.5 h-3.5" />
                            ) : (
                              <Gem className="w-3.5 h-3.5" />
                            )}
                            <span className="font-numeric">{item.cost}</span>
                            <span>
                              {item.isExchange
                                ? 'Swap'
                                : item.isConsumable
                                ? 'Absorb'
                                : 'Buy'}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          {activeTab === 'armor' &&
            ARMOR_STORE_CATALOG.map((item) => {
              const owned = ownedArmors.includes(item.id);
              const equipped = equippedArmor === item.id;
              const isTokensCost = item.currency === 'tokens';
              const canAfford = (isTokensCost ? tokens : crystals) >= item.cost;

              return (
                <div
                  key={item.id}
                  className={`rounded-xl bg-[#111524] border p-3 flex items-center gap-3 transition-colors ${
                    equipped
                      ? 'border-emerald-400/75'
                      : owned
                      ? 'border-sky-400/45'
                      : 'border-white/10 hover:border-amber-400/45'
                  }`}
                >
                  <div className="relative shrink-0">
                    <StoreItemArt id={item.id} className="w-16 h-16 sm:w-[70px] sm:h-[70px]" />
                    <span
                      className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-[#111524]"
                      style={{ backgroundColor: item.accentCss }}
                    />
                  </div>
                  <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-white truncate">
                          {item.name}
                        </span>
                        <span
                          className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded shrink-0"
                          style={{
                            backgroundColor: `${item.accentCss}25`,
                            color: item.accentCss,
                          }}
                        >
                          {item.tier}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">
                        {item.description}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-2 text-[10px] font-numeric">
                        <span className="text-amber-300">+{item.bonusAtk} ATK</span>
                        <span className="text-rose-300">+{item.bonusHp} HP</span>
                        {item.bonusMp > 0 && <span className="text-sky-300">+{item.bonusMp} MP</span>}
                        {item.bonusDmgRedPct > 0 && (
                          <span className="text-emerald-300">-{item.bonusDmgRedPct}% DMG</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400">
                        {owned ? 'Owned · Live 3D' : 'Permanent Armor'}
                      </span>
                      {equipped ? (
                        <span className="rounded-lg px-3 py-1.5 bg-emerald-900/50 border border-emerald-400/50 text-emerald-200 text-xs font-semibold flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>Equipped</span>
                        </span>
                      ) : owned ? (
                        <button
                          onClick={() => onEquipArmor(item.id)}
                          className="rounded-lg px-3.5 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
                        >
                          Equip
                        </button>
                      ) : (
                        <button
                          onClick={() => onBuyArmor(item.id)}
                          disabled={!canAfford}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            canAfford
                              ? isTokensCost
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                                : 'bg-violet-600 hover:bg-violet-500 text-white cursor-pointer'
                              : 'bg-slate-800/80 border border-white/10 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isTokensCost ? (
                            <Coins className="w-3.5 h-3.5" />
                          ) : (
                            <Gem className="w-3.5 h-3.5" />
                          )}
                          <span className="font-numeric">{item.cost}</span>
                          <span>Buy</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

          {activeTab === 'sell' && (
            <>
              <div className="sm:col-span-2 rounded-xl bg-amber-950/35 border border-amber-400/35 px-3 py-2 text-[11px] text-amber-100/95">
                Sell Desk — Sell old gems, upgrades, realm stones, unequipped armor, or extra shadows for <strong>60%</strong> refund in Tokens or Crystals.
              </div>
              {sellableEntries.length === 0 ? (
                <div className="sm:col-span-2 rounded-xl bg-[#111524] border border-white/10 py-10 px-4 text-center text-sm text-slate-400">
                  No sellable items owned yet. Defeat bosses or buy items in the Store first!
                </div>
              ) : (
                sellableEntries.map((entry) => {
                  const isTokens = entry.currency === 'tokens';
                  return (
                    <div
                      key={entry.key}
                      className="rounded-xl bg-[#111524] border border-white/10 hover:border-amber-400/45 transition-colors p-3 flex items-center gap-3"
                    >
                      <StoreItemArt id={entry.artId} className="w-16 h-16 shrink-0" />
                      <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-semibold text-white truncate">
                                {entry.name}
                              </span>
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/10 text-slate-200 shrink-0">
                                {entry.badge}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 font-numeric mt-0.5">
                              Owned: {entry.countLabel}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-400 flex items-center gap-1 font-numeric">
                            Refund:{' '}
                            <strong className={isTokens ? 'text-amber-300' : 'text-sky-300'}>
                              +{entry.refund} {isTokens ? 'Tokens' : 'Crystals'}
                            </strong>
                          </span>
                          <button
                            onClick={() => onSellItem(entry.category, entry.itemId)}
                            disabled={Boolean(entry.blockedReason)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap ${
                              entry.blockedReason
                                ? 'bg-slate-800/80 border border-white/10 text-slate-500 cursor-not-allowed'
                                : 'bg-rose-600 hover:bg-rose-500 text-white cursor-pointer'
                            }`}
                          >
                            <Tag className="w-3 h-3" />
                            <span>{entry.blockedReason ?? 'Sell 1'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
