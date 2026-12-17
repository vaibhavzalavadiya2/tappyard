// Deep full-site multi-tablet E2E audit across all 7 tablet sizes, core routes, and all 14 games.
// Run against a local production server (starts next start on 127.0.0.1:3139 if no URL is passed).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';

const serverUrl = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
const origin = new URL(serverUrl || 'http://127.0.0.1:3139');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

const chrome = [
  process.env.CHROME_BIN,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));
assert.ok(chrome, 'Set CHROME_BIN to an installed Chromium executable.');

const TABLETS = [
  { name: 'Compact Portrait (600x960)', width: 600, height: 960 },
  { name: 'iPad Mini Portrait (768x1024)', width: 768, height: 1024 },
  { name: 'iPad Air Portrait (820x1180)', width: 820, height: 1180 },
  { name: 'iPad Pro 12.9 Portrait (1024x1366)', width: 1024, height: 1366 },
  { name: 'iPad Mini Landscape (1024x768)', width: 1024, height: 768 },
  { name: 'iPad Air Landscape (1180x820)', width: 1180, height: 820 },
  { name: 'iPad Pro 12.9 Landscape (1366x1024)', width: 1366, height: 1024 },
];

const SITE_ROUTES = [
  '/',
  '/category/arcade',
  '/category/puzzle',
  '/category/relaxing',
  '/category/casual',
  '/games-like/2048',
  '/games-like/slope',
  '/guides/2048-strategy',
  '/guides/patang-kite-fighting-tips',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
];

const ALL_GAMES = [
  'jelly-bounce',
  'belt-sort',
  '2048-puzzle',
  'color-zen',
  'quick-tap',
  'cupcake-2048',
  'neon-ricochet',
  'void-feast',
  'bendroom',
  'jam-out',
  'tension',
  'patang',
  'gyroglide',
  'project-mender',
  'slip-shatter',
  'clutch-master',
  'pop-cascade',
];

const PLAYABLE_TABLET_SIZES = [
  { name: 'Compact Portrait (600x960)', width: 600, height: 960 },
  { name: 'iPad Portrait (768x1024)', width: 768, height: 1024 },
  { name: 'iPad Landscape (1024x768)', width: 1024, height: 768 },
  { name: 'iPad Pro Landscape (1366x1024)', width: 1366, height: 1024 },
];

const server = serverUrl
  ? null
  : spawn(
      process.execPath,
      ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', origin.port],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] },
    );

if (server) {
  await new Promise((ready, fail) => {
    server.stdout.on('data', (chunk) => {
      if (String(chunk).includes('Ready')) ready();
    });
    server.once('exit', (code) => fail(Error('Local test server exited: ' + code)));
  });
}

const profile = mkdtempSync(path.join(tmpdir(), 'tappyard-tablet-'));
const browser = spawn(
  chrome,
  [
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-component-update',
    '--enable-unsafe-swiftshader',
    '--remote-debugging-pipe',
    '--user-data-dir=' + profile,
    'about:blank',
  ],
  { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] },
);

const closed = once(browser, 'close');
let id = 0;
let session;
let buffer = '';
let log = '';
let currentNavRoute = '';
let onLoadEvent = null;
const pending = new Map();
const errors = [];

browser.stdio[4].setEncoding('utf8');
browser.stdio[4].on('data', (chunk) => {
  buffer += chunk;
  let end;
  while ((end = buffer.indexOf('\0')) >= 0) {
    const m = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    if (m.method === 'Page.loadEventFired' && onLoadEvent) {
      const fn = onLoadEvent;
      onLoadEvent = null;
      fn();
    }
    if (m.method === 'Runtime.exceptionThrown') {
      errors.push(
        `RuntimeException (${currentNavRoute}): ${m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text}`,
      );
    }
    if (m.method === 'Network.responseReceived') {
      const resp = m.params.response;
      if (resp && resp.status >= 400 && !resp.url?.includes('favicon.ico')) {
        errors.push(`HTTP ${resp.status} on ${currentNavRoute}: ${resp.url}`);
      }
    }
    if (m.method === 'Log.entryAdded' && m.params.entry?.level === 'error') {
      const text = m.params.entry.text || '';
      if (!text.includes('favicon.ico') && !text.includes('status of 400')) {
        errors.push(`ConsoleError (${currentNavRoute}): ${text}`);
      }
    }
    const cb = pending.get(m.id);
    if (cb) {
      cb(m);
      pending.delete(m.id);
    }
  }
});

