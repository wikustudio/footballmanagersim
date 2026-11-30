import React from 'react';
import { CameraAngle } from '../types';
import { IconicClubStadiumBlueprint } from '../engine/iconicClubStadiums';
import { StadiumArchitectureProfile } from '../engine/liveSimVisualEngine';

export interface IconicPt2 {
  x: number;
  y: number;
}

export interface IconicRenderContext {
  iconic: IconicClubStadiumBlueprint;
  standGeom: StadiumArchitectureProfile;
  isDaytime: boolean;
  renderCamera: CameraAngle;
  standBaseU: number;
  standBaseV: number;
  straightHalfU: number;
  straightHalfV: number;
  bowlInnerR: number;
  fgTierHeight: number;
  rightTierHeight: number;
  facadeDrop: number;
  palcosDepth: number;
  project: (u: number, v: number, z?: number) => IconicPt2;
  ptsStr: (pts: IconicPt2[]) => string;
  polyUV: (
    u1: number,
    u2: number,
    v1: number,
    v2: number,
    z1?: number,
    z2?: number,
    z3?: number,
    z4?: number
  ) => string;
  curvedCornerStandUV: (
    uSign: -1 | 1,
    vSign: -1 | 1,
    iu: number,
    iv: number,
    innerR: number,
    standDepth: number,
    zInnerSideline: number,
    zInnerGoal: number,
    zOuterSideline: number,
    zOuterGoal?: number,
    segs?: number
  ) => string;
}

/**
 * Renders La Bombonera's unmistakable asymmetric foreground sheer vertical Palcos VIP Tower Wall
 * (3 stacked stories of illuminated luxury box windows, bold Boca azul-y-oro horizontal stripes,
 * rooftop floodlight racks) along the +v touchline, replacing the standard deep sloped stand.
 */
