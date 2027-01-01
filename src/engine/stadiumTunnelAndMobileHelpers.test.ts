import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { resolvePlayerTunnelTierConfig } from './playerTunnelConfig';
import {
  MOBILE_SUBTABS_BY_WORKSPACE,
  getDefaultMobileSubTab,
  isMobileCardVisible,
  normalizeMobileSubTab,
  MobileCardGroup,
} from '../utils/mobileWorkspaceTabs';
import { WorkspaceTab } from '../types';

test('Player tunnel scales from flagship Tier 1 down through Tier 2, Tier 3-4, and grassroots Tier 5+/amateur', () => {
  const t1 = resolvePlayerTunnelTierConfig(1, false);
  const t2 = resolvePlayerTunnelTierConfig(2, false);
  const t3 = resolvePlayerTunnelTierConfig(3, false);
  const t4 = resolvePlayerTunnelTierConfig(4, false);
  const t5 = resolvePlayerTunnelTierConfig(5, false);
  const amateur = resolvePlayerTunnelTierConfig(1, true);

  assert.equal(t1.grade, 'flagship');
  assert.equal(t1.hasLedBlades, true);
  assert.equal(t1.hasGlassCanopy, true);
  assert.equal(t1.hasPressPlinths, true);
  assert.equal(t1.hasIlluminatedBallPlinth, true);
  assert.equal(t1.stanchionPairs, 3);

  assert.equal(t2.grade, 'pro');
  assert.equal(t2.hasCrestMarquee, true);
  assert.equal(t2.hasGlassCanopy, false);
  assert.equal(t2.stanchionPairs, 2);
  assert.ok(t2.mouthWidth < t1.mouthWidth);

  // Tier 3 and below scale down noticeably
  assert.equal(t3.grade, 'regional');
  assert.equal(t4.grade, 'regional');
  assert.equal(t3.hasLedBlades, false);
  assert.equal(t3.hasGlassCanopy, false);
  assert.equal(t3.hasCrestMarquee, false);
  assert.equal(t3.hasPressPlinths, false);
  assert.equal(t3.hasIlluminatedBallPlinth, false);
  assert.equal(t3.stanchionPairs, 0);
  assert.ok(t3.mouthWidth < t2.mouthWidth);
  assert.ok(t3.canopyExtendFactor < t2.canopyExtendFactor);

  // Tier 5+ and amateur grounds drop to humble grassroots doorway
  assert.equal(t5.grade, 'grassroots');
  assert.equal(amateur.grade, 'grassroots');
  assert.ok(t5.mouthWidth < t3.mouthWidth);
  assert.ok(t5.mouthHeight < t3.mouthHeight);
  assert.ok(t5.canopyExtendFactor < t3.canopyExtendFactor);

  // Human & football-goal proportion guards (player = 1.24, goal = 3.55w × 1.56h)
  const playerH = 1.24;
  const goalW = 3.55;
  for (const cfg of [t1, t2, t3, t4, t5, amateur]) {
    assert.ok(cfg.mouthWidth < goalW * 0.72, `${cfg.grade} tunnel width (${cfg.mouthWidth}) should stay narrower than goal (${goalW})`);
    assert.ok(cfg.mouthHeight >= playerH * 0.98 && cfg.mouthHeight <= playerH * 1.38, `${cfg.grade} tunnel height (${cfg.mouthHeight}) out of human ratio vs player (${playerH})`);
  }
});

test('Rising tifo banner uses real club crest loader when Mod is ON and tunnel stays within clearance bounds', () => {
  const atmoSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/engine/stadiumAtmosphereUpgrades.ts'),
    'utf8'
  );
  const builderSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/engine/stadiumWebGLBuilder.ts'),
    'utf8'
  );

  assert.match(atmoSrc, /paintClubCrestOnCanvasSlots/);
  assert.match(atmoSrc, /isModActive/);
  assert.match(atmoSrc, /onCrestUpdated/);
  assert.match(builderSrc, /resolvePlayerTunnelTierConfig/);
  assert.match(builderSrc, /const tunnelClearHalf = 2\.35;/);
  assert.match(builderSrc, /buildStadiumAtmosphereUpgrades3D\(scene,\s*\{[\s\S]*?isModActive,/);
});

test('Mobile workspace sub-tabs expose every card group cleanly across all 5 tabs', () => {
  const tabs: WorkspaceTab[] = ['overview', 'squad', 'commercial', 'infrastructure', 'board'];

  for (const tab of tabs) {
    const options = MOBILE_SUBTABS_BY_WORKSPACE[tab];
    assert.ok(options.length >= 2, `${tab} should have at least 2 mobile sub-tabs`);
    const def = getDefaultMobileSubTab(tab);
    assert.equal(def, options[0].id);
    assert.equal(normalizeMobileSubTab(tab, 'invalid_xyz'), def);
    assert.equal(normalizeMobileSubTab(tab, options[1].id), options[1].id);
  }

  // Every card group in every workspace tab must be visible in at least one sub-tab
  const groupsByTab: Record<WorkspaceTab, MobileCardGroup[]> = {
    overview: ['overview_match', 'overview_tactics', 'overview_history'],
    commercial: ['commercial_treasury', 'commercial_revenue', 'commercial_capital', 'commercial_hq'],
    squad: ['squad_overview', 'squad_transfers', 'squad_youth', 'squad_pitch'],
    infrastructure: ['infra_design', 'infra_expand'],
    board: ['board_mandate', 'board_impact', 'board_office', 'board_room'],
  };

  for (const tab of tabs) {
    const options = MOBILE_SUBTABS_BY_WORKSPACE[tab];
    for (const group of groupsByTab[tab]) {
      const visibleIn = options.filter((opt) => isMobileCardVisible(tab, opt.id, group));
      assert.ok(
        visibleIn.length >= 1,
        `Card group ${group} on tab ${tab} is unreachable on mobile`
      );
    }
  }
});