browser.stderr.on('data', (chunk) => {
  log = (log + chunk).slice(-4096);
});

browser.on('exit', () => {
  for (const cb of pending.values()) cb({ error: { message: 'Browser closed. ' + log } });
  pending.clear();
});

function send(method, params = {}, attach = true) {
  const msg = { id: ++id, method, params, ...(attach && session ? { sessionId: session } : {}) };
  return new Promise((ok, fail) => {
    const timer = setTimeout(() => {
      pending.delete(msg.id);
      fail(Error('Timed out: ' + method + ' ' + log));
    }, 30000);
    pending.set(msg.id, (r) => {
      clearTimeout(timer);
      if (r.error) fail(Error(r.error.message));
      else ok(r.result);
    });
    browser.stdio[3].write(JSON.stringify(msg) + '\0');
  });
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) {
    throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  }
  return r.result.value;
}

async function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function until(expression, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await evaluate(`Boolean(${expression})`)) return true;
    await wait(120);
  }
  return false;
}

async function setTabletViewport(vp) {
  await send('Emulation.setDeviceMetricsOverride', {
    width: vp.width,
    height: vp.height,
    deviceScaleFactor: 2,
    mobile: true,
    screenWidth: vp.width,
    screenHeight: vp.height,
  });
  await send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: 5,
  });
  await wait(80);
}

async function navigate(route) {
  currentNavRoute = route;
  const loaded = new Promise((r) => {
    onLoadEvent = r;
    setTimeout(r, 12000);
  });
  await send('Page.navigate', { url: origin.origin + route });
  await loaded;
  onLoadEvent = null;
  await wait(260);
}

async function tapAt(x, y) {
  await send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id: 1 }],
  });
  await wait(50);
  await send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', buttons: 1, clickCount: 1, x, y });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, x, y });
}

async function swipeTouch(x1, y1, x2, y2, steps = 8) {
  await send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: x1, y: y1, id: 1 }],
  });
  for (let i = 1; i <= steps; i++) {
    const x = x1 + ((x2 - x1) * i) / steps;
    const y = y1 + ((y2 - y1) * i) / steps;
    await send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y, id: 1 }],
    });
    await wait(20);
  }
  await send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
}

async function sendKey(code, keyStr) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyStr || code });
  await wait(45);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyStr || code });
}

async function inspectSiteRoute(route, vp) {
  return evaluate(`(() => {
    const doc = document.documentElement;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const overflowX = doc.scrollWidth - vw;
    const h1s = [...document.querySelectorAll('h1')];
    const header = document.querySelector('header');
    const hRect = header ? header.getBoundingClientRect() : null;
    const navButtons = header ? [...header.querySelectorAll('a, button, input')] : [];
    const clippedNav = [];
    for (const el of navButtons) {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > vw + 2 || r.left < -2) {
        clippedNav.push({ text: (el.innerText || el.getAttribute('aria-label') || el.tagName).slice(0, 30), left: Math.round(r.left), right: Math.round(r.right) });
      }
    }
    const bottomNav = document.querySelector('nav[aria-label="Mobile quick navigation"]');
    const bVisible = bottomNav && getComputedStyle(bottomNav).display !== 'none';
    const expectedBottom = ${JSON.stringify(route)} === '/' ? vw < 1024 : vw < 768;
    const imgs = [...document.querySelectorAll('img')];
    const brokenImgs = imgs.filter(img => img.complete && img.naturalWidth === 0).map(i => i.src);
    return {
      route: ${JSON.stringify(route)},
      vp: ${JSON.stringify(vp.name)},
      overflowX,
      h1Count: h1s.length,
      headerRight: hRect ? Math.round(hRect.right) : 0,
      headerHeight: hRect ? Math.round(hRect.height) : 0,
      clippedNav,
      bottomNavMismatch: Boolean(bottomNav && bVisible !== expectedBottom),
      bVisible: Boolean(bVisible),
      brokenImgs,
    };
  })()`);
}

