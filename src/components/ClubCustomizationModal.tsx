import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ClubKitConfig,
  ClubKitVariant,
  GameState,
  KitCollarStyle,
  KitPatternId,
  KitProviderId,
  KitSponsorMode,
  KitSponsorStyle,
  Language,
} from '../types';
import { isRealModActiveFlag } from '../utils/safeStoragePolyfill';
import { ClubLogo } from './ClubLogo';
import { ClubKitPreview, KitProviderEmblem } from './ClubKitPreview';
import { TEAMS } from '../mod-data/teams';
import {
  CURATED_KIT_SWATCHES,
  CURATED_SPONSOR_PRESETS,
  KIT_COLLAR_PRESETS,
  KIT_PATTERN_PRESETS,
  KIT_PROVIDER_PRESETS,
  KIT_SPONSOR_STYLES,
  createDefaultClubKit,
  getDefaultOrOfficialClubKit,
  getOfficialModClubSponsor,
  hasOfficialModClubKit,
  hasKitClash,
  normalizeClubKitVariant,
  randomizeClubKitVariant,
  resolveEffectiveClubKit,
  resolveKitProviderDisplay,
  resolveKitProviderId,
  sanitizeKitHex,
  suggestNonClashingAwayKit,
} from '../engine/clubKitEngine';

export type ClubCustomizationTab = 'identity' | 'kit';

interface ClubCustomizationModalProps {
  state: GameState;
  lang: Language;
  isModActive?: boolean;
  initialTab?: ClubCustomizationTab;
  sponsorName?: string;
  onSave: (
    name: string,
    color: string,
    logo: string,
    narrative: string,
    customKit?: ClubKitConfig
  ) => void;
  onClose: () => void;
}

type KitColorSlot = 'primaryColor' | 'secondaryColor' | 'trimColor' | 'shortsColor' | 'socksColor';

const COLOR_SLOT_META: ReadonlyArray<{ key: KitColorSlot; label: string }> = [
  { key: 'primaryColor', label: 'Shirt' },
  { key: 'secondaryColor', label: 'Pattern' },
  { key: 'trimColor', label: 'Trim' },
  { key: 'shortsColor', label: 'Shorts' },
  { key: 'socksColor', label: 'Socks' },
];

