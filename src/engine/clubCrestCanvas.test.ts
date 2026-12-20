import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  __resetCrestImageLoaderCachesForTest,
  drawDefaultClubLogoOnCanvas,
  getDefaultClubLogoConfig,
  isCorsSafeCanvasLogoUrl,
  loadSharedCorsCrestImage,
  paintClubCrestOnCanvasSlots,
  resolveFanCrestLogoSources,
  type CrestClubLike,
} from './clubCrestCanvas';

test('isCorsSafeCanvasLogoUrl accepts only CORS-safe canvas sources', () => {
  assert.equal(isCorsSafeCanvasLogoUrl('data:image/png;base64,AAAA'), true);
  assert.equal(isCorsSafeCanvasLogoUrl('blob:https://example.com/1234'), true);
  assert.equal(isCorsSafeCanvasLogoUrl('/assets/club-crests/bayern.svg'), true);
  assert.equal(
    isCorsSafeCanvasLogoUrl(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/FC_Bayern_M%C3%BCnchen_logo_%282017%29.svg/200px-FC_Bayern_M%C3%BCnchen_logo_%282017%29.svg.png'
    ),
    true
  );
  assert.equal(
    isCorsSafeCanvasLogoUrl(
      'https://cdn.jsdelivr.net/gh/example/crests/bvb.png'
    ),
    true
  );

  // Must reject redirect/no-CORS hosts that would spam CORS errors or taint WebGL canvases
  assert.equal(
    isCorsSafeCanvasLogoUrl('https://commons.wikimedia.org/wiki/Special:FilePath/FC_Bayern.svg'),
    false
  );
  assert.equal(
    isCorsSafeCanvasLogoUrl('https://r2.thesportsdb.com/images/media/team/badge/123.png'),
    false
  );
  assert.equal(isCorsSafeCanvasLogoUrl('http://upload.wikimedia.org/insecure.png'), false);
  assert.equal(isCorsSafeCanvasLogoUrl('https://example.com/logo.png'), false);
  assert.equal(isCorsSafeCanvasLogoUrl(''), false);
});

test('resolveFanCrestLogoSources excludes real/mod logos when Mod is OFF', () => {
  const clubs: CrestClubLike[] = [
    {
      id: 1,
      name: 'Munich Red',
      country: 'Germany',
      color: '#dc052d',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/1/1b/FC_Bayern_M%C3%BCnchen_logo_%282017%29.svg',
    },
    {
      id: 2,
      name: 'Dortmund Yellow',
      country: 'Germany',
      color: '#fde100',
      logo: '/assets/club-crests/dortmund.svg',
    },
    {
      id: 101,
      name: 'North London',
      country: 'England',
      color: '#ef0107',
    },
  ];

  for (const club of clubs) {
    assert.deepEqual(
      resolveFanCrestLogoSources(club, false),
      [],
      `Expected no real/mod logo sources when Mod is OFF for ${club.name}`
    );
  }

  // Explicit user-uploaded data URL should still be respected even when Mod is OFF
  const customClub: CrestClubLike = {
    id: 999,
    name: 'Custom FC',
    country: 'England',
    color: '#1d4ed8',
    logo: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  };
  const customSources = resolveFanCrestLogoSources(customClub, false);
  assert.equal(customSources.length, 1);
  assert.ok(customSources[0].startsWith('data:image/png;base64,'));
});

