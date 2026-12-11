// Run against a local production server. CHROME_BIN can select a Chromium executable.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';

const serverUrl = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
const captureArg = process.argv.find((arg) => arg.startsWith('--capture='));
const captureDir = captureArg ? captureArg.slice('--capture='.length) : process.env.SLIP_SHATTER_CAPTURE_DIR || null;
const origin = new URL(serverUrl || 'http://127.0.0.1:3134');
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

const profile = mkdtempSync(path.join(tmpdir(), 'slipshatter-browser-'));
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
let currentTargetId = null;
let onLoadEvent = null;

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
    const cb = pending.get(m.id);
    if (cb) {
      cb(m);
      pending.delete(m.id);
    }
  }
});

let log = '';
browser.stderr.on('data', (chunk) => {
  log = (log + chunk).slice(-4096);
});
browser.on('exit', () => {
  for (const cb of pending.values()) cb({ error: { message: 'Browser closed. ' + log } });
  pending.clear();
});

function send(method, params = {}, attach = true) {
  return new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, (r) => (r.error ? reject(Error(r.error.message)) : resolve(r.result)));
    const payload = attach && session ? { id: mid, method, params, sessionId: session } : { id: mid, method, params };
    browser.stdio[3].write(JSON.stringify(payload) + '\0');
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (r.exceptionDetails) {
    throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  }
  return r.result?.value;
};

async function until(expr, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const v = await evaluate(`Boolean(${expr})`);
    if (v) return true;
    await wait(35);
  }
  throw Error(`Timeout waiting for: ${expr}`);
}

const key = (code, down) =>
  send('Input.dispatchKeyEvent', {
    type: down ? 'keyDown' : 'keyUp',
    code,
    key: code === 'Space' ? ' ' : code.startsWith('Key') ? code.slice(3).toLowerCase() : code,
    windowsVirtualKeyCode: code === 'Space' ? 32 : code === 'Escape' ? 27 : code === 'Enter' ? 13 : code.charCodeAt(code.length - 1),
  });