async function inspectGameViewport(gameId, vp, stageLabel = 'initial') {
  return evaluate(`(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const doc = document.documentElement;
    const overflowX = doc.scrollWidth - vw;
    const main = document.querySelector('#game-stage, main.mender, main');
    if (!main) {
      return { gameId: ${JSON.stringify(gameId)}, vp: ${JSON.stringify(vp.name)}, stage: ${JSON.stringify(stageLabel)}, missingMain: true, overflowX };
    }
    const mRect = main.getBoundingClientRect();
    const mStyle = getComputedStyle(main);
    const overflowHiddenClipY =
      (mStyle.overflowY === 'hidden' || mStyle.overflow === 'hidden') &&
      main.scrollHeight > main.clientHeight + 6
        ? main.scrollHeight - main.clientHeight
        : 0;
    const overflowHiddenClipX =
      (mStyle.overflowX === 'hidden' || mStyle.overflow === 'hidden') &&
      main.scrollWidth > main.clientWidth + 6
        ? main.scrollWidth - main.clientWidth
        : 0;

    // Inspect all visible interactive controls inside main
    const clippedControls = [];
    const obscuredControls = [];
    const tinyControls = [];
    const topOverlay = [...main.querySelectorAll('div, section')].find(el => {
      const s = getComputedStyle(el);
      const z = parseInt(s.zIndex || '0', 10);
      return (s.position === 'absolute' || s.position === 'fixed') && z >= 20 && el.getBoundingClientRect().width > main.clientWidth * 0.65 && el.getBoundingClientRect().height > main.clientHeight * 0.65;
    });
    const buttons = [...main.querySelectorAll('button, a')];
    for (const el of buttons) {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) < 0.05) continue;
      if (el.hidden || el.disabled) continue;
      if (topOverlay && !topOverlay.contains(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const label = (el.getAttribute('aria-label') || el.innerText || el.dataset.action || el.tagName).replace(/\\s+/g, ' ').trim().slice(0, 42);
      const insideFixedMain = mRect.height <= vh + 2;
      if (r.right > vw + 2 || r.left < -2 || (insideFixedMain && (r.bottom > vh + 2 || r.top < -2))) {
        clippedControls.push({ label, l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), vw, vh });
      }
      if ((r.width < 26 || r.height < 26) && !label.includes('How to play')) {
        tinyControls.push({ label, w: Math.round(r.width), h: Math.round(r.height) });
      }
      // Check center occlusion if within visible viewport
      const cx = Math.min(vw - 1, Math.max(1, r.left + r.width / 2));
      const cy = Math.min(vh - 1, Math.max(1, r.top + r.height / 2));
      if (r.top >= 0 && r.bottom <= vh && r.left >= 0 && r.right <= vw) {
        const hit = document.elementFromPoint(cx, cy);
        if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) {
          const hs = getComputedStyle(hit);
          if (hs.pointerEvents !== 'none') {
            obscuredControls.push({
              label,
              hitTag: hit.tagName,
              hitClass: String(hit.className || '').slice(0, 40),
            });
          }
        }
      }
    }

    // Check internal scrollable/overflowed panels clipping buttons horizontally or off-bottom
    const clippedTextOrPanels = [];
    const overlays = [...main.querySelectorAll('section, div')];
    for (const el of overlays) {
      const s = getComputedStyle(el);
      if (s.position !== 'absolute' && s.position !== 'fixed') continue;
      if (s.display === 'none' || s.visibility === 'hidden' || s.pointerEvents === 'none') continue;
      if (el.getAttribute('aria-hidden') === 'true') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 80 || r.height < 80) continue;
      if ((s.overflowY === 'hidden' || s.overflow === 'hidden') && el.scrollHeight > el.clientHeight + 8) {
        clippedTextOrPanels.push({
          cls: String(el.className || '').slice(0, 45),
          clipY: el.scrollHeight - el.clientHeight,
        });
      }
    }

    const canvases = [...main.querySelectorAll('canvas')].map(c => {
      const r = c.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) };
    }).filter(c => c.w > 0 && c.h > 0);

    return {
      gameId: ${JSON.stringify(gameId)},
      vp: ${JSON.stringify(vp.name)},
      stage: ${JSON.stringify(stageLabel)},
      overflowX,
      mainRect: { w: Math.round(mRect.width), h: Math.round(mRect.height), top: Math.round(mRect.top), bottom: Math.round(mRect.bottom) },
      overflowHiddenClipY,
      overflowHiddenClipX,
      clippedControls,
      tinyControls,
      obscuredControls,
      clippedTextOrPanels,
      canvases,
      buttonCount: buttons.filter(b => getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().width > 0).length,
      isLoadingPlaceholder: Boolean(main.innerText.includes('Loading Game...')),
    };
  })()`);
}

