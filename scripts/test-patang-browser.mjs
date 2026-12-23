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

const wait = ms => new Promise(resolve=>setTimeout(resolve,ms))
const key = (code,down) => send('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',code,key:code==='Space'?' ':code.slice(3)})
async function click(selector) {
  await until(`document.querySelector('${selector}')`)
  await evaluate(`document.querySelector('${selector}').click()`)
}
async function center(selector, x=.5, y=.5, id=1) {
  const rect = await evaluate(`document.querySelector('${selector}').getBoundingClientRect().toJSON()`)
  return {id,x:rect.left+rect.width*x,y:rect.top+rect.height*y}
}
const touch = (type,...touchPoints) => send('Input.dispatchTouchEvent',{type,touchPoints})
async function tap(selector) {
  await until(`document.querySelector('${selector}')`)
  await touch('touchStart',await center(selector))
  await touch('touchEnd')
}
async function assertFlightVisible() {
  await until("document.documentElement.classList.contains('pk-flying')")
  assert.ok(await evaluate(`(() => {
    const rect=document.querySelector('.pk-stage canvas').getBoundingClientRect()
    return scrollY===0 && rect.height>innerHeight*.75 && rect.top>=0 &&
      Math.abs(rect.bottom-innerHeight)<2 &&
      document.getElementById('game-details').getBoundingClientRect().top>=innerHeight-1
  })()`),'Expected full flight area with the guide below the viewport')
}