export const IconicBomboneraPalcosStand: React.FC<{ ctx: IconicRenderContext }> = ({ ctx }) => {
  const {
    iconic,
    standGeom,
    isDaytime,
    renderCamera,
    standBaseU,
    standBaseV,
    fgTierHeight,
    rightTierHeight,
    facadeDrop,
    palcosDepth,
    project,
    ptsStr,
    polyUV,
  } = ctx;

  const halfU = standBaseU + standGeom.standDepth;
  const palcosOuterV = standBaseV + palcosDepth;
  // Calibrated height: unmistakable sheer luxury-box cliff that keeps the foreground touchline LED board crisp & unobstructed
  const palcosTopZ = Math.max(16, fgTierHeight + 1);
  const palcosBottomZ = -(facadeDrop + 7);
  const rightTopZ = rightTierHeight + (standGeom.hasUpperRing ? (standGeom.isMegaArena ? 4 : 1.5) : 0);
  const showExteriorFace = renderCamera === 'isometric' || renderCamera === 'inspection';
  const blue = iconic.accentPrimary; // #0038A8
  const gold = iconic.accentSecondary; // #F5C400
  const floorLevels = [0.22, 0.51, 0.79];
  const bayCount = 15;

  return (
    <g data-testid="iconic-bombonera-palcos">
      {/* Narrow flat concrete roof slab capping the Palcos VIP Tower */}
      <polygon
        points={polyUV(
          -halfU,
          halfU,
          standBaseV,
          palcosOuterV,
          palcosTopZ,
          palcosTopZ,
          palcosTopZ,
          palcosTopZ
        )}
        fill={isDaytime ? '#E2E8F0' : '#475569'}
        stroke={isDaytime ? '#94A3B8' : '#64748B'}
        strokeWidth="1.0"
      />
      {/* Pitch-facing narrow gold parapet trim */}
      <polygon
        points={polyUV(-halfU, halfU, standBaseV, standBaseV + 2.2, palcosTopZ + 0.5, palcosTopZ + 0.5, palcosTopZ + 0.5, palcosTopZ + 0.5)}
        fill={gold}
        opacity="0.95"
      />
      {/* Rooftop concrete walkway rail + signature Palcos roof floodlight banks */}
      {[-0.74, -0.37, 0, 0.37, 0.74].map((uFrac, idx) => {
        const fu = halfU * uFrac;
        const basePt = project(fu, standBaseV + palcosDepth * 0.52, palcosTopZ);
        const headPt = project(fu, standBaseV + palcosDepth * 0.52, palcosTopZ + 7.5);
        return (
          <g key={`palcos-lamp-${idx}`}>
            <line
              x1={basePt.x}
              y1={basePt.y}
              x2={headPt.x}
              y2={headPt.y}
              stroke={isDaytime ? '#475569' : '#CBD5E1'}
              strokeWidth="1.45"
            />
            {!isDaytime && (
              <circle cx={headPt.x} cy={headPt.y} r="7.0" fill="#FEF08A" opacity="0.22" />
            )}
            <rect
              x={headPt.x - 4.0}
              y={headPt.y - 2.0}
              width="8.0"
              height="3.2"
              rx="0.9"
              fill={isDaytime ? '#F8FAFC' : '#FEF9C3'}
              stroke="#1E293B"
              strokeWidth="0.6"
            />
          </g>
        );
      })}

      {/* Sheer vertical exterior Palcos VIP Tower Wall (3 stacked illuminated luxury-box tiers!) */}
      {showExteriorFace && (
        <g data-testid="iconic-bombonera-palcos-wall">
          {/* Sheer white/slate concrete tower wall */}
          <polygon
            points={ptsStr([
              project(-halfU, palcosOuterV, palcosTopZ),
              project(halfU, palcosOuterV, palcosTopZ),
              project(halfU, palcosOuterV, palcosBottomZ),
              project(-halfU, palcosOuterV, palcosBottomZ),
            ])}
            fill={isDaytime ? '#E8EEF5' : '#1E293B'}
            stroke={isDaytime ? '#94A3B8' : '#475569'}
            strokeWidth="1.1"
          />
          {/* Right vertical end-cap wall seamlessly closing the Palcos tower into the Away End right wall */}
          <polygon
            points={ptsStr([
              project(halfU, standBaseV, rightTopZ),
              project(halfU, palcosOuterV, palcosTopZ),
              project(halfU, palcosOuterV, palcosBottomZ),
              project(halfU, standBaseV, -facadeDrop),
            ])}
            fill={isDaytime ? '#B8C4D4' : '#0F172A'}
            stroke={isDaytime ? '#94A3B8' : '#334155'}
            strokeWidth="0.95"
          />

          {/* Iconic Boca Royal Blue & Gold Horizontal Architectural Stripes */}
          {[
            { frac: 0.92, col: blue, w: 3.1 },
            { frac: 0.65, col: gold, w: 3.5 },
            { frac: 0.36, col: blue, w: 3.1 },
            { frac: 0.09, col: gold, w: 2.7 },
          ].map((band, bIdx) => {
            const zBand = palcosBottomZ + (palcosTopZ - palcosBottomZ) * band.frac;
            const p1 = project(-halfU, palcosOuterV + 0.3, zBand);
            const p2 = project(halfU, palcosOuterV + 0.3, zBand);
            return (
              <line
                key={`palcos-stripe-${bIdx}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={band.col}
                strokeWidth={band.w}
                opacity={isDaytime ? '0.95' : '0.92'}
              />
            );
          })}

          {/* 3 Stacked Rows of Luxury Palcos VIP Box Windows */}
          {floorLevels.map((lvl, fIdx) => {
            const zBot = palcosBottomZ + (palcosTopZ - palcosBottomZ) * (lvl - 0.085);
            const zTop = palcosBottomZ + (palcosTopZ - palcosBottomZ) * (lvl + 0.095);
            return (
              <g key={`palcos-floor-${fIdx}`}>
                {Array.from({ length: bayCount }, (_, bIdx) => {
                  const uStart = -halfU * 0.92 + ((halfU * 1.84) / bayCount) * bIdx + 2;
                  const uEnd = -halfU * 0.92 + ((halfU * 1.84) / bayCount) * (bIdx + 1) - 2;
                  const lit = !isDaytime || (bIdx + fIdx) % 3 !== 0;
                  return (
                    <polygon
                      key={`palcos-win-${fIdx}-${bIdx}`}
                      points={ptsStr([
                        project(uStart, palcosOuterV + 0.5, zTop),
                        project(uEnd, palcosOuterV + 0.5, zTop),
                        project(uEnd, palcosOuterV + 0.5, zBot),
                        project(uStart, palcosOuterV + 0.5, zBot),
                      ])}
                      fill={
                        !isDaytime
                          ? lit
                            ? '#FDE68A'
                            : '#334155'
                          : lit
                          ? '#1E3A5F'
                          : '#334155'
                      }
                      fillOpacity={!isDaytime ? (lit ? '0.9' : '0.65') : '0.84'}
                      stroke={isDaytime ? '#F8FAFC' : '#94A3B8'}
                      strokeWidth="0.45"
                    />
                  );
                })}
              </g>
            );
          })}

          {/* Crisp Vertical Structural Concrete Mullions */}
          {Array.from({ length: 12 }, (_, mIdx) => {
            const uM = -halfU * 0.92 + ((halfU * 1.84) / 11) * mIdx;
            const pT = project(uM, palcosOuterV + 0.4, palcosTopZ);
            const pB = project(uM, palcosOuterV + 0.4, palcosBottomZ);
            return (
              <line
                key={`palcos-mullion-${mIdx}`}
                x1={pT.x}
                y1={pT.y}
                x2={pB.x}
                y2={pB.y}
                stroke={isDaytime ? '#FFFFFF' : '#64748B'}
                strokeWidth="0.85"
                opacity="0.72"
              />
            );
          })}
        </g>
      )}
    </g>
  );
};

/**
 * Renders composable 3D exterior facade details layered onto the stadium's outer walls
 * (Isometric & Inspect cameras) — e.g. Allianz Arena's illuminated diamond ETFE cushions,
 * Bernabéu's horizontal metallic louvers, San Siro's helical spiral ramp towers,
 * Parc des Princes' concrete porticos, Tottenham's perforated veil, etc.
 */
export const IconicFacadeDetailLayer: React.FC<{
  ctx: IconicRenderContext;
  outerU: number;
  outerV: number;
  fgTopZ: number;
  rightTopZ: number;
  leftTopZ: number;
  isEnclosedBox: boolean;
  boxHalfU: number;
  boxHalfV: number;
}> = ({ ctx, outerU, outerV, fgTopZ, rightTopZ, leftTopZ, isEnclosedBox, boxHalfU, boxHalfV }) => {
  const {
    iconic,
    standGeom,
    isDaytime,
    straightHalfU,
    straightHalfV,
    bowlInnerR,
    facadeDrop,
    project,
    ptsStr,
  } = ctx;

  const outerR = bowlInnerR + standGeom.standDepth;

  // -------------------------------------------------------------------------
  // 1. ALLIANZ ARENA (Bayern Munich) — Inflated Diamond ETFE Cushion Shell
  // -------------------------------------------------------------------------
  if (iconic.facadeStyle === 'etfe_diamond_cushions') {
    const seamStroke = isDaytime ? '#94A3B8' : '#FCA5A5';
    const highlightStroke = isDaytime ? '#FFFFFF' : '#FECACA';
    const seamOpacity = isDaytime ? 0.68 : 0.76;

    const renderCurvedDiamonds = (
      uSign: -1 | 1,
      vSign: -1 | 1,
      tStart: number,
      tEnd: number,
      zSideline: number,
      zGoal: number,
      cols: number,
      keyPrefix: string
    ) => {
      const nodes: React.ReactNode[] = [];
      const rows = 3;
      const ptAt = (colF: number, rowF: number) => {
        const t = tStart + (tEnd - tStart) * colF;
        const a = t * (Math.PI * 0.5);
        const u = uSign * (straightHalfU + Math.sin(a) * (outerR + 0.5));
        const v = vSign * (straightHalfV + Math.cos(a) * (outerR + 0.5));
        const zTop = zSideline + (zGoal - zSideline) * t;
        const z = -facadeDrop + (zTop + facadeDrop) * rowF;
        return project(u, v, z);
      };

      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const c0 = c / cols;
          const c1 = (c + 1) / cols;
          const cm = (c + 0.5) / cols;
          const r0 = r / rows;
          const r1 = (r + 1) / rows;
          const rm = (r + 0.5) / rows;
          const pTop = ptAt(cm, r1);
          const pRight = ptAt(c1, rm);
          const pBot = ptAt(cm, r0);
          const pLeft = ptAt(c0, rm);
          const shimmer = (c + r) % 2 === 0;
          nodes.push(
            <polygon
              key={`${keyPrefix}-${c}-${r}`}
              points={ptsStr([pTop, pRight, pBot, pLeft])}
              fill={
                isDaytime
                  ? shimmer
                    ? 'rgba(255,255,255,0.44)'
                    : 'rgba(226,232,240,0.22)'
                  : shimmer
                  ? 'rgba(254,202,202,0.24)'
                  : 'rgba(220,5,45,0.18)'
              }
              stroke={seamStroke}
              strokeOpacity={seamOpacity}
              strokeWidth="0.72"
            />
          );
        }
      }
      return nodes;
    };

    const renderFlatDiamonds = (axis: 'bottom' | 'right', cols: number) => {
      const nodes: React.ReactNode[] = [];
      const rows = 3;
      const ptAt = (colF: number, rowF: number) => {
        if (axis === 'bottom') {
          const u = -straightHalfU + straightHalfU * 2 * colF;
          const z = -facadeDrop + (fgTopZ + facadeDrop) * rowF;
          return project(u, outerV + 0.5, z);
        }
        const v = -straightHalfV + straightHalfV * 2 * colF;
        const z = -facadeDrop + (rightTopZ + facadeDrop) * rowF;
        return project(outerU + 0.5, v, z);
      };

      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const c0 = c / cols;
          const c1 = (c + 1) / cols;
          const cm = (c + 0.5) / cols;
          const r0 = r / rows;
          const r1 = (r + 1) / rows;
          const rm = (r + 0.5) / rows;
          const shimmer = (c + r) % 2 === 0;
          nodes.push(
            <polygon
              key={`etfe-${axis}-${c}-${r}`}
              points={ptsStr([
                ptAt(cm, r1),
                ptAt(c1, rm),
                ptAt(cm, r0),
                ptAt(c0, rm),
              ])}
              fill={
                isDaytime
                  ? shimmer
                    ? 'rgba(255,255,255,0.52)'
                    : 'rgba(226,232,240,0.26)'
                  : shimmer
                  ? 'rgba(254,202,202,0.28)'
                  : 'rgba(239,35,60,0.2)'
              }
              stroke={seamStroke}
              strokeOpacity={seamOpacity}
              strokeWidth="0.75"
            />
          );
        }
      }
      return nodes;
    };

    const pCorniceL = project(-straightHalfU, outerV + 0.6, fgTopZ - 0.5);
    const pCorniceR = project(straightHalfU, outerV + 0.6, fgTopZ - 0.5);
    const pRightTop = project(outerU + 0.6, -straightHalfV, rightTopZ - 0.5);
    const pRightBot = project(outerU + 0.6, straightHalfV, rightTopZ - 0.5);

    return (
      <g data-testid="iconic-etfe-facade">
        {renderFlatDiamonds('bottom', 14)}
        {renderFlatDiamonds('right', 7)}
        {standGeom.isRoundedBowl && (
          <>
            {renderCurvedDiamonds(-1, 1, 0, 0.82, fgTopZ, leftTopZ, 8, 'etfe-bl')}
            {renderCurvedDiamonds(1, 1, 0, 1, fgTopZ, rightTopZ, 9, 'etfe-br')}
          </>
        )}
        <line
          x1={pCorniceL.x}
          y1={pCorniceL.y}
          x2={pCorniceR.x}
          y2={pCorniceR.y}
          stroke={isDaytime ? iconic.accentPrimary : highlightStroke}
          strokeWidth={isDaytime ? '2.0' : '2.4'}
          opacity={isDaytime ? '0.88' : '0.92'}
        />
        <line
          x1={pRightTop.x}
          y1={pRightTop.y}
          x2={pRightBot.x}
          y2={pRightBot.y}
          stroke={isDaytime ? iconic.accentPrimary : highlightStroke}
          strokeWidth={isDaytime ? '1.8' : '2.1'}
          opacity={isDaytime ? '0.82' : '0.86'}
        />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 2. SANTIAGO BERNABÉU (Real Madrid) — Sleek Horizontal Metallic Louvers
  // -------------------------------------------------------------------------
  if (iconic.facadeStyle === 'metallic_louvers') {
    const slatFracs = [0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 0.95];
    const slatStroke = isDaytime ? '#F8FAFC' : '#CBD5E1';
    const glowStroke = !isDaytime ? '#FEF3C7' : '#94A3B8';

    const curvedSlat = (uSign: -1 | 1, vSign: -1 | 1, tStart: number, tEnd: number, zS: number, zG: number, frac: number) => {
      const pts: IconicPt2[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = tStart + (tEnd - tStart) * (i / 10);
        const a = t * (Math.PI * 0.5);
        const u = uSign * (straightHalfU + Math.sin(a) * (outerR + 0.5));
        const v = vSign * (straightHalfV + Math.cos(a) * (outerR + 0.5));
        const zTop = zS + (zG - zS) * t;
        pts.push(project(u, v, -facadeDrop + (zTop + facadeDrop) * frac));
      }
      return ptsStr(pts);
    };

    return (
      <g data-testid="iconic-bernabeu-louver">
        {slatFracs.map((f, idx) => {
          const zB = -facadeDrop + (fgTopZ + facadeDrop) * f;
          const zR = -facadeDrop + (rightTopZ + facadeDrop) * f;
          const isAccentBand = idx === 2 || idx === 5;
          const col = isAccentBand ? glowStroke : slatStroke;
          const sw = isAccentBand ? 1.55 : 0.95;
          return (
            <g key={`louver-${idx}`} opacity={isAccentBand ? (isDaytime ? 0.72 : 0.84) : 0.64}>
              <line
                x1={project(-straightHalfU, outerV + 0.5, zB).x}
                y1={project(-straightHalfU, outerV + 0.5, zB).y}
                x2={project(straightHalfU, outerV + 0.5, zB).x}
                y2={project(straightHalfU, outerV + 0.5, zB).y}
                stroke={col}
                strokeWidth={sw}
              />
              <line
                x1={project(outerU + 0.5, -straightHalfV, zR).x}
                y1={project(outerU + 0.5, -straightHalfV, zR).y}
                x2={project(outerU + 0.5, straightHalfV, zR).x}
                y2={project(outerU + 0.5, straightHalfV, zR).y}
                stroke={col}
                strokeWidth={sw * 0.9}
              />
              {standGeom.isRoundedBowl && (
                <>
                  <polyline
                    points={curvedSlat(-1, 1, 0, 0.84, fgTopZ, leftTopZ, f)}
                    fill="none"
                    stroke={col}
                    strokeWidth={sw * 0.92}
                  />
                  <polyline
                    points={curvedSlat(1, 1, 0, 1, fgTopZ, rightTopZ, f)}
                    fill="none"
                    stroke={col}
                    strokeWidth={sw * 0.95}
                  />
                </>
              )}
            </g>
          );
        })}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 3. SAN SIRO (Inter / AC Milan) — Cylindrical Helical Exterior Ramp Towers
  // -------------------------------------------------------------------------
  if (iconic.facadeStyle === 'helical_ramps') {
    const towers = [
      // Monumental front-left, front-right, and back-right cylindrical corner towers + flank spiral towers
      { u: -outerU - 2, v: outerV + 2, zTop: fgTopZ + 20, r: 10.2 },
      { u: outerU + 2, v: outerV + 2, zTop: fgTopZ + 20, r: 10.2 },
      { u: outerU + 2, v: -outerV - 2, zTop: rightTopZ + 22, r: 9.8 },
      { u: -outerU * 0.36, v: outerV + 3, zTop: fgTopZ + 11, r: 7.4 },
      { u: outerU * 0.36, v: outerV + 3, zTop: fgTopZ + 11, r: 7.4 },
      { u: outerU + 3, v: 0, zTop: rightTopZ + 11, r: 7.2 },
    ];
    return (
      <g data-testid="iconic-san-siro-towers">
        {towers.map((t, idx) => {
          const pTop = project(t.u, t.v, t.zTop);
          const pBot = project(t.u, t.v, -facadeDrop - 2);
          const w = t.r * standGeom.zoomFactor;
          return (
            <g key={`sansiro-tower-${idx}`}>
              <polygon
                points={`${(pTop.x - w).toFixed(1)},${pTop.y.toFixed(1)} ${(pTop.x + w).toFixed(1)},${pTop.y.toFixed(1)} ${(pBot.x + w).toFixed(1)},${pBot.y.toFixed(1)} ${(pBot.x - w).toFixed(1)},${pBot.y.toFixed(1)}`}
                fill={isDaytime ? '#CBD5E1' : '#334155'}
                stroke={isDaytime ? '#64748B' : '#94A3B8'}
                strokeWidth="0.85"
              />
              <polygon
                points={`${pTop.x.toFixed(1)},${pTop.y.toFixed(1)} ${(pTop.x + w).toFixed(1)},${pTop.y.toFixed(1)} ${(pBot.x + w).toFixed(1)},${pBot.y.toFixed(1)} ${pBot.x.toFixed(1)},${pBot.y.toFixed(1)}`}
                fill="rgba(15, 23, 42, 0.22)"
              />
              {[0.16, 0.34, 0.52, 0.7, 0.86].map((f, hIdx) => {
                const yL = pBot.y + (pTop.y - pBot.y) * f;
                const yR = pBot.y + (pTop.y - pBot.y) * Math.min(0.98, f + 0.08);
                return (
                  <line
                    key={`helix-${idx}-${hIdx}`}
                    x1={pTop.x - w}
                    y1={yL}
                    x2={pTop.x + w}
                    y2={yR}
                    stroke={isDaytime ? '#475569' : '#CBD5E1'}
                    strokeWidth="0.95"
                    opacity="0.8"
                  />
                );
              })}
              <ellipse
                cx={pTop.x}
                cy={pTop.y}
                rx={w}
                ry={w * 0.44}
                fill={isDaytime ? '#E2E8F0' : '#475569'}
                stroke={iconic.accentPrimary}
                strokeWidth="1.15"
              />
            </g>
          );
        })}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 4. PARC DES PRINCES (PSG) — Sculpted Curved Concrete Portico Fins
  // -------------------------------------------------------------------------
  if (iconic.facadeStyle === 'concrete_porticos') {
    const finStroke = isDaytime ? '#F1F5F9' : '#94A3B8';
    return (
      <g data-testid="iconic-parc-porticos">
        {Array.from({ length: 15 }, (_, i) => {
          const u = -straightHalfU + (straightHalfU * 2 * i) / 14;
          const pBot = project(u, outerV + 1.5, -facadeDrop);
          const pMid = project(u, outerV + 4.5, fgTopZ * 0.45);
          const pTop = project(u, outerV - 1.5, fgTopZ + 4.5);
          return (
            <path
              key={`parc-fin-b-${i}`}
              d={`M ${pBot.x.toFixed(1)} ${pBot.y.toFixed(1)} Q ${pMid.x.toFixed(1)} ${pMid.y.toFixed(1)} ${pTop.x.toFixed(1)} ${pTop.y.toFixed(1)}`}
              fill="none"
              stroke={finStroke}
              strokeWidth="2.1"
              opacity="0.86"
            />
          );
        })}
        {Array.from({ length: 8 }, (_, i) => {
          const v = -straightHalfV + (straightHalfV * 2 * i) / 7;
          const pBot = project(outerU + 1.5, v, -facadeDrop);
          const pMid = project(outerU + 4.5, v, rightTopZ * 0.45);
          const pTop = project(outerU - 1.5, v, rightTopZ + 4.5);
          return (
            <path
              key={`parc-fin-r-${i}`}
              d={`M ${pBot.x.toFixed(1)} ${pBot.y.toFixed(1)} Q ${pMid.x.toFixed(1)} ${pMid.y.toFixed(1)} ${pTop.x.toFixed(1)} ${pTop.y.toFixed(1)}`}
              fill="none"
              stroke={finStroke}
              strokeWidth="1.95"
              opacity="0.82"
            />
          );
        })}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 5. MAGDEBURG PORTAL GLASS (1. FC Magdeburg Avnet Arena / Dresden / Freiburg)
  //    Crisp white angled steel portal frames + dark translucent glass bays + club ribbon
  // -------------------------------------------------------------------------
  if (iconic.facadeStyle === 'magdeburg_portal_glass') {
    const uSpan = isEnclosedBox ? boxHalfU : straightHalfU;
    const vSpan = isEnclosedBox ? boxHalfV : straightHalfV;
    const bayColsB = 12;
    const bayColsR = 6;
    const zRibbonB = -facadeDrop + (fgTopZ + facadeDrop) * 0.84;
    const zRibbonR = -facadeDrop + (rightTopZ + facadeDrop) * 0.84;
    const zGlassTopB = -facadeDrop + (fgTopZ + facadeDrop) * 0.74;
    const zGlassBot = -facadeDrop + 2.2;
    const zGlassTopR = -facadeDrop + (rightTopZ + facadeDrop) * 0.74;
    const portalCol = isDaytime ? '#F8FAFC' : '#E2E8F0';
    const glassFill = isDaytime ? '#0F2744' : iconic.nightGlowColor;
    const glassOpacity = isDaytime ? '0.68' : '0.34';

    return (
      <g data-testid="iconic-magdeburg-portal-facade">
        {/* Illuminated translucent glass bays along foreground (+v) wall */}
        {Array.from({ length: bayColsB }, (_, i) => {
          const u1 = -uSpan + (uSpan * 2 * i) / bayColsB + 2.4;
          const u2 = -uSpan + (uSpan * 2 * (i + 1)) / bayColsB - 2.4;
          return (
            <polygon
              key={`mag-glass-b-${i}`}
              points={ptsStr([
                project(u1, outerV + 0.5, zGlassTopB),
                project(u2, outerV + 0.5, zGlassTopB),
                project(u2, outerV + 0.5, zGlassBot),
                project(u1, outerV + 0.5, zGlassBot),
              ])}
              fill={glassFill}
              fillOpacity={glassOpacity}
              stroke={isDaytime ? '#94A3B8' : iconic.accentPrimary}
              strokeWidth="0.6"
            />
          );
        })}
        {/* Illuminated translucent glass bays along away-end (+u) wall */}
        {Array.from({ length: bayColsR }, (_, i) => {
          const v1 = -vSpan + (vSpan * 2 * i) / bayColsR + 2.4;
          const v2 = -vSpan + (vSpan * 2 * (i + 1)) / bayColsR - 2.4;
          return (
            <polygon
              key={`mag-glass-r-${i}`}
              points={ptsStr([
                project(outerU + 0.5, v1, zGlassTopR),
                project(outerU + 0.5, v2, zGlassTopR),
                project(outerU + 0.5, v2, zGlassBot),
                project(outerU + 0.5, v1, zGlassBot),
              ])}
              fill={glassFill}
              fillOpacity={isDaytime ? '0.58' : '0.28'}
              stroke={isDaytime ? '#94A3B8' : iconic.accentPrimary}
              strokeWidth="0.55"
            />
          );
        })}
        {/* Signature white angled steel exterior portal frames */}
        {Array.from({ length: bayColsB + 1 }, (_, i) => {
          const u = -uSpan + (uSpan * 2 * i) / bayColsB;
          const pBot = project(u, outerV + 1.4, -facadeDrop);
          const pTop = project(u, outerV + 0.4, fgTopZ + 2.5);
          const pEave = project(u, outerV - 3.5, fgTopZ + 4.0);
          return (
            <polyline
              key={`mag-portal-b-${i}`}
              points={ptsStr([pBot, pTop, pEave])}
              fill="none"
              stroke={portalCol}
              strokeWidth="1.9"
              strokeLinejoin="round"
              opacity="0.94"
            />
          );
        })}
        {Array.from({ length: bayColsR + 1 }, (_, i) => {
          const v = -vSpan + (vSpan * 2 * i) / bayColsR;
          const pBot = project(outerU + 1.4, v, -facadeDrop);
          const pTop = project(outerU + 0.4, v, rightTopZ + 2.2);
          const pEave = project(outerU - 3.2, v, rightTopZ + 3.6);
          return (
            <polyline
              key={`mag-portal-r-${i}`}
              points={ptsStr([pBot, pTop, pEave])}
              fill="none"
              stroke={portalCol}
              strokeWidth="1.7"
              strokeLinejoin="round"
              opacity="0.88"
            />
          );
        })}
        {/* Bold club-color architectural fascia ribbon (FCM Royal Blue / Dresden Gold / Freiburg Red) */}
        <line
          x1={project(-uSpan, outerV + 0.8, zRibbonB).x}
          y1={project(-uSpan, outerV + 0.8, zRibbonB).y}
          x2={project(uSpan, outerV + 0.8, zRibbonB).x}
          y2={project(uSpan, outerV + 0.8, zRibbonB).y}
          stroke={iconic.accentPrimary}
          strokeWidth="3.4"
          opacity="0.96"
        />
        <line
          x1={project(outerU + 0.8, -vSpan, zRibbonR).x}
          y1={project(outerU + 0.8, -vSpan, zRibbonR).y}
          x2={project(outerU + 0.8, vSpan, zRibbonB).x}
          y2={project(outerU + 0.8, vSpan, zRibbonB).y}
          stroke={iconic.accentPrimary}
          strokeWidth="3.0"
          opacity="0.92"
        />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 6. SOLAR PANEL OVAL (SV Werder Bremen — Weserstadion Photovoltaic Facade)
  // -------------------------------------------------------------------------
  if (iconic.facadeStyle === 'solar_panel_oval') {
    const zTopB = -facadeDrop + (fgTopZ + facadeDrop) * 0.82;
    const zTopR = -facadeDrop + (rightTopZ + facadeDrop) * 0.82;
    const zBot = -facadeDrop + 2.0;
    const solarFill = isDaytime ? '#0F2B4C' : '#0B1D36';
    const solarGrid = isDaytime ? '#60A5FA' : '#38BDF8';
    return (
      <g data-testid="iconic-solar-panel-facade">
        {/* Bottom straight photovoltaic array */}
        <polygon
          points={ptsStr([
            project(-straightHalfU, outerV + 0.5, zTopB),
            project(straightHalfU, outerV + 0.5, zTopB),
            project(straightHalfU, outerV + 0.5, zBot),
            project(-straightHalfU, outerV + 0.5, zBot),
          ])}
          fill={solarFill}
          fillOpacity="0.88"
          stroke={solarGrid}
          strokeOpacity="0.55"
          strokeWidth="0.9"
        />
        {/* Right straight photovoltaic array */}
        <polygon
          points={ptsStr([
            project(outerU + 0.5, -straightHalfV, zTopR),
            project(outerU + 0.5, straightHalfV, zTopR),
            project(outerU + 0.5, straightHalfV, zBot),
            project(outerU + 0.5, -straightHalfV, zBot),
          ])}
          fill={solarFill}
          fillOpacity="0.84"
          stroke={solarGrid}
          strokeOpacity="0.5"
          strokeWidth="0.85"
        />
        {/* Crisp photovoltaic cell grid mullions */}
        {Array.from({ length: 13 }, (_, i) => {
          const u = -straightHalfU + (straightHalfU * 2 * i) / 12;
          const pT = project(u, outerV + 0.6, zTopB);
          const pB = project(u, outerV + 0.6, zBot);
          return <line key={`sol-v-${i}`} x1={pT.x} y1={pT.y} x2={pB.x} y2={pB.y} stroke={solarGrid} strokeWidth="0.7" opacity="0.52" />;
        })}
        {[0.33, 0.66].map((f, idx) => {
          const z = zBot + (zTopB - zBot) * f;
          const pL = project(-straightHalfU, outerV + 0.6, z);
          const pR = project(straightHalfU, outerV + 0.6, z);
          return <line key={`sol-h-${idx}`} x1={pL.x} y1={pL.y} x2={pR.x} y2={pR.y} stroke={solarGrid} strokeWidth="0.75" opacity="0.55" />;
        })}
        {/* Werder emerald green upper cornice ribbon */}
        <line
          x1={project(-straightHalfU, outerV + 0.7, fgTopZ - 0.8).x}
          y1={project(-straightHalfU, outerV + 0.7, fgTopZ - 0.8).y}
          x2={project(straightHalfU, outerV + 0.7, fgTopZ - 0.8).x}
          y2={project(straightHalfU, outerV + 0.7, fgTopZ - 0.8).y}
          stroke={iconic.accentPrimary}
          strokeWidth="2.8"
          opacity="0.94"
        />
        <line
          x1={project(outerU + 0.7, -straightHalfV, rightTopZ - 0.8).x}
          y1={project(outerU + 0.7, -straightHalfV, rightTopZ - 0.8).y}
          x2={project(outerU + 0.7, straightHalfV, rightTopZ - 0.8).x}
          y2={project(outerU + 0.7, straightHalfV, rightTopZ - 0.8).y}
          stroke={iconic.accentPrimary}
          strokeWidth="2.5"
          opacity="0.9"
        />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 6d. VICTORIAN RED BRICK — Villa Park / Craven Cottage / Goodison Park / Hillsborough / Bramall Lane / Turf Moor
  //     Classic Archibald Leitch English heritage red-brick arched exterior walls, stone cornice & warm concourse windows
  // -------------------------------------------------------------------------
  if (iconic.facadeStyle === 'victorian_red_brick') {
    const uSpan = isEnclosedBox ? boxHalfU : straightHalfU;
    const vSpan = isEnclosedBox ? boxHalfV : straightHalfV;
    const zBot = -facadeDrop;
    const zCorniceB = fgTopZ - 1.4;
    const zCorniceR = rightTopZ - 1.4;
    const brickMain = isDaytime ? '#9E3A2F' : '#581F1A';
    const brickRight = isDaytime ? '#7F2C23' : '#431512';
    const brickStroke = isDaytime ? '#6B211A' : '#2C0D0B';
    const stoneTrim = isDaytime ? '#F3ECE0' : '#CBD5E1';
    const windowGlow = isDaytime ? '#334155' : '#FDE68A';
    const bayCountB = 10;
    const bayCountR = 6;

    return (
      <g data-testid="iconic-facade-victorian-red-brick">
        {/* Foreground South red-brick elevation */}
        <polygon
          points={ptsStr([
            project(-uSpan, outerV + 0.45, zCorniceB),
            project(uSpan, outerV + 0.45, zCorniceB),
            project(uSpan, outerV + 0.45, zBot),
            project(-uSpan, outerV + 0.45, zBot),
          ])}
          fill={brickMain}
          stroke={brickStroke}
          strokeWidth="0.9"
        />
        {/* Right East red-brick elevation */}
        <polygon
          points={ptsStr([
            project(outerU + 0.45, -vSpan, zCorniceR),
            project(outerU + 0.45, vSpan, isEnclosedBox ? zCorniceB : zCorniceR),
            project(outerU + 0.45, vSpan, zBot),
            project(outerU + 0.45, -vSpan, zBot),
          ])}
          fill={brickRight}
          stroke={brickStroke}
          strokeWidth="0.9"
        />
        {/* Rhythmic stone pilasters & heritage arched windows along foreground wall */}
        {Array.from({ length: bayCountB }, (_, i) => {
          const u0 = -uSpan + (uSpan * 2 * i) / bayCountB;
          const u1 = -uSpan + (uSpan * 2 * (i + 1)) / bayCountB;
          const uPad = (u1 - u0) * 0.22;
          const zWinTop = zBot + (zCorniceB - zBot) * 0.72;
          const zWinBot = zBot + (zCorniceB - zBot) * 0.28;
          const pPilT = project(u0, outerV + 0.6, zCorniceB);
          const pPilB = project(u0, outerV + 0.6, zBot);
          return (
            <g key={`vbrick-b-${i}`}>
              <polygon
                points={ptsStr([
                  project(u0 + uPad, outerV + 0.62, zWinTop),
                  project(u1 - uPad, outerV + 0.62, zWinTop),
                  project(u1 - uPad, outerV + 0.62, zWinBot),
                  project(u0 + uPad, outerV + 0.62, zWinBot),
                ])}
                fill={windowGlow}
                fillOpacity={isDaytime ? '0.68' : '0.88'}
                stroke={stoneTrim}
                strokeWidth="0.7"
              />
              <line x1={pPilT.x} y1={pPilT.y} x2={pPilB.x} y2={pPilB.y} stroke={stoneTrim} strokeWidth="1.25" opacity="0.78" />
            </g>
          );
        })}
        {/* Right side heritage concourse windows */}
        {Array.from({ length: bayCountR }, (_, i) => {
          const v0 = -vSpan + (vSpan * 2 * i) / bayCountR;
          const v1 = -vSpan + (vSpan * 2 * (i + 1)) / bayCountR;
          const vPad = (v1 - v0) * 0.24;
          const zTopInterp = isEnclosedBox ? zCorniceR + (zCorniceB - zCorniceR) * ((i + 0.5) / bayCountR) : zCorniceR;
          const zWinTop = zBot + (zTopInterp - zBot) * 0.7;
          const zWinBot = zBot + (zTopInterp - zBot) * 0.3;
          return (
            <polygon
              key={`vbrick-r-${i}`}
              points={ptsStr([
                project(outerU + 0.62, v0 + vPad, zWinTop),
                project(outerU + 0.62, v1 - vPad, zWinTop),
                project(outerU + 0.62, v1 - vPad, zWinBot),
                project(outerU + 0.62, v0 + vPad, zWinBot),
              ])}
              fill={windowGlow}
              fillOpacity={isDaytime ? '0.58' : '0.82'}
              stroke={stoneTrim}
              strokeWidth="0.65"
            />
          );
        })}
        {/* Crisp white Portland stone upper cornice & club heritage frieze */}
        <line
          x1={project(-uSpan, outerV + 0.7, zCorniceB).x}
          y1={project(-uSpan, outerV + 0.7, zCorniceB).y}
          x2={project(uSpan, outerV + 0.7, zCorniceB).x}
          y2={project(uSpan, outerV + 0.7, zCorniceB).y}
          stroke={stoneTrim}
          strokeWidth="2.4"
        />
        <line
          x1={project(-uSpan, outerV + 0.72, zCorniceB - 2.6).x}
          y1={project(-uSpan, outerV + 0.72, zCorniceB - 2.6).y}
          x2={project(uSpan, outerV + 0.72, zCorniceB - 2.6).x}
          y2={project(uSpan, outerV + 0.72, zCorniceB - 2.6).y}
          stroke={iconic.accentPrimary}
          strokeWidth="2.1"
          opacity="0.92"
        />
        <line
          x1={project(outerU + 0.7, -vSpan, zCorniceR).x}
          y1={project(outerU + 0.7, -vSpan, zCorniceR).y}
          x2={project(outerU + 0.7, vSpan, isEnclosedBox ? zCorniceB : zCorniceR).x}
          y2={project(outerU + 0.7, vSpan, isEnclosedBox ? zCorniceB : zCorniceR).y}
          stroke={stoneTrim}
          strokeWidth="2.1"
        />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 7. GLAZED CRIMSON / MODERN OVAL / COLONNADE / PERFORATED VEIL / GLAZED TRUSS
  // -------------------------------------------------------------------------
  const showBandAccent =
    iconic.facadeStyle === 'glazed_crimson_oval' ||
    iconic.facadeStyle === 'colonnade_oval' ||
    iconic.facadeStyle === 'perforated_veil' ||
    iconic.facadeStyle === 'glazed_truss';

  if (showBandAccent) {
    const zMidB = -facadeDrop + (fgTopZ + facadeDrop) * 0.78;
    const zMidR = -facadeDrop + (rightTopZ + facadeDrop) * 0.78;
    const uSpan = isEnclosedBox ? boxHalfU : straightHalfU;
    const vSpan = isEnclosedBox ? boxHalfV : straightHalfV;
    const isTravertine = iconic.id === 'olympiastadion_berlin';
    const pierColor = isTravertine
      ? isDaytime
        ? '#E7DFD1'
        : '#D6CFC2'
      : isDaytime
      ? '#F8FAFC'
      : '#CBD5E1';
    return (
      <g data-testid={`iconic-facade-${iconic.facadeStyle}`}>
        <line
          x1={project(-uSpan, outerV + 0.5, zMidB).x}
          y1={project(-uSpan, outerV + 0.5, zMidB).y}
          x2={project(uSpan, outerV + 0.5, zMidB).x}
          y2={project(uSpan, outerV + 0.5, zMidB).y}
          stroke={iconic.accentPrimary}
          strokeWidth="2.6"
          opacity={isDaytime ? '0.86' : '0.92'}
        />
        <line
          x1={project(outerU + 0.5, -vSpan, zMidR).x}
          y1={project(outerU + 0.5, -vSpan, zMidR).y}
          x2={project(outerU + 0.5, vSpan, isEnclosedBox ? zMidB : zMidR).x}
          y2={project(outerU + 0.5, vSpan, isEnclosedBox ? zMidB : zMidR).y}
          stroke={iconic.accentPrimary}
          strokeWidth="2.3"
          opacity={isDaytime ? '0.8' : '0.86'}
        />
        {iconic.facadeStyle === 'colonnade_oval' &&
          Array.from({ length: 13 }, (_, i) => {
            const u = -straightHalfU * 0.94 + (straightHalfU * 1.88 * i) / 12;
            const pT = project(u, outerV + 0.8, fgTopZ - 1);
            const pB = project(u, outerV + 0.8, -facadeDrop);
            return (
              <line
                key={`col-pier-${i}`}
                x1={pT.x}
                y1={pT.y}
                x2={pB.x}
                y2={pB.y}
                stroke={pierColor}
                strokeWidth={isTravertine ? '2.8' : '2.2'}
                opacity={isTravertine ? '0.88' : '0.72'}
              />
            );
          })}
      </g>
    );
  }

  return null;
};

// Shared parabolic 3D arch builder used by Estádio da Luz (both rear & foreground arches)
const renderParabolicLuzArch = (
  ctx: IconicRenderContext,
  a: [number, number, number],
  b: [number, number, number],
  apexU: number,
  apexV: number,
  apexZ: number,
  hangerCount: number,
  key: string,
  strokeW = 4.6
) => {
  const { iconic, isDaytime, project } = ctx;
  const archColor = isDaytime ? '#FFFFFF' : '#F8FAFC';
  const archTrim = iconic.accentPrimary;
  const pA = project(a[0], a[1], a[2]);
  const pB = project(b[0], b[1], b[2]);
  const pMid = project(apexU, apexV, apexZ);
  const d = `M ${pA.x.toFixed(1)} ${pA.y.toFixed(1)} Q ${pMid.x.toFixed(1)} ${pMid.y.toFixed(1)} ${pB.x.toFixed(1)} ${pB.y.toFixed(1)}`;
  const pierABase = project(a[0], a[1], a[2] - 12);
  const pierBBase = project(b[0], b[1], b[2] - 12);

  const hangers: React.ReactNode[] = [];
  for (let i = 1; i <= hangerCount; i++) {
    const t = i / (hangerCount + 1);
    const omt = 1 - t;
    const u = omt * omt * a[0] + 2 * omt * t * apexU + t * t * b[0];
    const v = omt * omt * a[1] + 2 * omt * t * apexV + t * t * b[1];
    const zArch = omt * omt * a[2] + 2 * omt * t * apexZ + t * t * b[2];
    const zRoof = a[2] + (b[2] - a[2]) * t;
    const pTop = project(u, v, zArch);
    const pBot = project(u, v, zRoof);
    hangers.push(
      <line
        key={`${key}-h-${i}`}
        x1={pTop.x}
        y1={pTop.y}
        x2={pBot.x}
        y2={pBot.y}
        stroke={isDaytime ? '#E2E8F0' : '#CBD5E1'}
        strokeWidth="1.05"
        opacity="0.82"
      />
    );
  }

  return (
    <g key={key}>
      {hangers}
      <line x1={pierABase.x} y1={pierABase.y} x2={pA.x} y2={pA.y} stroke={archTrim} strokeWidth="3.8" strokeLinecap="round" opacity="0.94" />
      <line x1={pierBBase.x} y1={pierBBase.y} x2={pB.x} y2={pB.y} stroke={archTrim} strokeWidth="3.8" strokeLinecap="round" opacity="0.94" />
      <path d={d} fill="none" stroke="rgba(15, 23, 42, 0.36)" strokeWidth={strokeW + 2.0} strokeLinecap="round" />
      <path d={d} fill="none" stroke={archColor} strokeWidth={strokeW} strokeLinecap="round" />
      <path d={d} fill="none" stroke={archTrim} strokeWidth={strokeW * 0.36} strokeLinecap="round" opacity="0.94" />
    </g>
  );
};

/**
 * Renders rear & overhead real-world 3D roof & skyline landmarks (Layer 3C — above upper stands).
 */
export const IconicRoofLandmarkLayer: React.FC<{ ctx: IconicRenderContext }> = ({ ctx }) => {
  const {
    iconic,
    standGeom,
    isDaytime,
    renderCamera,
    standBaseU,
    standBaseV,
    straightHalfU,
    straightHalfV,
    bowlInnerR,
    fgTierHeight,
    rightTierHeight,
    project,
    ptsStr,
    polyUV,
    curvedCornerStandUV,
  } = ctx;

  const outerU = standBaseU + standGeom.standDepth;
  const outerV = standBaseV + standGeom.standDepth;
  const topRoofZ = standGeom.tierHeight + (standGeom.isMegaArena ? 16 : 12);
  const rightRoofZ = rightTierHeight + (standGeom.isMegaArena ? 10 : 8);
  const fgRoofZ = fgTierHeight + (standGeom.isMegaArena ? 8 : 6);

  // -------------------------------------------------------------------------
  // 1. ESTÁDIO DA LUZ (SL Benfica) — Soaring Rear & Side Arches (South arch renders in foreground layer!)
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'luz_quad_arches') {
    const archSpanU = straightHalfU + bowlInnerR * 0.9;
    const archSpanV = straightHalfV + bowlInnerR * 0.9;
    const topV = -(standBaseV + standGeom.standDepth * 0.64);
    const leftU = -(standBaseU + standGeom.standDepth * 0.64);
    const rightU = standBaseU + standGeom.standDepth * 0.64;

    return (
      <g data-testid="iconic-luz-arches" pointerEvents="none">
        {/* 1. Grand North Longitudinal Arch (-v) */}
        {renderParabolicLuzArch(
          ctx,
          [-archSpanU, topV, topRoofZ - 2],
          [archSpanU, topV, topRoofZ - 4],
          0,
          topV - 14,
          topRoofZ + 56,
          8,
          'luz-north-arch',
          4.8
        )}
        {/* 2. Home End Transverse Arch (-u) */}
        {renderCamera !== 'endzone' &&
          renderParabolicLuzArch(
            ctx,
            [leftU, -archSpanV, topRoofZ - 2],
            [leftU, archSpanV, Math.max(fgRoofZ + 12, topRoofZ * 0.65)],
            leftU - 10,
            0,
            topRoofZ + 44,
            6,
            'luz-home-arch',
            4.2
          )}
        {/* 3. Away End Transverse Arch (+u) */}
        {renderParabolicLuzArch(
          ctx,
          [rightU, -archSpanV, topRoofZ - 4],
          [rightU, archSpanV, Math.max(rightRoofZ + 5, fgRoofZ + 5)],
          rightU + 10,
          0,
          rightRoofZ + 38,
          6,
          'luz-away-arch',
          3.8
        )}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 2. ALLIANZ ARENA (Bayern Munich) — Translucent Diamond ETFE Torus Oculus Ring
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'etfe_torus_oculus') {
    const oculusStroke = isDaytime ? '#DC052D' : '#FCA5A5';
    const seamCol = isDaytime ? 'rgba(148, 163, 184, 0.55)' : 'rgba(254, 202, 202, 0.52)';
    return (
      <g data-testid="iconic-etfe-roof-ring" pointerEvents="none">
        {/* Nighttime ruby ETFE translucent roof crown wash */}
        {!isDaytime && (
          <polygon
            points={polyUV(
              -straightHalfU,
              straightHalfU,
              -(standBaseV + standGeom.standDepth + 2),
              -(standBaseV + standGeom.standDepth * 0.58),
              topRoofZ,
              topRoofZ,
              topRoofZ - 3,
              topRoofZ - 3
            )}
            fill="rgba(239, 35, 60, 0.28)"
            stroke="rgba(254, 202, 202, 0.45)"
            strokeWidth="0.9"
          />
        )}
        <line
          x1={project(-straightHalfU, -(standBaseV + standGeom.standDepth * 0.32), topRoofZ - 5).x}
          y1={project(-straightHalfU, -(standBaseV + standGeom.standDepth * 0.32), topRoofZ - 5).y}
          x2={project(straightHalfU, -(standBaseV + standGeom.standDepth * 0.32), topRoofZ - 5).x}
          y2={project(straightHalfU, -(standBaseV + standGeom.standDepth * 0.32), topRoofZ - 5).y}
          stroke={oculusStroke}
          strokeWidth={isDaytime ? '1.6' : '2.4'}
          opacity={isDaytime ? '0.78' : '0.92'}
        />
        {[-0.85, -0.68, -0.51, -0.34, -0.17, 0, 0.17, 0.34, 0.51, 0.68, 0.85].map((f, idx) => {
          const u = straightHalfU * f;
          const pOut = project(u, -(standBaseV + standGeom.standDepth + 2), topRoofZ);
          const pIn = project(u, -(standBaseV + standGeom.standDepth * 0.32), topRoofZ - 5);
          return (
            <line
              key={`etfe-roof-rib-${idx}`}
              x1={pOut.x}
              y1={pOut.y}
              x2={pIn.x}
              y2={pIn.y}
              stroke={seamCol}
              strokeWidth="1.05"
            />
          );
        })}
        {renderCamera !== 'endzone' && (
          <polygon
            points={curvedCornerStandUV(
              -1,
              -1,
              straightHalfU,
              straightHalfV,
              bowlInnerR + standGeom.standDepth * 0.44,
              standGeom.standDepth * 0.38,
              topRoofZ - 3.5,
              topRoofZ - 4,
              topRoofZ - 0.5,
              topRoofZ - 1,
              12
            )}
            fill={isDaytime ? 'rgba(255, 255, 255, 0.32)' : 'rgba(239, 35, 60, 0.3)'}
            stroke={oculusStroke}
            strokeOpacity="0.48"
            strokeWidth="0.9"
          />
        )}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 3. SIGNAL IDUNA PARK (Borussia Dortmund) — Rear & Side Yellow Suspension Pylons
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'yellow_pylon_suspension') {
    const yellow = '#FDE100';
    const pylonDefs = [
      { u: -outerU + 6, v: -outerV - 4, zBase: topRoofZ - 4, zTop: topRoofZ + 38, stayU: -outerU + 28, stayV: -(standBaseV + standGeom.standDepth * 0.35), stayZ: topRoofZ - 4 },
      { u: 0, v: -outerV - 5, zBase: topRoofZ - 4, zTop: topRoofZ + 42, stayU: 0, stayV: -(standBaseV + standGeom.standDepth * 0.35), stayZ: topRoofZ - 4 },
      { u: outerU - 6, v: -outerV - 4, zBase: rightRoofZ + 2, zTop: topRoofZ + 34, stayU: outerU - 28, stayV: -(standBaseV + standGeom.standDepth * 0.35), stayZ: topRoofZ - 4 },
      { u: -outerU - 5, v: -straightHalfV * 0.48, zBase: topRoofZ - 5, zTop: topRoofZ + 36, stayU: -(standBaseU + standGeom.standDepth * 0.35), stayV: -straightHalfV * 0.48, stayZ: topRoofZ - 5 },
      { u: -outerU - 5, v: straightHalfV * 0.52, zBase: topRoofZ - 6, zTop: topRoofZ + 34, stayU: -(standBaseU + standGeom.standDepth * 0.35), stayV: straightHalfV * 0.52, stayZ: topRoofZ - 5 },
      { u: outerU + 5, v: -straightHalfV * 0.45, zBase: rightRoofZ - 2, zTop: rightRoofZ + 34, stayU: standBaseU + standGeom.standDepth * 0.55, stayV: -straightHalfV * 0.45, stayZ: rightRoofZ },
    ];
    return (
      <g data-testid="iconic-dortmund-pylons" pointerEvents="none">
        {pylonDefs.map((py, idx) => {
          if (renderCamera === 'endzone' && py.u < -standBaseU) return null;
          const pBase = project(py.u, py.v, py.zBase);
          const pTop = project(py.u, py.v, py.zTop);
          const pStay1 = project(py.stayU, py.stayV, py.stayZ);
          const pStay2 = project((py.u + py.stayU) * 0.5, (py.v + py.stayV) * 0.5, py.stayZ + 2);
          return (
            <g key={`bvb-pylon-${idx}`}>
              <line x1={pTop.x} y1={pTop.y} x2={pStay1.x} y2={pStay1.y} stroke={isDaytime ? '#334155' : '#CBD5E1'} strokeWidth="1.0" opacity="0.82" />
              <line x1={pTop.x} y1={pTop.y} x2={pStay2.x} y2={pStay2.y} stroke={isDaytime ? '#475569' : '#94A3B8'} strokeWidth="0.8" opacity="0.72" />
              <line x1={pBase.x} y1={pBase.y} x2={pTop.x} y2={pTop.y} stroke="#18181B" strokeWidth="4.4" strokeLinecap="round" />
              <line x1={pBase.x} y1={pBase.y} x2={pTop.x} y2={pTop.y} stroke={yellow} strokeWidth="2.8" strokeLinecap="round" />
              <circle cx={pTop.x} cy={pTop.y} r="2.2" fill={yellow} stroke="#18181B" strokeWidth="0.6" />
            </g>
          );
        })}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 4. SAN SIRO (Inter / AC Milan) — Rear Helical Tower + Protruding Crimson Space-Frame Girders
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'san_siro_red_girders') {
    const red = '#C8102E';
    const girderZTop = topRoofZ + 11;
    const girderZRight = rightRoofZ + 14;
    const overhang = 18;
    const pTL = project(-(outerU + overhang), -(outerV + 2), girderZTop);
    const pTR = project(outerU + overhang, -(outerV + 2), girderZTop - 4);
    const pTL2 = project(-(outerU + 2), -(outerV + overhang), girderZTop);
    const pBL = project(-(outerU + 2), outerV + overhang * 0.55, Math.max(fgRoofZ + 16, girderZTop * 0.62));
    const pTR2 = project(outerU + 2, -(outerV + overhang * 0.65), girderZTop - 4);
    const pBR = project(outerU + 2, outerV + overhang * 0.65, girderZRight);
    // Back-left cylindrical corner tower anchor
    const rearTowerTop = project(-(outerU + 2), -(outerV + 2), girderZTop + 4);
    const rearTowerBot = project(-(outerU + 2), -(outerV + 2), topRoofZ - 26);
    const rearW = 9.4 * standGeom.zoomFactor;
    return (
      <g data-testid="iconic-san-siro-girders" pointerEvents="none">
        {/* Top-Left Corner Helical Tower supporting the protruding red girder */}
        <polygon
          points={`${(rearTowerTop.x - rearW).toFixed(1)},${rearTowerTop.y.toFixed(1)} ${(rearTowerTop.x + rearW).toFixed(1)},${rearTowerTop.y.toFixed(1)} ${(rearTowerBot.x + rearW).toFixed(1)},${rearTowerBot.y.toFixed(1)} ${(rearTowerBot.x - rearW).toFixed(1)},${rearTowerBot.y.toFixed(1)}`}
          fill={isDaytime ? '#CBD5E1' : '#334155'}
          stroke={isDaytime ? '#64748B' : '#94A3B8'}
          strokeWidth="0.85"
        />
        <ellipse cx={rearTowerTop.x} cy={rearTowerTop.y} rx={rearW} ry={rearW * 0.44} fill={isDaytime ? '#E2E8F0' : '#475569'} stroke={red} strokeWidth="1.1" />
        {/* Top Longitudinal Protruding Red Space-Frame Girder */}
        <line x1={pTL.x} y1={pTL.y} x2={pTR.x} y2={pTR.y} stroke="#450A0A" strokeWidth="6.6" strokeLinecap="square" />
        <line x1={pTL.x} y1={pTL.y} x2={pTR.x} y2={pTR.y} stroke={red} strokeWidth="4.6" strokeLinecap="square" />
        <line x1={pTL.x} y1={pTL.y - 1.2} x2={pTR.x} y2={pTR.y - 1.2} stroke="#FCA5A5" strokeWidth="0.9" strokeDasharray="4 3" opacity="0.75" />
        {/* Home End Transverse Red Girder */}
        {renderCamera !== 'endzone' && (
          <>
            <line x1={pTL2.x} y1={pTL2.y} x2={pBL.x} y2={pBL.y} stroke="#450A0A" strokeWidth="5.8" strokeLinecap="square" />
            <line x1={pTL2.x} y1={pTL2.y} x2={pBL.x} y2={pBL.y} stroke={red} strokeWidth="3.9" strokeLinecap="square" />
          </>
        )}
        {/* Away End Transverse Red Girder */}
        <line x1={pTR2.x} y1={pTR2.y} x2={pBR.x} y2={pBR.y} stroke="#450A0A" strokeWidth="5.4" strokeLinecap="square" />
        <line x1={pTR2.x} y1={pTR2.y} x2={pBR.x} y2={pBR.y} stroke={red} strokeWidth="3.6" strokeLinecap="square" />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 5. ANFIELD (Liverpool) & OLD TRAFFORD (Man Utd) — Crimson Arched / Cantilever Roof Trusses
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'anfield_twin_arches' || iconic.roofStyle === 'old_trafford_trusses') {
    const red = iconic.accentPrimary;
    const isArched = iconic.roofStyle === 'anfield_twin_arches';
    const pL = project(-outerU, -(standBaseV + standGeom.standDepth * 0.56), topRoofZ + 1);
    const pR = project(outerU * 0.94, -(standBaseV + standGeom.standDepth * 0.56), topRoofZ + 1);
    const pMid = project(0, -(standBaseV + standGeom.standDepth * 0.62), topRoofZ + (isArched ? 24 : 11));
    const pEL = project(-(standBaseU + standGeom.standDepth * 0.56), -straightHalfV, topRoofZ);
    const pER = project(-(standBaseU + standGeom.standDepth * 0.56), straightHalfV, topRoofZ);
    const pEMid = project(-(standBaseU + standGeom.standDepth * 0.62), 0, topRoofZ + (isArched ? 18 : 9));
    return (
      <g data-testid={isArched ? 'iconic-anfield-arches' : 'iconic-old-trafford-trusses'} pointerEvents="none">
        {isArched ? (
          <>
            <path
              d={`M ${pL.x.toFixed(1)} ${pL.y.toFixed(1)} Q ${pMid.x.toFixed(1)} ${pMid.y.toFixed(1)} ${pR.x.toFixed(1)} ${pR.y.toFixed(1)}`}
              fill="none"
              stroke="#7F1D1D"
              strokeWidth="5.0"
              strokeLinecap="round"
            />
            <path
              d={`M ${pL.x.toFixed(1)} ${pL.y.toFixed(1)} Q ${pMid.x.toFixed(1)} ${pMid.y.toFixed(1)} ${pR.x.toFixed(1)} ${pR.y.toFixed(1)}`}
              fill="none"
              stroke={red}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {renderCamera !== 'endzone' && (
              <path
                d={`M ${pEL.x.toFixed(1)} ${pEL.y.toFixed(1)} Q ${pEMid.x.toFixed(1)} ${pEMid.y.toFixed(1)} ${pER.x.toFixed(1)} ${pER.y.toFixed(1)}`}
                fill="none"
                stroke={red}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            )}
          </>
        ) : (
          <>
            <line x1={pL.x} y1={pL.y} x2={pR.x} y2={pR.y} stroke={red} strokeWidth="3.6" />
            <line
              x1={project(-outerU, -(standBaseV + standGeom.standDepth * 0.34), topRoofZ - 4).x}
              y1={project(-outerU, -(standBaseV + standGeom.standDepth * 0.34), topRoofZ - 4).y}
              x2={project(outerU * 0.94, -(standBaseV + standGeom.standDepth * 0.34), topRoofZ - 4).x}
              y2={project(outerU * 0.94, -(standBaseV + standGeom.standDepth * 0.34), topRoofZ - 4).y}
              stroke={red}
              strokeWidth="2.2"
              opacity="0.9"
            />
            {[-0.7, -0.35, 0, 0.35, 0.7].map((f, idx) => {
              const p1 = project(straightHalfU * f, -outerV, topRoofZ + 5);
              const p2 = project(straightHalfU * f, -(standBaseV + standGeom.standDepth * 0.32), topRoofZ - 3);
              return <line key={`ot-truss-${idx}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={red} strokeWidth="2.1" opacity="0.9" />;
            })}
          </>
        )}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 6. SANTIAGO BERNABÉU & TOTTENHAM — Twin Longitudinal Brushed-Steel Sky-Trusses
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'bernabeu_sky_truss') {
    const p1 = project(-straightHalfU * 1.05, -(standBaseV + standGeom.standDepth * 0.48), topRoofZ + 6);
    const p2 = project(straightHalfU * 1.05, -(standBaseV + standGeom.standDepth * 0.48), topRoofZ + 6);
    const p3 = project(-straightHalfU * 1.05, -(standBaseV + standGeom.standDepth * 0.72), topRoofZ + 8);
    const p4 = project(straightHalfU * 1.05, -(standBaseV + standGeom.standDepth * 0.72), topRoofZ + 8);
    return (
      <g data-testid="iconic-bernabeu-sky-truss" pointerEvents="none">
        <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#F8FAFC" strokeWidth="3.2" opacity="0.92" />
        <line x1={p3.x} y1={p3.y} x2={p4.x} y2={p4.y} stroke="#CBD5E1" strokeWidth="2.4" opacity="0.86" />
        <line
          x1={p1.x}
          y1={p1.y + 1.5}
          x2={p2.x}
          y2={p2.y + 1.5}
          stroke={iconic.accentSecondary}
          strokeWidth="1.0"
          opacity="0.72"
        />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 7. MARACANÃ & METROPOLITANO — Radial Tension-Spoke Membrane Roof Ring
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'spoke_cable_ring') {
    const cableStroke = isDaytime ? '#F8FAFC' : '#E2E8F0';
    return (
      <g data-testid="iconic-spoke-cable-ring" pointerEvents="none">
        {Array.from({ length: 13 }, (_, idx) => {
          const u = -straightHalfU + (straightHalfU * 2 * idx) / 12;
          const pOut = project(u, -(standBaseV + standGeom.standDepth + 2), topRoofZ + 2);
          const pIn = project(u, -(standBaseV + standGeom.standDepth * 0.28), topRoofZ - 6);
          return (
            <line
              key={`spoke-t-${idx}`}
              x1={pOut.x}
              y1={pOut.y}
              x2={pIn.x}
              y2={pIn.y}
              stroke={cableStroke}
              strokeWidth="1.15"
              opacity="0.86"
            />
          );
        })}
        <line
          x1={project(-straightHalfU, -(standBaseV + standGeom.standDepth * 0.28), topRoofZ - 6).x}
          y1={project(-straightHalfU, -(standBaseV + standGeom.standDepth * 0.28), topRoofZ - 6).y}
          x2={project(straightHalfU, -(standBaseV + standGeom.standDepth * 0.28), topRoofZ - 6).x}
          y2={project(straightHalfU, -(standBaseV + standGeom.standDepth * 0.28), topRoofZ - 6).y}
          stroke={iconic.accentPrimary}
          strokeWidth="2.2"
          opacity="0.88"
        />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 8. STADE VÉLODROME (Marseille) — Sculpted Undulating Wave Membrane Arches
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'wave_membrane') {
    const ptsTop: IconicPt2[] = [];
    for (let i = 0; i <= 18; i++) {
      const f = i / 18;
      const u = -straightHalfU * 1.08 + straightHalfU * 2.16 * f;
      const waveZ = topRoofZ + 4 + Math.sin(f * Math.PI * 2) * 8 + Math.sin(f * Math.PI) * 14;
      ptsTop.push(project(u, -(standBaseV + standGeom.standDepth * 0.56), waveZ));
    }
    return (
      <g data-testid="iconic-wave-membrane" pointerEvents="none">
        <polyline
          points={ptsStr(ptsTop)}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.94"
        />
        <polyline
          points={ptsStr(ptsTop)}
          fill="none"
          stroke={iconic.accentPrimary}
          strokeWidth="1.4"
          opacity="0.85"
        />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 9. ESTÁDIO DO DRAGÃO (Porto) & EMIRATES (Arsenal) — Twin Sweeping Wing Arches
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'twin_wing_arches') {
    const aL = project(-(straightHalfU + 16), -(standBaseV + standGeom.standDepth * 0.58), topRoofZ - 1);
    const aR = project(straightHalfU + 16, -(standBaseV + standGeom.standDepth * 0.58), topRoofZ - 1);
    const aMid = project(0, -(standBaseV + standGeom.standDepth * 0.62), topRoofZ + 32);
    return (
      <g data-testid="iconic-twin-wing-arches" pointerEvents="none">
        <path
          d={`M ${aL.x.toFixed(1)} ${aL.y.toFixed(1)} Q ${aMid.x.toFixed(1)} ${aMid.y.toFixed(1)} ${aR.x.toFixed(1)} ${aR.y.toFixed(1)}`}
          fill="none"
          stroke="#F8FAFC"
          strokeWidth="3.8"
          strokeLinecap="round"
        />
        <path
          d={`M ${aL.x.toFixed(1)} ${aL.y.toFixed(1)} Q ${aMid.x.toFixed(1)} ${aMid.y.toFixed(1)} ${aR.x.toFixed(1)} ${aR.y.toFixed(1)}`}
          fill="none"
          stroke={iconic.accentPrimary}
          strokeWidth="1.45"
          strokeLinecap="round"
          opacity="0.88"
        />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 10. JUVENTUS ALLIANZ STADIUM — 2 Towering White Stayed Steel Needle Pylons
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'twin_needle_pylons') {
    const needles = [
      { u: -straightHalfU * 0.72, v: -outerV - 6, zBase: topRoofZ - 6, zTop: topRoofZ + 52, anchorU: -straightHalfU * 0.15, anchorV: -(standBaseV + standGeom.standDepth * 0.34) },
      { u: straightHalfU * 0.72, v: -outerV - 6, zBase: topRoofZ - 6, zTop: topRoofZ + 52, anchorU: straightHalfU * 0.15, anchorV: -(standBaseV + standGeom.standDepth * 0.34) },
    ];
    return (
      <g data-testid="iconic-juve-needle-pylons" pointerEvents="none">
        {needles.map((n, idx) => {
          const pBase = project(n.u, n.v, n.zBase);
          const pTop = project(n.u, n.v, n.zTop);
          const pAnchor1 = project(n.anchorU, n.anchorV, topRoofZ - 4);
          const pAnchor2 = project(n.u * 1.18, -(standBaseV + standGeom.standDepth * 0.4), topRoofZ - 4);
          return (
            <g key={`juve-needle-${idx}`}>
              <line x1={pTop.x} y1={pTop.y} x2={pAnchor1.x} y2={pAnchor1.y} stroke="#CBD5E1" strokeWidth="1.05" opacity="0.86" />
              <line x1={pTop.x} y1={pTop.y} x2={pAnchor2.x} y2={pAnchor2.y} stroke="#CBD5E1" strokeWidth="0.95" opacity="0.8" />
              <line x1={pBase.x} y1={pBase.y} x2={pTop.x} y2={pTop.y} stroke="#1E293B" strokeWidth="4.0" strokeLinecap="round" />
              <line x1={pBase.x} y1={pBase.y} x2={pTop.x} y2={pTop.y} stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            </g>
          );
        })}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 11. JOSÉ ALVALADE (Sporting) & ETIHAD (Man City) — 4 Corner Stay Masts
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'corner_stay_masts') {
    const mastCol = iconic.accentSecondary;
    const cornerDiag = 0.7071;
    const rimR = bowlInnerR + standGeom.standDepth - 1;
    const mastU = straightHalfU + rimR * cornerDiag;
    const mastV = straightHalfV + rimR * cornerDiag;
    const masts = [
      {
        u: -mastU,
        v: -mastV,
        zBase: topRoofZ - 6,
        zTop: topRoofZ + 34,
        aU: -straightHalfU * 0.52,
        aV: -(standBaseV + standGeom.standDepth * 0.42),
        aZ: topRoofZ - 3,
        bU: -(standBaseU + standGeom.standDepth * 0.48),
        bV: -straightHalfV * 0.42,
        bZ: topRoofZ - 4,
      },
      {
        u: mastU,
        v: -mastV,
        zBase: rightRoofZ - 2,
        zTop: topRoofZ + 32,
        aU: straightHalfU * 0.52,
        aV: -(standBaseV + standGeom.standDepth * 0.42),
        aZ: topRoofZ - 3,
        bU: standBaseU + standGeom.standDepth * 0.48,
        bV: -straightHalfV * 0.42,
        bZ: rightRoofZ,
      },
    ];
    return (
      <g data-testid="iconic-corner-stay-masts" pointerEvents="none">
        {masts.map((m, idx) => {
          if (renderCamera === 'endzone' && m.u < -standBaseU) return null;
          const pB = project(m.u, m.v, m.zBase);
          const pT = project(m.u, m.v, m.zTop);
          const pA = project(m.aU, m.aV, m.aZ);
          const pC = project(m.bU, m.bV, m.bZ);
          return (
            <g key={`stay-mast-${idx}`}>
              <line x1={pT.x} y1={pT.y} x2={pA.x} y2={pA.y} stroke="#CBD5E1" strokeWidth="1.05" opacity="0.82" />
              <line x1={pT.x} y1={pT.y} x2={pC.x} y2={pC.y} stroke="#CBD5E1" strokeWidth="0.95" opacity="0.72" />
              <line x1={pB.x} y1={pB.y} x2={pT.x} y2={pT.y} stroke="#0F172A" strokeWidth="3.8" strokeLinecap="round" />
              <line x1={pB.x} y1={pB.y} x2={pT.x} y2={pT.y} stroke={mastCol} strokeWidth="2.2" strokeLinecap="round" />
            </g>
          );
        })}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 12. PARC DES PRINCES (PSG) — Sculpted Concrete Roof Crown Fins
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'concrete_crown') {
    return (
      <g data-testid="iconic-parc-concrete-crown" pointerEvents="none">
        {Array.from({ length: 13 }, (_, idx) => {
          const u = -straightHalfU + (straightHalfU * 2 * idx) / 12;
          const pOut = project(u, -(standBaseV + standGeom.standDepth + 2), topRoofZ + 3);
          const pMid = project(u, -(standBaseV + standGeom.standDepth * 0.65), topRoofZ + 6);
          const pIn = project(u, -(standBaseV + standGeom.standDepth * 0.34), topRoofZ - 2);
          return (
            <path
              key={`parc-crown-${idx}`}
              d={`M ${pOut.x.toFixed(1)} ${pOut.y.toFixed(1)} Q ${pMid.x.toFixed(1)} ${pMid.y.toFixed(1)} ${pIn.x.toFixed(1)} ${pIn.y.toFixed(1)}`}
              fill="none"
              stroke={isDaytime ? '#E2E8F0' : '#CBD5E1'}
              strokeWidth="2.0"
              opacity="0.88"
            />
          );
        })}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 13. OPEN CAULDRON RIM LIGHTING & TIER RIBBONS (La Bombonera & Mâs Monumental)
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'open_cauldron') {
    const [bandA, bandB] = iconic.tierBandColors || [iconic.accentPrimary, iconic.accentSecondary];
    const topEdgeZ = standGeom.tierHeight + (standGeom.isMegaArena ? 11 : 6);
    const homeEdgeZ = standGeom.tierHeight + (standGeom.isMegaArena ? 9 : 5);
    const awayEdgeZ = rightTierHeight + (standGeom.isMegaArena ? 4 : 2);
    return (
      <g data-testid="iconic-open-cauldron-rim" pointerEvents="none">
        <polygon
          points={polyUV(
            -straightHalfU,
            straightHalfU,
            -(standBaseV + standGeom.standDepth * 0.96),
            -(standBaseV + standGeom.standDepth),
            topEdgeZ - 1,
            topEdgeZ - 1,
            topEdgeZ + 2,
            topEdgeZ + 2
          )}
          fill={bandA}
          stroke={bandB}
          strokeWidth="1.2"
        />
        {renderCamera !== 'endzone' && (
          <polygon
            points={polyUV(
              -(standBaseU + standGeom.standDepth),
              -(standBaseU + standGeom.standDepth * 0.95),
              -straightHalfV,
              straightHalfV,
              homeEdgeZ + 2,
              homeEdgeZ - 1,
              homeEdgeZ - 1,
              homeEdgeZ + 2
            )}
            fill={bandB}
            stroke={bandA}
            strokeWidth="1.1"
          />
        )}
        {[-0.65, -0.22, 0.22, 0.65].map((f, idx) => {
          const u = straightHalfU * f;
          const pBase = project(u, -(standBaseV + standGeom.standDepth), topEdgeZ + 1);
          const pHead = project(u, -(standBaseV + standGeom.standDepth), topEdgeZ + 11);
          return (
            <g key={`cauldron-lamp-${idx}`}>
              <line x1={pBase.x} y1={pBase.y} x2={pHead.x} y2={pHead.y} stroke={isDaytime ? '#475569' : '#CBD5E1'} strokeWidth="1.6" />
              {!isDaytime && <circle cx={pHead.x} cy={pHead.y} r="8" fill="#FEF9C3" opacity="0.22" />}
              <rect
                x={pHead.x - 4.5}
                y={pHead.y - 2.2}
                width="9"
                height="3.5"
                rx="0.9"
                fill={isDaytime ? '#F8FAFC' : '#FEF9C3'}
                stroke="#1E293B"
                strokeWidth="0.6"
              />
            </g>
          );
        })}
        <line
          x1={project(outerU, -straightHalfV, awayEdgeZ + 1).x}
          y1={project(outerU, -straightHalfV, awayEdgeZ + 1).y}
          x2={project(outerU, straightHalfV, awayEdgeZ + 1).x}
          y2={project(outerU, straightHalfV, awayEdgeZ + 1).y}
          stroke={bandB}
          strokeWidth="2.0"
          opacity="0.88"
        />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 14. AVNET ARENA (1. FC Magdeburg) / RUDOLF-HARBIG (Dresden) / EUROPA-PARK (Freiburg)
  //     Crisp Cantilevered White Steel Roof Ring + 4 Angled Corner Struts + Club Fascia
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'magdeburg_steel_canopy') {
    const steelWhite = isDaytime ? '#FFFFFF' : '#E2E8F0';
    const accent = iconic.accentPrimary;
    const innerEdgeV = -(standBaseV + standGeom.standDepth * 0.22);
    const outerEdgeV = -(standBaseV + standGeom.standDepth + 2);
    const innerEdgeU = -(standBaseU + standGeom.standDepth * 0.22);
    const outerEdgeU = -(standBaseU + standGeom.standDepth + 2);
    const pTopInL = project(-outerU, innerEdgeV, topRoofZ - 2.5);
    const pTopInR = project(outerU, innerEdgeV, topRoofZ - 2.5);
    const pTopOutL = project(-outerU, outerEdgeV, topRoofZ + 3.5);
    const pTopOutR = project(outerU, outerEdgeV, topRoofZ + 3.5);

    const rearStruts = [
      { baseU: -outerU - 5, baseV: -outerV - 5, zB: topRoofZ - 14, tipU: -outerU + 6, tipV: -outerV + 6, zT: topRoofZ + 15 },
      { baseU: outerU + 5, baseV: -outerV - 5, zB: rightRoofZ - 6, tipU: outerU - 6, tipV: -outerV + 6, zT: topRoofZ + 13 },
    ];

    return (
      <g data-testid="iconic-magdeburg-steel-canopy" pointerEvents="none">
        {/* Crisp outer white cantilever roof rim beam */}
        <line x1={pTopOutL.x} y1={pTopOutL.y} x2={pTopOutR.x} y2={pTopOutR.y} stroke={steelWhite} strokeWidth="3.2" opacity="0.95" />
        {/* Bold club-color inner roof soffit/fascia bar (FCM Blau-Weiß / Dynamo Gold / SCF Red) */}
        <line x1={pTopInL.x} y1={pTopInL.y} x2={pTopInR.x} y2={pTopInR.y} stroke={accent} strokeWidth="3.2" opacity="0.95" />
        <line x1={pTopInL.x} y1={pTopInL.y + 1.5} x2={pTopInR.x} y2={pTopInR.y + 1.5} stroke={steelWhite} strokeWidth="1.0" opacity="0.85" />
        {/* Rhythmic transverse white steel cantilever rafters across North Main Stand */}
        {Array.from({ length: 11 }, (_, i) => {
          const u = -outerU * 0.92 + (outerU * 1.84 * i) / 10;
          const pOut = project(u, outerEdgeV, topRoofZ + 3.5);
          const pIn = project(u, innerEdgeV, topRoofZ - 2.5);
          return (
            <line
              key={`mag-rafter-t-${i}`}
              x1={pOut.x}
              y1={pOut.y}
              x2={pIn.x}
              y2={pIn.y}
              stroke={steelWhite}
              strokeWidth="1.5"
              opacity="0.86"
            />
          );
        })}
        {/* Integrated LED roof-edge floodlight banks */}
        {[-0.62, -0.2, 0.2, 0.62].map((f, idx) => {
          const u = outerU * f;
          const pL = project(u - 12, innerEdgeV, topRoofZ - 1.5);
          const pR = project(u + 12, innerEdgeV, topRoofZ - 1.5);
          return (
            <g key={`mag-led-${idx}`}>
              {!isDaytime && <line x1={pL.x} y1={pL.y} x2={pR.x} y2={pR.y} stroke="#FEF08A" strokeWidth="5.2" opacity="0.28" strokeLinecap="round" />}
              <line x1={pL.x} y1={pL.y} x2={pR.x} y2={pR.y} stroke={isDaytime ? '#F8FAFC' : '#FEF9C3'} strokeWidth="2.1" strokeLinecap="round" />
            </g>
          );
        })}
        {/* Home-end (Block U / K-Block) club fascia & transverse steel rafters */}
        {renderCamera !== 'endzone' && (
          <>
            <line
              x1={project(innerEdgeU, -outerV, topRoofZ - 2.5).x}
              y1={project(innerEdgeU, -outerV, topRoofZ - 2.5).y}
              x2={project(innerEdgeU, outerV, Math.max(fgRoofZ + 4, topRoofZ * 0.62)).x}
              y2={project(innerEdgeU, outerV, Math.max(fgRoofZ + 4, topRoofZ * 0.62)).y}
              stroke={accent}
              strokeWidth="2.8"
              opacity="0.92"
            />
            {[-0.65, -0.22, 0.22, 0.65].map((f, idx) => {
              const v = outerV * f;
              const pO = project(outerEdgeU, v, topRoofZ + 2.5);
              const pI = project(innerEdgeU, v, topRoofZ - 2.5);
              return <line key={`mag-rafter-l-${idx}`} x1={pO.x} y1={pO.y} x2={pI.x} y2={pI.y} stroke={steelWhite} strokeWidth="1.35" opacity="0.82" />;
            })}
          </>
        )}
        {/* Away-end (+u) inner club fascia */}
        <line
          x1={project(standBaseU + standGeom.standDepth * 0.24, -outerV, topRoofZ - 3).x}
          y1={project(standBaseU + standGeom.standDepth * 0.24, -outerV, topRoofZ - 3).y}
          x2={project(standBaseU + standGeom.standDepth * 0.24, outerV, rightRoofZ - 1).x}
          y2={project(standBaseU + standGeom.standDepth * 0.24, outerV, rightRoofZ - 1).y}
          stroke={accent}
          strokeWidth="2.4"
          opacity="0.88"
        />
        {/* Signature angled exterior corner cantilever roof-support struts (rear corners) */}
        {rearStruts.map((st, idx) => {
          const pB = project(st.baseU, st.baseV, st.zB);
          const pT = project(st.tipU, st.tipV, st.zT);
          const pAnchor = project(st.tipU * 0.72, st.tipV * 0.78, topRoofZ - 2);
          return (
            <g key={`mag-rear-strut-${idx}`}>
              <line x1={pT.x} y1={pT.y} x2={pAnchor.x} y2={pAnchor.y} stroke={steelWhite} strokeWidth="1.1" opacity="0.82" />
              <line x1={pB.x} y1={pB.y} x2={pT.x} y2={pT.y} stroke="#1E293B" strokeWidth="4.0" strokeLinecap="round" />
              <line x1={pB.x} y1={pB.y} x2={pT.x} y2={pT.y} stroke={steelWhite} strokeWidth="2.5" strokeLinecap="round" />
              <circle cx={pT.x} cy={pT.y} r="2.2" fill={accent} stroke={steelWhite} strokeWidth="0.7" />
            </g>
          );
        })}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 15. RHEINENERGIESTADION (1. FC Köln) & FRITZ-WALTER-STADION (Kaiserslautern)
  //     2 Rear Towering Illuminated Rectangular Corner Light Towers (+ 2 in Foreground Layer!)
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'koln_corner_light_towers') {
    const accent = iconic.accentPrimary;
    const rearTowers = [
      { u: -outerU - 3, v: -outerV - 3, zBot: topRoofZ - 20, zTop: topRoofZ + 44, stayU: -outerU * 0.55, stayV: -(standBaseV + standGeom.standDepth * 0.35), stayZ: topRoofZ - 3 },
      { u: outerU + 3, v: -outerV - 3, zBot: rightRoofZ - 14, zTop: topRoofZ + 40, stayU: outerU * 0.55, stayV: -(standBaseV + standGeom.standDepth * 0.35), stayZ: topRoofZ - 3 },
    ];
    const towerW = 5.4 * standGeom.zoomFactor;
    return (
      <g data-testid="iconic-koln-corner-towers" pointerEvents="none">
        {rearTowers.map((t, idx) => {
          const pBot = project(t.u, t.v, t.zBot);
          const pTop = project(t.u, t.v, t.zTop);
          const pLanternBot = project(t.u, t.v, t.zTop - 13);
          const pStay = project(t.stayU, t.stayV, t.stayZ);
          return (
            <g key={`koln-rear-tower-${idx}`}>
              <line x1={pLanternBot.x} y1={pLanternBot.y} x2={pStay.x} y2={pStay.y} stroke="#CBD5E1" strokeWidth="1.05" opacity="0.82" />
              {/* Rectangular steel-and-concrete tower shaft */}
              <polygon
                points={`${(pTop.x - towerW).toFixed(1)},${pTop.y.toFixed(1)} ${(pTop.x + towerW).toFixed(1)},${pTop.y.toFixed(1)} ${(pBot.x + towerW).toFixed(1)},${pBot.y.toFixed(1)} ${(pBot.x - towerW).toFixed(1)},${pBot.y.toFixed(1)}`}
                fill={isDaytime ? '#E2E8F0' : '#334155'}
                stroke={isDaytime ? '#475569' : '#94A3B8'}
                strokeWidth="0.9"
              />
              {/* Illuminated glass light-box beacon crowning the tower */}
              {!isDaytime && (
                <circle cx={pTop.x} cy={(pTop.y + pLanternBot.y) * 0.5} r={towerW * 2.4} fill={iconic.nightGlowColor} opacity="0.28" />
              )}
              <polygon
                points={`${(pTop.x - towerW).toFixed(1)},${pTop.y.toFixed(1)} ${(pTop.x + towerW).toFixed(1)},${pTop.y.toFixed(1)} ${(pLanternBot.x + towerW).toFixed(1)},${pLanternBot.y.toFixed(1)} ${(pLanternBot.x - towerW).toFixed(1)},${pLanternBot.y.toFixed(1)}`}
                fill={isDaytime ? '#FFFFFF' : '#FEE2E2'}
                stroke={accent}
                strokeWidth="1.25"
              />
              <line x1={pTop.x - towerW} y1={pTop.y} x2={pTop.x + towerW} y2={pTop.y} stroke={accent} strokeWidth="2.2" />
            </g>
          );
        })}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 16. VELTINS-ARENA (FC Schalke 04) & MERKUR SPIEL-ARENA (Düsseldorf)
  //     Rear Sweeping Longitudinal White Box-Girder Roof Arch (+ Foreground Twin Arch!)
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'veltins_twin_arches') {
    const archSpanU = standGeom.isRoundedBowl ? straightHalfU + bowlInnerR * 0.72 : outerU;
    const archV = -(standBaseV + standGeom.standDepth * 0.56);
    const pL = project(-archSpanU, archV, topRoofZ - 2);
    const pR = project(archSpanU, archV, topRoofZ - 4);
    const pLBase = project(-archSpanU, archV, topRoofZ - 11);
    const pRBase = project(archSpanU, archV, topRoofZ - 12);
    const pMid = project(0, archV - 6, topRoofZ + 36);
    const dArch = `M ${pL.x.toFixed(1)} ${pL.y.toFixed(1)} Q ${pMid.x.toFixed(1)} ${pMid.y.toFixed(1)} ${pR.x.toFixed(1)} ${pR.y.toFixed(1)}`;
    const dLower = `M ${pL.x.toFixed(1)} ${(pL.y + 4.0).toFixed(1)} Q ${pMid.x.toFixed(1)} ${(pMid.y + 5.0).toFixed(1)} ${pR.x.toFixed(1)} ${(pR.y + 4.0).toFixed(1)}`;
    return (
      <g data-testid="iconic-veltins-twin-arches" pointerEvents="none">
        {/* Pier anchors grounding both ends of the steel box-girder onto the bowl ring */}
        <line x1={pLBase.x} y1={pLBase.y} x2={pL.x} y2={pL.y} stroke={iconic.accentPrimary} strokeWidth="3.6" strokeLinecap="round" />
        <line x1={pRBase.x} y1={pRBase.y} x2={pR.x} y2={pR.y} stroke={iconic.accentPrimary} strokeWidth="3.6" strokeLinecap="round" />
        <path d={dArch} fill="none" stroke="rgba(15, 23, 42, 0.36)" strokeWidth="6.2" strokeLinecap="round" />
        <path d={dArch} fill="none" stroke="#FFFFFF" strokeWidth="4.0" strokeLinecap="round" />
        <path d={dLower} fill="none" stroke={iconic.accentPrimary} strokeWidth="2.0" strokeLinecap="round" opacity="0.94" />
        {/* Transverse skylight roof ribs suspended from the box-girder */}
        {[-0.65, -0.32, 0, 0.32, 0.65].map((f, idx) => {
          const u = archSpanU * f;
          const pTop = project(u, archV, topRoofZ + 12 * (1 - f * f));
          const pIn = project(u, -(standBaseV + standGeom.standDepth * 0.25), topRoofZ - 5);
          return <line key={`vel-rib-${idx}`} x1={pTop.x} y1={pTop.y} x2={pIn.x} y2={pIn.y} stroke="#E2E8F0" strokeWidth="1.25" opacity="0.82" />;
        })}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 17. OLYMPIASTADION BERLIN (Hertha BSC) — Floating Cantilever Roof + Historic Marathon Gate Gap
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'olympiastadion_cantilever') {
    const travertine = '#E7DFD1';
    const roofRim = isDaytime ? '#F8FAFC' : '#CBD5E1';
    const pTopL = project(-straightHalfU * 1.04, -(standBaseV + standGeom.standDepth * 0.3), topRoofZ - 4);
    const pTopR = project(straightHalfU * 1.04, -(standBaseV + standGeom.standDepth * 0.3), topRoofZ - 4);
    // Historic Marathon Gate twin stone gateway piers on the East/Away end (+u)
    const gateNorth = project(outerU + 2, -straightHalfV * 0.38, rightRoofZ + 14);
    const gateNorthBot = project(outerU + 2, -straightHalfV * 0.38, rightRoofZ - 14);
    const gateSouth = project(outerU + 2, straightHalfV * 0.38, rightRoofZ + 12);
    const gateSouthBot = project(outerU + 2, straightHalfV * 0.38, rightRoofZ - 14);
    return (
      <g data-testid="iconic-olympiastadion-cantilever" pointerEvents="none">
        {/* Floating inner cantilevered roof ring beam */}
        <line x1={pTopL.x} y1={pTopL.y} x2={pTopR.x} y2={pTopR.y} stroke={roofRim} strokeWidth="2.8" opacity="0.94" />
        <line x1={pTopL.x} y1={pTopL.y + 1.6} x2={pTopR.x} y2={pTopR.y + 1.6} stroke={iconic.accentPrimary} strokeWidth="1.4" opacity="0.86" />
        {/* Slender perimeter steel roof columns along the North main grandstand */}
        {Array.from({ length: 11 }, (_, idx) => {
          const u = -straightHalfU + (straightHalfU * 2 * idx) / 10;
          const pOut = project(u, -(standBaseV + standGeom.standDepth + 1), topRoofZ + 3);
          const pIn = project(u, -(standBaseV + standGeom.standDepth * 0.3), topRoofZ - 4);
          return <line key={`oly-col-${idx}`} x1={pOut.x} y1={pOut.y} x2={pIn.x} y2={pIn.y} stroke={roofRim} strokeWidth="1.2" opacity="0.8" />;
        })}
        {/* Iconic Marathon Gate twin sandstone/travertine piers flanking the East opening */}
        <line x1={gateNorthBot.x} y1={gateNorthBot.y} x2={gateNorth.x} y2={gateNorth.y} stroke="#475569" strokeWidth="6.2" strokeLinecap="square" />
        <line x1={gateNorthBot.x} y1={gateNorthBot.y} x2={gateNorth.x} y2={gateNorth.y} stroke={travertine} strokeWidth="4.4" strokeLinecap="square" />
        <line x1={gateSouthBot.x} y1={gateSouthBot.y} x2={gateSouth.x} y2={gateSouth.y} stroke="#475569" strokeWidth="6.2" strokeLinecap="square" />
        <line x1={gateSouthBot.x} y1={gateSouthBot.y} x2={gateSouth.x} y2={gateSouth.y} stroke={travertine} strokeWidth="4.4" strokeLinecap="square" />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 18. WESERSTADION (SV Werder Bremen) — Photovoltaic Solar Roof Band + Emerald Trim
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'werder_solar_canopy') {
    const innerV = -(standBaseV + standGeom.standDepth * 0.32);
    const outerRoofV = -(standBaseV + standGeom.standDepth + 1);
    return (
      <g data-testid="iconic-werder-solar-canopy" pointerEvents="none">
        <polygon
          points={polyUV(-straightHalfU, straightHalfU, outerRoofV, -(standBaseV + standGeom.standDepth * 0.62), topRoofZ + 1, topRoofZ + 1, topRoofZ - 2, topRoofZ - 2)}
          fill={isDaytime ? 'rgba(15, 43, 76, 0.56)' : 'rgba(14, 116, 144, 0.32)'}
          stroke="#60A5FA"
          strokeWidth="0.9"
        />
        <line
          x1={project(-straightHalfU, innerV, topRoofZ - 4).x}
          y1={project(-straightHalfU, innerV, topRoofZ - 4).y}
          x2={project(straightHalfU, innerV, topRoofZ - 4).x}
          y2={project(straightHalfU, innerV, topRoofZ - 4).y}
          stroke={iconic.accentPrimary}
          strokeWidth="2.8"
          opacity="0.94"
        />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 19. STAMFORD BRIDGE (Chelsea FC) — Tubular Curved Cantilever Trusses & Royal Blue Canopy Rim
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'stamford_shed_canopy') {
    const chelseaBlue = iconic.accentPrimary;
    const tubularWhite = isDaytime ? '#FFFFFF' : '#F1F5F9';
    const innerV = -(standBaseV + standGeom.standDepth * 0.28);
    const midV = -(standBaseV + standGeom.standDepth * 0.62);
    const pFL = project(-outerU + 4, innerV, topRoofZ - 4);
    const pFR = project(outerU - 4, innerV, topRoofZ - 4);
    const pEL = project(standBaseU + standGeom.standDepth * 0.28, -outerV + 4, rightRoofZ - 4);
    const pER = project(standBaseU + standGeom.standDepth * 0.28, outerV - 4, rightRoofZ - 4);
    // Signature sweeping white longitudinal spine beam over West & East stands
    const pSpineL = project(-outerU + 2, midV, topRoofZ + 7);
    const pSpineR = project(outerU - 2, midV, topRoofZ + 7);

    return (
      <g data-testid="iconic-stamford-shed-canopy" pointerEvents="none">
        {/* Main longitudinal tubular steel box-spine */}
        <line x1={pSpineL.x} y1={pSpineL.y} x2={pSpineR.x} y2={pSpineR.y} stroke="rgba(15, 23, 42, 0.35)" strokeWidth="5.4" strokeLinecap="round" />
        <line x1={pSpineL.x} y1={pSpineL.y} x2={pSpineR.x} y2={pSpineR.y} stroke={tubularWhite} strokeWidth="3.4" strokeLinecap="round" />
        {/* Transverse white tubular roof ribs sweeping down to Chelsea blue front fascia */}
        {[-0.84, -0.56, -0.28, 0, 0.28, 0.56, 0.84].map((f, idx) => {
          const u = (outerU - 6) * f;
          const pBack = project(u, -outerV, topRoofZ + 4);
          const pMid = project(u, midV, topRoofZ + 8);
          const pFront = project(u, innerV, topRoofZ - 4);
          return (
            <path
              key={`sb-rib-${idx}`}
              d={`M ${pBack.x.toFixed(1)} ${pBack.y.toFixed(1)} Q ${pMid.x.toFixed(1)} ${pMid.y.toFixed(1)} ${pFront.x.toFixed(1)} ${pFront.y.toFixed(1)}`}
              fill="none"
              stroke={tubularWhite}
              strokeWidth="2.0"
              opacity="0.92"
            />
          );
        })}
        {/* Chelsea royal-blue cantilevered roof fascia beam & pitch-facing LED light bar */}
        <line x1={pFL.x} y1={pFL.y} x2={pFR.x} y2={pFR.y} stroke={chelseaBlue} strokeWidth="3.4" opacity="0.96" />
        <line x1={pFL.x} y1={pFL.y + 1.8} x2={pFR.x} y2={pFR.y + 1.8} stroke={isDaytime ? '#E2E8F0' : '#93C5FD'} strokeWidth="1.2" opacity="0.9" />
        {/* East Stand matching tubular ribs & blue trim */}
        <line x1={pEL.x} y1={pEL.y} x2={pER.x} y2={pER.y} stroke={chelseaBlue} strokeWidth="2.8" opacity="0.92" />
        {[-0.6, -0.2, 0.2, 0.6].map((f, idx) => {
          const v = (outerV - 6) * f;
          const pOut = project(outerU, v, rightRoofZ + 4);
          const pIn = project(standBaseU + standGeom.standDepth * 0.28, v, rightRoofZ - 4);
          return <line key={`sb-erib-${idx}`} x1={pOut.x} y1={pOut.y} x2={pIn.x} y2={pIn.y} stroke={tubularWhite} strokeWidth="1.7" opacity="0.86" />;
        })}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 20. ST JAMES' PARK (Newcastle United) — Iconic Asymmetric Towering L-Shaped Milburn/Leazes Cantilever Super-Roof
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'asymmetric_geordie_cantilever') {
    const roofWhite = isDaytime ? '#F8FAFC' : '#E2E8F0';
    const roofShadow = isDaytime ? '#CBD5E1' : '#475569';
    const innerV = -(standBaseV + standGeom.standDepth * 0.26);
    const superZBack = topRoofZ + 20;
    const superZFront = topRoofZ + 11;
    const pSL = project(-outerU, -outerV - 3, superZBack);
    const pSR = project(outerU - 2, -outerV - 3, superZBack);
    const pFL = project(-outerU + 2, innerV, superZFront);
    const pFR = project(outerU - 4, innerV, superZFront);

    // Towering West/Leazes End L-wing super-roof (left side, hidden in endzone camera)
    const showWestWing = renderCamera !== 'endzone';
    const wOutU = -outerU - 3;
    const wInU = -(standBaseU + standGeom.standDepth * 0.26);

    return (
      <g data-testid="iconic-asymmetric-geordie-cantilever" pointerEvents="none">
        {/* Elevated North (Milburn) super-stand cantilever roof deck */}
        <polygon
          points={ptsStr([pSL, pSR, pFR, pFL])}
          fill={roofWhite}
          fillOpacity={isDaytime ? '0.9' : '0.78'}
          stroke={roofShadow}
          strokeWidth="1.2"
        />
        {/* Massive external Geordie cantilevered steel truss booms spanning over the Milburn Stand */}
        {[-0.82, -0.5, -0.18, 0.14, 0.46, 0.78].map((f, idx) => {
          const u = (outerU - 4) * f;
          const pBack = project(u, -outerV - 4, superZBack + 5);
          const pFront = project(u, innerV, superZFront + 1);
          const pProp = project(u, -outerV - 2, topRoofZ - 2);
          return (
            <g key={`sjp-boom-${idx}`}>
              <line x1={pProp.x} y1={pProp.y} x2={pBack.x} y2={pBack.y} stroke="#18181B" strokeWidth="2.8" strokeLinecap="round" />
              <line x1={pBack.x} y1={pBack.y} x2={pFront.x} y2={pFront.y} stroke="#18181B" strokeWidth="3.2" strokeLinecap="round" />
              <line x1={pBack.x} y1={pBack.y} x2={pFront.x} y2={pFront.y} stroke="#FFFFFF" strokeWidth="1.55" strokeLinecap="round" />
            </g>
          );
        })}
        {/* Iconic black-and-white striped Milburn leading edge beam */}
        <line x1={pFL.x} y1={pFL.y} x2={pFR.x} y2={pFR.y} stroke="#18181B" strokeWidth="3.8" />
        <line x1={pFL.x} y1={pFL.y} x2={pFR.x} y2={pFR.y} stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="8 6" />
        {/* Towering West (Leazes) L-shaped super-wing wrapping the corner */}
        {showWestWing && (
          <g>
            <polygon
              points={ptsStr([
                project(wOutU, -outerV - 2, superZBack),
                project(wInU, -outerV + 4, superZFront),
                project(wInU, outerV - 6, topRoofZ + 9),
                project(wOutU, outerV - 2, topRoofZ + 17),
              ])}
              fill={roofWhite}
              fillOpacity={isDaytime ? '0.86' : '0.72'}
              stroke={roofShadow}
              strokeWidth="1.1"
            />
            {[-0.55, -0.1, 0.35, 0.72].map((f, idx) => {
              const v = outerV * f;
              const pOut = project(wOutU, v, topRoofZ + 19);
              const pIn = project(wInU, v, topRoofZ + 10);
              return <line key={`sjp-wboom-${idx}`} x1={pOut.x} y1={pOut.y} x2={pIn.x} y2={pIn.y} stroke="#18181B" strokeWidth="2.2" opacity="0.88" />;
            })}
          </g>
        )}
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 21. CRAVEN COTTAGE / VILLA PARK / GOODISON PARK / TURF MOOR — Archibald Leitch Pitched Gable Pavilion Roof
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'craven_gable_pavilion') {
    const innerV = -(standBaseV + standGeom.standDepth * 0.28);
    const gableHalfU = Math.min(outerU * 0.34, 48);
    const bargeWhite = isDaytime ? '#FFFFFF' : '#F1F5F9';
    const gableFill = isDaytime ? '#475569' : '#1E293B';
    const pGL = project(-gableHalfU, innerV, topRoofZ - 3);
    const pGR = project(gableHalfU, innerV, topRoofZ - 3);
    const pGApex = project(0, innerV - 5, topRoofZ + 16);
    const pRidgeBack = project(0, -outerV + 4, topRoofZ + 18);
    const pFacL = project(-outerU + 4, innerV, topRoofZ - 4);
    const pFacR = project(outerU - 4, innerV, topRoofZ - 4);

    return (
      <g data-testid="iconic-craven-gable-pavilion" pointerEvents="none">
        {/* Historic main grandstand full-width fascia & Leitch criss-cross balcony rail */}
        <line x1={pFacL.x} y1={pFacL.y} x2={pFacR.x} y2={pFacR.y} stroke={iconic.accentPrimary} strokeWidth="3.2" opacity="0.94" />
        <line x1={pFacL.x} y1={pFacL.y + 2.0} x2={pFacR.x} y2={pFacR.y + 2.0} stroke={bargeWhite} strokeWidth="1.2" strokeDasharray="4 3" opacity="0.86" />
        {/* Pitched roof ridge running back from the central Victorian gable */}
        <line x1={pGApex.x} y1={pGApex.y} x2={pRidgeBack.x} y2={pRidgeBack.y} stroke={bargeWhite} strokeWidth="2.4" opacity="0.92" />
        {/* Central Archibald Leitch triangular gable pediment */}
        <polygon
          points={ptsStr([pGL, pGApex, pGR])}
          fill={gableFill}
          fillOpacity="0.92"
          stroke={bargeWhite}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Club accent inner chevron & heritage clock/crest medallion inside the gable */}
        <polyline
          points={ptsStr([
            project(-gableHalfU * 0.72, innerV, topRoofZ - 2),
            project(0, innerV - 4, topRoofZ + 12),
            project(gableHalfU * 0.72, innerV, topRoofZ - 2),
          ])}
          fill="none"
          stroke={iconic.accentSecondary}
          strokeWidth="1.6"
          opacity="0.92"
        />
        <circle
          cx={project(0, innerV - 2, topRoofZ + 4.5).x}
          cy={project(0, innerV - 2, topRoofZ + 4.5).y}
          r="3.2"
          fill={iconic.accentPrimary}
          stroke={bargeWhite}
          strokeWidth="1.1"
        />
      </g>
    );
  }

  // -------------------------------------------------------------------------
  // 22. LONDON STADIUM (West Ham United) — Circular White Tension Halo + Inward-Leaning Triangular Olympic Light Paddles
  // -------------------------------------------------------------------------
  if (iconic.roofStyle === 'london_stadium_halo') {
    const haloWhite = isDaytime ? '#FFFFFF' : '#F8FAFC';
    const paddleLight = isDaytime ? '#E2E8F0' : '#FEF9C3';
    const innerV = -(standBaseV + standGeom.standDepth * 0.28);
    const rimV = -(standBaseV + standGeom.standDepth * 0.74);

    // 7 rear-arc iconic triangular Olympic light paddles crowning the tension halo
    const rearPaddles: Array<{ u: number; v: number; z: number; leanU: number; leanV: number }> = [
      { u: -straightHalfU * 0.92, v: rimV + 6, z: topRoofZ + 2, leanU: 8, leanV: 9 },
      { u: -straightHalfU * 0.56, v: rimV, z: topRoofZ + 3, leanU: 4, leanV: 11 },
      { u: -straightHalfU * 0.18, v: rimV - 2, z: topRoofZ + 3, leanU: 1, leanV: 12 },
      { u: straightHalfU * 0.18, v: rimV - 2, z: topRoofZ + 3, leanU: -1, leanV: 12 },
      { u: straightHalfU * 0.56, v: rimV, z: topRoofZ + 3, leanU: -4, leanV: 11 },
      { u: straightHalfU * 0.92, v: rimV + 6, z: topRoofZ + 2, leanU: -8, leanV: 9 },
      { u: outerU - 4, v: -straightHalfV * 0.25, z: rightRoofZ + 2, leanU: -11, leanV: 2 },
    ];

    return (
      <g data-testid="iconic-london-stadium-halo" pointerEvents="none">
        {/* Radial white tension-cable halo spokes */}
        {Array.from({ length: 13 }, (_, idx) => {
          const u = -straightHalfU + (straightHalfU * 2 * idx) / 12;
          const pOut = project(u, -(standBaseV + standGeom.standDepth + 2), topRoofZ + 2);
          const pIn = project(u, innerV, topRoofZ - 5);
          return <line key={`ls-spoke-${idx}`} x1={pOut.x} y1={pOut.y} x2={pIn.x} y2={pIn.y} stroke={haloWhite} strokeWidth="1.2" opacity="0.82" />;
        })}
        {/* Claret & Sky Blue West Ham inner halo compression ring */}
        <line
          x1={project(-straightHalfU, innerV, topRoofZ - 5).x}
          y1={project(-straightHalfU, innerV, topRoofZ - 5).y}
          x2={project(straightHalfU, innerV, topRoofZ - 5).x}
          y2={project(straightHalfU, innerV, topRoofZ - 5).y}
          stroke={iconic.accentPrimary}
          strokeWidth="3.0"
          opacity="0.94"
        />
        <line
          x1={project(-straightHalfU, innerV, topRoofZ - 3.6).x}
          y1={project(-straightHalfU, innerV, topRoofZ - 3.6).y}
          x2={project(straightHalfU, innerV, topRoofZ - 3.6).x}
          y2={project(straightHalfU, innerV, topRoofZ - 3.6).y}
          stroke={iconic.accentSecondary}
          strokeWidth="1.35"
          opacity="0.92"
        />
        {/* Iconic inward-leaning triangular Olympic floodlight paddles */}
        {rearPaddles.map((pd, idx) => {
          if (renderCamera === 'endzone' && pd.u < -standBaseU) return null;
          const pBaseL = project(pd.u - 5, pd.v, pd.z);
          const pBaseR = project(pd.u + 5, pd.v, pd.z);
          const pTip = project(pd.u + pd.leanU, pd.v + pd.leanV, pd.z + 24);
          return (
            <g key={`ls-paddle-${idx}`}>
              {!isDaytime && <circle cx={pTip.x} cy={pTip.y} r="7.5" fill={iconic.nightGlowColor} opacity="0.22" />}
              <polygon
                points={ptsStr([pBaseL, pBaseR, pTip])}
                fill={paddleLight}
                stroke="#334155"
                strokeWidth="1.05"
                strokeLinejoin="round"
              />
              <line x1={(pBaseL.x + pBaseR.x) * 0.5} y1={(pBaseL.y + pBaseR.y) * 0.5} x2={pTip.x} y2={pTip.y} stroke={haloWhite} strokeWidth="1.1" opacity="0.88" />
            </g>
          );
        })}
      </g>
    );
  }

  return null;
};

/**
 * Renders foreground-side iconic skyline landmarks ABOVE Layer 7 (foreground stand & crowd)
 * so foreground arches (Benfica's South arch!), foreground yellow pylons (Dortmund's 8-pylon
 * symmetry!), and San Siro's front red space-frame girder sit cleanly in true 3D depth order
 * without ever clipping behind the foreground seats or obstructing the pitch.
 */
export const IconicForegroundLandmarkLayer: React.FC<{ ctx: IconicRenderContext }> = ({ ctx }) => {
  const {
    iconic,
    standGeom,
    isDaytime,
    renderCamera,
    standBaseU,
    standBaseV,
    straightHalfU,
    straightHalfV,
    bowlInnerR,
    fgTierHeight,
    rightTierHeight,
    project,
  } = ctx;

  if (renderCamera === 'endzone') return null;

  const outerU = standBaseU + standGeom.standDepth;
  const outerV = standBaseV + standGeom.standDepth;
  const fgRoofZ = fgTierHeight + (standGeom.isMegaArena ? 8 : 6);
  const rightRoofZ = rightTierHeight + (standGeom.isMegaArena ? 10 : 8);

  // 1. ESTÁDIO DA LUZ (Benfica) — Foreground South Sweeping Arch completing the iconic 4-arch Cathedral!
  if (iconic.roofStyle === 'luz_quad_arches') {
    const archSpanU = straightHalfU + bowlInnerR * 0.9;
    const botV = standBaseV + standGeom.standDepth * 0.88;
    return (
      <g data-testid="iconic-luz-south-arch" pointerEvents="none" opacity="0.92">
        {renderParabolicLuzArch(
          ctx,
          [-archSpanU, botV, fgRoofZ + 3],
          [archSpanU, botV, fgRoofZ + 3],
          0,
          botV + 10,
          fgRoofZ + 24,
          6,
          'luz-south-arch-fg',
          3.4
        )}
      </g>
    );
  }

  // 2. SIGNAL IDUNA PARK (Dortmund) — Foreground Yellow Suspension Pylons completing all 8 iconic masts!
  if (iconic.roofStyle === 'yellow_pylon_suspension') {
    const yellow = '#FDE100';
    const fgPylons = [
      { u: -outerU + 6, v: outerV + 4, zBase: fgRoofZ - 2, zTop: fgRoofZ + 28 },
      { u: outerU - 6, v: outerV + 4, zBase: fgRoofZ - 2, zTop: fgRoofZ + 28 },
      { u: outerU + 5, v: straightHalfV * 0.55, zBase: rightRoofZ - 2, zTop: rightRoofZ + 32 },
    ];
    return (
      <g data-testid="iconic-dortmund-pylons-fg" pointerEvents="none">
        {fgPylons.map((py, idx) => {
          const pB = project(py.u, py.v, py.zBase);
          const pT = project(py.u, py.v, py.zTop);
          const pStay = project(py.u * 0.82, py.v * 0.88, py.zBase + 3);
          return (
            <g key={`bvb-fg-pylon-${idx}`}>
              <line x1={pT.x} y1={pT.y} x2={pStay.x} y2={pStay.y} stroke={isDaytime ? '#334155' : '#CBD5E1'} strokeWidth="0.9" opacity="0.72" />
              <line x1={pB.x} y1={pB.y} x2={pT.x} y2={pT.y} stroke="#18181B" strokeWidth="4.2" strokeLinecap="round" />
              <line x1={pB.x} y1={pB.y} x2={pT.x} y2={pT.y} stroke={yellow} strokeWidth="2.6" strokeLinecap="round" />
              <circle cx={pT.x} cy={pT.y} r="2.1" fill={yellow} stroke="#18181B" strokeWidth="0.6" />
            </g>
          );
        })}
      </g>
    );
  }

  // 3. SAN SIRO — Foreground Longitudinal Protruding Crimson Red Overhead Girder resting on front corner towers!
  if (iconic.roofStyle === 'san_siro_red_girders') {
    const red = '#C8102E';
    const overhang = 18;
    const girderZ = fgRoofZ + 17;
    const pFL = project(-(outerU + overhang), outerV + 2, girderZ);
    const pFR = project(outerU + overhang, outerV + 2, girderZ);
    return (
      <g data-testid="iconic-san-siro-girder-fg" pointerEvents="none" opacity="0.92">
        <line x1={pFL.x} y1={pFL.y} x2={pFR.x} y2={pFR.y} stroke="#450A0A" strokeWidth="5.4" strokeLinecap="square" />
        <line x1={pFL.x} y1={pFL.y} x2={pFR.x} y2={pFR.y} stroke={red} strokeWidth="3.6" strokeLinecap="square" />
      </g>
    );
  }

  // 4. JOSÉ ALVALADE / ETIHAD — Foreground 2 corner stay masts anchored to the rounded bowl rim
  if (iconic.roofStyle === 'corner_stay_masts') {
    const mastCol = iconic.accentSecondary;
    const cornerDiag = 0.7071;
    const rimR = bowlInnerR + standGeom.standDepth - 1;
    const mastU = straightHalfU + rimR * cornerDiag;
    const mastV = straightHalfV + rimR * cornerDiag;
    const fgMasts = [
      {
        u: -mastU,
        v: mastV,
        zBase: fgRoofZ - 5,
        zTop: fgRoofZ + 24,
        aU: -straightHalfU * 0.5,
        aV: standBaseV + standGeom.standDepth * 0.45,
        aZ: fgRoofZ - 2,
      },
      {
        u: mastU,
        v: mastV,
        zBase: fgRoofZ - 5,
        zTop: fgRoofZ + 24,
        aU: straightHalfU * 0.5,
        aV: standBaseV + standGeom.standDepth * 0.45,
        aZ: fgRoofZ - 2,
      },
    ];
    return (
      <g data-testid="iconic-corner-stay-masts-fg" pointerEvents="none">
        {fgMasts.map((m, idx) => {
          const pB = project(m.u, m.v, m.zBase);
          const pT = project(m.u, m.v, m.zTop);
          const pA = project(m.aU, m.aV, m.aZ);
          return (
            <g key={`stay-fg-${idx}`}>
              <line x1={pT.x} y1={pT.y} x2={pA.x} y2={pA.y} stroke="#CBD5E1" strokeWidth="0.95" opacity="0.78" />
              <line x1={pB.x} y1={pB.y} x2={pT.x} y2={pT.y} stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
              <line x1={pB.x} y1={pB.y} x2={pT.x} y2={pT.y} stroke={mastCol} strokeWidth="2.1" strokeLinecap="round" />
            </g>
          );
        })}
      </g>
    );
  }

  // 5. AVNET ARENA (1. FC Magdeburg) / DRESDEN / FREIBURG — Foreground Angled Corner Roof Struts
  if (iconic.roofStyle === 'magdeburg_steel_canopy') {
    const steelWhite = isDaytime ? '#FFFFFF' : '#E2E8F0';
    const accent = iconic.accentPrimary;
    const fgStruts = [
      { baseU: -outerU - 4, baseV: outerV + 4, zB: fgRoofZ - 10, tipU: -outerU + 5, tipV: outerV - 5, zT: fgRoofZ + 12 },
      { baseU: outerU + 4, baseV: outerV + 4, zB: fgRoofZ - 10, tipU: outerU - 5, tipV: outerV - 5, zT: fgRoofZ + 12 },
    ];
    return (
      <g data-testid="iconic-magdeburg-struts-fg" pointerEvents="none">
        {fgStruts.map((st, idx) => {
          const pB = project(st.baseU, st.baseV, st.zB);
          const pT = project(st.tipU, st.tipV, st.zT);
          return (
            <g key={`mag-fg-strut-${idx}`}>
              <line x1={pB.x} y1={pB.y} x2={pT.x} y2={pT.y} stroke="#1E293B" strokeWidth="3.8" strokeLinecap="round" />
              <line x1={pB.x} y1={pB.y} x2={pT.x} y2={pT.y} stroke={steelWhite} strokeWidth="2.3" strokeLinecap="round" />
              <circle cx={pT.x} cy={pT.y} r="2.0" fill={accent} stroke={steelWhite} strokeWidth="0.65" />
            </g>
          );
        })}
      </g>
    );
  }

  // 6. RHEINENERGIESTADION (1. FC Köln) & FRITZ-WALTER-STADION — Foreground 2 Illuminated Corner Light Towers
  if (iconic.roofStyle === 'koln_corner_light_towers') {
    const accent = iconic.accentPrimary;
    const fgTowers = [
      { u: -outerU - 3, v: outerV + 3, zBot: fgRoofZ - 16, zTop: fgRoofZ + 34 },
      { u: outerU + 3, v: outerV + 3, zBot: fgRoofZ - 16, zTop: fgRoofZ + 34 },
    ];
    const towerW = 5.2 * standGeom.zoomFactor;
    return (
      <g data-testid="iconic-koln-corner-towers-fg" pointerEvents="none">
        {fgTowers.map((t, idx) => {
          const pBot = project(t.u, t.v, t.zBot);
          const pTop = project(t.u, t.v, t.zTop);
          const pLanternBot = project(t.u, t.v, t.zTop - 11);
          return (
            <g key={`koln-fg-tower-${idx}`}>
              <polygon
                points={`${(pTop.x - towerW).toFixed(1)},${pTop.y.toFixed(1)} ${(pTop.x + towerW).toFixed(1)},${pTop.y.toFixed(1)} ${(pBot.x + towerW).toFixed(1)},${pBot.y.toFixed(1)} ${(pBot.x - towerW).toFixed(1)},${pBot.y.toFixed(1)}`}
                fill={isDaytime ? '#E2E8F0' : '#334155'}
                stroke={isDaytime ? '#475569' : '#94A3B8'}
                strokeWidth="0.9"
              />
              {!isDaytime && (
                <circle cx={pTop.x} cy={(pTop.y + pLanternBot.y) * 0.5} r={towerW * 2.3} fill={iconic.nightGlowColor} opacity="0.28" />
              )}
              <polygon
                points={`${(pTop.x - towerW).toFixed(1)},${pTop.y.toFixed(1)} ${(pTop.x + towerW).toFixed(1)},${pTop.y.toFixed(1)} ${(pLanternBot.x + towerW).toFixed(1)},${pLanternBot.y.toFixed(1)} ${(pLanternBot.x - towerW).toFixed(1)},${pLanternBot.y.toFixed(1)}`}
                fill={isDaytime ? '#FFFFFF' : '#FEE2E2'}
                stroke={accent}
                strokeWidth="1.2"
              />
              <line x1={pTop.x - towerW} y1={pTop.y} x2={pTop.x + towerW} y2={pTop.y} stroke={accent} strokeWidth="2.1" />
            </g>
          );
        })}
      </g>
    );
  }

  // 7. VELTINS-ARENA (Schalke 04) & MERKUR SPIEL-ARENA — Foreground Longitudinal Twin Box-Girder Arch
  if (iconic.roofStyle === 'veltins_twin_arches') {
    const archSpanU = standGeom.isRoundedBowl ? straightHalfU + bowlInnerR * 0.72 : outerU;
    const archV = standBaseV + standGeom.standDepth * 0.86;
    const pL = project(-archSpanU, archV, fgRoofZ + 3);
    const pR = project(archSpanU, archV, fgRoofZ + 3);
    const pLBase = project(-archSpanU, archV, fgRoofZ - 6);
    const pRBase = project(archSpanU, archV, fgRoofZ - 6);
    const pMid = project(0, archV + 6, fgRoofZ + 22);
    const dArch = `M ${pL.x.toFixed(1)} ${pL.y.toFixed(1)} Q ${pMid.x.toFixed(1)} ${pMid.y.toFixed(1)} ${pR.x.toFixed(1)} ${pR.y.toFixed(1)}`;
    return (
      <g data-testid="iconic-veltins-arch-fg" pointerEvents="none" opacity="0.92">
        <line x1={pLBase.x} y1={pLBase.y} x2={pL.x} y2={pL.y} stroke={iconic.accentPrimary} strokeWidth="3.2" strokeLinecap="round" />
        <line x1={pRBase.x} y1={pRBase.y} x2={pR.x} y2={pR.y} stroke={iconic.accentPrimary} strokeWidth="3.2" strokeLinecap="round" />
        <path d={dArch} fill="none" stroke="rgba(15, 23, 42, 0.34)" strokeWidth="5.2" strokeLinecap="round" />
        <path d={dArch} fill="none" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
        <path d={dArch} fill="none" stroke={iconic.accentPrimary} strokeWidth="1.35" strokeLinecap="round" opacity="0.92" />
      </g>
    );
  }

  // 8. LONDON STADIUM (West Ham United) — Foreground Triangular Olympic Floodlight Paddles completing the 360° halo
  if (iconic.roofStyle === 'london_stadium_halo') {
    const paddleLight = isDaytime ? '#E2E8F0' : '#FEF9C3';
    const rimV = standBaseV + standGeom.standDepth * 0.84;
    const fgPaddles = [
      { u: -straightHalfU * 0.72, leanU: 6, leanV: -9 },
      { u: 0, leanU: 0, leanV: -10 },
      { u: straightHalfU * 0.72, leanU: -6, leanV: -9 },
    ];
    return (
      <g data-testid="iconic-london-stadium-paddles-fg" pointerEvents="none" opacity="0.94">
        {fgPaddles.map((pd, idx) => {
          const pBaseL = project(pd.u - 5, rimV, fgRoofZ + 1);
          const pBaseR = project(pd.u + 5, rimV, fgRoofZ + 1);
          const pTip = project(pd.u + pd.leanU, rimV + pd.leanV, fgRoofZ + 20);
          return (
            <g key={`ls-fg-paddle-${idx}`}>
              {!isDaytime && <circle cx={pTip.x} cy={pTip.y} r="6.5" fill={iconic.nightGlowColor} opacity="0.22" />}
              <polygon
                points={`${pBaseL.x.toFixed(1)},${pBaseL.y.toFixed(1)} ${pBaseR.x.toFixed(1)},${pBaseR.y.toFixed(1)} ${pTip.x.toFixed(1)},${pTip.y.toFixed(1)}`}
                fill={paddleLight}
                stroke="#334155"
                strokeWidth="1.0"
                strokeLinejoin="round"
              />
            </g>
          );
        })}
      </g>
    );
  }

  // 9. STAMFORD BRIDGE (Chelsea FC) — Foreground Shed End Royal-Blue Rim & Twin White Tubular Corner Trusses
  if (iconic.roofStyle === 'stamford_shed_canopy') {
    const rimV = standBaseV + standGeom.standDepth * 0.86;
    const pL = project(-outerU + 6, rimV, fgRoofZ + 1);
    const pR = project(outerU - 6, rimV, fgRoofZ + 1);
    const pLOut = project(-outerU - 2, outerV + 2, fgRoofZ + 8);
    const pROut = project(outerU + 2, outerV + 2, fgRoofZ + 8);
    return (
      <g data-testid="iconic-stamford-shed-fg" pointerEvents="none" opacity="0.92">
        <line x1={pL.x} y1={pL.y} x2={pR.x} y2={pR.y} stroke={iconic.accentPrimary} strokeWidth="2.8" />
        <line x1={pL.x} y1={pL.y} x2={pLOut.x} y2={pLOut.y} stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        <line x1={pR.x} y1={pR.y} x2={pROut.x} y2={pROut.y} stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    );
  }

  return null;
};

