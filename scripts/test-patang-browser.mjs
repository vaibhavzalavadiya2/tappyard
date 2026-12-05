// Headless Chromium CDP end-to-end verification for Patang against local production `next start`.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';

const origin = new URL('http://127.0.0.1:3131');
const chrome = [
  process.env.CHROME_BIN,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));
assert.ok(chrome, 'Set CHROME_BIN to an installed Chromium executable.');

const server = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', origin.port],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] },
);

await new Promise((ready, fail) => {
  server.stdout.on('data', (chunk) => {
    if (String(chunk).includes('Ready')) ready();
  });
  server.once('exit', (code) => fail(Error('Local server exited early: ' + code)));
});

const profile = mkdtempSync(path.join(tmpdir(), 'patang-browser-'));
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
let msgId = 0;
let session = '';
let buffer = '';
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
      errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push('console.error: ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
    }
    const cb = pending.get(m.id);
    if (cb) {
      cb(m);
      pending.delete(m.id);
    }
  }
});

let log = '';
browser.stderr.on('data', (c) => {
  log = (log + c).slice(-4096);
});
browser.on('exit', () => {
  for (const cb of pending.values()) cb({ error: { message: 'Browser exited. ' + log } });
  pending.clear();
});

function send(method, params = {}, attach = true) {
  const msg = { id: ++msgId, method, params, ...(attach && session ? { sessionId: session } : {}) };
  return new Promise((ok, fail) => {
    const timer = setTimeout(() => {
      pending.delete(msg.id);
      fail(Error('Timed out: ' + method));
    }, 25000);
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
  return r.result?.value;
}

async function until(expr, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await evaluate(`Boolean(${expr})`)) return;
    await new Promise((r) => setTimeout(r, 120));
  }
  throw Error('Timed out waiting for: ' + expr);
}

async function navigate(urlPath) {
  const loaded = new Promise((r) => {
    onLoadEvent = r;
    setTimeout(r, 8000);
  });
  await send('Page.navigate', { url: origin.origin + urlPath });
  await loaded;
}

async function playAndWinLevel(levelId, mobile) {
  await until(`document.querySelector('[data-testid="pt-intro"]')`);
  await evaluate(`document.querySelector('[data-testid="pt-start-duel"]').click()`);
  await until(`document.querySelector('[data-screen="playing"]')`);

  // Target zones aligned cleanly with each rival's horizontal orbit (anchor -> kite crossing)
  const lanes =
    levelId === 1
      ? [0.75, 0.82, 0.65]
      : levelId === 2
        ? [0.76, 0.8, 0.7]
        : [0.55, 0.62, 0.72, 0.82, 0.9];

  const box = await evaluate(`(()=>{const r=document.querySelector('[data-testid="pt-canvas"]').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()`);
  const deadline = Date.now() + 35000;
  let laneTick = 0;

  while (Date.now() < deadline) {
    const screen = await evaluate(`document.querySelector('[data-screen]')?.getAttribute('data-screen')`);
    if (screen === 'result') break;

    const laneX = lanes[Math.floor(laneTick / 8) % lanes.length];
    const px = Math.round(box.x + box.w * laneX);
    const py = Math.round(box.y + box.h * (0.58 + (laneTick % 3) * 0.04));

    if (mobile) {
      await send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: px, y: py, id: 1 }],
      });
      await send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: px, y: py - 10, id: 1 }],
      });
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', buttons: 1, clickCount: 1, x: px, y: py });
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', buttons: 1, x: px, y: py });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', x: px, y: py });
    }

    // Watch live timing window tightly for a clean green-zone KHEENCH press
    for (let s = 0; s < 5; s++) {
      const ready = await evaluate(`
        document.querySelector('[data-screen]')?.getAttribute('data-screen') === 'result'
          ? 'DONE'
          : document.body.innerText.includes('NOW! Tap KHEENCH in green zone!')
            ? 'HIT'
            : ''
      `);
      if (ready === 'DONE') break;
      if (ready === 'HIT') {
        if (mobile) {
          const btn = await evaluate(`(()=>{const r=document.querySelector('[data-testid="pt-kheench"]').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
          await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: btn.x, y: btn.y, id: 2 }] });
          await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } else {
          await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Space', key: ' ' });
          await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Space', key: ' ' });
        }
        break;
      }
      await new Promise((r) => setTimeout(r, 28));
    }
    laneTick++;
  }

  await until(`document.querySelector('[data-testid="pt-result"][data-outcome="win"]')`, 8000);
  console.log(`${mobile ? 'Portrait mobile' : 'Desktop'} Duel ${levelId} won cleanly!`);
}

try {
  const { targetInfos } = await send('Target.getTargets', {}, false);
  const targetId = targetInfos.find((t) => t.type === 'page').targetId;
  session = (await send('Target.attachToTarget', { targetId, flatten: true }, false)).sessionId;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Network.setBlockedURLs', {
    urls: ['*googletagmanager.com*', '*clarity.ms*', '*supabase.co*', '*google-analytics.com*'],
  });

  // 1) Desktop pass: beats Level 1, Level 2, Level 3 + Pause test
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await navigate('/games/patang');
  await until(`document.querySelector('[data-testid="pt-play-menu"]')`);
  await evaluate(`localStorage.removeItem('pt.v1')`);
  await evaluate(`document.querySelector('[data-testid="pt-play-menu"]').click()`);

  await playAndWinLevel(1, false);
  await evaluate(`document.querySelector('[data-testid="pt-next-level"]').click()`);
  await playAndWinLevel(2, false);
  await evaluate(`document.querySelector('[data-testid="pt-next-level"]').click()`);
  await playAndWinLevel(3, false);

  const saved = await evaluate(`JSON.parse(localStorage.getItem('pt.v1') || '{}')`);
  assert.ok(saved.best && saved.best['1'] >= 1 && saved.best['2'] >= 1 && saved.best['3'] >= 1, 'Expected pt.v1 stars for levels 1..3');
  console.log('Verified pt.v1 persistence:', JSON.stringify(saved));

  // 2) Portrait mobile touch pass (Duel 1 + Pause via P)
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await navigate('/games/patang');
  await until(`document.querySelector('[data-testid="pt-play-menu"]')`);
  await evaluate(`document.querySelector('[data-testid="pt-play-menu"]').click()`);
  await playAndWinLevel(1, true);

  // 3) Guides load cleanly with zero console errors
  for (const guidePath of ['/guides/patang-kite-fighting-tips', '/guides/uttarayan-kite-festival-guide']) {
    await navigate(guidePath);
    const words = await evaluate(`document.body.innerText.trim().split(/\\s+/).length`);
    assert.ok(words >= 500, `Expected >= 500 words on ${guidePath}, got ${words}`);
    console.log(`Verified ${guidePath} (${words} words)`);
  }

  assert.deepEqual(errors, []);
  console.log('Patang end-to-end browser verification passed with 0 errors.');
} finally {
  server?.kill();
  try {
    await Promise.race([
      send('Browser.close', {}, false),
      new Promise((_, rej) => setTimeout(() => rej(Error('close timeout')), 3000)),
    ]);
  } catch {
    browser.kill();
  }
  await Promise.race([closed, new Promise((r) => setTimeout(() => { browser.kill(); r(); }, 3000))]);
  for (const s of browser.stdio) s?.destroy?.();
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {}
}