test('resolveFanCrestLogoSources resolves CORS-safe real club logos when Mod is ON', () => {
  const realClubs: CrestClubLike[] = [
    { id: 1, name: 'FC Bayern München', country: 'Germany', color: '#dc052d' },
    { id: 2, name: 'Borussia Dortmund', country: 'Germany', color: '#fde100' },
    { id: 101, name: 'Arsenal', country: 'England', color: '#ef0107' },
    { id: 201, name: 'Real Madrid', country: 'Spain', color: '#ffffff' },
  ];

  for (const club of realClubs) {
    const sources = resolveFanCrestLogoSources(club, true);
    assert.ok(
      sources.length > 0,
      `Expected at least one CORS-safe real crest URL when Mod is ON for ${club.name}`
    );
    for (const url of sources) {
      assert.equal(isCorsSafeCanvasLogoUrl(url), true, `Unsafe canvas URL leaked: ${url}`);
      assert.ok(!/Special:FilePath/i.test(url), `Special:FilePath redirect leaked: ${url}`);
      assert.ok(!/r2\.thesportsdb\.com/i.test(url), `r2.thesportsdb.com URL leaked: ${url}`);
    }
  }
});

test('getDefaultClubLogoConfig matches ClubLogo.tsx lookalikes and stays deterministic', () => {
  const munich = getDefaultClubLogoConfig('Munich Red', '#dc052d');
  assert.equal(munich.shape, 'circle');
  assert.equal(munich.pattern, 'diamond-check');
  assert.equal(munich.pColor, '#dc052d');
  assert.equal(munich.inner, true);

  const dortmund = getDefaultClubLogoConfig('Dortmund Yellow', '#fde100');
  assert.equal(dortmund.shape, 'circle');
  assert.equal(dortmund.pattern, 'solid');
  assert.equal(dortmund.pColor, '#fde100');

  const arsenal = getDefaultClubLogoConfig('North London', '#ef0107');
  assert.equal(arsenal.shape, 'shield');
  assert.equal(arsenal.pattern, 'halves-v');

  // Lower-tier club determinism
  const lowerA = getDefaultClubLogoConfig('SV Meppen 1912', '#1d4ed8');
  const lowerB = getDefaultClubLogoConfig('SV Meppen 1912', '#1d4ed8');
  assert.deepEqual(lowerA, lowerB);
});

test('drawDefaultClubLogoOnCanvas renders default procedural crests cleanly without errors', () => {
  const calls: string[] = [];
  const mockCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'miter',
    lineCap: 'butt',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    beginPath: () => calls.push('beginPath'),
    closePath: () => calls.push('closePath'),
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    arc: () => calls.push('arc'),
    ellipse: () => calls.push('ellipse'),
    clip: () => calls.push('clip'),
    translate: () => {},
    rotate: () => {},
    fill: () => calls.push('fill'),
    stroke: () => calls.push('stroke'),
    fillRect: () => calls.push('fillRect'),
    strokeText: () => calls.push('strokeText'),
    fillText: () => calls.push('fillText'),
    createLinearGradient: () => ({ addColorStop: () => {} }),
  } as unknown as CanvasRenderingContext2D;

  const sampleClubs: CrestClubLike[] = [
    { id: 1, name: 'Munich Red', color: '#dc052d' },
    { id: 2, name: 'Dortmund Yellow', color: '#fde100' },
    { id: 101, name: 'North London', color: '#ef0107' },
    { id: 404, name: 'AC Milan', color: '#fb090b' },
    { id: 505, name: 'Gladbach', color: '#ffffff' },
    { id: 901, name: 'FC Lok Stendal', color: '#b91c1c' },
  ];

  for (const club of sampleClubs) {
    calls.length = 0;
    drawDefaultClubLogoOnCanvas(mockCtx, club, 128, 80, 50);
    assert.ok(calls.includes('clip'), `Expected badge clip for ${club.name}`);
    assert.ok(calls.includes('fillRect'), `Expected badge fillRect for ${club.name}`);
    assert.ok(calls.includes('stroke'), `Expected badge border stroke for ${club.name}`);
  }
});

