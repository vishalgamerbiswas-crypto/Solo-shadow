import React from 'react';
import {
  ArmorId,
  GemId,
  PowerItemId,
  RealmStoneId,
  ShadowClass,
} from '../game/types';

export type StoreArtId = ShadowClass | PowerItemId | GemId | RealmStoneId | ArmorId;

const GENERATED_ART: Partial<Record<StoreArtId, { src: string; alt: string; glow: string }>> = {
  knight: {
    src: '/src/assets/images/shadow_knight_item_1797677608822.jpg',
    alt: 'Shadow Knight armored warrior holding violet greatsword',
    glow: '#a855f7',
  },
  mage: {
    src: '/src/assets/images/shadow_mage_item_1797677609770.jpg',
    alt: 'Shadow Mage sorcerer with glowing arcane halo and staff',
    glow: '#c084fc',
  },
  blade_forge: {
    src: '/src/assets/images/void_blade_item_1797677609890.jpg',
    alt: 'Void Blade obsidian greatsword with glowing purple runes',
    glow: '#9333ea',
  },
  monarch_armor: {
    src: '/src/assets/images/monarch_armor_item_1797677611573.jpg',
    alt: 'Monarch Armor dark royal chestplate with gold trim',
    glow: '#f59e0b',
  },
  amethyst_sovereign: {
    src: '/src/assets/images/amethyst_gem_item_1797677610765.jpg',
    alt: 'Amethyst Sovereign faceted royal purple crystal gem',
    glow: '#c084fc',
  },
  sovereign_stone: {
    src: '/src/assets/images/sovereign_stone_item_1797677609361.jpg',
    alt: 'S-Rank Sovereign Essence Stone glowing with gold and violet energy',
    glow: '#fbbf24',
  },
};

interface SvgConfig {
  bg1: string;
  bg2: string;
  glow: string;
  border: string;
}

const SVG_THEME: Record<string, SvgConfig> = {
  infantry: { bg1: '#23163b', bg2: '#090a14', glow: '#a78bfa', border: '#8b5cf666' },
  archer: { bg1: '#2d1444', bg2: '#0a0915', glow: '#e879f9', border: '#d946ef66' },
  assassin: { bg1: '#1d1238', bg2: '#070812', glow: '#c084fc', border: '#a855f766' },
  arcane_core: { bg1: '#102542', bg2: '#070b17', glow: '#38bdf8', border: '#38bdf866' },
  stride_boots: { bg1: '#0e2d2c', bg2: '#070d14', glow: '#34d399', border: '#10b98166' },
  vitality_elixir: { bg1: '#3a101e', bg2: '#0d070c', glow: '#fb7185', border: '#f43f5e66' },
  mana_flask: { bg1: '#13244a', bg2: '#070a18', glow: '#60a5fa', border: '#3b82f666' },
  crimson_ruby: { bg1: '#3f0d1e', bg2: '#0e060b', glow: '#f43f5e', border: '#f43f5e77' },
  sapphire_core: { bg1: '#0c2747', bg2: '#060c18', glow: '#38bdf8', border: '#38bdf877' },
  obsidian_guardian: { bg1: '#1e2536', bg2: '#080b12', glow: '#cbd5e1', border: '#94a3b877' },
  topaz_gale: { bg1: '#3a2b09', bg2: '#0e0c07', glow: '#facc15', border: '#eab30877' },
  diamond_apex: { bg1: '#1c2b42', bg2: '#090e18', glow: '#e0f2fe', border: '#bae6fd88' },
  buy_crystals: { bg1: '#0e2a45', bg2: '#0a0e1a', glow: '#38bdf8', border: '#38bdf877' },
  sell_crystals: { bg1: '#3b290b', bg2: '#0c0d16', glow: '#fbbf24', border: '#f59e0b77' },
  essence_stone: { bg1: '#2a1242', bg2: '#090714', glow: '#a855f7', border: '#a855f777' },
  rift_stone: { bg1: '#0b2c3d', bg2: '#060d17', glow: '#22d3ee', border: '#06b6d477' },
  void_gate_heart: { bg1: '#3d0f36', bg2: '#0c0714', glow: '#ec4899', border: '#ec489988' },
  awakening_elixir: { bg1: '#0a3327', bg2: '#060e11', glow: '#34d399', border: '#10b98188' },
  // New Gems
  emerald_vitality: { bg1: '#0b3828', bg2: '#06110e', glow: '#34d399', border: '#34d39977' },
  solar_amber: { bg1: '#422209', bg2: '#120a05', glow: '#fb923c', border: '#fb923c77' },
  lunar_opal: { bg1: '#1c1d45', bg2: '#090a18', glow: '#a5b4fc', border: '#a5b4fc77' },
  bloodstone_fang: { bg1: '#420a18', bg2: '#110509', glow: '#f43f5e', border: '#be123c88' },
  astral_prism: { bg1: '#093142', bg2: '#060d18', glow: '#22d3ee', border: '#22d3ee88' },
  void_onyx: { bg1: '#1a1540', bg2: '#070612', glow: '#818cf8', border: '#818cf888' },
  // Equippable Armor Sets
  hunter_coat: { bg1: '#1f1d33', bg2: '#090a14', glow: '#a855f7', border: '#8b5cf666' },
  iron_vanguard: { bg1: '#233245', bg2: '#090f18', glow: '#38bdf8', border: '#60a5fa77' },
  shadow_stalker: { bg1: '#21133d', bg2: '#080714', glow: '#c084fc', border: '#a855f777' },
  abyssal_knight: { bg1: '#0d2e47', bg2: '#060f1a', glow: '#22d3ee', border: '#22d3ee88' },
  crimson_warlord: { bg1: '#42101a', bg2: '#12060a', glow: '#f43f5e', border: '#fb718588' },
  monarch_sovereign: { bg1: '#38250a', bg2: '#0e0a16', glow: '#fbbf24', border: '#fcd34d99' },
};

