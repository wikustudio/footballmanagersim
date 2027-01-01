import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  CENTER_CUBE_MIN_CAPACITY,
  evaluateFloodlightOptionConstraint,
  evaluateRoofOptionConstraint,
  evaluateScoreboardOptionConstraint,
  reconcileStadiumHardware,
} from '../engine/stadiumHardwareConstraints';

describe('Stadium hardware constraints, grounded center cube rigging, and gameplay bug fixes', () => {
  it('enforces 50k+ seat and roof requirements for center_halo and reconciles legacy/open-air configs', () => {
    expect(CENTER_CUBE_MIN_CAPACITY).toBe(50000);
    expect(
      evaluateScoreboardOptionConstraint('center_halo', {
        capacity: 42000,
        hasRoof: true,
        hasAllFourStands: true,
      }).allowed
    ).toBe(false);
    expect(
      evaluateScoreboardOptionConstraint('center_halo', {
        capacity: 68000,
        hasRoof: false,
        hasAllFourStands: true,
      }).allowed
    ).toBe(false);
    expect(
      evaluateScoreboardOptionConstraint('center_halo', {
        capacity: 68000,
        hasRoof: true,
        hasAllFourStands: true,
      }).allowed
    ).toBe(true);

    expect(evaluateRoofOptionConstraint('arch_crown', 20000).allowed).toBe(false);

    expect(
      evaluateFloodlightOptionConstraint('modern_ring', {
        capacity: 60000,
        hasRoof: false,
        hasAllFourStands: true,
      }).allowed
    ).toBe(false);

    const reconciled = reconcileStadiumHardware({
      capacity: 30000,
      autoHasRoof: true,
      hasAllFourStands: true,
      roofType: 'arch_crown',
      roofMaterial: 'glass',
      floodlightType: 'modern_ring',
      scoreboardType: 'center_halo',
    });
    expect(reconciled.roofType).toBe('truss_canopy');
    expect(reconciled.scoreboardType).toBe('dual_jumbotron');
    expect(reconciled.floodlightType).toBe('modern_ring');
  });

  it('grounds center_halo cables onto roof-rim anchor pylons and reconciles hardware in stadiumWebGLBuilder.ts', () => {
    const builderSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/engine/stadiumWebGLBuilder.ts'),
      'utf8'
    );
    expect(builderSrc).toContain('reconcileStadiumHardware(');
    expect(builderSrc).toContain('capacity: config.capacity,');
    expect(builderSrc).not.toContain('config.maxAtt');
    expect(builderSrc).toContain('sampleRoofRim(theta)');
    expect(builderSrc).toContain('const mastBaseY = pt.y - 0.65;');

    const arenaBuilderSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/engine/arenaEvent3DBuilder.ts'),
      'utf8'
    );
    expect(arenaBuilderSrc).toContain('const b = new THREE.Vector3(sx * 5.5, gantryH + 0.02, sz * 5.5);');
  });

  it('verifies core gameplay bug fixes across transfer, commercial, youth, stadium build, and season lifecycle hooks', () => {
    const transferSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/hooks/useTransferHandlers.ts'),
      'utf8'
    );
    const galacticoIdx = transferSrc.indexOf('const handleGalacticoTransfer = () => {');
    const galacticoBlock = transferSrc.slice(galacticoIdx, galacticoIdx + 600);
    expect(galacticoBlock).toContain('if (latest.transferEmbargoActive)');

    const directSaleIdx = transferSrc.indexOf('const handleExecuteDirectSale =');
    const directSaleBlock = transferSrc.slice(directSaleIdx, directSaleIdx + 1600);
    expect(directSaleBlock).toContain('recordOvrHistoryEntry(');

    const financeSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/hooks/useFinanceCommercialHandlers.ts'),
      'utf8'
    );
    expect(financeSrc).not.toContain('let signedOffer:');
    expect(financeSrc).not.toContain('let appliedUpgrade:');
    expect(financeSrc).not.toContain('let bookedOffer:');
    expect(financeSrc).toContain('const wasServiced = Boolean(');

    const youthSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/hooks/useYouthAndAcademyHandlers.ts'),
      'utf8'
    );
    expect(youthSrc).not.toContain('let awarded = false;');

    const stadiumBuildSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/hooks/useStadiumBuildHandlers.ts'),
      'utf8'
    );
    const lateEraIdx = stadiumBuildSrc.indexOf('const handleResolveLateEraEvent =');
    const lateEraBlock = stadiumBuildSrc.slice(lateEraIdx, lateEraIdx + 1400);
    expect(lateEraBlock).not.toContain('Math.max(40,');
    expect(lateEraBlock).toContain('Math.max(1, Math.min(99,');

    const lifecycleSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/hooks/useSeasonLifecycleHandlers.ts'),
      'utf8'
    );
    const wonderkidIdx = lifecycleSrc.indexOf("id: 'wonderkid'");
    const wonderkidBlock = lifecycleSrc.slice(wonderkidIdx, wonderkidIdx + 1500);
    expect(wonderkidBlock).toContain('adjustOvr(preOvr, 3)');
    expect(wonderkidBlock).toContain('ovr: newOvr');
    expect(wonderkidBlock).toContain('recordOvrHistoryEntry(');
  });
});
