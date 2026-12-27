
import React, { useState, useEffect, useMemo } from 'react';
import { getInitials, getMonogramHex, isReserveClub } from '../data/gameConstants';
import { isRealModActiveFlag } from '../utils/safeStoragePolyfill';
import { buildClubLogoSources } from '../utils/clubLogoResolver';
import {
  getClubLogoKey,
  getCachedLogo,
  isUrlLoadedInMemory,
  markUrlLoaded,
  setCachedWorkingUrl,
  cacheLogoBlob
} from '../utils/logoCache';
import { getDefaultClubLogoConfig } from '../engine/clubCrestCanvas';

interface ClubLogoProps {
  name?: string;
  club?: { name?: string; id?: number; color?: string; country?: string; logo?: string; fallbackLogo?: string };
  size?: number;
  id?: number;
  color?: string;
  country?: string;
  logo?: string | string[];
  fallbackLogo?: string;
  className?: string;
  fallbackClassName?: string;
  alt?: string;
  isModActive?: boolean;
  showReserveBadge?: boolean;
}

// Deterministic hash function for shapes and patterns
const hashCode = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return Math.abs(hash);
};

// Check uebrightness for accessible text color
const getTextColor = (hex: string) => {
    const h = hex.startsWith('#') ? hex.substr(1) : hex;
    const r = parseInt(h.substr(0, 2), 16) || 0;
    const g = parseInt(h.substr(2, 2), 16) || 0;
    const b = parseInt(h.substr(4, 2), 16) || 0;
    const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
    return yiq >= 128 ? '#000000' : '#ffffff';
};