test('3D stadium builder and StadiumWebGL3D wire real/default crests across home and away fan sections', () => {
  const builderSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/engine/stadiumWebGLBuilder.ts'),
    'utf8'
  );
  const webglSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/StadiumWebGL3D.tsx'),
    'utf8'
  );

  // Builder wires shared crest painter into home & away flags/banners/two-sticks
  assert.ok(builderSrc.includes('paintClubCrestOnCanvasSlots'));
  assert.ok(builderSrc.includes('paintAwayFlagCanvas'));
  assert.ok(builderSrc.includes('paintAwayBannerCanvas'));
  assert.ok(builderSrc.includes('paintAwayTwoStickCanvas'));
  assert.ok(builderSrc.includes('getFanCrestStatus'));

  // StadiumWebGL3D rebuilds flags/banners when toggling Mod ON <-> OFF and triggers repaint on load
  assert.ok(webglSrc.includes("props.isModActive ? 'mod' : 'std'"));
  assert.ok(webglSrc.includes('onFanCrestTextureUpdated'));
  assert.ok(webglSrc.includes('data-fan-crest-mode'));
  assert.ok(webglSrc.includes('data-home-crest-source'));
  assert.ok(webglSrc.includes('data-away-crest-source'));
  assert.ok(webglSrc.includes('lastStructuralSwapCommitRef'));
  assert.ok(webglSrc.includes('const requestRender ='));
});

test('loadSharedCorsCrestImage deduplicates concurrent fetches into a single Image decode', () => {
  __resetCrestImageLoaderCachesForTest();
  const prevImage = globalThis.Image;
  const createdImages: Array<{
    crossOrigin: string;
    decoding: string;
    complete: boolean;
    naturalWidth: number;
    naturalHeight: number;
    src: string;
    onload: (() => void) | null;
    onerror: (() => void) | null;
    triggerLoad: () => void;
  }> = [];

  class MockImage {
    crossOrigin = '';
    decoding = '';
    complete = false;
    naturalWidth = 128;
    naturalHeight = 128;
    src = '';
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor() {
      createdImages.push(this);
    }
    triggerLoad() {
      this.complete = true;
      this.onload?.();
    }
  }

  (globalThis as unknown as { Image: unknown }).Image = MockImage;
  try {
    const url = 'https://upload.wikimedia.org/wikipedia/commons/b/b1/BVB_test_dedup.png';
    const received: Array<HTMLImageElement | null> = [];
    for (let i = 0; i < 5; i++) {
      loadSharedCorsCrestImage(url, (img) => received.push(img));
    }

    assert.equal(
      createdImages.length,
      1,
      '5 concurrent flag/banner crest loads for the same URL must issue exactly 1 Image fetch'
    );
    assert.equal(createdImages[0].crossOrigin, 'anonymous');
    assert.equal(createdImages[0].decoding, 'async');
    assert.equal(received.length, 0, 'Callbacks must wait for Image onload');

    createdImages[0].triggerLoad();
    assert.equal(received.length, 5, 'All 5 subscribers must receive the decoded crest image');
    for (const img of received) {
      assert.strictEqual(img, createdImages[0] as unknown as HTMLImageElement);
    }

    // Subsequent request after load hits memory cache synchronously with 0 new Image allocations
    let cacheHitImg: HTMLImageElement | null = null;
    loadSharedCorsCrestImage(url, (img) => {
      cacheHitImg = img;
    });
    assert.equal(createdImages.length, 1, 'Cached crest must not construct a second Image');
    assert.strictEqual(cacheHitImg, createdImages[0] as unknown as HTMLImageElement);
  } finally {
    (globalThis as unknown as { Image: unknown }).Image = prevImage;
    __resetCrestImageLoaderCachesForTest();
  }
});