function renderCustomSvgArtwork(id: StoreArtId, glow: string) {
  switch (id) {
    case 'infantry':
      return (
        <>
          <path d="M22 14 L26 24 L32 18 L38 24 L42 14 L39 30 L32 34 L25 30 Z" fill="#2e2b45" stroke="#c4b5fd" strokeWidth="1.2" />
          <path d="M26 26 L29 27 M38 26 L35 27" stroke="#c084fc" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M18 35 L32 32 L46 35 L43 52 L32 58 L21 52 Z" fill="#181b2e" stroke="#a78bfa" strokeWidth="1.5" />
          <path d="M32 35 L32 54 M24 42 L40 42" stroke={glow} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M47 16 L51 34 L45 36 L41 18 Z" fill="#e9d5ff" stroke="#7c3aed" strokeWidth="1" />
        </>
      );
    case 'archer':
      return (
        <>
          <path d="M21 12 C45 20 45 44 21 52" fill="none" stroke={glow} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M21 12 L21 52" stroke="#f5d0fe" strokeWidth="1.1" />
          <path d="M14 32 L50 32" stroke="#f5d0fe" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M53 32 L44 27 L46 32 L44 37 Z" fill="#f0abfc" />
          <circle cx="32" cy="32" r="2.2" fill="#ffffff" opacity="0.85" />
          <path d="M11 28 L16 32 L11 36" fill="none" stroke="#c084fc" strokeWidth="1.6" />
        </>
      );
    case 'assassin':
      return (
        <>
          <path d="M14 48 L42 16 L49 13 L45 22 L20 51 Z" fill="#c084fc" stroke="#f5d0fe" strokeWidth="1.1" />
          <path d="M50 48 L22 16 L15 13 L19 22 L44 51 Z" fill="#9333ea" stroke="#e9d5ff" strokeWidth="1.1" />
          <circle cx="32" cy="32" r="6" fill="#0d0b1a" stroke="#d8b4fe" strokeWidth="1.4" />
          <path d="M28 31 L30.5 32 M36 31 L33.5 32" stroke="#f0abfc" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case 'arcane_core':
      return (
        <>
          <ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(-30 32 32)" fill="none" stroke="#38bdf8" strokeWidth="2" opacity="0.8" />
          <ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(30 32 32)" fill="none" stroke="#c084fc" strokeWidth="2" opacity="0.8" />
          <circle cx="32" cy="32" r="11" fill="#7dd3fc" stroke="#e0f2fe" strokeWidth="1.5" />
          <circle cx="29" cy="29" r="3.5" fill="#ffffff" opacity="0.8" />
        </>
      );
    case 'stride_boots':
      return (
        <>
          <path d="M22 14 L34 14 L34 38 L49 41 L51 50 L18 50 L18 39 Z" fill="#1b2636" stroke="#34d399" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M24 22 L32 22 M24 29 L32 29" stroke="#6ee7b7" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M10 34 C14 31 16 33 19 31 M8 42 C13 39 15 41 18 39" stroke="#34d399" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case 'vitality_elixir':
      return (
        <>
          <rect x="27" y="10" width="10" height="7" rx="2" fill="#d97706" stroke="#fde68a" strokeWidth="1" />
          <path d="M27 17 L27 23 L16 38 C14 45 19 54 32 54 C45 54 50 45 48 38 L37 23 L37 17 Z" fill="#2c0d18" stroke="#fda4af" strokeWidth="1.6" />
          <path d="M18 39 C24 35 38 41 46 38 C47 45 43 52 32 52 C21 52 17 45 18 39 Z" fill="#f43f5e" />
          <path d="M25 40 C26 36 28 36 29 40" fill="#ffe4e6" opacity="0.65" />
          <circle cx="38" cy="45" r="2.2" fill="#fecdd3" opacity="0.7" />
        </>
      );
    case 'mana_flask':
      return (
        <>
          <rect x="27" y="9" width="10" height="7" rx="2" fill="#64748b" stroke="#cbd5e1" strokeWidth="1" />
          <path d="M27 16 L27 22 L19 46 L23 54 L41 54 L45 46 L37 22 L37 16 Z" fill="#0d1d3b" stroke="#93c5fd" strokeWidth="1.6" />
          <path d="M21 40 L43 40 L40 52 L24 52 Z" fill="#3b82f6" />
          <path d="M23 36 L41 36" stroke="#bfdbfe" strokeWidth="2" opacity="0.8" />
          <circle cx="29" cy="45" r="2" fill="#e0f2fe" opacity="0.8" />
        </>
      );
    case 'crimson_ruby':
      return (
        <>
          <polygon points="32,8 50,23 44,50 32,56 20,50 14,23" fill="#be123c" stroke="#fda4af" strokeWidth="1.5" />
          <polygon points="32,8 42,24 32,46 22,24" fill="#fb7185" opacity="0.85" />
          <polygon points="32,8 22,24 14,23" fill="#9f1239" />
          <polygon points="32,8 42,24 50,23" fill="#e11d48" />
          <circle cx="26" cy="20" r="2.8" fill="#ffffff" opacity="0.85" />
        </>
      );
    case 'sapphire_core':
      return (
        <>
          <polygon points="32,7 51,18 51,46 32,57 13,46 13,18" fill="#0369a1" stroke="#bae6fd" strokeWidth="1.5" />
          <polygon points="32,14 43,22 43,42 32,50 21,42 21,22" fill="#38bdf8" opacity="0.85" />
          <polygon points="32,7 43,22 32,32 21,22" fill="#e0f2fe" opacity="0.7" />
          <circle cx="26" cy="21" r="2.5" fill="#ffffff" opacity="0.9" />
        </>
      );
    case 'obsidian_guardian':
      return (
        <>
          <polygon points="32,8 50,18 46,44 32,56 18,44 14,18" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.8" />
          <polygon points="32,14 43,22 40,40 32,49 24,40 21,22" fill="#475569" opacity="0.75" />
          <path d="M32 14 L32 49 M21 28 L43 28" stroke="#e2e8f0" strokeWidth="1.2" opacity="0.65" />
        </>
      );
    case 'topaz_gale':
      return (
        <>
          <polygon points="32,7 48,32 32,57 16,32" fill="#ca8a04" stroke="#fef08a" strokeWidth="1.6" />
          <polygon points="32,12 41,32 32,52 23,32" fill="#facc15" />
          <polygon points="32,7 41,32 32,32" fill="#fef9c3" opacity="0.8" />
          <path d="M12 22 C18 19 20 22 25 18 M40 44 C46 41 48 44 53 40" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'diamond_apex':
      return (
        <>
          <polygon points="20,14 44,14 54,28 32,55 10,28" fill="#7dd3fc" stroke="#ffffff" strokeWidth="1.6" />
          <polygon points="20,14 44,14 38,28 26,28" fill="#f0f9ff" />
          <polygon points="26,28 38,28 32,55" fill="#bae6fd" />
          <polygon points="10,28 26,28 32,55" fill="#38bdf8" opacity="0.7" />
          <path d="M32 4 L34 10 L40 12 L34 14 L32 20 L30 14 L24 12 L30 10 Z" fill="#ffffff" />
        </>
      );
    case 'buy_crystals':
      return (
        <>
          <circle cx="20" cy="34" r="10" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.5" />
          <path d="M27 32 L36 32 M33 28 L38 32 L33 36" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <polygon points="46,16 54,31 46,49 38,31" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.4" />
          <polygon points="46,19 50,31 46,44" fill="#bae6fd" opacity="0.7" />
        </>
      );
    case 'sell_crystals':
      return (
        <>
          <polygon points="19,16 27,31 19,49 11,31" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.4" />
          <path d="M27 32 L36 32 M33 28 L38 32 L33 36" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="46" cy="33" r="10" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.5" />
          <circle cx="46" cy="33" r="5" fill="none" stroke="#fef3c7" strokeWidth="1.2" />
        </>
      );
    case 'essence_stone':
      return (
        <>
          <polygon points="24,10 40,12 48,30 41,54 20,52 15,32" fill="#221936" stroke="#c084fc" strokeWidth="1.6" />
          <path d="M32 18 L36 30 L32 45 L26 32 Z" fill="#a855f7" stroke="#f3e8ff" strokeWidth="1.2" />
          <path d="M20 28 L27 32 M43 26 L36 30 M24 44 L31 41" stroke="#d8b4fe" strokeWidth="1.4" />
        </>
      );
    case 'rift_stone':
      return (
        <>
          <circle cx="32" cy="32" r="21" fill="none" stroke="#22d3ee" strokeWidth="2" strokeDasharray="6 4" />
          <polygon points="32,10 45,32 32,54 19,32" fill="#0891b2" stroke="#cffafe" strokeWidth="1.5" />
          <polygon points="32,17 39,32 32,47 25,32" fill="#67e8f9" />
          <circle cx="32" cy="32" r="3" fill="#ffffff" />
        </>
      );
    case 'void_gate_heart':
      return (
        <>
          <circle cx="32" cy="32" r="22" fill="none" stroke="#f472b6" strokeWidth="2" opacity="0.7" />
          <circle cx="32" cy="32" r="16" fill="none" stroke="#fbbf24" strokeWidth="1.6" strokeDasharray="4 4" />
          <polygon points="32,10 47,26 42,50 32,56 22,50 17,26" fill="#be185d" stroke="#fbcfe8" strokeWidth="1.6" />
          <circle cx="32" cy="32" r="6" fill="#fde047" />
        </>
      );
    case 'awakening_elixir':
      return (
        <>
          <ellipse cx="32" cy="50" rx="18" ry="5" fill="none" stroke="#34d399" strokeWidth="1.8" opacity="0.8" />
          <polygon points="32,7 44,28 38,48 26,48 20,28" fill="#059669" stroke="#a7f3d0" strokeWidth="1.5" />
          <polygon points="32,11 38,28 32,45 26,28" fill="#6ee7b7" />
          <path d="M16 18 L18 22 L22 24 L18 26 L16 30 L14 26 L10 24 L14 22 Z" fill="#d1fae5" />
        </>
      );
    case 'emerald_vitality':
      return (
        <>
          <polygon points="32,8 50,20 50,44 32,56 14,44 14,20" fill="#047857" stroke="#a7f3d0" strokeWidth="1.6" />
          <polygon points="32,14 42,22 42,42 32,50 22,42 22,22" fill="#34d399" />
          <polygon points="32,8 42,22 32,32 22,22" fill="#d1fae5" opacity="0.7" />
          <circle cx="26" cy="21" r="2.5" fill="#ffffff" opacity="0.85" />
        </>
      );
    case 'solar_amber':
      return (
        <>
          <circle cx="32" cy="32" r="22" fill="none" stroke="#fdba74" strokeWidth="1.6" strokeDasharray="3 4" />
          <polygon points="32,8 49,32 32,56 15,32" fill="#ea580c" stroke="#fed7aa" strokeWidth="1.6" />
          <polygon points="32,15 41,32 32,49 23,32" fill="#fb923c" />
          <circle cx="32" cy="32" r="4.5" fill="#fef08a" />
        </>
      );
    case 'lunar_opal':
      return (
        <>
          <circle cx="32" cy="32" r="20" fill="#312e81" stroke="#c7d2fe" strokeWidth="1.6" />
          <path d="M36 16 A14 14 0 1 0 44 42 A11 11 0 1 1 36 16 Z" fill="#e0e7ff" />
          <circle cx="44" cy="21" r="2.2" fill="#ffffff" />
        </>
      );
    case 'bloodstone_fang':
      return (
        <>
          <polygon points="32,7 44,24 38,57 32,50 26,57 20,24" fill="#881337" stroke="#fda4af" strokeWidth="1.5" />
          <polygon points="32,12 39,26 32,46 25,26" fill="#e11d48" />
          <circle cx="29" cy="21" r="2.2" fill="#ffe4e6" opacity="0.85" />
        </>
      );
    case 'astral_prism':
      return (
        <>
          <polygon points="32,7 54,48 10,48" fill="#0e7490" stroke="#cffafe" strokeWidth="1.6" />
          <polygon points="32,15 46,45 18,45" fill="#22d3ee" opacity="0.85" />
          <polygon points="32,15 46,45 32,37" fill="#ecfeff" opacity="0.65" />
          <circle cx="32" cy="33" r="3" fill="#ffffff" />
        </>
      );
    case 'void_onyx':
      return (
        <>
          <polygon points="32,6 52,18 52,46 32,58 12,46 12,18" fill="#0f0c29" stroke="#a5b4fc" strokeWidth="1.8" />
          <polygon points="32,14 44,22 44,42 32,50 20,42 20,22" fill="#312e81" />
          <circle cx="32" cy="32" r="5" fill="#818cf8" />
          <circle cx="32" cy="32" r="2" fill="#e0e7ff" />
        </>
      );
    case 'hunter_coat':
    case 'iron_vanguard':
    case 'shadow_stalker':
    case 'abyssal_knight':
    case 'crimson_warlord':
    case 'monarch_sovereign':
      return (
        <>
          <path
            d="M16 18 L24 12 L32 16 L40 12 L48 18 L52 28 L44 30 L42 52 L32 56 L22 52 L20 30 L12 28 Z"
            fill={
              id === 'hunter_coat'
                ? '#1f2438'
                : id === 'iron_vanguard'
                ? '#475569'
                : id === 'shadow_stalker'
                ? '#1a1530'
                : id === 'abyssal_knight'
                ? '#0f3654'
                : id === 'crimson_warlord'
                ? '#5c1423'
                : '#191426'
            }
            stroke={glow}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M24 22 L32 29 L40 22" fill="none" stroke={glow} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M32 29 L32 52" stroke={glow} strokeWidth="1.8" opacity="0.7" />
          <polygon points="32,26 36,32 32,38 28,32" fill="#ffffff" opacity="0.9" />
          <path d="M20 42 L44 42" stroke={glow} strokeWidth="2" opacity="0.65" />
        </>
      );
    default:
      return null;
  }
}

interface StoreItemArtProps {
  id: StoreArtId;
  className?: string;
}

export const StoreItemArt: React.FC<StoreItemArtProps> = ({ id, className = 'w-14 h-14 sm:w-16 sm:h-16' }) => {
  const realArt = GENERATED_ART[id];
  if (realArt) {
    return (
      <div
        className={`${className} rounded-xl overflow-hidden shrink-0 border bg-[#0b0d16]`}
        style={{
          borderColor: `${realArt.glow}88`,
          boxShadow: `0 0 14px ${realArt.glow}38`,
        }}
      >
        <img
          src={realArt.src}
          alt={realArt.alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const theme = SVG_THEME[id] ?? SVG_THEME.essence_stone;
  const gradId = `store_grad_${id}`;
  const glowId = `store_glow_${id}`;

  return (
    <div
      className={`${className} rounded-xl overflow-hidden shrink-0 border`}
      style={{
        borderColor: theme.border,
        boxShadow: `0 0 12px ${theme.glow}2e`,
      }}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full block" role="img" aria-label={id}>
        <defs>
          <radialGradient id={gradId} cx="50%" cy="40%" r="65%">
            <stop offset="0%" stopColor={theme.bg1} />
            <stop offset="100%" stopColor={theme.bg2} />
          </radialGradient>
          <radialGradient id={glowId} cx="50%" cy="50%" r="48%">
            <stop offset="0%" stopColor={theme.glow} stopOpacity="0.45" />
            <stop offset="100%" stopColor={theme.glow} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="64" height="64" fill={`url(#${gradId})`} />
        <circle cx="32" cy="32" r="28" fill={`url(#${glowId})`} />
        {/* Tiny ambient stars */}
        <circle cx="11" cy="14" r="1" fill="#ffffff" opacity="0.5" />
        <circle cx="53" cy="16" r="1.2" fill={theme.glow} opacity="0.7" />
        <circle cx="50" cy="51" r="1" fill="#ffffff" opacity="0.45" />
        {renderCustomSvgArtwork(id, theme.glow)}
      </svg>
    </div>
  );
};
