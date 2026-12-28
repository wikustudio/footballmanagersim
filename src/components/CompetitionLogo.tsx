import React, { useEffect, useMemo, useState } from 'react';
import {
  CompetitionKind,
  getCompetitionLogoSourcePair,
} from '../utils/competitionLogos';

interface CompetitionLogoProps {
  kind: CompetitionKind;
  competitionId?: string;
  country?: string;
  tier?: number;
  isModActive?: boolean;
  alt?: string;
  className?: string;
  showTierBadgeFallback?: boolean;
  'data-testid'?: string;
}

export const CompetitionLogo: React.FC<CompetitionLogoProps> = ({
  kind,
  competitionId,
  country = 'GER',
  tier = 1,
  isModActive = false,
  alt = 'Competition emblem',
  className = 'w-6 h-6 object-contain shrink-0',
  showTierBadgeFallback = false,
  'data-testid': testId,
}) => {
  const { primary, fallback } = useMemo(
    () =>
      getCompetitionLogoSourcePair({
        kind,
        competitionId,
        country,
        tier,
        isModActive,
      }),
    [kind, competitionId, country, tier, isModActive]
  );

  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    setUseFallback(false);
  }, [primary, fallback]);

  const activeSrc = useFallback ? fallback : primary;
  if (!activeSrc) {
    if (!showTierBadgeFallback) return null;
    const label = kind === 'cup' ? 'CUP' : `T${Math.max(1, tier)}`;
    return (
      <span
        aria-label={alt}
        data-testid={testId}
        className={`${className} rounded-md bg-[#18191F] border border-[#18191F]/20 inline-flex items-center justify-center text-[8px] font-black leading-none tracking-tight text-white font-mono select-none`}
      >
        {label}
      </span>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      decoding="async"
      loading="eager"
      className={className}
      data-testid={testId}
      data-export-fallback={fallback && fallback.startsWith('data:image/') ? fallback : undefined}
      onError={() => {
        if (!useFallback && fallback && fallback !== primary) {
          setUseFallback(true);
        }
      }}
    />
  );
};