async function clickButtonByText(patterns) {
  return evaluate(`(() => {
    const main = document.querySelector('#game-stage, main.mender, main');
    if (!main) return null;
    const btns = [...main.querySelectorAll('button')].filter(b => {
      const s = getComputedStyle(b);
      if (s.display === 'none' || s.visibility === 'hidden' || b.disabled) return false;
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    for (const pat of ${JSON.stringify(patterns)}) {
      const re = new RegExp(pat, 'i');
      const found = btns.find(b => re.test(b.innerText || b.getAttribute('aria-label') || ''));
      if (found) {
        const r = found.getBoundingClientRect();
        return {
          text: (found.innerText || found.getAttribute('aria-label') || '').trim().slice(0, 40),
          x: Math.round(r.left + r.width / 2),
          y: Math.round(r.top + r.height / 2),
        };
      }
    }
    return null;
  })()`);
}

async function exerciseGame(gameId, vp) {
  const route = `/games/${gameId}`;
  await navigate(route);

  // Wait for game stage to hydrate cleanly
  await until(
    "!document.body.innerText.includes('Loading Game...') && (document.querySelector('#game-stage canvas, #game-stage button, main.mender canvas, main.mender button, main canvas, main button') !== null)",
    14000,
  );
  await wait(350);

  const initialReport = await inspectGameViewport(gameId, vp, 'initial');

  // Interactive play check on key tablet sizes
  let playReport = null;
  let playActionOk = true;
  let playActionNote = '';

  try {
    if (gameId === 'jelly-bounce') {
      const btn = await clickButtonByText(['tap to play', 'play', 'start', 'retry']);
      if (btn) await tapAt(btn.x, btn.y);
      await wait(450);
      await sendKey('ArrowRight', 'ArrowRight');
      await sendKey('Space', 'Space');
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === 'belt-sort') {
      const btn = await clickButtonByText(['play endless', 'play now', 'play', 'endless']);
      assert.ok(btn, 'BeltSort should expose Play button on ' + vp.name);
      await tapAt(btn.x, btn.y);
      await until("document.querySelector('[aria-label=\"Pause game\"]') !== null", 6000);
      await wait(300);
      await sendKey('ArrowLeft', 'ArrowLeft');
      await sendKey('ArrowRight', 'ArrowRight');
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === '2048-puzzle' || gameId === 'cupcake-2048') {
      const rect = await evaluate(`(() => {
        const m = document.querySelector('#game-stage, main');
        const c = m.querySelector('.aspect-square');
        const r = (c || m).getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
      })()`);
      assert.ok(rect.w >= 200 && rect.h >= 200, `${gameId} board too small (${rect.w}x${rect.h}) on ${vp.name}`);
      await swipeTouch(rect.x + 80, rect.y, rect.x - 80, rect.y);
      await wait(120);
      await sendKey('ArrowDown', 'ArrowDown');
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === 'color-zen') {
      const boardRect = await evaluate(`(() => {
        const g = document.querySelector('#game-stage, main');
        const r = g.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height * 0.42, w: r.width, h: r.height };
      })()`);
      await swipeTouch(boardRect.x, boardRect.y + 120, boardRect.x, boardRect.y);
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === 'quick-tap') {
      const c = await evaluate(`(() => {
        const el = document.querySelector('#game-stage canvas, main canvas');
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      await tapAt(c.x, c.y);
      await wait(200);
      await sendKey('Space', 'Space');
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === 'neon-ricochet') {
      const btn = await clickButtonByText(['play', 'campaign', 'start']);
      if (btn) await tapAt(btn.x, btn.y);
      await wait(350);
      const c = await evaluate(`(() => {
        const el = document.querySelector('#game-stage canvas, main canvas');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height * 0.72, w: r.width, h: r.height };
      })()`);
      if (c && c.w > 100) {
        await swipeTouch(c.x, c.y, c.x - 40, c.y - 110);
      }
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === 'void-feast') {
      const btn = await clickButtonByText(['play', 'start']);
      assert.ok(btn, 'VoidFeast Play button missing on ' + vp.name);
      await tapAt(btn.x, btn.y);
      await wait(350);
      const c = await evaluate(`(() => {
        const el = document.querySelector('#game-stage canvas, main canvas');
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      await swipeTouch(c.x, c.y, c.x + 60, c.y - 40);
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === 'bendroom') {
      const btn = await clickButtonByText(['play level', 'play', 'start']);
      assert.ok(btn, 'Bendroom Play button missing on ' + vp.name);
      await tapAt(btn.x, btn.y);
      await until("document.querySelector('#game-stage canvas, section canvas') !== null", 6000);
      await wait(300);
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === 'jam-out') {
      const btn = await clickButtonByText(['quick play', 'daily puzzle', 'play']);
      assert.ok(btn, 'JamOut Start button missing on ' + vp.name);
      await tapAt(btn.x, btn.y);
      await until("document.querySelector('#game-stage canvas') !== null", 6000);
      await wait(220);
      const c = await evaluate(`(() => {
        const el = document.querySelector('#game-stage canvas');
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      await tapAt(c.x, c.y);
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === 'tension') {
      const btn = await clickButtonByText(['play 60s', 'play', 'start']);
      assert.ok(btn, 'TENSION Play button missing on ' + vp.name);
      await tapAt(btn.x, btn.y);
      await wait(350);
      const c = await evaluate(`(() => {
        const el = document.querySelector('#game-stage canvas');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height * 0.65 };
      })()`);
      if (c) await swipeTouch(c.x, c.y, c.x - 30, c.y + 60);
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === 'patang') {
      const btn = await clickButtonByText(['fly kite', 'start duel', 'play', 'start']);
      assert.ok(btn, 'Patang Fly/Play button missing on ' + vp.name);
      await tapAt(btn.x, btn.y);
      await wait(280);
      // Intro card leads to Start Duel! button
      const duelBtn = await clickButtonByText(['start duel']);
      if (duelBtn) await tapAt(duelBtn.x, duelBtn.y);
      await wait(300);
      playReport = await inspectGameViewport(gameId, vp, 'playing');
      const kheench = await clickButtonByText(['kheench', 'pull']);
      assert.ok(kheench, 'Patang KHEENCH control must be visible on tablet ' + vp.name);
    } else if (gameId === 'gyroglide') {
      const btn = await clickButtonByText(['play', 'launch', 'campaign', 'start']);
      assert.ok(btn, 'Gyroglide Start button missing on ' + vp.name);
      await tapAt(btn.x, btn.y);
      await until("document.querySelector('#game-stage canvas') !== null", 6000);
      await wait(300);
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === 'project-mender') {
      const pillCount = await evaluate("document.querySelectorAll('.mdr-chapter-pill').length");
      assert.equal(pillCount, 7, 'Project Mender should show 7 mode pills (Ch 1-6 + Open World) on ' + vp.name);
      const enterBtn = await evaluate(`(() => {
        const b = document.querySelector('.mdr-intro .mdr-primary');
        if (!b || b.disabled) return null;
        const r = b.getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      })()`);
      assert.ok(enterBtn, 'Project Mender primary CTA should be enabled on ' + vp.name);
      await tapAt(enterBtn.x, enterBtn.y);
      await until("document.querySelector('main.mender')?.dataset.mode === 'playing'", 6000);
      await wait(250);
      // Confirm touch tablet controls (.mdr-touch stick + jump/thread) appear cleanly when pointer:coarse!
      const touchVisible = await evaluate(`(() => {
        const t = document.querySelector('.mdr-touch');
        const stick = document.querySelector('.mdr-stick');
        if (!t || !stick) return false;
        const ts = getComputedStyle(t);
        const sr = stick.getBoundingClientRect();
        return ts.display !== 'none' && sr.width >= 60 && sr.bottom <= window.innerHeight + 2;
      })()`);
      assert.ok(touchVisible, 'Project Mender touch controls (.mdr-touch) must be visible and fit viewport on tablet ' + vp.name);
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === 'slip-shatter') {
      const playBtn = await clickButtonByText(['play now', 'play']);
      assert.ok(playBtn, 'Slip Shatter Play Now button missing on ' + vp.name);
      await tapAt(playBtn.x, playBtn.y);
      await until("document.querySelector('#game-stage')?.dataset.mode === 'playing'", 6000);
      await wait(240);
      const pauseOk = await evaluate(`(() => {
        const p = document.querySelector('.ss-pause-btn');
        if (!p) return false;
        const r = p.getBoundingClientRect();
        return r.width >= 36 && r.height >= 36;
      })()`);
      assert.ok(pauseOk, 'Slip Shatter Pause button must be >= 36x36px on tablet ' + vp.name);
      const c = await evaluate(`(() => {
        const el = document.querySelector('#game-stage canvas');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height * 0.72 };
      })()`);
      if (c) await swipeTouch(c.x, c.y, c.x + 28, c.y - 52);
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    } else if (gameId === 'clutch-master') {
      const startBtn = await clickButtonByText(['start driving']);
      assert.ok(startBtn, 'Clutch Master START DRIVING button missing on ' + vp.name);
      await tapAt(startBtn.x, startBtn.y);
      await until("document.querySelector('[aria-label=\"Digital instrument cluster\"]') !== null", 6000);
      await wait(260);
      const controlsOk = await evaluate(`(() => {
        const cl = document.querySelector('[aria-label="Clutch pedal"]');
        const gas = document.querySelector('[aria-label="Gas throttle pedal"]');
        const sh = document.querySelector('[aria-label="H-pattern manual gear shifter"]');
        if (!cl || !gas || !sh) return false;
        const cr = cl.getBoundingClientRect();
        const gr = gas.getBoundingClientRect();
        return cr.width >= 48 && gr.width >= 48 && gr.bottom <= window.innerHeight + 2;
      })()`);
      assert.ok(controlsOk, 'Clutch Master pedals & shifter must fit cleanly on tablet ' + vp.name);
      playReport = await inspectGameViewport(gameId, vp, 'playing');
    }
  } catch (err) {
    playActionOk = false;
    playActionNote = err instanceof Error ? err.message : String(err);
  }

  return { initialReport, playReport, playActionOk, playActionNote };
}

const findings = [];
function collectReportIssues(rep) {
  if (!rep) return;
  if (rep.missingMain) {
    findings.push(`[${rep.gameId} @ ${rep.vp} (${rep.stage})] Missing <main> container`);
    return;
  }
  if (rep.isLoadingPlaceholder) {
    findings.push(`[${rep.gameId} @ ${rep.vp} (${rep.stage})] Stuck on loading placeholder`);
  }
  if (rep.overflowX > 1) {
    findings.push(`[${rep.gameId} @ ${rep.vp} (${rep.stage})] Horizontal overflow: +${rep.overflowX}px`);
  }
  if (rep.overflowHiddenClipY > 6) {
    findings.push(`[${rep.gameId} @ ${rep.vp} (${rep.stage})] Vertical content clipped by overflow-hidden (+${rep.overflowHiddenClipY}px)`);
  }
  if (rep.overflowHiddenClipX > 6) {
    findings.push(`[${rep.gameId} @ ${rep.vp} (${rep.stage})] Horizontal content clipped by overflow-hidden (+${rep.overflowHiddenClipX}px)`);
  }
  if (rep.clippedControls?.length) {
    findings.push(
      `[${rep.gameId} @ ${rep.vp} (${rep.stage})] Clipped controls: ${JSON.stringify(rep.clippedControls)}`,
    );
  }
  if (rep.obscuredControls?.length) {
    findings.push(
      `[${rep.gameId} @ ${rep.vp} (${rep.stage})] Obscured/blocked controls: ${JSON.stringify(rep.obscuredControls)}`,
    );
  }
  if (rep.tinyControls?.length) {
    findings.push(
      `[${rep.gameId} @ ${rep.vp} (${rep.stage})] Tiny tap targets (<26px): ${JSON.stringify(rep.tinyControls)}`,
    );
  }
  if (rep.clippedTextOrPanels?.length) {
    findings.push(
      `[${rep.gameId} @ ${rep.vp} (${rep.stage})] Overlay panel clipped: ${JSON.stringify(rep.clippedTextOrPanels)}`,
    );
  }
}

try {
  const { targetInfos } = await send('Target.getTargets', {}, false);
  const pageTarget = targetInfos.find((t) => t.type === 'page');
  const attached = await send('Target.attachToTarget', { targetId: pageTarget.targetId, flatten: true }, false);
  session = attached.sessionId;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Network.enable');

  // 1. Audit site routes across all 7 tablet sizes
  console.log('--- PHASE 1: Auditing site routes across 7 tablet viewports ---');
  for (const vp of TABLETS) {
    await setTabletViewport(vp);
    for (const route of SITE_ROUTES) {
      await navigate(route);
      const r = await inspectSiteRoute(route, vp);
      if (r.overflowX > 1) findings.push(`[SITE ${route} @ ${vp.name}] Horizontal overflow: +${r.overflowX}px`);
      if (r.h1Count !== 1) findings.push(`[SITE ${route} @ ${vp.name}] Expected 1 H1, got ${r.h1Count}`);
      if (r.clippedNav.length) findings.push(`[SITE ${route} @ ${vp.name}] Clipped header items: ${JSON.stringify(r.clippedNav)}`);
      if (r.bottomNavMismatch) findings.push(`[SITE ${route} @ ${vp.name}] MobileBottomNav visibility mismatch at width=${vp.width} (visible=${r.bVisible})`);
      if (r.brokenImgs.length) findings.push(`[SITE ${route} @ ${vp.name}] Broken images: ${JSON.stringify(r.brokenImgs)}`);
    }
    console.log(`Site routes OK check complete at ${vp.name}`);
  }

  // Test Homepage category filtering & search on Portrait (768x1024) and Landscape (1024x768)
  for (const vp of [TABLETS[1], TABLETS[4]]) {
    await setTabletViewport(vp);
    await navigate('/');
    const searchOk = await evaluate(`(() => {
      const inp = document.getElementById('tappyard-desktop-search');
      return Boolean(inp && inp.getBoundingClientRect().width >= 100);
    })()`);
    if (!searchOk) findings.push(`[SITE / @ ${vp.name}] Desktop search input not accessible at width ${vp.width}`);
    const cardsCount = await evaluate("document.querySelectorAll('a[href^=\"/games/\"]').length");
    if (cardsCount < 14) findings.push(`[SITE / @ ${vp.name}] Expected >= 14 game links on homepage, found ${cardsCount}`);
  }

  // 2. Audit ALL 14 games across ALL 7 tablet sizes (layout/clipping/overlap) + deep interactive play on core tablet sizes
  console.log(`--- PHASE 2: Deep audit across all ${ALL_GAMES.length} games x 7 tablet viewports ---`);
  for (const gameId of ALL_GAMES) {
    for (const vp of TABLETS) {
      await setTabletViewport(vp);
      const runPlayCheck = PLAYABLE_TABLET_SIZES.some((p) => p.width === vp.width && p.height === vp.height);
      if (runPlayCheck) {
        const res = await exerciseGame(gameId, vp);
        collectReportIssues(res.initialReport);
        collectReportIssues(res.playReport);
        if (!res.playActionOk) {
          findings.push(`[${gameId} @ ${vp.name} (play-check)] ${res.playActionNote}`);
        }
      } else {
        await navigate(`/games/${gameId}`);
        await until(
          "!document.body.innerText.includes('Loading Game...') && (document.querySelector('#game-stage canvas, #game-stage button, main.mender canvas, main.mender button, main canvas, main button') !== null)",
          14000,
        );
        await wait(220);
        const rep = await inspectGameViewport(gameId, vp, 'initial');
        collectReportIssues(rep);
      }
    }
    console.log(`Audited game: /games/${gameId} across all 7 tablet viewports.`);
  }

  if (errors.length) {
    findings.push(...errors);
  }

  console.log('\n=== FULL-SITE TABLET AUDIT REPORT ===');
  if (findings.length === 0) {
    console.log(`ALL ${SITE_ROUTES.length} SITE ROUTES x 7 TABLETS AND ALL ${ALL_GAMES.length} GAMES x 7 TABLETS PASSED WITH ZERO ISSUES!`);
  } else {
    console.log(`FOUND ${findings.length} ISSUE(S):`);
    for (const f of findings) {
      console.log(' - ' + f);
    }
    process.exitCode = 1;
  }
} finally {
  browser.kill();
  await closed.catch(() => {});
  rmSync(profile, { recursive: true, force: true });
  server?.kill();
}