const getShapeStyle = (shape: string): React.CSSProperties => {
    switch(shape) {
      case 'circle': return { borderRadius: '50%' };
      case 'rounded': return { borderRadius: '25%' };
      case 'rounded-sm': return { borderRadius: '12%' };
      case 'shield': return { clipPath: 'polygon(0 0, 100% 0, 100% 75%, 50% 100%, 0 75%)' };
      case 'shield-round': return { clipPath: 'polygon(0 0, 100% 0, 100% 70%, 50% 100%, 0 70%)', borderRadius: '12% 12% 0 0' };
      case 'shield-modern': return { clipPath: 'polygon(6% 0, 94% 0, 100% 15%, 100% 70%, 50% 100%, 0 70%, 0 15%)' };
      case 'hexagon': return { clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' };
      default: return { borderRadius: '50%' };
    }
};

const getPatternBackground = (pattern: string, p: string, s: string) => {
    switch(pattern) {
      case 'solid': return p;
      case 'stripes-v': return `repeating-linear-gradient(to right, ${p}, ${p} 25%, ${s} 25%, ${s} 50%)`;
      case 'stripes-h': return `repeating-linear-gradient(to bottom, ${p}, ${p} 25%, ${s} 25%, ${s} 50%)`;
      case 'stripes-thin-v': return `repeating-linear-gradient(to right, ${p}, ${p} 10%, ${s} 10%, ${s} 20%)`;
      case 'stripes-thin-h': return `repeating-linear-gradient(to bottom, ${p}, ${p} 10%, ${s} 10%, ${s} 20%)`;
      case 'halves-v': return `linear-gradient(to right, ${p} 50%, ${s} 50%)`;
      case 'halves-h': return `linear-gradient(to bottom, ${p} 50%, ${s} 50%)`;
      case 'sash-diag': return `linear-gradient(135deg, ${p} 35%, ${s} 35%, ${s} 65%, ${p} 65%)`;
      case 'sash-diag-reverse': return `linear-gradient(225deg, ${p} 35%, ${s} 35%, ${s} 65%, ${p} 65%)`;
      case 'quarters': return `conic-gradient(${p} 90deg, ${s} 90deg 180deg, ${p} 180deg 270deg, ${s} 270deg)`;
      case 'cross': return `linear-gradient(to right, transparent 40%, ${s} 40%, ${s} 60%, transparent 60%), linear-gradient(to bottom, ${p} 40%, ${s} 40%, ${s} 60%, ${p} 60%)`;
      case 'diamond-check': return `repeating-linear-gradient(45deg, ${p}, ${p} 10px, ${s} 10px, ${s} 20px)`;
      case 'center-stripe-h': return `linear-gradient(to bottom, ${p} 33%, ${s} 33%, ${s} 66%, ${p} 66%)`;
      case 'center-stripe-v': return `linear-gradient(to right, ${p} 33%, ${s} 33%, ${s} 66%, ${p} 66%)`;
      case 'checks': return `conic-gradient(${p} 90deg, ${s} 90deg 180deg, ${p} 180deg 270deg, ${s} 270deg) 0 0 / 50% 50%`;
      default: return p;
    }
};

const getLookalikeConfig = (baseName: string, primaryFallback: string) =>
  getDefaultClubLogoConfig(baseName, primaryFallback);


export const ClubLogo: React.FC<ClubLogoProps> = React.memo(({
  name: nameProp,
  club,
  size,
  id: idProp,
  color: colorProp,
  country: countryProp,
  logo: logoProp,
  fallbackLogo: fallbackLogoProp,
  className = "w-8 h-8 object-contain shrink-0",
  fallbackClassName,
  alt,
  isModActive: isModActiveProp,
  showReserveBadge = false
}) => {
  const name = (nameProp || club?.name || alt || '').trim();
  const id = idProp ?? club?.id;
  const color = colorProp || club?.color;
  const logo = logoProp || club?.logo;
  const fallbackLogo = fallbackLogoProp || club?.fallbackLogo;

  const clubKey = getClubLogoKey(id, name);

  // Determine if the community mod is active (via prop or fallback to localStorage)
  const isModActive = isModActiveProp !== undefined
    ? isModActiveProp
    : isRealModActiveFlag();

  const isReserve = isReserveClub(name);
  const showReserve = showReserveBadge && isReserve;

  // Strip reserve suffixes so they share identical badges
  const cleanName = (name || '')
    .replace(/\s+Res\.?$/i, '')
    .replace(/\s+Reserve$/i, '')
    .replace(/\s+II$/, '')
    .replace(/\s+\(?B\)?$/, '')
    .replace(/\s+Castilla$/, '')
    .replace(/\s+B$/, '')
    .replace(/\s+2$/, '')
    .replace(/\s+Res\.?$/i, '')
    .trim();

  // Compute all candidate logo sources via collision-safe resolver
  const resolvedCountry = countryProp ?? club?.country;
  const sources = useMemo(() => {
    const cached = isModActive ? getCachedLogo(clubKey) : {};
    return buildClubLogoSources({
      isModActive,
      id,
      name,
      country: resolvedCountry,
      logo,
      fallbackLogo,
      cachedDataUrl: cached.dataUrl,
      cachedWorkingUrl: cached.workingUrl
    });
  }, [logo, fallbackLogo, name, resolvedCountry, id, isModActive, clubKey]);

  const [sourceIndex, setSourceIndex] = useState(0);
  const [imgError, setImgError] = useState(false);

  const currentSrc = sources[sourceIndex];

  // Synchronously initialize isLoaded if the image has already loaded in memory (zero-flicker on remount)
  const [isLoaded, setIsLoaded] = useState(() => (sources[0] ? isUrlLoadedInMemory(sources[0]) : false));

  useEffect(() => {
    setSourceIndex(0);
    setImgError(false);
    if (sources[0] && isUrlLoadedInMemory(sources[0])) {
      setIsLoaded(true);
    } else {
      setIsLoaded(false);
    }
  }, [logo, fallbackLogo, cleanName, id, isModActive, sources]);

  useEffect(() => {
    if (currentSrc && isUrlLoadedInMemory(currentSrc)) {
      setIsLoaded(true);
    }
  }, [currentSrc]);
  
  // GENERATE GENERIC MODDED MONOGRAM
  const sizeStyle = size ? { width: `${size}px`, height: `${size}px`, minWidth: `${size}px`, minHeight: `${size}px` } : undefined;
  const primaryFallback = color || getMonogramHex(cleanName || name || 'FC');
  let pColor = primaryFallback;
  if (!pColor.startsWith('#')) pColor = '#' + pColor;
  
  const config = getLookalikeConfig(cleanName || name || 'FC', pColor);
  const displayInitials = getInitials(cleanName || name || 'FC');
  
  const displayColor = (config.pattern === 'solid' && pColor === '#ffffff') ? '#000000' : pColor; // Adjust if pure white solid
  const pBg = getPatternBackground(config.pattern, config.pColor, config.sColor);

  const outerStyle = getShapeStyle(config.shape);
  const innerShapeStyle = getShapeStyle(config.shape === 'oval' ? 'circle' : config.shape);

  const tStyle = (config as any).textStyle || 'initials';
  const cIcon = (config as any).icon || 'fa-shield-halved';
  
  let innerContent = null;
  const tColor = getTextColor(config.inner ? config.pColor : config.pColor); // Technically outer text might need different color based on pattern, but pColor is safe fallback
  
  if (tStyle === 'initials') {
      innerContent = <text x="50%" y="55%" dominantBaseline="middle" textAnchor="middle" fill={tColor} fontSize={displayInitials.length > 2 ? "36" : "44"} fontWeight="900" fontFamily="ui-sans-serif, system-ui, sans-serif" letterSpacing="-0.02em" stroke={tColor === '#ffffff' ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.3)'} strokeWidth="1.5" strokeLinejoin="round">{displayInitials}</text>;
  } else if (tStyle === 'single') {
      innerContent = <text x="50%" y="55%" dominantBaseline="middle" textAnchor="middle" fill={tColor} fontSize="58" fontWeight="900" fontFamily="ui-sans-serif, system-ui, sans-serif" stroke={tColor === '#ffffff' ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.3)'} strokeWidth="2" strokeLinejoin="round">{displayInitials.charAt(0)}</text>;
  } else if (tStyle === 'icon') {
      // Use foreignObject to render fontawesome inside SVG, or just render it outside SVG
  }

  const renderContent = () => {
     if (tStyle === 'none') return null;
     if (tStyle === 'icon') {
         return <i className={`fas ${cIcon} absolute z-10`} style={{ color: tColor, fontSize: '45%' }}></i>;
     }
     return (
        <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none">
            {innerContent}
        </svg>
     );
  };

  const isClipped = Boolean((outerStyle as any)?.clipPath);

  // Render complete monogram artwork filling its container cleanly without clipping shield points inside circular/rounded pills
  const monogramInner = (
    <div
      className={`w-[92%] h-[92%] relative flex items-center justify-center font-bold overflow-hidden ${fallbackClassName || ''}`}
      style={{
        background: pBg,
        ...outerStyle,
        ...(!isClipped ? { border: '1px solid rgba(255,255,255,0.2)' } : {})
      }}
      title={name}
    >
      {/* Inner overlay for shadow/highlights */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/30 to-black/30 pointer-events-none mix-blend-overlay"></div>
      {!isClipped && <div className="absolute inset-0 border border-white/20 pointer-events-none rounded-[inherit]"></div>}
      
      {config.inner ? (
        <div 
          className="absolute flex items-center justify-center" 
          style={{
            width: '65%', height: '65%', 
            backgroundColor: config.pColor,
            ...innerShapeStyle,
            boxShadow: '0 2px 4px rgba(0,0,0,0.3)'
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent pointer-events-none rounded-[inherit]"></div>
          {renderContent()}
        </div>
      ) : (
        renderContent()
      )}
    </div>
  );

  const isImageValid = Boolean(
    currentSrc &&
    !imgError &&
    (
      currentSrc.startsWith('http://') ||
      currentSrc.startsWith('https://') ||
      currentSrc.startsWith('//') ||
      currentSrc.startsWith('data:image/') ||
      currentSrc.startsWith('blob:') ||
      currentSrc.startsWith('/') ||
      currentSrc.startsWith('./') ||
      /\.(png|jpe?g|svg|webp|gif|ico)(\?.*)?$/i.test(currentSrc)
    )
  );

  if (isImageValid) {
    const corsAlternate = sources.find(
      (u) => typeof u === 'string' && (u.startsWith('data:image/') || /^https:\/\/cdn\.jsdelivr\.net\//i.test(u))
    );
    const escXml = (s: string) =>
      String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const safePrimary = escXml(config.pColor || pColor);
    const safeSecondary = escXml(config.sColor || '#0f172a');
    const safeTextColor = escXml(tColor);
    const safeInit = escXml(displayInitials.slice(0, 3));
    const exportFallbackSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M10 10C10 7.5 12 6 14.5 6h35C52 6 54 7.5 54 10v23c0 13.5-10 21-22 25-12-4-22-11.5-22-25V10z" fill="${safePrimary}" stroke="${safeSecondary}" stroke-width="3"/><text x="32" y="36" text-anchor="middle" fill="${safeTextColor}" font-family="system-ui,sans-serif" font-size="${safeInit.length > 2 ? 17 : 21}" font-weight="900">${safeInit}</text></svg>`
    )}`;

    return (
      <div 
        style={sizeStyle}
        className={`relative inline-flex items-center justify-center aspect-square shrink-0 p-[1px] select-none [contain:paint_layout] ${className}`}
      >
        {/* Solid crisp placeholder monogram with zero layout shift while image settles */}
        {!isLoaded && (
          <div className="absolute inset-0 flex items-center justify-center">
            {monogramInner}
          </div>
        )}
        <img
          ref={(imgNode) => {
            if (imgNode && imgNode.complete && imgNode.naturalWidth > 0) {
              if (currentSrc) {
                markUrlLoaded(currentSrc);
                setCachedWorkingUrl(clubKey, currentSrc);
              }
              if (!isLoaded) {
                setIsLoaded(true);
              }
            }
          }}
          src={currentSrc}
          referrerPolicy="no-referrer"
          decoding="async"
          loading={isLoaded ? 'eager' : 'lazy'}
          alt={alt || name}
          data-export-cors-src={corsAlternate && corsAlternate !== currentSrc ? corsAlternate : undefined}
          data-export-fallback={exportFallbackSvg}
          onLoad={() => {
            if (currentSrc) {
              markUrlLoaded(currentSrc);
              setCachedWorkingUrl(clubKey, currentSrc);
              if (isModActive && currentSrc.startsWith('http')) {
                cacheLogoBlob(clubKey, currentSrc);
              }
            }
            setIsLoaded(true);
          }}
          className={`relative z-10 w-full h-full max-w-full max-h-full object-contain drop-shadow-sm ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          }`}
          onError={() => {
            setIsLoaded(false);
            if (sourceIndex < sources.length - 1) {
              setSourceIndex(prev => prev + 1);
            } else {
              setImgError(true);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div 
      style={sizeStyle}
      className={`relative inline-flex items-center justify-center aspect-square shrink-0 p-[1px] select-none [contain:paint_layout] ${className}`}
    >
      {monogramInner}
    </div>
  );
});
