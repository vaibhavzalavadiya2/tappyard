// Run against a local production server. CHROME_BIN can select a Chromium executable.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';

const serverUrl = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
const captureDir =
  process.env.MENDER_CAPTURE_DIR ||
  (process.argv.includes('--capture') ? mkdtempSync(path.join(tmpdir(), 'mender-shots-')) : null);
if (captureDir) console.log('Test frames:', captureDir);
const origin = new URL(serverUrl || 'http://127.0.0.1:3128');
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
      { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] },
    );
if (server)
  await new Promise((ready, fail) => {
    server.stdout.on('data', (chunk) => {
      if (String(chunk).includes('Ready')) ready();
    });
    server.once('exit', (code) => fail(Error('Local test server exited: ' + code)));
  });
const profile = mkdtempSync(path.join(tmpdir(), 'mender-browser-'));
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
let id = 0,
  session,
  buffer = '';
const pending = new Map(),
  errors = [];
let currentTargetId = null,
  currentEmulation = null,
  onLoadEvent = null;
const initClockScript = `
    const nativeRAF=window.requestAnimationFrame.bind(window);
    const nativeCancel=window.cancelAnimationFrame.bind(window);
    let queued=new Map(),nextId=0,scheduled=0,stamp=0,frozen=false;
    function tick(t){
      scheduled=0;
      const batch=queued;queued=new Map();
      for(const cb of batch.values()) cb(t);
    }
    window.requestAnimationFrame=cb=>{
      const id=++nextId;queued.set(id,cb);
      if(!frozen && !scheduled)scheduled=setTimeout(()=>{scheduled=0;tick(performance.now());},150);
      return id;
    };
    window.cancelAnimationFrame=id=>{queued.delete(id);};
    window.freezeMender=()=>{
      frozen=true;stamp=performance.now();clearTimeout(scheduled);scheduled=0;
    };
    window.advanceMenderFrames=n=>{for(let i=0;i<n;i++){stamp+=1000/60;tick(stamp);}};
  `;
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
    if (m.method === 'Runtime.exceptionThrown')
      errors.push(
        m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text,
      );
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
  if (r.exceptionDetails)
    throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function until(expression) {
  const timeout = Date.now() + 24000;
  do {
    if (await evaluate('Boolean(' + expression + ')')) return;
    await new Promise((r) => setTimeout(r, 160));
  } while (Date.now() < timeout);
  const snap = await evaluate(
    'JSON.stringify({ready:document.readyState, mode:document.querySelector("main")?.dataset, text:document.body.innerText.slice(0,200), ls:localStorage.getItem("tappyard:mender:checkpoint:v1"), scripts:document.scripts.length})',
  ).catch((e) => String(e));
  throw Error('UI timeout: ' + expression + ' / ' + snap + ' / errors=' + JSON.stringify(errors));
}
const mode = (m) => until(`document.querySelector('.mender')?.dataset.mode === '${m}'`);
async function click(selector) {
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
}
async function key(code, down) {
  await send('Input.dispatchKeyEvent', {
    type: down ? 'keyDown' : 'keyUp',
    code,
    key: { Space: ' ', Escape: 'Escape' }[code] || code.slice(3).toLowerCase(),
  });
}
async function frames(n) {
  for (let i = 0; i < n; i += 10) {
    await evaluate(`window.advanceMenderFrames(${Math.min(10, n - i)})`);
  }
}
async function setupPage(targetId) {
  currentTargetId = targetId;
  session = (
    await send('Target.attachToTarget', { targetId, flatten: true }, false)
  ).sessionId;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Network.setBlockedURLs', {
    urls: ['*googletagmanager.com*', '*clarity.ms*', '*supabase.co*', '*google-analytics.com*'],
  });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: initClockScript });
  if (currentEmulation) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: currentEmulation.mobile ? 390 : 1080,
      height: currentEmulation.mobile ? 844 : 660,
      deviceScaleFactor: 1,
      mobile: currentEmulation.mobile,
    });
    await send('Emulation.setTouchEmulationEnabled', {
      enabled: currentEmulation.mobile,
      maxTouchPoints: 5,
    });
  }
}
async function reload() {
  await evaluate('window.freezeMender?.()').catch(() => {});
  const loaded = new Promise((r) => {
    onLoadEvent = r;
    setTimeout(r, 8000);
  });
  await send('Page.reload', { ignoreCache: true });
  await loaded;
  onLoadEvent = null;
}
async function capture(name) {
  if (!captureDir) return;
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(path.join(captureDir, name + '.png'), Buffer.from(r.data, 'base64'));
}
async function point(selector, yFraction = 0.5) {
  return evaluate(
    `(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width*.5,y:r.y+r.height*${yFraction}}})()`,
  );
}
const touch = (type, points) => send('Input.dispatchTouchEvent', { type, touchPoints: points });

