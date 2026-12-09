import React, { useId } from 'react';
import type { ClubKitVariant, KitProviderId } from '../types';
import {
  pickContrastingTone,
  resolveKitProviderId,
  resolveKitSponsorDisplay,
  sanitizeKitHex,
} from '../engine/clubKitEngine';

/**
 * Crisp geometric vector maker marks rendered inside a normalized 24×16 box.
 * Used both on the right chest / left thigh of the kit preview and inside the Kit Designer picker.
 */
function renderProviderMarkPaths(provider: KitProviderId, color: string): React.ReactNode {
  switch (provider) {
    case 'none':
      return null;
    case 'dreistreifen':
      // Classic ascending 3-stripe mountain bars
      return (
        <g fill={color}>
          <polygon points="3,14 6.5,14 9,9.5 5.5,9.5" />
          <polygon points="8.5,14 12,14 15.8,6.5 12.3,6.5" />
          <polygon points="14,14 17.5,14 22,3 18.5,3" />
        </g>
      );
    case 'pantera':
      // Dynamic leaping big-cat silhouette
      return (
        <path
          d="M 3 13 C 6 10.5 8.5 8.5 12 7.5 L 15.5 4.2 C 17 3 19.5 3.4 20.5 4.8 L 21.5 6.2 L 19 6.6 C 17.5 7.4 16 9 14.5 10.5 L 17 13.5 L 14.5 13.5 L 12.4 11 C 9.8 11.4 7.5 12.5 5 14 Z"
          fill={color}
        />
      );
    case 'valkyr':
      // Bold twin Scandinavian chevrons
      return (
        <g fill={color}>
          <polygon points="4,4 12,8.5 20,4 20,7.2 12,11.7 4,7.2" />
          <polygon points="4,8.6 12,13.1 20,8.6 20,11.8 12,16 4,11.8" />
        </g>
      );
    case 'corona':
      // Stylized heroic winged figure emblem
      return (
        <g fill={color}>
          <circle cx="12" cy="3.6" r="1.8" />
          <path d="M 3 6.2 Q 8 7 12 10 Q 16 7 21 6.2 L 19 9.2 Q 15 10.2 12 14.2 Q 9 10.2 5 9.2 Z" />
        </g>
      );
    case 'diamante':
      // Heritage interlocking double diamond
      return (
        <g fill="none" stroke={color} strokeLinejoin="miter">
          <polygon points="12,2.5 21.5,8 12,13.5 2.5,8" strokeWidth="1.9" />
          <polygon points="12,5 17,8 12,11 7,8" strokeWidth="1.4" />
        </g>
      );
    case 'castello':
      // Sweeping twin-wing crest mark
      return (
        <g fill={color}>
          <path d="M 2.5 4.5 L 10.5 7.2 L 11.5 12.8 L 5.5 9.8 Z" />
          <path d="M 21.5 4.5 L 13.5 7.2 L 12.5 12.8 L 18.5 9.8 Z" />
          <polygon points="12,3 14.2,5.6 12,8.2 9.8,5.6" />
        </g>
      );
    case 'solsport':
      // Athletic swept J-wing mark
      return (
        <path
          d="M 15.5 2.5 L 19 2.5 L 16.2 11.4 C 15.4 13.8 13.2 14.8 10.2 14.8 C 7 14.8 5 13.4 4.4 11 L 7.6 10.2 C 8.1 11.4 9 11.9 10.4 11.9 C 11.9 11.9 12.7 11.2 13.2 9.6 L 14.2 6.4 L 6.5 6.4 L 7.6 3.8 L 15 3.8 Z"
          fill={color}
        />
      );
    case 'gemelli':
      // Classic back-to-back twin seated silhouettes
      return (
        <g fill={color}>
          <circle cx="9.2" cy="4.2" r="1.6" />
          <circle cx="14.8" cy="4.2" r="1.6" />
          <path d="M 11.2 6.6 L 8 6.6 L 6.5 11 L 3.8 13.8 L 6.8 13.8 L 9.4 11.6 L 11.2 13.8 Z" />
          <path d="M 12.8 6.6 L 16 6.6 L 17.5 11 L 20.2 13.8 L 17.2 13.8 L 14.6 11.6 L 12.8 13.8 Z" />
        </g>
      );
    case 'stride':
      // Bold geometric speed-slashed monogram bars
      return (
        <g fill={color}>
          <polygon points="3,4.2 7.2,4.2 6.4,6.1 2.2,6.1" />
          <polygon points="2.2,7.3 6.8,7.3 6,9.2 1.4,9.2" />
          <polygon points="1.4,10.4 6.4,10.4 5.6,12.3 0.6,12.3" />
          <path d="M 8.2 12.3 L 10.6 4.2 L 13.4 4.2 L 15.6 9 L 17.2 4.2 L 20 4.2 L 17.6 12.3 L 14.8 12.3 L 12.6 7.5 L 11 12.3 Z" />
        </g>
      );
    case 'kaze':
      // Sweeping Japanese aero-ribbon crest
      return (
        <path
          d="M 2.5 12.2 C 5.5 6.5 11.2 3.2 18.8 3.2 C 20.5 3.2 21.5 4.2 20.4 5.4 C 17 9 12.4 10.8 7.5 11.2 C 11.5 12 15.8 11.8 19.8 10.4 L 18.5 13.2 C 13 14.5 7 14.4 2.5 12.2 Z"
          fill={color}
        />
      );
    case 'triad':
      // Interlocking twin geometric triangles
      return (
        <g fill={color}>
          <polygon points="3.5,13.5 9.5,3.2 15.5,13.5 12.6,13.5 9.5,8 6.4,13.5" />
          <polygon points="9.5,13.5 15,4.2 20.5,13.5 17.6,13.5 15,8.8 12.4,13.5" opacity="0.88" />
        </g>
      );
    case 'alpen':
      // German dual-dot arched stripe emblem
      return (
        <g fill={color}>
          <circle cx="8.2" cy="4.2" r="2" />
          <circle cx="15.8" cy="4.2" r="2" />
          <path d="M 3 13.2 Q 12 6.8 21 13.2 L 18.8 14.5 Q 12 9.8 5.2 14.5 Z" />
          <rect x="6.5" y="12.2" width="11" height="2" rx="1" />
        </g>
      );
    case 'gallia':
      // French heritage triangle crest with stylized bird plume
      return (
        <g>
          <polygon points="12,2.2 21,14 3,14" fill="none" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M 9.2 11.8 C 9.2 9 11 7.2 13.2 6.8 C 12.5 8 13.2 9 14.8 9.2 C 14.4 10.8 13 11.8 11.4 11.8 Z" fill={color} />
        </g>
      );
    case 'rheinsport':
      // Keeper-heritage diagonal shield cut
      return (
        <g fill={color}>
          <path d="M 4 3 L 20 3 L 18 11.2 L 12 14.5 L 6 11.2 Z" fill="none" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
          <polygon points="8,5.8 11,5.8 10.3,9.6 13.5,9.6 14.2,5.8 16.5,5.8 15.4,11.6 7,11.6" />
        </g>
      );
    case 'apex':
    default:
      // Classic curved speed swoosh
      return (
        <path
          d="M 3 10.6 C 7.5 8.8 14.2 5.4 21 3.4 C 15.8 8.8 10.2 12.8 5.2 13.2 C 3.4 13.3 2.4 11.8 3 10.6 Z"
          fill={color}
        />
      );
  }
}