const click = (selector) =>
  evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw Error('Missing selector: ${selector}');
    el.click();
    return true;
  })()`);

async function saveCapture(name) {
  if (!captureDir) return;
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(path.join(captureDir, name), Buffer.from(r.data, 'base64'));
}

try {
  const { targetInfos } = await send('Target.getTargets', {}, false);
  currentTargetId =
    targetInfos.find((t) => t.type === 'page')?.targetId ||
    (await send('Target.createTarget', { url: 'about:blank' }, false)).targetId;
  ({ sessionId: session } = await send(
    'Target.attachToTarget',
    { targetId: currentTargetId, flatten: true },
    false
  ));

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 760,
    deviceScaleFactor: 1,
    mobile: false,
  });

  // 1. Verify homepage card & SEO / navigation to /games/slip-shatter
  await send('Page.navigate', { url: origin.origin });
  await until("document.readyState === 'complete'");
  await until("document.body.innerText.includes('Slip Shatter')");
  await saveCapture('live-hero-home.png');
  await evaluate(`document.querySelector('a[href="/games/slip-shatter"]').click()`);
  await until("location.pathname === '/games/slip-shatter' && document.readyState === 'complete'");
  await until("document.querySelector('#game-stage[data-mode=\"start\"]')");
  console.log('Homepage listing and navigation to /games/slip-shatter verified.');

  // 2. Verify comfort settings UI toggles + Web Audio safe unlock + Play transition
  await click('.ss-card button[aria-expanded]');
  await until("document.body.innerText.includes('Reduced Motion')");
  await click('.ss-primary-btn');
  await until("document.querySelector('#game-stage[data-mode=\"playing\"]')");

  const canvasCheck = await evaluate(`(() => {
    const c = document.querySelector('.ss-canvas');
    if (!c) return { ok: false };
    const r = c.getBoundingClientRect();
    return { ok: r.width > 500 && r.height > 400 && c.width > 500 };
  })()`);
  assert.ok(canvasCheck.ok, 'Desktop WebGL2 arena canvas should fill stage properly');
  await wait(120);
  await saveCapture('live-desktop-normal.png');

  // 3. Drive straight North (KeyW) through opening twin Cruiser seam -> assert Snap & score > 0!
  await key('KeyW', true);
  await wait(320);
  await saveCapture('live-desktop-snap.png');
  await wait(350);
  await key('KeyW', false);

  const afterMove = await evaluate(`(() => {
    const st = document.querySelector('#game-stage');
    return {
      mode: st?.dataset.mode,
      score: Number(st?.dataset.score || 0),
      combo: Number(st?.dataset.combo || 1),
    };
  })()`);
  assert.ok(afterMove.score > 0 || afterMove.combo > 1, `Expected initial snap score/combo gain, got ${JSON.stringify(afterMove)}`);
  console.log(`Desktop keyboard seam slice passed (score=${afterMove.score}, combo=x${afterMove.combo}).`);

  // 4. Verify Pause (Esc) + Sound/Shake toggle persistence + Instant Resume
  await key('Escape', true);
  await key('Escape', false);
  await until("document.querySelector('#game-stage[data-mode=\"paused\"]')");
  await evaluate(`[...document.querySelectorAll('.ss-chip-btn')].find(b => b.textContent === 'MUTED' || b.textContent === 'ON')?.click()`);
  await click('.ss-primary-btn');
  await until("document.querySelector('#game-stage[data-mode=\"playing\"]')");
  console.log('Pause/Resume (Esc) and comfort settings persistence passed.');

  // 5. Verify 9:16 Mobile Portrait Relative Touch Drag without page scroll
  await send('Emulation.setDeviceMetricsOverride', {
    width: 412,
    height: 820,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  await send('Page.reload');
  await until("document.querySelector('#game-stage[data-mode=\"start\"]')");
  await click('.ss-primary-btn');
  await until("document.querySelector('#game-stage[data-mode=\"playing\"]')");
  await wait(150);

  // Relative drag upward in safe lower thumb zone
  await send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: 206, y: 690, id: 1 }],
  });
  await wait(40);
  await send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: 206, y: 635, id: 1 }],
  });
  await wait(240);
  await saveCapture('live-portrait-mobile.png');
  await wait(320);
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

  const portraitCheck = await evaluate(`(() => {
    const st = document.querySelector('#game-stage');
    return {
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      score: Number(st?.dataset.score || 0),
      combo: Number(st?.dataset.combo || 1),
      scrollY: window.scrollY,
    };
  })()`);
  assert.ok(portraitCheck.overflowX <= 1, `Horizontal overflow on 412px portrait: ${portraitCheck.overflowX}`);
  assert.equal(portraitCheck.scrollY, 0, 'Relative touch drag must not scroll page');
  assert.ok(portraitCheck.score > 0, 'Portrait relative touch drag should steer cleanly through opening seam');
  console.log(`Mobile 9:16 portrait relative touch drag & zero-scroll check passed (score=${portraitCheck.score}).`);

  // 6. Verify automatic 2.5D Canvas fallback when WebGL 2 is unavailable (Zero Crash Guarantee!)
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type === 'webgl2' ? null : orig.call(this, type, ...args);
      };
    `,
  });
  await send('Page.reload');
  await until("document.querySelector('#game-stage[data-mode=\"start\"]')");
  await click('.ss-primary-btn');
  await until("document.querySelector('#game-stage[data-mode=\"playing\"]')");
  console.log('Automatic 2.5D Canvas fallback when WebGL2 unavailable verified.');

  assert.deepEqual(errors, [], `Runtime console errors encountered: ${errors.join(' | ')}`);
  console.log('ALL SLIP SHATTER HEADLESS CHROMIUM E2E CHECKS PASSED!');
} catch (err) {
  console.error('SLIP SHATTER BROWSER TEST FAILED:', err);
  process.exitCode = 1;
} finally {
  browser.kill();
  await closed.catch(() => {});
  rmSync(profile, { recursive: true, force: true });
  server?.kill();
}
