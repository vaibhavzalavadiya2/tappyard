// Run against a local production server. CHROME_BIN can select a Chromium executable.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';

const serverUrl = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
const captureArg = process.argv.find((arg) => arg.startsWith('--capture='));
const captureDir = captureArg ? captureArg.slice('--capture='.length) : null;
if (captureDir) mkdirSync(captureDir, { recursive: true });

const origin = new URL(serverUrl || 'http://127.0.0.1:3138');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

const chrome = [
  process.env.CHROME_BIN,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));
assert.ok(chrome, 'Set CHROME_BIN to an installed Chromium executable.');

const server = serverUrl
  ? null
  : spawn(
      process.execPath,
      ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', origin.port],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] }
    );

if (server) {
  await new Promise((ready, fail) => {
    server.stdout.on('data', (chunk) => {
      if (String(chunk).includes('Ready')) ready();
    });
    server.once('exit', (code) => fail(Error('Local test server exited: ' + code)));
  });
}

const profile = mkdtempSync(path.join(tmpdir(), 'popcascade-browser-'));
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
  { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] }
);

const closed = once(browser, 'close');
let id = 0;
let session;
let buffer = '';
const pending = new Map();
const errors = [];
let onLoadEvent = null;

browser.once('exit', (code) => {
  for (const [, cb] of pending) {
    cb({ error: { message: `Chrome exited prematurely (code ${code})` } });
  }
  pending.clear();
});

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
        m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text
      );
    }
    if (m.method === 'Log.entryAdded' && m.params.entry?.level === 'error') {
      errors.push(`Console error: ${m.params.entry.text}`);
    }
    const cb = pending.get(m.id);
    if (cb) {
      cb(m);
      pending.delete(m.id);
    }
  }
});

function cdp(method, params = {}, sid = session) {
  const callId = ++id;
  const payload = { id: callId, method, params };
  if (sid) payload.sessionId = sid;
  return new Promise((resolve, reject) => {
    pending.set(callId, (msg) => {
      if (msg.error) reject(new Error(method + ': ' + JSON.stringify(msg.error)));
      else resolve(msg.result);
    });
    browser.stdio[3].write(JSON.stringify(payload) + '\0');
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(expression) {
  const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) {
    throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  }
  return r.result.value;
}

async function navigate(url) {
  const loaded = new Promise((r) => { onLoadEvent = r; });
  await cdp('Page.navigate', { url });
  await loaded;
}

async function waitForSelector(selector, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await evalJs(`Boolean(document.querySelector(${JSON.stringify(selector)}))`)) return true;
    await wait(80);
  }
  return false;
}

async function saveShot(name) {
  if (!captureDir) return;
  const shot = await cdp('Page.captureScreenshot', { format: 'png' });
  writeFileSync(path.join(captureDir, name), Buffer.from(shot.data, 'base64'));
}

