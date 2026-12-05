// Headless Chromium CDP end-to-end verification for GYROGLIDE against local production `next start`.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';

const origin = new URL('http://127.0.0.1:3132');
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

const profile = mkdtempSync(path.join(tmpdir(), 'gyroglide-browser-'));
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
      errors.push(
        m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text,
      );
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
    await new Promise((r) => setTimeout(r, 90));
  }
  throw Error('Timed out waiting for: ' + expr);
}

async function navigate(urlPath) {
  const loaded = new Promise((r) => {
    onLoadEvent = r;
    setTimeout(r, 9000);
  });
  await send('Page.navigate', { url: origin.origin + urlPath });
  await loaded;
}

async function circularDragWheel(direction, steps = 10, touch = false) {
  const box = await evaluate(
    `(()=>{const r=document.querySelector('[role="slider"][aria-label="Reaction wheel rotor"]').getBoundingClientRect();return {cx:r.left+r.width/2,cy:r.top+r.height/2,r:r.width*0.36};})()`,
  );
  const startAngle = -Math.PI / 2;
  const totalSweep = direction * Math.PI * 1.15;

  for (let i = 0; i <= steps; i++) {
    const a = startAngle + (totalSweep * i) / steps;
    const x = Math.round(box.cx + Math.cos(a) * box.r);
    const y = Math.round(box.cy + Math.sin(a) * box.r);

    if (touch) {
      if (i === 0) {
        await send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y, id: 1 }],
        });
      } else {
        await send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x, y, id: 1 }],
        });
      }
    } else {
      if (i === 0) {
        await send('Input.dispatchMouseEvent', {
          type: 'mousePressed',
          button: 'left',
          buttons: 1,
          clickCount: 1,
          x,
          y,
        });
      } else {
        await send('Input.dispatchMouseEvent', {
          type: 'mouseMoved',
          buttons: 1,
          x,
          y,
        });
      }
    }
    await new Promise((r) => setTimeout(r, 28));
  }

  if (touch) {
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    const lastA = startAngle + totalSweep;
    await send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      button: 'left',
      x: Math.round(box.cx + Math.cos(lastA) * box.r),
      y: Math.round(box.cy + Math.sin(lastA) * box.r),
    });
  }
}

async function alignAndWinCurrentLevel() {
  const deadline = Date.now() + 25000;
  let heldBtn = null;

  while (Date.now() < deadline) {
    const state = await evaluate(`(()=>{
      const screen = document.querySelector('[data-gyro-screen]')?.getAttribute('data-gyro-screen');
      if (screen !== 'playing') return { screen };
      const slider = document.querySelector('[role="slider"]');
      const angle = Number(slider?.getAttribute('aria-valuenow') ?? 0);
      const text = document.body.innerText;
      const m = text.match(/GATE\\s+([+-]?\\d+)°/);
      const gateAngle = m ? Number(m[1]) : 0;
      return { screen, angle, gateAngle };
    })()`);

    if (state.screen === 'complete') break;
    if (state.screen !== 'playing') {
      throw Error('Unexpected screen while winning Level 1: ' + state.screen);
    }

    let diff = state.gateAngle - state.angle;
    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;

    // Positive diff => ship needs CW (+) => hold Turn ship clockwise button
    // Negative diff => ship needs CCW (-) => hold Turn ship counter-clockwise button
    const want = diff > 6 ? 'cw' : diff < -6 ? 'ccw' : null;
    if (want !== heldBtn) {
      if (heldBtn) {
        const prevSel =
          heldBtn === 'cw'
            ? '[aria-label="Turn ship clockwise"]'
            : '[aria-label="Turn ship counter-clockwise"]';
        await evaluate(
          `document.querySelector('${prevSel}')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))`,
        );
      }
      heldBtn = want;
      if (want) {
        const nextSel =
          want === 'cw'
            ? '[aria-label="Turn ship clockwise"]'
            : '[aria-label="Turn ship counter-clockwise"]';
        await evaluate(
          `document.querySelector('${nextSel}')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`,
        );
      }
    }
    await new Promise((r) => setTimeout(r, 45));
  }

  if (heldBtn) {
    await evaluate(
      `document.querySelector('[aria-label="Turn ship clockwise"], [aria-label="Turn ship counter-clockwise"]')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))`,
    );
  }
  await until(`document.querySelector('[data-gyro-screen="complete"]')`, 6000);
}