export const ClubCustomizationModal: React.FC<ClubCustomizationModalProps> = ({
  state,
  isModActive: isModActiveProp,
  initialTab = 'identity',
  sponsorName,
  onSave,
  onClose,
}) => {
  const isModActive =
    isModActiveProp !== undefined ? isModActiveProp : isRealModActiveFlag();

  const [activeTab, setActiveTab] = useState<ClubCustomizationTab>(initialTab);
  const [name, setName] = useState(state.club.name);
  const [color, setColor] = useState(sanitizeKitHex(state.club.color, '#1D4ED8'));
  const [logo, setLogo] = useState(() => {
    if (state.club.logo) return state.club.logo;
    if (isModActive) {
      const match = TEAMS.find(
        (t) =>
          t.id === state.club.id ||
          t.name.toLowerCase() === state.club.name.toLowerCase()
      );
      if (match?.logo) return match.logo;
    }
    return '';
  });
  const [narrative, setNarrative] = useState(state.club.narrative || '');

  const hasOfficialKit = hasOfficialModClubKit(state.club, isModActive);
  const officialSponsor = getOfficialModClubSponsor(state.club, isModActive);

  const [kitConfig, setKitConfig] = useState<ClubKitConfig>(() =>
    resolveEffectiveClubKit(state.club, isModActive)
  );
  const [kitSlot, setKitSlot] = useState<'home' | 'away'>('home');
  const [activeColorSlot, setActiveColorSlot] = useState<KitColorSlot>('primaryColor');
  const [kitEdited, setKitEdited] = useState<boolean>(Boolean(state.club.customKit));

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const activeVariant: ClubKitVariant = kitConfig[kitSlot];
  const clashDetected = useMemo(
    () => hasKitClash(kitConfig.home, kitConfig.away),
    [kitConfig.home, kitConfig.away]
  );

  const updateActiveVariant = (patch: Partial<ClubKitVariant>) => {
    setKitEdited(true);
    setKitConfig((prev) => ({
      ...prev,
      [kitSlot]: {
        ...prev[kitSlot],
        ...patch,
      },
      updatedAt: Date.now(),
    }));
  };

  const handleProviderChange = (provider: KitProviderId) => {
    setKitEdited(true);
    setKitConfig((prev) => ({
      ...prev,
      home: { ...prev.home, provider },
      away: { ...prev.away, provider },
      updatedAt: Date.now(),
    }));
  };

  const handleClubColorChange = (nextColor: string) => {
    setColor(nextColor);
    // Keep default home shirt in sync if the user has not customized kits yet (and no official mod kit is active)
    if (!kitEdited && !hasOfficialKit && /^#?[0-9A-Fa-f]{6}$/.test(nextColor.trim())) {
      setKitConfig(createDefaultClubKit(nextColor));
    }
  };

  const handleRandomizeKit = () => {
    setKitEdited(true);
    const baseHex = kitSlot === 'home' ? color : kitConfig.home.primaryColor;
    const nextVariant = randomizeClubKitVariant(
      baseHex,
      kitSlot,
      Date.now() + Math.floor(Math.random() * 1000)
    );
    setKitConfig((prev) => ({
      ...prev,
      [kitSlot]: nextVariant,
      updatedAt: Date.now(),
    }));
  };

  const handleResetKitDefaults = () => {
    setKitEdited(true);
    const defaults = getDefaultOrOfficialClubKit(
      {
        id: state.club.id,
        name: state.club.name,
        color,
        country: state.club.country,
        tier: state.club.tier,
      },
      isModActive
    );
    setKitConfig((prev) => ({
      ...prev,
      [kitSlot]: defaults[kitSlot],
      updatedAt: Date.now(),
    }));
  };

  const handleFixClash = () => {
    setKitEdited(true);
    setKitConfig((prev) => ({
      ...prev,
      away: suggestNonClashingAwayKit(prev.home),
      updatedAt: Date.now(),
    }));
  };

  const handleSave = () => {
    const cleanColor = sanitizeKitHex(color, state.club.color || '#1D4ED8');
    const baseDefaults = getDefaultOrOfficialClubKit(
      {
        id: state.club.id,
        name: state.club.name,
        color: cleanColor,
        country: state.club.country,
        tier: state.club.tier,
      },
      isModActive
    );
    const finalKit: ClubKitConfig | undefined = kitEdited
      ? {
          home: normalizeClubKitVariant(kitConfig.home, baseDefaults.home),
          away: normalizeClubKitVariant(kitConfig.away, baseDefaults.away),
          updatedAt: Date.now(),
        }
      : state.club.customKit;
    onSave(name, cleanColor, logo, narrative, finalKit);
    onClose();
  };

  const resolvedSponsor =
    sponsorName || officialSponsor || state.stadiumNamingRights?.partnerName || undefined;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1, ease: 'linear' }}
      className="fixed inset-0 flex flex-col items-center justify-center p-2.5 sm:p-4 z-[60] bg-[#18191F]/45 backdrop-blur-sm overflow-y-auto overscroll-contain"
      onClick={onClose}
     role="dialog" aria-modal="true">
      <motion.div
        initial={{ scale: 0.98, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.98, opacity: 0 }}
        transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
        data-testid="club-customization-modal"
        className={`bg-white text-[#18191F] rounded-[28px] w-full shadow-[0_24px_64px_rgba(24,25,31,0.18)] border border-[#E6E3DC] flex flex-col max-h-[92dvh] sm:max-h-[90vh] my-auto shrink-0 overflow-hidden ${
          activeTab === 'kit' ? 'max-w-3xl' : 'max-w-md'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header + Segmented Mode Switcher */}
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-[#E6E3DC] bg-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-[#F5F4F0] border border-[#E6E3DC] flex items-center justify-center text-[#18191F] shrink-0">
                <i
                  className={`fas ${
                    activeTab === 'kit' ? 'fa-shirt' : 'fa-palette'
                  } text-sm`}
                ></i>
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-black text-[#18191F] leading-tight truncate">
                  {activeTab === 'kit' ? 'Kit Designer' : 'Club Identity'}
                </h2>
                <p className="text-xs text-[#6B7280] font-medium truncate">
                  {activeTab === 'kit'
                    ? 'Optional matchday Home & Away kits — live on the 3D pitch'
                    : 'Customize your club name, colors, crest, and vision'}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close modal"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-[#FAF9F6] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#6B7280] hover:text-[#18191F] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <i className="fas fa-xmark text-sm"></i>
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Club customization mode"
            className="grid grid-cols-2 gap-1.5 mt-4 p-1 rounded-2xl bg-[#F5F4F0] border border-[#E6E3DC]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'identity'}
              data-testid="club-studio-tab-identity"
              onClick={() => setActiveTab('identity')}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                activeTab === 'identity'
                  ? 'bg-white text-[#18191F] shadow-sm border border-[#E6E3DC]'
                  : 'text-[#6B7280] hover:text-[#18191F]'
              }`}
            >
              Club Identity
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'kit'}
              data-testid="club-studio-tab-kit"
              onClick={() => setActiveTab('kit')}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                activeTab === 'kit'
                  ? 'bg-white text-[#18191F] shadow-sm border border-[#E6E3DC]'
                  : 'text-[#6B7280] hover:text-[#18191F]'
              }`}
            >
              Kit Designer
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1">
          {activeTab === 'identity' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4 bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl px-4 py-3.5">
                <ClubLogo
                  name={name}
                  id={state.club.id}
                  color={color}
                  logo={logo}
                  fallbackLogo={state.club.fallbackLogo}
                  isModActive={isModActive}
                  className="w-16 h-16 drop-shadow-sm shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Matchday Kits
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    <ClubKitPreview
                      kit={kitConfig.home}
                      clubName={name}
                      jerseyOnly
                      showShadow={false}
                      className="w-9 h-9"
                    />
                    <ClubKitPreview
                      kit={kitConfig.away}
                      clubName={name}
                      jerseyOnly
                      showShadow={false}
                      className="w-9 h-9"
                    />
                    <button
                      type="button"
                      onClick={() => setActiveTab('kit')}
                      className="ml-auto text-xs font-extrabold text-[#18191F] hover:underline cursor-pointer"
                    >
                      Edit Kits →
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-1.5">
                  Club Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#FAF9F6] border border-[#E6E3DC] rounded-xl px-3 py-2.5 text-sm text-[#18191F] font-bold focus:border-[#18191F] focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-1.5">
                  Primary Color
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={sanitizeKitHex(color, '#1D4ED8')}
                    onChange={(e) => handleClubColorChange(e.target.value)}
                    className="w-10 h-10 rounded-xl cursor-pointer border border-[#E6E3DC] p-0.5 bg-white"
                  />
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => handleClubColorChange(e.target.value)}
                    className="flex-1 bg-[#FAF9F6] border border-[#E6E3DC] rounded-xl px-3 py-2.5 text-sm text-[#18191F] font-mono uppercase focus:border-[#18191F] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-1.5">
                  Logo URL (Optional)
                </label>
                <input
                  type="text"
                  value={logo}
                  onChange={(e) => setLogo(e.target.value)}
                  placeholder="https://example.com/logo.png"
                  className="w-full bg-[#FAF9F6] border border-[#E6E3DC] rounded-xl px-3 py-2.5 text-sm text-[#18191F] focus:border-[#18191F] focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-1.5">
                  Club Narrative / Vision
                </label>
                <textarea
                  value={narrative}
                  onChange={(e) => setNarrative(e.target.value)}
                  placeholder="e.g. Gritty working-class club playing heavy metal football..."
                  className="w-full bg-[#FAF9F6] border border-[#E6E3DC] rounded-xl px-3 py-2.5 text-sm text-[#18191F] min-h-[78px] focus:border-[#18191F] focus:outline-none transition-colors resize-y custom-scrollbar"
                />
                <p className="text-[10px] text-[#6B7280] mt-1.5">
                  Adds unique context to club events and end-of-season summaries.
                </p>
              </div>
            </div>
          ) : (
            <div
              className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start"
              data-testid="kit-designer-panel"
            >
              {/* Left Stage: Home/Away Switcher + Large Live Full-Kit Preview (pinned while scrolling right controls) */}
              <div className="md:col-span-5 flex flex-col gap-3 md:sticky md:top-0 md:self-start">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F5F4F0] border border-[#E6E3DC]">
                  <button
                    type="button"
                    data-testid="kit-slot-home"
                    onClick={() => setKitSlot('home')}
                    className={`flex items-center justify-center gap-2 py-2 px-2.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                      kitSlot === 'home'
                        ? 'bg-white text-[#18191F] shadow-sm border border-[#E6E3DC]'
                        : 'text-[#6B7280] hover:text-[#18191F]'
                    }`}
                  >
                    <ClubKitPreview
                      kit={kitConfig.home}
                      clubName={name}
                      jerseyOnly
                      showShadow={false}
                      className="w-5 h-5 shrink-0"
                    />
                    <span>Home Kit</span>
                  </button>
                  <button
                    type="button"
                    data-testid="kit-slot-away"
                    onClick={() => setKitSlot('away')}
                    className={`flex items-center justify-center gap-2 py-2 px-2.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                      kitSlot === 'away'
                        ? 'bg-white text-[#18191F] shadow-sm border border-[#E6E3DC]'
                        : 'text-[#6B7280] hover:text-[#18191F]'
                    }`}
                  >
                    <ClubKitPreview
                      kit={kitConfig.away}
                      clubName={name}
                      jerseyOnly
                      showShadow={false}
                      className="w-5 h-5 shrink-0"
                    />
                    <span>Away Kit</span>
                  </button>
                </div>

                {/* Kit Preview Stage */}
                <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-4 flex flex-col items-center justify-center relative">
                  <div className="w-full flex items-center justify-between text-[11px] font-bold text-[#6B7280] mb-1">
                    <span className="truncate">
                      {kitSlot === 'home' ? 'Home Strip' : 'Away Strip'}
                      {resolveKitProviderId(activeVariant.provider) !== 'none'
                        ? ` · ${resolveKitProviderDisplay(activeVariant.provider, isModActive).name}`
                        : ''}
                      {hasOfficialKit && !kitEdited ? ' · Official' : ''}
                    </span>
                    <span className="truncate max-w-[140px] text-[#18191F] shrink-0">
                      {KIT_PATTERN_PRESETS.find((p) => p.id === activeVariant.pattern)?.label}
                    </span>
                  </div>
                  <ClubKitPreview
                    kit={activeVariant}
                    clubName={name}
                    clubLogo={logo || undefined}
                    sponsorName={resolvedSponsor}
                    className="w-40 h-60 sm:w-44 sm:h-64"
                  />
                </div>

                {/* Kit Contrast Clash Warning */}
                {clashDetected && (
                  <div
                    data-testid="kit-clash-warning"
                    className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 flex items-center justify-between gap-2 text-xs text-amber-950"
                  >
                    <span className="font-semibold leading-snug">
                      Home &amp; Away shirts are very similar.
                    </span>
                    <button
                      type="button"
                      onClick={handleFixClash}
                      className="shrink-0 font-extrabold text-amber-900 underline underline-offset-2 hover:text-amber-700 cursor-pointer"
                    >
                      Fix Away
                    </button>
                  </div>
                )}

                {/* Quick Kit Utilities */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="kit-randomize-btn"
                    onClick={handleRandomizeKit}
                    className="py-2 px-3 rounded-xl bg-[#FAF9F6] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-xs font-bold text-[#18191F] transition-colors cursor-pointer"
                  >
                    Randomize
                  </button>
                  <button
                    type="button"
                    data-testid="kit-reset-btn"
                    onClick={handleResetKitDefaults}
                    className="py-2 px-3 rounded-xl bg-[#FAF9F6] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-xs font-bold text-[#4B5563] hover:text-[#18191F] transition-colors cursor-pointer"
                  >
                    Reset Default
                  </button>
                </div>
              </div>

              {/* Right Column: Pattern Grid, Collar, Color Slots & Shirt Details */}
              <div className="md:col-span-7 flex flex-col gap-4">
                {/* 1. Pattern Selector */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                      Jersey Pattern
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {KIT_PATTERN_PRESETS.map((preset) => {
                      const isSelected = activeVariant.pattern === preset.id;
                      const previewVariant: ClubKitVariant = {
                        ...activeVariant,
                        pattern: preset.id as KitPatternId,
                      };
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`kit-pattern-${preset.id}`}
                          onClick={() => updateActiveVariant({ pattern: preset.id })}
                          className={`flex flex-col items-center justify-center p-2 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#18191F] text-white border-[#18191F] shadow-sm'
                              : 'bg-[#FAF9F6] text-[#18191F] border-[#E6E3DC] hover:bg-[#F1EFE9]'
                          }`}
                        >
                          <ClubKitPreview
                            kit={previewVariant}
                            clubName={name}
                            jerseyOnly
                            showShadow={false}
                            className="w-9 h-9"
                          />
                          <span className="text-[10px] font-bold mt-1 leading-tight text-center whitespace-nowrap">
                            {preset.id === 'solid'
                              ? 'Solid'
                              : preset.id === 'vertical_stripes'
                              ? 'Stripes'
                              : preset.id === 'hoops'
                              ? 'Hoops'
                              : preset.id === 'sash'
                              ? 'Sash'
                              : preset.id === 'half_and_half'
                              ? 'Halves'
                              : preset.id === 'center_band'
                              ? 'Center'
                              : preset.id === 'chevron'
                              ? 'Chevron'
                              : 'Pinstripe'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Collar Style */}
                <div>
                  <span className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-1.5">
                    Collar Cut
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {KIT_COLLAR_PRESETS.map((c) => {
                      const selected = activeVariant.collar === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          data-testid={`kit-collar-${c.id}`}
                          onClick={() =>
                            updateActiveVariant({ collar: c.id as KitCollarStyle })
                          }
                          className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#18191F] text-white border-[#18191F]'
                              : 'bg-[#FAF9F6] text-[#18191F] border-[#E6E3DC] hover:bg-[#F1EFE9]'
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Interactive Kit Palette */}
                <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-3.5">
                  <div className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-2">
                    Kit Colors
                  </div>
                  <div className="grid grid-cols-5 gap-1.5 mb-3">
                    {COLOR_SLOT_META.map((slot) => {
                      const isSelected = activeColorSlot === slot.key;
                      const hex = activeVariant[slot.key];
                      return (
                        <button
                          key={slot.key}
                          type="button"
                          data-testid={`kit-color-slot-${slot.key}`}
                          onClick={() => setActiveColorSlot(slot.key)}
                          className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-white border-[#18191F] shadow-sm'
                              : 'bg-transparent border-transparent hover:bg-white/70'
                          }`}
                        >
                          <span
                            className="w-6 h-6 rounded-full border border-black/20 shadow-inner"
                            style={{ backgroundColor: hex }}
                          />
                          <span className="text-[10px] font-bold text-[#18191F] leading-none">
                            {slot.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Slot Swatches + Native Picker */}
                  <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                    {CURATED_KIT_SWATCHES.map((swatch) => {
                      const isActive =
                        activeVariant[activeColorSlot].toUpperCase() ===
                        swatch.toUpperCase();
                      return (
                        <button
                          key={swatch}
                          type="button"
                          aria-label={`Set ${activeColorSlot} to ${swatch}`}
                          onClick={() =>
                            updateActiveVariant({ [activeColorSlot]: swatch })
                          }
                          className={`w-6 h-6 rounded-lg border transition-transform cursor-pointer ${
                            isActive
                              ? 'scale-110 ring-2 ring-[#18191F] ring-offset-1 border-black/30'
                              : 'border-black/15 hover:scale-105'
                          }`}
                          style={{ backgroundColor: swatch }}
                        />
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label={`Custom color for ${activeColorSlot}`}
                      value={sanitizeKitHex(activeVariant[activeColorSlot], '#1D4ED8')}
                      onChange={(e) =>
                        updateActiveVariant({
                          [activeColorSlot]: sanitizeKitHex(
                            e.target.value,
                            activeVariant[activeColorSlot]
                          ),
                        })
                      }
                      className="w-9 h-9 rounded-lg cursor-pointer border border-[#E6E3DC] p-0.5 bg-white shrink-0"
                    />
                    <input
                      type="text"
                      value={activeVariant[activeColorSlot]}
                      onChange={(e) =>
                        updateActiveVariant({ [activeColorSlot]: e.target.value })
                      }
                      className="flex-1 bg-white border border-[#E6E3DC] rounded-lg px-2.5 py-1.5 text-xs text-[#18191F] font-mono uppercase focus:border-[#18191F] focus:outline-none"
                    />
                  </div>
                </div>

                {/* 4. Equipment Provider (Kit Manufacturer) */}
                <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                      Equipment Provider
                    </span>
                    <span className="text-[11px] font-bold text-[#18191F]">
                      {resolveKitProviderDisplay(activeVariant.provider, isModActive).name}
                    </span>
                  </div>
                  <div
                    className="grid grid-cols-3 sm:grid-cols-4 gap-1.5"
                    data-testid="kit-provider-grid"
                  >
                    {KIT_PROVIDER_PRESETS.map((provider) => {
                      const activeProviderId = resolveKitProviderId(activeVariant.provider);
                      const isSelected = activeProviderId === provider.id;
                      const display = resolveKitProviderDisplay(provider.id, isModActive);
                      return (
                        <button
                          key={provider.id}
                          type="button"
                          data-testid={`kit-provider-${provider.id}`}
                          aria-pressed={isSelected}
                          onClick={() => handleProviderChange(provider.id)}
                          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1.5 rounded-xl border text-center transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#18191F] text-white border-[#18191F] shadow-sm'
                              : 'bg-white text-[#18191F] border-[#E6E3DC] hover:bg-[#F5F4F0]'
                          }`}
                        >
                          <KitProviderEmblem
                            provider={provider.id}
                            color={isSelected ? '#FFFFFF' : '#18191F'}
                            className="w-6 h-4 shrink-0"
                          />
                          <span className="text-[10px] font-extrabold leading-tight truncate w-full">
                            {display.name}
                          </span>
                          <span
                            className={`text-[9px] leading-none truncate w-full ${
                              isSelected ? 'text-zinc-300' : 'text-[#6B7280]'
                            }`}
                          >
                            {display.origin}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5. Shirt Details: Club Crest + Rich Sponsor Mark Studio */}
                <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                      Chest Crest &amp; Sponsor Mark
                    </span>
                    <button
                      type="button"
                      data-testid="kit-toggle-crest"
                      onClick={() =>
                        updateActiveVariant({ showCrest: !activeVariant.showCrest })
                      }
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                        activeVariant.showCrest
                          ? 'bg-[#18191F] border-[#18191F] text-white'
                          : 'bg-white border-[#E6E3DC] text-[#6B7280]'
                      }`}
                    >
                      Crest: {activeVariant.showCrest ? 'On' : 'Off'}
                    </button>
                  </div>

                  {/* Sponsor Mode Segmented Selector */}
                  {(() => {
                    const currentSponsorMode: KitSponsorMode =
                      activeVariant.sponsorMode ||
                      (activeVariant.showSponsor ? 'club_sponsor' : 'none');
                    const currentSponsorStyle: KitSponsorStyle =
                      activeVariant.sponsorStyle || 'clean';
                    const modes: ReadonlyArray<{ id: KitSponsorMode; label: string }> = [
                      { id: 'none', label: 'None' },
                      { id: 'club_sponsor', label: 'Club Deal' },
                      { id: 'preset', label: 'Brands' },
                      { id: 'custom', label: 'Custom' },
                    ];

                    return (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F0EEE8] border border-[#E6E3DC]">
                          {modes.map((m) => {
                            const selected = currentSponsorMode === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                data-testid={`kit-sponsor-mode-${m.id}`}
                                onClick={() => {
                                  if (m.id === 'preset' && !activeVariant.sponsorText) {
                                    updateActiveVariant({
                                      sponsorMode: 'preset',
                                      showSponsor: true,
                                      sponsorText: CURATED_SPONSOR_PRESETS[0].name,
                                    });
                                  } else {
                                    updateActiveVariant({
                                      sponsorMode: m.id,
                                      showSponsor: m.id !== 'none',
                                    });
                                  }
                                }}
                                className={`py-1.5 px-1.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-white text-[#18191F] shadow-2xs border border-[#E6E3DC]'
                                    : 'text-[#6B7280] hover:text-[#18191F]'
                                }`}
                              >
                                {m.label}
                              </button>
                            );
                          })}
                        </div>

                        {currentSponsorMode === 'club_sponsor' && (
                          <div className="text-[11px] text-[#6B7280] leading-snug px-0.5">
                            {resolvedSponsor
                              ? `Synced with active club sponsor: ${resolvedSponsor}.`
                              : 'Uses your active commercial sponsor automatically once signed (shows club monogram until then).'}
                          </div>
                        )}

                        {currentSponsorMode === 'preset' && (
                          <div className="grid grid-cols-4 gap-1.5" data-testid="kit-sponsor-presets-grid">
                            {CURATED_SPONSOR_PRESETS.map((brand) => {
                              const active =
                                (activeVariant.sponsorText || '').toUpperCase() === brand.name;
                              return (
                                <button
                                  key={brand.id}
                                  type="button"
                                  data-testid={`kit-sponsor-preset-${brand.id}`}
                                  onClick={() =>
                                    updateActiveVariant({
                                      sponsorMode: 'preset',
                                      showSponsor: true,
                                      sponsorText: brand.name,
                                    })
                                  }
                                  className={`py-1.5 px-1.5 rounded-xl border text-center transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#18191F] text-white border-[#18191F]'
                                      : 'bg-white text-[#18191F] border-[#E6E3DC] hover:bg-[#F5F4F0]'
                                  }`}
                                >
                                  <div className="text-[10px] font-black tracking-wide truncate">
                                    {brand.name}
                                  </div>
                                  <div
                                    className={`text-[9px] truncate ${
                                      active ? 'text-zinc-300' : 'text-[#6B7280]'
                                    }`}
                                  >
                                    {brand.sector}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {currentSponsorMode === 'custom' && (
                          <div>
                            <input
                              type="text"
                              data-testid="kit-sponsor-custom-input"
                              maxLength={16}
                              value={activeVariant.sponsorText || ''}
                              onChange={(e) =>
                                updateActiveVariant({
                                  sponsorMode: 'custom',
                                  showSponsor: true,
                                  sponsorText: e.target.value,
                                })
                              }
                              placeholder="Type sponsor wordmark (max 16 chars)"
                              className="w-full bg-white border border-[#E6E3DC] rounded-xl px-3 py-2 text-xs font-bold text-[#18191F] uppercase tracking-wide focus:border-[#18191F] focus:outline-none"
                            />
                          </div>
                        )}

                        {currentSponsorMode !== 'none' && (
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-[10px] font-bold text-[#6B7280] uppercase tracking-wider shrink-0">
                              Print Style
                            </span>
                            <div className="grid grid-cols-4 gap-1 flex-1 max-w-[260px]">
                              {KIT_SPONSOR_STYLES.map((st) => {
                                const selected = currentSponsorStyle === st.id;
                                return (
                                  <button
                                    key={st.id}
                                    type="button"
                                    data-testid={`kit-sponsor-style-${st.id}`}
                                    onClick={() =>
                                      updateActiveVariant({ sponsorStyle: st.id })
                                    }
                                    className={`py-1 px-1.5 rounded-lg border text-[10px] font-extrabold transition-colors cursor-pointer ${
                                      selected
                                        ? 'bg-[#18191F] text-white border-[#18191F]'
                                        : 'bg-white text-[#4B5563] border-[#E6E3DC] hover:text-[#18191F]'
                                    }`}
                                  >
                                    {st.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-[#E6E3DC] bg-[#FAF9F6] flex gap-3">
          <button
            type="button"
            aria-label="Cancel customization"
            onClick={onClose}
            className="flex-1 py-3 rounded-xl font-bold text-sm text-[#18191F] bg-white hover:bg-[#EAE7E0] border border-[#E6E3DC] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="save-club-customization-btn"
            onClick={handleSave}
            className="flex-1 py-3 rounded-xl font-bold text-sm text-white bg-[#18191F] hover:bg-[#2A2C35] transition-colors shadow-sm cursor-pointer"
          >
            {activeTab === 'kit' ? 'Save Club & Kits' : 'Save Details'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