test('paintClubCrestOnCanvasSlots avoids offscreen snapshot canvases on cache hit and releases cropped patches after load', () => {
  __resetCrestImageLoaderCachesForTest();
  const prevImage = globalThis.Image;
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;

  const createdImages: Array<{
    crossOrigin: string;
    decoding: string;
    complete: boolean;
    naturalWidth: number;
    naturalHeight: number;
    src: string;
    onload: (() => void) | null;
    onerror: (() => void) | null;
    triggerLoad: () => void;
  }> = [];

  class MockImage {
    crossOrigin = '';
    decoding = '';
    complete = false;
    naturalWidth = 128;
    naturalHeight = 128;
    src = '';
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor() {
      createdImages.push(this);
    }
    triggerLoad() {
      this.complete = true;
      this.onload?.();
    }
  }

  const createdCanvases: Array<{ width: number; height: number }> = [];
  const makeMockCtx = (ownerCanvas: { width: number; height: number }) =>
    ({
      canvas: ownerCanvas,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineJoin: 'miter',
      lineCap: 'butt',
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      imageSmoothingEnabled: true,
      imageSmoothingQuality: 'high',
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      quadraticCurveTo: () => {},
      arc: () => {},
      ellipse: () => {},
      clip: () => {},
      translate: () => {},
      rotate: () => {},
      fill: () => {},
      stroke: () => {},
      fillRect: () => {},
      strokeText: () => {},
      fillText: () => {},
      drawImage: () => {},
      createLinearGradient: () => ({ addColorStop: () => {} }),
    }) as unknown as CanvasRenderingContext2D;

  const mockDocument = {
    createElement: (tag: string) => {
      assert.equal(tag, 'canvas');
      const c = {
        width: 0,
        height: 0,
        getContext: () => makeMockCtx(c),
      };
      createdCanvases.push(c);
      return c;
    },
  };

  (globalThis as unknown as { Image: unknown }).Image = MockImage;
  (globalThis as unknown as { document: unknown }).document = mockDocument;
  (globalThis as unknown as { window: unknown }).window = {};

  try {
    const club: CrestClubLike = {
      id: 2,
      name: 'Borussia Dortmund',
      country: 'Germany',
      color: '#fde100',
    };
    const hostCanvas = { width: 512, height: 256 };
    const hostCtx = makeMockCtx(hostCanvas);

    let updatedMode = '';
    const initialMode = paintClubCrestOnCanvasSlots({
      ctx: hostCtx,
      club,
      isModActive: true,
      slots: [{ cx: 256, cy: 128, radius: 44 }],
      isDisposed: () => false,
      onUpdated: (mode) => {
        updatedMode = mode;
      },
    });

    assert.equal(initialMode, 'default', 'Cold cache starts with instant default crest');
    assert.equal(createdCanvases.length, 1, 'Cold cache snapshots only the compact slot patch');
    assert.ok(
      createdCanvases[0].width < 200 && createdCanvases[0].height < 200,
      `Patch canvas (${createdCanvases[0].width}x${createdCanvases[0].height}) must be cropped around the slot rather than cloning 512x256`
    );

    createdImages[0].triggerLoad();
    assert.equal(updatedMode, 'real');
    assert.equal(createdCanvases[0].width, 0, 'Patch canvas width must be released to 0 after real crest paints');
    assert.equal(createdCanvases[0].height, 0, 'Patch canvas height must be released to 0 after real crest paints');

    // Second call hits the decoded cache directly — zero snapshot canvases created!
    const canvasesBeforeHit = createdCanvases.length;
    const hitMode = paintClubCrestOnCanvasSlots({
      ctx: hostCtx,
      club,
      isModActive: true,
      slots: [{ cx: 256, cy: 128, radius: 44 }],
      isDisposed: () => false,
      onUpdated: () => {},
    });
    assert.equal(hitMode, 'real', 'Warm cache paints real crest synchronously');
    assert.equal(
      createdCanvases.length,
      canvasesBeforeHit,
      'Warm cache hit must allocate 0 offscreen snapshot canvases'
    );
  } finally {
    (globalThis as unknown as { Image: unknown }).Image = prevImage;
    (globalThis as unknown as { document: unknown }).document = prevDoc;
    (globalThis as unknown as { window: unknown }).window = prevWin;
    __resetCrestImageLoaderCachesForTest();
  }
});