try {
  const targets = await send('Target.getTargets', {}, false);
  const targetId = targets.targetInfos.find((t) => t.type === 'page').targetId;
  session = (await send('Target.attachToTarget', { targetId, flatten: true }, false)).sessionId;
  await send('Page.enable');
  await send('Runtime.enable');

  // 1. Desktop Homepage check
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate('/');
  await until(`document.body.innerText.includes('GYROGLIDE')`);
  assert.equal(
    await evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
    true,
    'Homepage desktop horizontal overflow check failed',
  );

  // 2. Desktop /games/gyroglide full flow (Menu -> Tutorial -> Gameplay -> Circular Drag -> Pause/Resume -> Complete -> Replay)
  await navigate('/games/gyroglide');
  await until(`document.querySelector('[data-gyro-screen="menu"]')`);
  assert.equal(
    await evaluate(`document.querySelectorAll('h1').length`),
    1,
    'Must preserve exactly one H1 on /games/gyroglide',
  );
  assert.equal(
    await evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
    true,
    'Gyroglide desktop horizontal overflow check failed',
  );

  // First click PLAY opens interactive Tutorial
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('PLAY') && b.innerText.includes('Level 1')).click()`,
  );
  await until(`document.querySelector('[data-gyro-screen="tutorial"]')`);
  assert.ok(
    await evaluate(`document.body.innerText.includes('opposite direction')`),
    'Tutorial must explain opposite rotation direction',
  );
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('GOT IT!')).click()`,
  );
  await until(`document.querySelector('[data-gyro-screen="playing"]')`);

  // Check tutorialSeen persisted
  assert.equal(
    await evaluate(`JSON.parse(localStorage.getItem('gg.v1') || '{}').tutorialSeen`),
    true,
  );

  // Test Clockwise Circular Rotor Drag -> Ship rotates CCW (negative angle)
  const startAngle = await evaluate(
    `Number(document.querySelector('[role="slider"]').getAttribute('aria-valuenow'))`,
  );
  await circularDragWheel(1, 10, false);
  await new Promise((r) => setTimeout(r, 220));
  const afterCwDrag = await evaluate(
    `Number(document.querySelector('[role="slider"]').getAttribute('aria-valuenow'))`,
  );
  assert.ok(
    afterCwDrag < startAngle - 6,
    `CW circular drag must rotate ship CCW (< ${startAngle - 6}), got ${afterCwDrag}`,
  );

  // Test Counter-Clockwise Circular Rotor Drag -> Brakes CCW spin & rotates ship CW (+)
  await circularDragWheel(-1, 16, false);
  await new Promise((r) => setTimeout(r, 150));
  const afterCcwDrag = await evaluate(
    `Number(document.querySelector('[role="slider"]').getAttribute('aria-valuenow'))`,
  );
  assert.ok(
    afterCcwDrag > afterCwDrag + 5,
    `CCW circular drag must swing ship CW (> ${afterCwDrag + 5}), got ${afterCcwDrag}`,
  );

  // Test P key Pause & Resume
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'p', code: 'KeyP' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'p', code: 'KeyP' });
  await until(`document.querySelector('[data-gyro-screen="paused"]')`);
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('RESUME')).click()`,
  );
  await until(`document.querySelector('[data-gyro-screen="playing"]')`);

  // Beat Level 1 via active gate alignment
  await alignAndWinCurrentLevel();
  const savedAfterL1 = await evaluate(`JSON.parse(localStorage.getItem('gg.v1'))`);
  assert.equal(savedAfterL1.levels['1'].cleared, true, 'Level 1 clear must persist to gg.v1');
  assert.ok(savedAfterL1.levels['1'].stars >= 1, 'Level 1 clear must earn at least 1 star');

  // Test Replay
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('REPLAY')).click()`,
  );
  await until(`document.querySelector('[data-gyro-screen="playing"]')`);

  // Test Gate Collision & Hull Reduction (spin continuously off-angle through gates!)
  await evaluate(
    `document.querySelector('[aria-label="Turn ship clockwise"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`,
  );
  await until(
    `(() => { const el = document.querySelector('[aria-label^="Hull "]'); const scr = document.querySelector('[data-gyro-screen]')?.getAttribute('data-gyro-screen'); return scr === 'gameover' || (el && !el.getAttribute('aria-label').includes('Hull 3')); })()`,
    18000,
  );
  await evaluate(
    `document.querySelector('[aria-label="Turn ship clockwise"]')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))`,
  );

  // 3. Mobile 390x844 Viewport Test (Touch Drag, Levels 1-50, Daily, Endless, Settings)
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
    hasTouch: true,
  });
  await navigate('/games/gyroglide');
  await until(`document.querySelector('[data-gyro-screen="menu"]')`);
  assert.equal(
    await evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
    true,
    'Gyroglide mobile 390px horizontal overflow check failed',
  );

  // Check Levels screen & Tier 6 (Level 50 Core Ascendant)
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('LEVELS')).click()`,
  );
  await until(`document.querySelector('[data-gyro-screen="levels"]')`);
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('T6')).click()`,
  );
  await until(`document.body.innerText.includes('Core Ascendant')`);
  await evaluate(`document.querySelector('[aria-label="Back to menu"]').click()`);
  await until(`document.querySelector('[data-gyro-screen="menu"]')`);

  // Check Settings screen
  await evaluate(`document.querySelector('[aria-label="Open settings"]').click()`);
  await until(`document.querySelector('[data-gyro-screen="settings"]')`);
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('DONE')).click()`,
  );
  await until(`document.querySelector('[data-gyro-screen="menu"]')`);

  // Check Daily Run & Mobile Touch Circular Drag
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('DAILY RUN')).click()`,
  );
  await until(`document.querySelector('[data-gyro-screen="playing"]')`);
  assert.equal(
    await evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
    true,
    'Gameplay mobile 390px horizontal overflow check failed',
  );
  const mobileStart = await evaluate(
    `Number(document.querySelector('[role="slider"]').getAttribute('aria-valuenow'))`,
  );
  await circularDragWheel(1, 8, true);
  const mobileAfterTouch = await evaluate(
    `Number(document.querySelector('[role="slider"]').getAttribute('aria-valuenow'))`,
  );
  assert.ok(
    mobileAfterTouch < mobileStart - 4,
    `Mobile circular touch spin must rotate ship CCW (< ${mobileStart - 4}), got ${mobileAfterTouch}`,
  );

  // Pause -> Exit to menu -> launch Endless
  await evaluate(`document.querySelector('[aria-label="Pause game"]').click()`);
  await until(`document.querySelector('[data-gyro-screen="paused"]')`);
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('EXIT TO MENU')).click()`,
  );
  await until(`document.querySelector('[data-gyro-screen="menu"]')`);
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('ENDLESS')).click()`,
  );
  await until(`document.querySelector('[data-gyro-screen="playing"]')`);
  assert.ok(
    await evaluate(`document.body.innerText.includes('Endless')`),
    'Endless mode must display Endless HUD badge',
  );

  assert.deepEqual(errors, [], 'Unexpected browser runtime/console errors: ' + errors.join('\n'));
  console.log('GYROGLIDE end-to-end browser verification passed with 0 errors.');
} finally {
  browser.kill();
  await closed.catch(() => {});
  server.kill();
  rmSync(profile, { recursive: true, force: true });
}