try {
  const { targetInfos } = await cdp('Target.getTargets', {}, null);
  const pageTarget = targetInfos.find((t) => t.type === 'page') || targetInfos[0];
  ({ sessionId: session } = await cdp(
    'Target.attachToTarget',
    { targetId: pageTarget.targetId, flatten: true },
    null
  ));

  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Log.enable');

  // 1. Check homepage & related game links
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate(`${origin.origin}/`);
  assert.ok(await waitForSelector('a[href="/games/pop-cascade"]'), 'Homepage should link to /games/pop-cascade');
  await wait(350);
  const homeCheck = await evalJs(`(() => {
    const featHrefs = [...new Set([...document.querySelectorAll('#featured-showcase a[href^="/games/"]')].map(a => a.getAttribute('href')))];
    return { featHrefs: featHrefs.slice(0, 3) };
  })()`);
  assert.deepEqual(homeCheck.featHrefs, ['/games/clutch-master', '/games/slip-shatter', '/games/jelly-bounce'], 'Featured Games should preserve exact original order');
  await saveShot('desktop-home-top.png');
  await evalJs(`(() => { const links = document.querySelectorAll('a[href="/games/pop-cascade"]'); links[links.length - 1]?.scrollIntoView({ block: 'center' }); })()`);
  await wait(250);
  await saveShot('desktop-home-last.png');

  for (const relPath of ['/games/neon-ricochet', '/games/bendroom']) {
    await navigate(`${origin.origin}${relPath}`);
    const hasLink = await evalJs(`Boolean(document.querySelector('a[href="/games/pop-cascade"]'))`);
    assert.ok(hasLink, `${relPath} should contain internal link to /games/pop-cascade`);
  }

  // 2. Mobile 390x844 touch + persistence + pause + reduced-motion smoke
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
    hasTouch: true,
  });
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  await navigate(`${origin.origin}/games/pop-cascade`);
  assert.ok(await waitForSelector('[data-testid="pc-play"]'), 'Menu Play button should mount');
  assert.ok(await waitForSelector('[data-testid="pc-canvas"]'), 'Game canvas should mount');
  await wait(350);

  const mobileLayout = await evalJs(`(() => {
    const c = document.querySelector('[data-testid="pc-canvas"]').getBoundingClientRect();
    const h1 = document.querySelectorAll('h1');
    const relicRows = document.querySelectorAll('table tbody tr').length;
    return {
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      cw: Math.round(c.width),
      ch: Math.round(c.height),
      h1Count: h1.length,
      relicRows,
    };
  })()`);
  assert.equal(mobileLayout.overflow, false, 'Mobile page must have no horizontal overflow');
  assert.ok(mobileLayout.cw > 250 && mobileLayout.ch > 450, `Expected crisp canvas size, got ${JSON.stringify(mobileLayout)}`);
  assert.equal(mobileLayout.h1Count, 1, 'Expected exactly 1 H1 on /games/pop-cascade');
  assert.equal(mobileLayout.relicRows, 11, 'Relics table should list all 11 relics');

  // Verify live demo animation behind Menu
  const hash1 = createHash('md5').update(await evalJs(`document.querySelector('[data-testid="pc-canvas"]').toDataURL()`)).digest('hex');
  await wait(450);
  const hash2 = createHash('md5').update(await evalJs(`document.querySelector('[data-testid="pc-canvas"]').toDataURL()`)).digest('hex');
  assert.notEqual(hash1, hash2, 'Menu demo board should animate behind overlay');
  await saveShot('mobile-menu.png');

  // Toggle sound & reload to confirm localStorage persistence
  await evalJs(`document.querySelector('[data-testid="pc-sound"]').click()`);
  await wait(120);
  const savedSoundAfterMute = await evalJs(`JSON.parse(localStorage.getItem('popcascade.v1') || '{}').sound`);
  assert.equal(savedSoundAfterMute, false, 'Muted sound preference should persist to popcascade.v1');
  await navigate(`${origin.origin}/games/pop-cascade`);
  assert.ok(await waitForSelector('[data-testid="pc-sound"]'));
  assert.equal(
    await evalJs(`document.querySelector('[data-testid="pc-sound"]').getAttribute('aria-pressed')`),
    'false',
    'Reloaded sound button should stay muted'
  );
  // Restore sound on
  await evalJs(`document.querySelector('[data-testid="pc-sound"]').click()`);

  // Enable reduced-motion media emulation & start gameplay on Mobile
  await cdp('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  });
  await evalJs(`document.querySelector('[data-testid="pc-play"]').click()`);
  await wait(250);
  assert.equal(await evalJs(`document.querySelector('[data-game="pop-cascade"]').getAttribute('data-overlay')`), 'none');

  // Touch drag aim + release drop + mid-flight tap POP
  const mRect = await evalJs(`(() => { const r = document.querySelector('[data-testid="pc-canvas"]').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
  await cdp('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: Math.round(mRect.x + mRect.w * 0.35), y: Math.round(mRect.y + mRect.h * 0.25), id: 1 }],
  });
  await wait(50);
  await cdp('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: Math.round(mRect.x + mRect.w * 0.5), y: Math.round(mRect.y + mRect.h * 0.25), id: 1 }],
  });
  await wait(50);
  await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(650);
  // Tap mid-flight to trigger POP when lit >= 3
  await cdp('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: Math.round(mRect.x + mRect.w * 0.5), y: Math.round(mRect.y + mRect.h * 0.5), id: 2 }],
  });
  await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(120);
  await saveShot('mobile-play.png');

  // Auto-pause on blur
  await evalJs(`window.dispatchEvent(new Event('blur'))`);
  assert.ok(await waitForSelector('[data-testid="pc-pause"]', 2000), 'Blur event should auto-pause gameplay');
  await saveShot('mobile-pause.png');
  await evalJs(`document.querySelector('[data-testid="pc-resume"]').click()`);
  await wait(150);
  assert.equal(await evalJs(`document.querySelector('[data-testid="pc-pause"]')`), null, 'Resume should close pause overlay');

  // Reset reduced-motion and switch to Desktop 1280x800 for full round/draft/end/retry test
  await cdp('Emulation.setEmulatedMedia', { features: [] });
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: false });
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await navigate(`${origin.origin}/games/pop-cascade`);
  assert.ok(await waitForSelector('[data-testid="pc-play"]'));
  await evalJs(`document.querySelector('[data-testid="pc-play"]').click()`);
  await wait(200);

  const dRect = await evalJs(`(() => { const r = document.querySelector('[data-testid="pc-canvas"]').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
  let reachedOverlay = null;
  // Drop up to 6 balls aiming near center (using mouse click + Spacebar POP mid-drop) until Draft or End opens
  for (let attempt = 0; attempt < 6; attempt++) {
    const curOverlay = await evalJs(`document.querySelector('[data-game="pop-cascade"]')?.getAttribute('data-overlay')`);
    if (curOverlay === 'draft' || curOverlay === 'end') {
      reachedOverlay = curOverlay;
      break;
    }
    const aimFrac = 0.45 + (attempt % 3) * 0.05;
    const cx = Math.round(dRect.x + dRect.w * aimFrac);
    const cy = Math.round(dRect.y + dRect.h * 0.25);
    await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx, y: cy });
    await wait(30);
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1 });
    await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy, button: 'left', clickCount: 1 });

    // Wait up to 9s for ball+tally to settle back to aim or transition to draft/end
    await wait(750);
    await cdp('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 });

    const deadline = Date.now() + 9000;
    while (Date.now() < deadline) {
      await wait(160);
      const stateInfo = await evalJs(`(() => {
        const el = document.querySelector('[data-game="pop-cascade"]');
        return { ov: el?.getAttribute('data-overlay'), ph: el?.getAttribute('data-phase') };
      })()`);
      if (stateInfo.ov === 'draft' || stateInfo.ov === 'end') {
        reachedOverlay = stateInfo.ov;
        break;
      }
      if (stateInfo.ph === 'aim') {
        break;
      }
    }
    if (reachedOverlay) break;
  }

  // Wait up to 3s more in case last drop's 1.3s/1.0s celebration transition is still counting down
  if (!reachedOverlay) {
    const deadline = Date.now() + 3500;
    while (Date.now() < deadline) {
      const ov = await evalJs(`document.querySelector('[data-game="pop-cascade"]')?.getAttribute('data-overlay')`);
      if (ov === 'draft' || ov === 'end') {
        reachedOverlay = ov;
        break;
      }
      await wait(200);
    }
  }

  assert.ok(reachedOverlay === 'draft' || reachedOverlay === 'end', `Expected run to reach draft or end overlay, got ${reachedOverlay}`);

  if (reachedOverlay === 'draft') {
    await saveShot('desktop-draft.png');
    const relicCount = await evalJs(`document.querySelectorAll('[data-testid^="pc-relic-"]').length`);
    assert.equal(relicCount, 3, 'Draft overlay should present 3 distinct relic buttons');
    await evalJs(`document.querySelector('[data-testid^="pc-relic-"]').click()`);
    await wait(200);
    assert.equal(
      await evalJs(`document.querySelector('[data-game="pop-cascade"]').getAttribute('data-overlay')`),
      'none',
      'Picking a relic should advance smoothly into next round gameplay'
    );
    await saveShot('desktop-round2.png');
  } else {
    await saveShot('desktop-end.png');
    await evalJs(`document.querySelector('[data-testid="pc-again"]').click()`);
    await wait(200);
    assert.equal(
      await evalJs(`document.querySelector('[data-game="pop-cascade"]').getAttribute('data-overlay')`),
      'none',
      'Play again should restart immediately into gameplay'
    );
  }

  assert.equal(errors.length, 0, `Unexpected browser/runtime errors:\n${errors.join('\n')}`);
  console.log(`ALL POP CASCADE BROWSER QA CHECKS PASSED (reached ${reachedOverlay}).`);
} finally {
  browser.kill();
  await closed.catch(() => {});
  if (server) server.kill();
  rmSync(profile, { recursive: true, force: true });
}