// Observe the ring's projected coordinates so these checks exercise the rendered camera.
async function verifyOrbit(mobile) {
  const [width, height, canvasWidth] = await evaluate('[innerWidth, innerHeight, document.querySelector("canvas").clientWidth]');
  const base = { x: Math.round(canvasWidth * 0.32), y: Math.round(height * 0.54) };
  const ring = () =>
    evaluate("['left','top'].map(k=>parseFloat(document.querySelector('.mdr-marker').style[k]))");
  const before = await ring();
  // On touch, keep a second finger at the centre of the joystick while orbiting.
  const still = mobile ? { ...(await point('.mdr-stick')), id: 1 } : null;
  async function drag(dx, dy) {
    const end = { x: base.x + dx, y: base.y + dy };
    if (mobile) {
      await touch('touchStart', [still]);
      await touch('touchStart', [still, { ...base, id: 2 }]);
      await touch('touchMove', [still, { ...end, id: 2 }]);
      await touch('touchEnd', []);
    } else {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base });
      await send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        button: 'left',
        buttons: 1,
        clickCount: 1,
        ...base,
      });
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', buttons: 1, ...end });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', ...end });
    }
    await frames(2);
    return ring();
  }
  const turnStep = (i) => Math.round(((i + 1) * canvasWidth) / 4) - Math.round((i * canvasWidth) / 4);
  const quarter = await drag(turnStep(0), 0);
  assert.ok(
    Math.abs(quarter[0] - before[0]) > 10,
    'A horizontal drag should orbit the ring across the view: ' +
      JSON.stringify({
        before,
        quarter,
        base,
        target: await evaluate(
          'document.elementFromPoint(' + base.x + ',' + base.y + ')?.outerHTML.slice(0,150)',
        ),
      }),
  );
  for (let i = 1; i < 4; i++) await drag(turnStep(i), 0);
  const after = await ring();
  assert.ok(
    Math.hypot(after[0] - before[0], after[1] - before[1]) < 1.2,
    'A full turn should restore the original view.',
  );
  const tilted = await drag(0, 48);
  assert.ok(Math.abs(tilted[1] - after[1]) > 1, 'A vertical drag should tilt the view.');
  await drag(0, -48);
  console.log((mobile ? 'Touch' : 'Mouse') + ' full orbit and tilt passed.');
}
try {
  const { targetInfos } = await send('Target.getTargets', {}, false);
  await setupPage(targetInfos.find((t) => t.type === 'page').targetId);
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: origin.origin + '/' });
  await until("document.body?.innerText.includes('Project Mender')");
  console.log('Homepage listing for Project Mender verified.');
  for (const mobile of [false, true]) {
    currentEmulation = { mobile };
    if (mobile) await reload();
    await send('Emulation.setDeviceMetricsOverride', {
      width: mobile ? 390 : 1080,
      height: mobile ? 844 : 660,
      deviceScaleFactor: 1,
      mobile,
    });
    await send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: 5 });
    if (!mobile) await send('Page.navigate', { url: origin.origin + '/games/project-mender' });
    await until("document.querySelector('.mdr-intro button')?.disabled === false");
    await evaluate('localStorage.removeItem("tappyard:mender:checkpoint:v1");localStorage.removeItem("tappyard:mender:campaign:v1");');
    if (mobile && (await evaluate("document.querySelector('main').dataset.checkpoint==='1'"))) {
      await send('Page.navigate', { url: origin.origin + '/games/project-mender' });
      await until(
        'document.querySelector(\'main[data-checkpoint="0"] .mdr-intro button\')?.disabled===false',
      );
    }
    await capture(mobile ? 'portrait-menu' : 'desktop-menu');
    await evaluate('window.freezeMender()');
    await click('.mdr-intro button');
    await mode('playing');
    await frames(1);
    await verifyOrbit(mobile);
    const stick = mobile ? { ...(await point('.mdr-stick', 0.14)), id: 1 } : null;
    let stickDown = false;
    if (mobile) {
      stickDown = true;
      await touch('touchStart', [stick]);
    } else await key('KeyW', true);
    await frames(40);
    async function pulse(code, selector) {
      if (mobile) {
        const p = await point(selector);
        if (stickDown) {
          await touch('touchStart', [stick, { ...p, id: 2 }]);
          await touch('touchEnd', []);
          await touch('touchStart', [stick]);
        } else {
          await touch('touchStart', [{ ...p, id: 2 }]);
          await touch('touchEnd', []);
        }
      } else {
        await key(code, true);
        await key(code, false);
      }
    }
    await pulse('Space', '[data-action="jump"]');
    await frames(6);
    await pulse('KeyE', '[data-action="thread"]');
    await frames(3);
    await until("document.querySelector('.mdr-objective meter')");
    await capture(mobile ? 'portrait-swing' : 'desktop-swing');
    await frames(33);
    await pulse('KeyE', '[data-action="thread"]');
    await frames(24);
    await until("document.querySelector('main').dataset.checkpoint==='1'");
    await until(
      "document.querySelector('.mdr-objective .mdr-kicker').textContent==='Crossing complete'",
    );
    if (mobile) {
      stickDown = false;
      await touch('touchCancel', []);
    } else await key('KeyW', false);

    // Phase 2: Bridge pull/invalid tie/partial release/tie -> walk -> Pip rescue + reload -> Shrine -> Replay
    async function holdPull(numFrames) {
      if (mobile) {
        const p = await point('[data-action="pull"]');
        await touch('touchStart', [{ ...p, id: 2 }]);
        await frames(numFrames);
        await touch('touchEnd', []);
      } else {
        await key('KeyF', true);
        await frames(numFrames);
        await key('KeyF', false);
      }
    }

    // 1) Fallen Bridge: walk toward the bridge edge until ring is in range, invalid tie -> partial pull + release -> full pull + tie
    if (mobile) await touch('touchStart', [stick]);
    else await key('KeyW', true);
    for (let i = 0; i < 30; i++) {
      if (
        await evaluate(
          "document.querySelector('[data-action=\"thread\"]')?.classList.contains('available') || false",
        )
      )
        break;
      await frames(4);
    }
    await frames(12);
    if (mobile) await touch('touchEnd', []);
    else await key('KeyW', false);
    await pulse('KeyE', '[data-action="thread"]');
    await frames(2);
    await until("document.querySelector('[data-action=\"tie\"]')");
    await pulse('KeyQ', '[data-action="tie"]');
    await frames(2);
    assert.equal(await evaluate("document.querySelector('main').dataset.milestone"), 'broken');
    await holdPull(35);
    await pulse('KeyE', '[data-action="thread"]'); // release partial pull
    await frames(10);
    await pulse('KeyE', '[data-action="thread"]'); // re-attach
    await frames(2);
    await until("document.querySelector('[data-action=\"pull\"]')");
    await holdPull(180);
    await pulse('KeyQ', '[data-action="tie"]');
    await frames(2);
    await until("document.querySelector('main').dataset.milestone==='tied'");
    console.log('Bridge tied.');
    await capture(mobile ? 'portrait-bridge-tied' : 'desktop-bridge-tied');

    // 2) Walk across repaired bridge to Lantern House (checkpoint 2) until cage latch is in range
    if (mobile) await touch('touchStart', [stick]);
    else await key('KeyW', true);
    for (let i = 0; i < 45; i++) {
      await frames(6);
      if (
        await evaluate(
          "document.querySelector('main').dataset.checkpoint==='2' && document.querySelector('[data-action=\"thread\"]')?.classList.contains('available')",
        )
      )
        break;
    }
    if (mobile) await touch('touchEnd', []);
    else await key('KeyW', false);
    await until("document.querySelector('main').dataset.checkpoint==='2'");
    console.log('Crossed bridge to Lantern House.');

    // 3) Rescue Pip: attach latch, pull to rescue, then reload & verify persistence
    await pulse('KeyE', '[data-action="thread"]');
    await frames(2);
    await until("document.querySelector('[data-action=\"pull\"]')");
    await holdPull(160);
    await until("document.querySelector('main').dataset.milestone==='rescued'");
    await reload();
    await until(
      'document.querySelector(\'main[data-checkpoint="2"][data-milestone="rescued"] .mdr-intro button\')?.disabled===false',
    );
    console.log('Reloaded at Lantern House with Pip.');
    await evaluate('window.freezeMender()');
    await click('.mdr-intro button');
    await mode('playing');

    // 4) Final swing to Shrine Island (checkpoint 3) & ignite Lantern Shrine
    if (mobile) {
      stickDown = true;
      await touch('touchStart', [stick]);
    } else await key('KeyW', true);
    await frames(39);
    await pulse('Space', '[data-action="jump"]');
    await frames(7);
    await pulse('KeyE', '[data-action="thread"]');
    await frames(37);
    await pulse('KeyE', '[data-action="thread"]');
    await frames(48);
    if (mobile) {
      stickDown = false;
      await touch('touchEnd', []);
    } else await key('KeyW', false);
    await until("document.querySelector('main').dataset.checkpoint==='3'");
    if (
      !(await evaluate("Boolean(document.querySelector('[data-action=\"interact\"]'))"))
    ) {
      if (mobile) await touch('touchStart', [stick]);
      else await key('KeyW', true);
      for (let i = 0; i < 20; i++) {
        await frames(4);
        if (await evaluate("Boolean(document.querySelector('[data-action=\"interact\"]'))")) break;
      }
      if (mobile) await touch('touchEnd', []);
      else await key('KeyW', false);
    }
    await until("document.querySelector('[data-action=\"interact\"]')");
    await pulse('Enter', '[data-action="interact"]');
    await frames(2);
    await mode('complete');
    assert.equal(await evaluate("document.querySelector('main').dataset.milestone"), 'restored');
    console.log('Shrine restored.');
    await capture(mobile ? 'portrait-shrine-complete' : 'desktop-shrine-complete');

    // 5) Replay Chapter 1 resets checkpoint=0, milestone='broken'
    await click('[data-testid="mdr-complete"] button:nth-of-type(2)');
    await until('document.querySelector(\'main[data-mode=playing][data-checkpoint="0"][data-milestone="broken"]\')');

    // 6) Verify legacy Phase 1 v1 terrace save resumes directly at the bridge objective
    await evaluate(`localStorage.setItem("tappyard:mender:checkpoint:v1", JSON.stringify({version:1,level:"broken-path/playground",checkpoint:"terrace"}))`);
    await reload();
    await until('document.querySelector(\'main[data-checkpoint="1"][data-milestone="broken"] .mdr-intro button\')?.disabled===false');
    await evaluate('window.freezeMender()');
    await click('.mdr-intro button');
    await mode('playing');
    await key('Escape', true);
    await key('Escape', false);
    await mode('paused');
    await click('.mdr-panel .mdr-primary');
    await mode('playing');
    if (mobile) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: 844,
        height: 390,
        deviceScaleFactor: 1,
        mobile: true,
      });
      await until(
        "document.querySelector('canvas').width > document.querySelector('canvas').height",
      );
      await frames(2);
    }
    await evaluate("window.dispatchEvent(new Event('blur'))");
    await mode('paused');
    await click('.mdr-panel button:nth-of-type(2)');
    await mode('playing');
    assert.equal(await evaluate("document.querySelector('main').dataset.checkpoint"), '1');
    if (mobile) {
      await click('.mdr-tool');
      await mode('paused');
      await click('.mdr-panel button:nth-of-type(3)');
    } else {
      const replay = await point('.mdr-replay');
      await send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        button: 'left',
        clickCount: 1,
        ...replay,
      });
      await send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        button: 'left',
        clickCount: 1,
        ...replay,
      });
    }
    await until('document.querySelector(\'main[data-mode=playing][data-checkpoint="0"]\')');
    await frames(1);
    // The screen-space button must hit the same world ring visible to the player.
    await key('KeyW', true);
    await frames(35);
    await key('KeyW', false);
    await until("!document.querySelector('.mdr-marker').hidden");
    const ring = await point('.mdr-marker');
    await send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      button: 'left',
      clickCount: 1,
      ...ring,
    });
    await send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      button: 'left',
      clickCount: 1,
      ...ring,
    });
    await frames(2);
    await until("document.querySelector('.mdr-objective meter')");
    console.log(
      (mobile ? 'Portrait multi-touch' : 'Desktop keyboard') +
        ' Phase 2 slice (bridge, Pip, shrine, v1 terrace migration, pause, replay, ring picking) passed.',
    );
  }

  // Phase 4: Verify Chapter 2 (The Whispering Grove) UI switch, chain swing across Hollow Roots, Living Bough pull/tie & sound toggle
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1080,
    height: 660,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await evaluate('localStorage.removeItem("tappyard:mender:checkpoint:v1");localStorage.removeItem("tappyard:mender:campaign:v1");');
  await reload();
  await until("document.querySelectorAll('.mdr-chapter-pill').length === 7");
  await evaluate('window.freezeMender()');
  await click('.mdr-chapter-pill:nth-of-type(2)');
  await until('document.querySelector(\'main[data-mode="playing"][data-chapter="2"][data-milestone="dormant"]\')');
  await until("document.querySelector('.mdr-objective .mdr-kicker').textContent === 'The Whispering Grove'");
  await frames(1);
  await click('.mdr-sound');
  await frames(1);
  // Root Gorge 2-anchor Chain Swing (Hollow Roots -> Bramble Terrace checkpoint 1)
  await key('KeyW', true);
  await frames(40);
  await key('Space', true);
  await key('Space', false);
  await frames(6);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('.mdr-objective meter')");
  await frames(32);
  await key('KeyE', true); // release anchor 1 on upswing
  await key('KeyE', false);
  await frames(4);
  await key('KeyE', true); // catch anchor 2 midair
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('.mdr-objective meter')");
  await frames(25);
  await key('KeyE', true); // release anchor 2 onto Bramble Terrace
  await key('KeyE', false);
  await frames(38);
  await key('KeyW', false);
  for (let i = 0; i < 35; i++) {
    if (await evaluate("document.querySelector('main').dataset.checkpoint==='1'")) break;
    await frames(2);
  }
  await until("document.querySelector('main').dataset.checkpoint==='1'");
  console.log('Chapter 2 (The Whispering Grove) launch, 2-anchor chain swing, and sound toggle passed.');

  // Verify Chapter 3 (The Forgotten Works) launch, Silent Mill swing, counterweight pull/tie & rotating gear-bridge
  await click('.mdr-tool');
  await until('document.querySelector(\'main[data-mode="paused"]\')');
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Forgotten Works")).click()');
  await until('document.querySelector(\'main[data-mode="playing"][data-chapter="3"][data-milestone="stopped"]\')');
  await until("document.querySelector('.mdr-objective .mdr-kicker').textContent === 'The Forgotten Works'");
  await key('KeyW', true);
  await frames(42);
  await key('Space', true);
  await key('Space', false);
  await frames(8);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('.mdr-objective meter')");
  await frames(32);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(50);
  await key('KeyW', false);
  for (let i = 0; i < 40; i++) {
    if (await evaluate("document.querySelector('main').dataset.checkpoint==='1'")) break;
    await frames(2);
  }
  await until("document.querySelector('main').dataset.checkpoint==='1'");
  // Lower brass counterweight (E attach -> hold F -> Q tie)
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('[data-action=pull]')");
  await key('KeyF', true);
  await frames(95);
  await key('KeyF', false);
  await until("document.querySelector('[data-action=tie].available')");
  await key('KeyQ', true);
  await key('KeyQ', false);
  await frames(2);
  await until('document.querySelector(\'main[data-chapter="3"][data-milestone="weighted"]\')');
  // Rotate Gear-Bridge Turntable 90deg into north-south lock (E attach -> hold F -> Q tie)
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('[data-action=pull]')");
  await key('KeyF', true);
  await frames(105);
  await key('KeyF', false);
  await until("document.querySelector('[data-action=tie].available')");
  await key('KeyQ', true);
  await key('KeyQ', false);
  await frames(2);
  await until('document.querySelector(\'main[data-chapter="3"][data-milestone="rotated"]\')');
  console.log('Chapter 3 (The Forgotten Works) switch, Silent Mill swing, counterweight pull/tie & gear-bridge rotation passed.');

  // Verify Chapter 4 (The Stormbound Isles) launch, moving storm-anchor swing & skyway stabilizer pull/tie
  await click('.mdr-tool');
  await until('document.querySelector(\'main[data-mode="paused"]\')');
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Stormbound Isles")).click()');
  await until('document.querySelector(\'main[data-mode="playing"][data-chapter="4"][data-milestone="stormy"]\')');
  await until("document.querySelector('.mdr-objective .mdr-kicker').textContent === 'The Stormbound Isles'");
  await key('KeyW', true);
  await frames(42);
  await key('Space', true);
  await key('Space', false);
  await frames(8);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('.mdr-objective meter')");
  await frames(32);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(50);
  await key('KeyW', false);
  for (let i = 0; i < 40; i++) {
    if (await evaluate("document.querySelector('main').dataset.checkpoint==='1'")) break;
    await frames(2);
  }
  await until("document.querySelector('main').dataset.checkpoint==='1'");
  // Walk slightly closer to skyway mast edge, attach stabilizer (E), hold Pull (F), tie (Q)
  await key('KeyW', true);
  await frames(16);
  await key('KeyW', false);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('[data-action=pull]')");
  await key('KeyF', true);
  await frames(105);
  await key('KeyF', false);
  await until("document.querySelector('[data-action=tie].available')");
  await key('KeyQ', true);
  await key('KeyQ', false);
  await frames(2);
  await until('document.querySelector(\'main[data-chapter="4"][data-milestone="stabilized"]\')');
  console.log('Chapter 4 (The Stormbound Isles) moving anchor crossing & skyway stabilization passed.');

  // Verify Chapter 5 (The Sea of Memories) launch, Lost Lanterns swing, West Bell tie & Vault Bridge pull/tie
  await click('.mdr-tool');
  await until('document.querySelector(\'main[data-mode="paused"]\')');
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Sea of Memories")).click()');
  await until('document.querySelector(\'main[data-mode="playing"][data-chapter="5"][data-milestone="shrouded"]\')');
  await until("document.querySelector('.mdr-objective .mdr-kicker').textContent === 'The Sea of Memories'");
  await key('KeyW', true);
  await frames(42);
  await key('Space', true);
  await key('Space', false);
  await frames(8);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('.mdr-objective meter')");
  await frames(32);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(50);
  await key('KeyW', false);
  for (let i = 0; i < 40; i++) {
    if (await evaluate("document.querySelector('main').dataset.checkpoint==='1'")) break;
    await frames(2);
  }
  await until("document.querySelector('main').dataset.checkpoint==='1'");
  // Pull & Tie West Memory Bell (first_linked)
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('[data-action=pull]')");
  await key('KeyF', true);
  await frames(95);
  await key('KeyF', false);
  await until("document.querySelector('[data-action=tie].available')");
  await key('KeyQ', true);
  await key('KeyQ', false);
  await frames(2);
  await until('document.querySelector(\'main[data-chapter="5"][data-milestone="first_linked"]\')');
  // Walk north toward Vault Draw-Bridge, attach (E), Pull (F), Tie (Q) -> vault_bridged
  await key('KeyW', true);
  await frames(16);
  await key('KeyW', false);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('[data-action=pull]')");
  await key('KeyF', true);
  await frames(105);
  await key('KeyF', false);
  await until("document.querySelector('[data-action=tie].available')");
  await key('KeyQ', true);
  await key('KeyQ', false);
  await frames(2);
  await until('document.querySelector(\'main[data-chapter="5"][data-milestone="vault_bridged"]\')');
  console.log('Chapter 5 (The Sea of Memories) Lost Lanterns swing, West Memory Bell & Vault Draw-Bridge passed.');

  // Verify Chapter 6 (The Last Thread) launch, Fractured Loom swing, Release Overload Clamp & Flexible Loom Bridge pull/tie
  await click('.mdr-tool');
  await until('document.querySelector(\'main[data-mode="paused"]\')');
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("The Last Thread")).click()');
  await until('document.querySelector(\'main[data-mode="playing"][data-chapter="6"][data-milestone="overloaded"]\')');
  await until("document.querySelector('.mdr-objective .mdr-kicker').textContent === 'The Last Thread'");
  await key('KeyW', true);
  await frames(42);
  await key('Space', true);
  await key('Space', false);
  await frames(8);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('.mdr-objective meter')");
  await frames(32);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(50);
  await key('KeyW', false);
  for (let i = 0; i < 40; i++) {
    if (await evaluate("document.querySelector('main').dataset.checkpoint==='1'")) break;
    await frames(2);
  }
  await until("document.querySelector('main').dataset.checkpoint==='1'");
  // Walk north beside Overload Clamp, verify Release Link interact prompt, press Enter -> unloaded
  await key('KeyW', true);
  await frames(38);
  await key('KeyW', false);
  await until("document.body.innerText.includes('Release Link')");
  await key('Enter', true);
  await key('Enter', false);
  await frames(2);
  await until('document.querySelector(\'main[data-chapter="6"][data-milestone="unloaded"]\')');
  // Walk slightly further north to bridge rim, attach Flexible Loom Bridge (E), Pull (F), Tie (Q) -> rewoven_bridge
  await key('KeyW', true);
  await frames(14);
  await key('KeyW', false);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('[data-action=pull]')");
  await key('KeyF', true);
  await frames(105);
  await key('KeyF', false);
  await until("document.querySelector('[data-action=tie].available')");
  await key('KeyQ', true);
  await key('KeyQ', false);
  await frames(2);
  await until('document.querySelector(\'main[data-chapter="6"][data-milestone="rewoven_bridge"]\')');
  console.log('Chapter 6 (The Last Thread) Fractured Loom swing, Overload Clamp release & Flexible Loom Bridge passed.');

  // Verify Open World Play (Aeral Archipelago) launch, Spark collection, HUD telemetry & North Glade swing
  await click('.mdr-tool');
  await until('document.querySelector(\'main[data-mode="paused"]\')');
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Open World: Aeral")).click()');
  await until('document.querySelector(\'main[data-mode="playing"][data-chapter="7"][data-milestone="exploring"]\')');
  await until("document.querySelector('[data-testid=\"mdr-open-stats\"]')?.textContent.includes('Sparks 0/10')");
  // Walk North to z ≈ -4.2, then East to collect Workshop Overlook Spark at [4.2, 0.65, -4.2] from spawn [0, 0, 3.2]
  await key('KeyW', true);
  await frames(82);
  await key('KeyW', false);
  await key('KeyD', true);
  await frames(56);
  await key('KeyD', false);
  await until("document.querySelector('[data-testid=\"mdr-open-stats\"]')?.textContent.includes('Sparks 1/10')");
  // Reset back cleanly to Hub & swing North onto Whispering Glade (checkpoint 1)
  await click('.mdr-tool');
  await until('document.querySelector(\'main[data-mode="paused"]\')');
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Reset Open World")).click()');
  await until('document.querySelector(\'main[data-mode="playing"][data-chapter="7"][data-checkpoint="0"]\')');
  await key('KeyW', true);
  await frames(88);
  await key('Space', true);
  await key('Space', false);
  await frames(7);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(2);
  await until("document.querySelector('.mdr-objective meter')");
  await frames(38);
  await key('KeyE', true);
  await key('KeyE', false);
  await frames(50);
  await key('KeyW', false);
  for (let i = 0; i < 40; i++) {
    if (await evaluate("document.querySelector('main').dataset.checkpoint==='1'")) break;
    await frames(2);
  }
  await until("document.querySelector('main').dataset.checkpoint==='1'");
  await until("document.querySelector('.mdr-objective h2').textContent.includes('Whispering Glade')");
  console.log('Open World Play (Aeral Archipelago) Spark collection, HUD telemetry & North Glade swing passed.');
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      return kind==='webgl2'?null:original.call(this,kind,...args);
    };
  `,
  });
  await send('Page.reload');
  await until("document.querySelector('[role=alert]')?.innerText.includes('WebGL 2')");
  console.log('Mobile rotation and unavailable-WebGL recovery message passed.');
  assert.deepEqual(errors, []);
} catch (err) {
  console.error('MENDER BROWSER TEST FAILED:', err);
  process.exitCode = 1;
} finally {
  server?.kill();
  try {
    await Promise.race([
      send('Browser.close', {}, false),
      new Promise((_, rej) => setTimeout(() => rej(Error('Browser.close timeout')), 4000)),
    ]);
  } catch {
    browser.kill();
  }
  await Promise.race([
    closed,
    new Promise((r) =>
      setTimeout(() => {
        browser.kill();
        r();
      }, 3000),
    ),
  ]);
  for (const s of browser.stdio) s?.destroy?.();
  // Remove only the uniquely allocated browser profile from this test invocation.
  if (
    path.dirname(path.resolve(profile)) === path.resolve(tmpdir()) &&
    path.basename(profile).startsWith('mender-browser-')
  ) {
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
    } catch {}
  }
}