export const KitProviderEmblem: React.FC<{
  provider: KitProviderId;
  color?: string;
  className?: string;
}> = ({ provider, color = 'currentColor', className = 'w-6 h-4' }) => {
  if (provider === 'none') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <line x1="6" y1="8" x2="18" y2="8" stroke={color} strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      {renderProviderMarkPaths(provider, color)}
    </svg>
  );
};

export interface ClubKitPreviewProps {
  kit: ClubKitVariant;
  clubName?: string;
  clubLogo?: string;
  sponsorName?: string;
  jerseyOnly?: boolean;
  className?: string;
  showShadow?: boolean;
}

/**
 * Crisp vector football kit renderer (front view).
 * Supports all 8 jersey patterns, 3 collar styles, optional club crest & sponsor wordmark,
 * plus matching shorts and socks when `jerseyOnly` is false.
 */
export const ClubKitPreview: React.FC<ClubKitPreviewProps> = ({
  kit,
  clubName = 'FC',
  clubLogo,
  sponsorName,
  jerseyOnly = false,
  className = 'w-40 h-56',
  showShadow = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const primary = sanitizeKitHex(kit.primaryColor, '#1D4ED8');
  const secondary = sanitizeKitHex(kit.secondaryColor, '#F8FAFC');
  const trim = sanitizeKitHex(kit.trimColor, '#F8FAFC');
  const shortsColor = sanitizeKitHex(kit.shortsColor, '#F8FAFC');
  const socksColor = sanitizeKitHex(kit.socksColor, primary);
  const contrastOnPrimary = pickContrastingTone(primary);
  const contrastOnShorts = pickContrastingTone(shortsColor);
  const contrastOnSocks = pickContrastingTone(socksColor);

  const initials = (clubName || 'FC')
    .replace(/[^A-Za-z0-9 ]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || 'FC';

  const resolvedSponsor = resolveKitSponsorDisplay(kit, sponsorName, clubName);
  const sponsorLabel = resolvedSponsor.label;
  const torsoClipId = `kit-torso-${uid}`;
  const fullShirtClipId = `kit-shirt-${uid}`;

  // Clean sculpted athletic jersey silhouette (160x148 region)
  const torsoPath =
    'M 44 26 L 116 26 L 121 62 L 118 138 Q 80 144 42 138 L 39 62 Z';
  const fullShirtPath =
    'M 58 20 Q 80 28 102 20 L 122 28 L 146 62 L 127 76 L 117 61 L 118 138 Q 80 144 42 138 L 43 61 L 33 76 L 14 62 L 38 28 Z';

  const renderPatternLayer = () => {
    switch (kit.pattern) {
      case 'vertical_stripes':
        return (
          <g fill={secondary}>
            <rect x="44" y="18" width="12" height="128" />
            <rect x="68" y="18" width="12" height="128" />
            <rect x="92" y="18" width="12" height="128" />
            <rect x="116" y="18" width="12" height="128" />
          </g>
        );
      case 'hoops':
        return (
          <g fill={secondary}>
            <rect x="10" y="38" width="140" height="17" />
            <rect x="10" y="72" width="140" height="17" />
            <rect x="10" y="106" width="140" height="17" />
          </g>
        );
      case 'sash':
        return (
          <polygon
            points="44,18 68,18 124,142 100,142"
            fill={secondary}
          />
        );
      case 'half_and_half':
        return <rect x="80" y="16" width="70" height="130" fill={secondary} />;
      case 'center_band':
        return <rect x="66" y="18" width="28" height="128" fill={secondary} />;
      case 'chevron':
        return (
          <polygon
            points="36,42 80,74 124,42 124,62 80,94 36,62"
            fill={secondary}
          />
        );
      case 'pinstripes':
        return (
          <g fill={secondary} opacity="0.92">
            <rect x="48" y="18" width="2.2" height="128" />
            <rect x="57" y="18" width="2.2" height="128" />
            <rect x="66" y="18" width="2.2" height="128" />
            <rect x="75" y="18" width="2.2" height="128" />
            <rect x="84" y="18" width="2.2" height="128" />
            <rect x="93" y="18" width="2.2" height="128" />
            <rect x="102" y="18" width="2.2" height="128" />
            <rect x="111" y="18" width="2.2" height="128" />
          </g>
        );
      case 'solid':
      default:
        return null;
    }
  };

  const renderCollar = () => {
    if (kit.collar === 'v_neck') {
      return (
        <g>
          <path
            d="M 59 20 L 80 42 L 101 20 L 95 18 L 80 33 L 65 18 Z"
            fill={trim}
          />
          <path
            d="M 65 18 L 80 33 L 95 18 Q 80 23 65 18 Z"
            fill="#18191F"
            opacity="0.22"
          />
        </g>
      );
    }
    if (kit.collar === 'polo') {
      return (
        <g>
          <path
            d="M 60 19 Q 80 27 100 19 L 96 15 Q 80 20 64 15 Z"
            fill={trim}
          />
          <polygon points="58,20 77,28 70,39 51,28" fill={trim} stroke="#18191F" strokeOpacity="0.14" strokeWidth="1" />
          <polygon points="102,20 83,28 90,39 109,28" fill={trim} stroke="#18191F" strokeOpacity="0.14" strokeWidth="1" />
          <rect x="78.2" y="27" width="3.6" height="15" rx="1.5" fill={trim} opacity="0.92" />
        </g>
      );
    }
    // Classic crew neck
    return (
      <g>
        <path
          d="M 58 20 Q 80 35 102 20 L 97 17 Q 80 28 63 17 Z"
          fill={trim}
        />
        <path
          d="M 63 17 Q 80 26 97 17 Q 80 21 63 17 Z"
          fill="#18191F"
          opacity="0.22"
        />
      </g>
    );
  };

  const viewBox = jerseyOnly ? '8 12 144 136' : '8 12 144 268';

  return (
    <svg
      viewBox={viewBox}
      className={className}
      role="img"
      aria-label={`${clubName} kit preview`}
    >
      <defs>
        <clipPath id={torsoClipId}>
          <path d={torsoPath} />
        </clipPath>
        <clipPath id={fullShirtClipId}>
          <path d={fullShirtPath} />
        </clipPath>
      </defs>

      {showShadow && !jerseyOnly && (
        <ellipse cx="80" cy="272" rx="44" ry="5.5" fill="#18191F" opacity="0.1" />
      )}

      {/* JERSEY */}
      <g>
        {/* Base shirt silhouette */}
        <path d={fullShirtPath} fill={primary} />

        {/* Pattern clipped cleanly (hoops/half_and_half span sleeves too; others stay crisp on torso) */}
        <g clipPath={`url(#${kit.pattern === 'hoops' || kit.pattern === 'half_and_half' ? fullShirtClipId : torsoClipId})`}>
          {renderPatternLayer()}
        </g>

        {/* Sleeve cuff trims */}
        <g clipPath={`url(#${fullShirtClipId})`}>
          <polygon points="12,59 35,74 39,69 16,54" fill={trim} />
          <polygon points="148,59 125,74 121,69 144,54" fill={trim} />
          {/* Subtle torso side-seam & shoulder depth shading */}
          <path d="M 42 54 L 46 54 L 46 142 L 40 142 Z" fill="#000000" opacity="0.08" />
          <path d="M 114 54 L 118 54 L 120 142 L 114 142 Z" fill="#000000" opacity="0.08" />
          <path d="M 38 28 L 58 20 L 58 26 L 36 36 Z" fill="#FFFFFF" opacity="0.12" />
          <path d="M 122 28 L 102 20 L 102 26 L 124 36 Z" fill="#000000" opacity="0.07" />
        </g>

        {/* Collar */}
        {renderCollar()}

        {/* Crisp outer jersey seam stroke */}
        <path
          d={fullShirtPath}
          fill="none"
          stroke="#18191F"
          strokeOpacity="0.18"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Club Crest on left chest */}
        {kit.showCrest && !jerseyOnly && (
          <g transform="translate(92, 48)">
            <path
              d="M 8 0 L 15 3 L 14 11 Q 8 17 8 17 Q 8 17 2 11 L 1 3 Z"
              fill={trim}
              stroke="#18191F"
              strokeOpacity="0.24"
              strokeWidth="0.9"
            />
            {clubLogo ? (
              <image
                href={clubLogo}
                x="2.5"
                y="2.5"
                width="11"
                height="11"
                preserveAspectRatio="xMidYMid meet"
              />
            ) : (
              <text
                x="8"
                y="11"
                textAnchor="middle"
                fontSize="5.4"
                fontWeight="800"
                fill={pickContrastingTone(trim)}
                fontFamily="system-ui, -apple-system, sans-serif"
              >
                {initials}
              </text>
            )}
          </g>
        )}

        {/* Equipment Provider Maker Mark on right chest */}
        {!jerseyOnly && (() => {
          const providerId = resolveKitProviderId(kit.provider);
          if (providerId === 'none') return null;
          const makerColor =
            trim.toUpperCase() === primary.toUpperCase() ? contrastOnPrimary : trim;
          return (
            <g transform="translate(51, 51) scale(0.56)" opacity="0.92" data-kit-provider={providerId}>
              {renderProviderMarkPaths(providerId, makerColor)}
            </g>
          );
        })()}

        {/* Optional Sponsor Wordmark (4 visual print styles) */}
        {resolvedSponsor.visible && !jerseyOnly && (() => {
          const textLen = sponsorLabel.length;
          const baseFontSize =
            textLen > 12 ? 5.3 : textLen > 9 ? 6.1 : textLen > 6 ? 6.9 : 7.8;

          if (resolvedSponsor.style === 'boxed') {
            const boxFill =
              trim.toUpperCase() === primary.toUpperCase() ? contrastOnPrimary : trim;
            const boxText = pickContrastingTone(boxFill);
            return (
              <g transform="translate(80, 88)">
                <rect
                  x="-31"
                  y="-8.5"
                  width="62"
                  height="15"
                  rx="2.5"
                  fill={boxFill}
                  stroke="#18191F"
                  strokeOpacity="0.22"
                  strokeWidth="0.9"
                />
                <text
                  x="0"
                  y="1.6"
                  textAnchor="middle"
                  fontSize={baseFontSize}
                  fontWeight="900"
                  letterSpacing="0.9"
                  fill={boxText}
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {sponsorLabel}
                </text>
              </g>
            );
          }

          if (resolvedSponsor.style === 'italic') {
            return (
              <g transform="translate(80, 88)">
                {kit.pattern !== 'solid' && (
                  <rect
                    x="-31"
                    y="-8.5"
                    width="62"
                    height="15.5"
                    rx="2.5"
                    fill={primary}
                    fillOpacity="0.82"
                  />
                )}
                <text
                  x="0"
                  y="0.8"
                  textAnchor="middle"
                  fontSize={baseFontSize}
                  fontWeight="900"
                  fontStyle="italic"
                  letterSpacing="0.8"
                  fill={contrastOnPrimary}
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {sponsorLabel}
                </text>
                <polygon
                  points="-24,4.2 26,4.2 23,6.0 -26,6.0"
                  fill={trim.toUpperCase() === primary.toUpperCase() ? contrastOnPrimary : trim}
                  opacity="0.92"
                />
              </g>
            );
          }

          if (resolvedSponsor.style === 'minimal') {
            return (
              <g transform="translate(80, 88)">
                {kit.pattern !== 'solid' && (
                  <rect
                    x="-31"
                    y="-8.5"
                    width="62"
                    height="15"
                    rx="2"
                    fill={primary}
                    fillOpacity="0.82"
                  />
                )}
                <line
                  x1="-25"
                  y1="-6.2"
                  x2="25"
                  y2="-6.2"
                  stroke={contrastOnPrimary}
                  strokeOpacity="0.45"
                  strokeWidth="0.7"
                />
                <text
                  x="0"
                  y="1.4"
                  textAnchor="middle"
                  fontSize={Math.max(4.8, baseFontSize - 0.8)}
                  fontWeight="700"
                  letterSpacing="1.8"
                  fill={contrastOnPrimary}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {sponsorLabel}
                </text>
                <line
                  x1="-25"
                  y1="5.0"
                  x2="25"
                  y2="5.0"
                  stroke={contrastOnPrimary}
                  strokeOpacity="0.45"
                  strokeWidth="0.7"
                />
              </g>
            );
          }

          // 'clean' — classic bold chest wordmark
          return (
            <g transform="translate(80, 88)">
              {kit.pattern !== 'solid' && (
                <rect
                  x="-30"
                  y="-8.5"
                  width="60"
                  height="14.5"
                  rx="2.5"
                  fill={primary}
                  fillOpacity="0.82"
                />
              )}
              <text
                x="0"
                y="1.6"
                textAnchor="middle"
                fontSize={baseFontSize}
                fontWeight="900"
                letterSpacing="1.0"
                fill={contrastOnPrimary}
                fontFamily="system-ui, -apple-system, sans-serif"
              >
                {sponsorLabel}
              </text>
            </g>
          );
        })()}
      </g>

      {/* SHORTS & SOCKS */}
      {!jerseyOnly && (() => {
        const shortsAccent =
          trim.toUpperCase() === shortsColor.toUpperCase() ? contrastOnShorts : trim;
        const socksAccent =
          trim.toUpperCase() === socksColor.toUpperCase() ? contrastOnSocks : trim;
        return (
        <g>
          {/* Shorts */}
          <g transform="translate(0, 146)">
            <path
              d="M 46 2 L 114 2 L 122 52 L 86 55 L 80 34 L 74 55 L 38 52 Z"
              fill={shortsColor}
              stroke="#18191F"
              strokeOpacity="0.18"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Waistband & side trim stripes */}
            <rect x="46" y="2" width="68" height="5.5" fill={shortsAccent} opacity="0.92" />
            <polygon points="46,7.5 49.5,7.5 42.5,52 39,52" fill={shortsAccent} opacity="0.9" />
            <polygon points="114,7.5 110.5,7.5 117.5,52 121,52" fill={shortsAccent} opacity="0.9" />
            {/* Tiny equipment provider emblem on left thigh */}
            {(() => {
              const providerId = resolveKitProviderId(kit.provider);
              if (providerId === 'none') return null;
              return (
                <g transform="translate(50, 36) scale(0.42)" opacity="0.85">
                  {renderProviderMarkPaths(providerId, shortsAccent)}
                </g>
              );
            })()}
            {/* Tiny crest shield on right thigh */}
            {kit.showCrest && (
              <path
                d="M 103 34 L 107 35.8 L 106.4 40.5 Q 103 43.5 103 43.5 Q 103 43.5 99.6 40.5 L 99 35.8 Z"
                fill={shortsAccent}
                stroke="#18191F"
                strokeOpacity="0.2"
                strokeWidth="0.7"
              />
            )}
          </g>

          {/* Twin Football Socks */}
          <g transform="translate(0, 208)">
            {/* Left sock */}
            <path
              d="M 52 2 L 68 2 L 66 47 L 70 55 Q 61 59 50 56 L 52 44 Z"
              fill={socksColor}
              stroke="#18191F"
              strokeOpacity="0.18"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <rect x="52" y="4" width="16" height="6" fill={socksAccent} />
            <rect x="52" y="13" width="15.5" height="2.4" fill={socksAccent} opacity="0.82" />
            {/* Right sock */}
            <path
              d="M 92 2 L 108 2 L 108 44 L 110 56 Q 99 59 90 55 L 94 47 Z"
              fill={socksColor}
              stroke="#18191F"
              strokeOpacity="0.18"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <rect x="92" y="4" width="16" height="6" fill={socksAccent} />
            <rect x="92.5" y="13" width="15.5" height="2.4" fill={socksAccent} opacity="0.82" />
            {/* Subtle sock shadow */}
            <rect x="52" y="44" width="14" height="3" fill={contrastOnSocks} opacity="0.08" />
            <rect x="94" y="44" width="14" height="3" fill={contrastOnSocks} opacity="0.08" />
          </g>
        </g>
        );
      })()}
    </svg>
  );
};