// Optional, repeatable cold-start and rendering workload probe. No counters
// or timers are injected into the shipped game.
async function measureWork() {
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.stats = {contexts:0,draws:0,rects:0,raf:0}
    const observe=(obj,key,field)=>{
      const original=obj[key]
      obj[key]=function(...args){
        stats[field]++
        return original.apply(this,args)
      }
    }
    for (const name of ['drawArrays','drawElements','drawElementsInstanced']) observe(WebGL2RenderingContext.prototype,name,'draws')
    observe(CanvasRenderingContext2D.prototype,'fillRect','rects')
    observe(window,'requestAnimationFrame','raf')
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      if(kind==='webgl2')stats.contexts++
      return get.call(this,kind,...args)
    }
  `})
  const sample=async label=>{
    const start=await evaluate('({...stats,ms:performance.now()})')
    await wait(1500)
    const snapshot=await evaluate(`({...stats,ms:performance.now(),js:performance.getEntriesByType('resource').filter(r=>r.name.includes('.js') && r.name.startsWith(location.origin)).reduce((s,r)=>s+r.decodedBodySize,0)})`)
    const draws=snapshot.draws-start.draws
    console.log(label,JSON.stringify({...snapshot,draws,raf:snapshot.raf-start.raf,ms:Math.round(snapshot.ms-start.ms)}))
    if (label==='Menu') assert.equal(snapshot.contexts,0,'Title should not start WebGL')
    if (label==='Free flight') assert.ok(draws>0)
    else assert.equal(draws,0,label+' should be idle')
  }
  await navigate('/games/patang')
  await until("document.querySelector('.pk-stage canvas')",30000)
  await sample('Menu')
  await click('.pk-modes .pk-glass')
  await until("document.querySelector('.pk-play') && stats.draws>0",30000)
  await wait(500)
  await sample('Free flight')
  await click('[aria-label="Pause"]')
  await until("document.querySelector('.pk-panel')")
  await wait(350)
  await sample('Paused')
  await click('.pk-panel .pk-gold')
  await until("document.querySelector('.pk-play')")
  const other = await send('Target.createTarget',{url:'about:blank'},false)
  try {
    await send('Target.activateTarget',{targetId:other.targetId},false)
    await until("document.hidden && document.querySelector('.pk-panel')")
    await sample('Background tab')
  } finally {
    await send('Target.closeTarget',{targetId:other.targetId},false)
  }
  await until("!document.hidden && document.querySelector('.pk-panel')")
  await click('.pk-panel button:last-child')
  await until("document.querySelector('.pk-stage canvas[data-engine=canvas2d]')")
  await sample('Returned to menu')
  assert.deepEqual(errors,[])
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

  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false})
  if (process.argv.includes('--profile')) await measureWork()
  else await testGameplay()
} finally {
  await cleanup()
}

async function testGameplay() {
  await navigate('/games/patang')
  await until("document.querySelector('.pk-sky canvas[data-engine=canvas2d]')",30000)
  await click('[aria-label="How to fly"]')
  await click('.pk-panel .pk-gold')
  await click('[aria-label="Next kite"]')
  await until("localStorage.getItem('pt.festival.sail')==='1'")
  await click('.pk-modes .pk-gold')
  await until("document.querySelector('[data-mode=festival]')")
  await until("document.querySelector('.pk-sky canvas[data-engine^=three]')",30000)
  assert.ok(await evaluate("!!document.querySelector('.pk-sky canvas').getContext('webgl2')"),'Expected a 3D canvas')
  await key('KeyD',true)
  await until("document.querySelector('.pk-ready')",30000)
  for (let i=0;i<10;i++) {
    await key('Space',true)
    await wait(105)
    await key('Space',false)
    await wait(310)
    if (await evaluate("Number(localStorage.getItem('pt.festival.best'))>0")) break
  }
  await key('KeyD',false)
  await until("document.querySelector('[data-cuts=\"1\"]')")
  await click('[aria-label="Pause"]')
  await click('.pk-panel .pk-gold')
  await until("document.querySelector('.pk-play')")
  await key('Space',true)
  await until("document.querySelector('#pk-title')?.textContent==='String cut!'")
  await key('Space',false)
  await click('.pk-panel .pk-gold')
  await until("document.querySelector('[data-cuts=\"0\"]')")
  console.log('Festival cut, saved best, pause, overpull, break and replay passed.')

  await send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36',platform:'Android'})
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:3,mobile:true})
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
  await navigate('/games/patang')
  await until("document.querySelector('.pk-select span')?.textContent==='Neel'")
  await until("document.querySelector('.pk-record strong')?.textContent==='1 cut'")
  await evaluate("window.scrollTo({top:90,behavior:'instant'})")
  await until('scrollY>60')
  await tap('.pk-modes .pk-glass')
  await until("document.querySelector('[data-mode=free]')")
  await assertFlightVisible()
  await until("document.querySelector('.pk-stage canvas[data-engine^=three]')")
  const swipe = await center('.pk-sky canvas',.55,.76)
  await touch('touchStart',swipe)
  for(let n=1;n<=7;n++) await touch('touchMove',{...swipe,y:swipe.y-66*n})
  await touch('touchEnd')
  await assertFlightVisible()
  const steer = await center('.pk-sky canvas',.73,.4)
  const slack = await center('.pk-hands .pk-glass',.5,.5,2)
  const pull = await center('.pk-hands .pk-gold',.5,.5,2)
  assert.ok(pull.y<844 && slack.x>0 && pull.x<390)
  await touch('touchStart',steer)
  await touch('touchMove',{...steer,x:steer.x-45})
  await touch('touchStart',{...steer,x:steer.x-45},slack)
  await until("document.querySelector('.pk-hands .pk-glass')?.dataset.active==='true'")
  await until("parseInt(document.querySelector('.pk-line').textContent)>58")
  // With a partial touchEnd, Chrome releases the specified finger.
  await touch('touchEnd',slack)
  await touch('touchStart',steer,pull)
  await until("document.querySelector('.pk-hands .pk-gold')?.dataset.active==='true'")
  await until("parseInt(document.querySelector('.pk-line').textContent)<54")
  await touch('touchEnd')
  await assertFlightVisible()
  const loss = await evaluate(`(() => {
    const ext=document.querySelector('.pk-stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context')
    if (!ext) return false
    ext.loseContext()
    return true
  })()`)
  assert.ok(loss)
  await until("document.querySelector('.pk-stage canvas[data-engine=canvas2d]')")
  await assertFlightVisible()
  await tap('[aria-label="Pause"]')
  await until("!document.documentElement.classList.contains('pk-flying')")
  await click('.pk-panel button:last-child')
  await until("document.querySelector('.pk-modes')")
  console.log('Portrait selection, persistence, steering with two-finger reel controls and return home passed.')

  // Simulate an Android browser that cannot create a WebGL context at all.
  const noGL=await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,...args) {
      return kind==='webgl2' ? null : original.call(this,kind,...args)
    }
  `})
  await send('Emulation.setDeviceMetricsOverride',{width:360,height:720,deviceScaleFactor:3,mobile:true})
  await navigate('/games/patang')
  await until("document.querySelector('.pk-stage canvas[data-engine=canvas2d]')")
  const visibleSail = `(() => {
    const c=document.querySelector('.pk-stage canvas')
    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    let blue=0
    for(let i=0;i<pixels.length;i+=16)
      if(pixels[i+3]>150 && pixels[i+2]>pixels[i]+50) blue++
    return blue>220
  })()`
  await until(visibleSail)
  await tap('.pk-modes .pk-gold')
  await until("document.querySelector('[data-mode=festival]')")
  await assertFlightVisible()
  await until(visibleSail)
  await key('KeyD',true)
  await until("document.querySelector('.pk-ready')")
  await key('KeyD',false)
  await tap('[aria-label="Pause"]')
  await until("document.querySelector('.pk-panel')")
  await click('.pk-panel button:last-child')
  await until("document.querySelector('.pk-modes')")
  await evaluate("scrollTo({top:600,behavior:'instant'})")
  await until('scrollY>=500')
  await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:noGL.identifier})
  console.log('Android Chrome emulation passed: scroll lock, graphics loss, no-WebGL kite visibility, guide access.')

  // 3) Guides load cleanly with zero console errors
  for (const guidePath of ['/guides/patang-kite-fighting-tips', '/guides/uttarayan-kite-festival-guide']) {
    await navigate(guidePath);
    const words = await evaluate(`document.body.innerText.trim().split(/\\s+/).length`);
    assert.ok(words >= 500, `Expected >= 500 words on ${guidePath}, got ${words}`);
    console.log(`Verified ${guidePath} (${words} words)`);
  }

  assert.deepEqual(errors, []);
  console.log('Patang end-to-end browser verification passed with 0 errors.');
}

async function cleanup() {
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
