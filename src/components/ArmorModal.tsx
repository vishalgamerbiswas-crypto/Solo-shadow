import React from 'react';
import { Check, Coins, Gem, Shield, X } from 'lucide-react';
import { ARMOR_STORE_CATALOG, ArmorId } from '../game/types';
import { StoreItemArt } from './StoreItemArt';

interface ArmorModalProps {
  open: boolean;
  tokens: number;
  crystals: number;
  ownedArmors: ArmorId[];
  equippedArmor: ArmorId;
  storeFeedback: string | null;
  onEquipArmor: (id: ArmorId) => void;
  onBuyArmor: (id: ArmorId) => void;
  onClose: () => void;
}

export const ArmorModal: React.FC<ArmorModalProps> = ({
  open,
  tokens,
  crystals,
  ownedArmors,
  equippedArmor,
  storeFeedback,
  onEquipArmor,
  onBuyArmor,
  onClose,
}) => {
  if (!open) return null;

  const activeItem =
    ARMOR_STORE_CATALOG.find((a) => a.id === equippedArmor) ?? ARMOR_STORE_CATALOG[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 sm:p-4 pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="hud-panel rounded-2xl max-w-3xl w-full border border-sky-400/45 overflow-hidden shadow-2xl flex flex-col max-h-[86vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/50 flex items-center justify-center">
              <Shield className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-white tracking-wide">
                ARMOR WARDROBE
              </h2>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Equipped: <strong className="text-sky-200">{activeItem.name}</strong> ({activeItem.tier}) · Live 3D Preview
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 rounded-lg bg-amber-500/15 border border-amber-400/50 px-2.5 py-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span className="font-numeric text-xs font-bold text-amber-200">{tokens}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-sky-500/15 border border-sky-400/50 px-2.5 py-1.5">
              <Gem className="w-3.5 h-3.5 text-sky-300" />
              <span className="font-numeric text-xs font-bold text-sky-200">{crystals}</span>
            </div>
            <button
              onClick={onClose}
              aria-label="Close Armor Wardrobe"
              className="hud-btn rounded-lg p-1.5 text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {storeFeedback && (
          <div className="mx-4 sm:mx-5 mt-3 rounded-lg bg-sky-600/25 border border-sky-400/50 px-3 py-2 text-xs font-medium text-sky-100">
            {storeFeedback}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 sm:p-5 overflow-y-auto flex-1">
          {ARMOR_STORE_CATALOG.map((item) => {
            const owned = ownedArmors.includes(item.id);
            const equipped = equippedArmor === item.id;
            const isTokensCost = item.currency === 'tokens';
            const canAfford = (isTokensCost ? tokens : crystals) >= item.cost;

            return (
              <div
                key={item.id}
                className={`rounded-xl bg-[#111524] border p-3 flex items-center gap-3 transition-colors ${
                  equipped
                    ? 'border-emerald-400/80 shadow-[0_0_16px_rgba(52,211,153,0.2)]'
                    : owned
                    ? 'border-sky-400/45 hover:border-sky-300/80'
                    : 'border-white/10 hover:border-violet-400/45'
                }`}
              >
                <div className="relative shrink-0">
                  <StoreItemArt id={item.id} className="w-16 h-16 sm:w-[70px] sm:h-[70px]" />
                  <span
                    className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-[#111524]"
                    style={{ backgroundColor: item.accentCss }}
                    title="Armor aura color"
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
                    <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] font-numeric text-slate-200">
                      <span className="text-amber-300">+{item.bonusAtk} ATK</span>
                      <span className="text-rose-300">+{item.bonusHp} HP</span>
                      {item.bonusMp > 0 && <span className="text-sky-300">+{item.bonusMp} MP</span>}
                      {item.bonusDmgRedPct > 0 && (
                        <span className="text-emerald-300">-{item.bonusDmgRedPct}% DMG</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end">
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
        </div>
      </div>
    </div>
  );
};
