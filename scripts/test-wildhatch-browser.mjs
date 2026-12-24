// Headless Chromium CDP end-to-end verification for WILDHATCH against local production `next start`.
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';

const origin = new URL(process.env.WH_URL||'http://localhost:3000');
const chrome = [
  process.env.CHROME_BIN,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));
assert.ok(chrome, 'Set CHROME_BIN to an installed Chromium executable.');

const profile = mkdtempSync(path.join(tmpdir(), 'wildhatch-browser-'));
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
const key = (code,down) => send('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',code,key:code==='Space'?' ':code})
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
 const out=process.env.WH_SHOTS||'.next/wh-check'
 mkdirSync(out,{recursive:true})
 const shot=async name=>{
  await wait(170)
  const {data}=await send('Page.captureScreenshot',{format:'jpeg',quality:89})
  writeFileSync(path.join(out,name+'.jpg'),Buffer.from(data,'base64'))
 }
 const size=async(width,height)=>{await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<900});await wait(200)}
 const route='/games/wildhatch'
 const check=async()=>{console.log((await evaluate('document.body.innerText')).slice(0,260),errors.slice(0,2))}
 const press=async code=>{await key(code,true);await key(code,false)}
 const mouse=async selector=>{
  const {x,y}=await center(selector)
  for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})
 }
 const textButton=async name=>{
  const find='Array.from(document.querySelectorAll(".wildhatch button")).find(el=>el.textContent.includes('+JSON.stringify(name)+'))'
  await until(find,3500)
  await evaluate(find+'.click()')
  await wait(90)
 }
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:3})
 await size(1366,768)
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`
   window.voiceCount=0
   const play=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
    window.voiceCount++
    this.addEventListener("ended",()=>window.voiceCount--,{once:true})
    return play.apply(this,args)
   }
 `})
 await navigate(route)
 await until("document.querySelector('.play')",35000).catch(async e=>{await check();throw e})
 await shot('home')
 console.log('Game art bytes',await evaluate("performance.getEntriesByType('resource').filter(e=>e.name.includes('/games/wildhatch/')).reduce((a,b)=>a+b.encodedBodySize,0)"))
 await evaluate(`window.samples=[];function count(t){samples.push(t);if(samples.length<160)requestAnimationFrame(count)};requestAnimationFrame(count)`)
 await mouse('.play')
 await until("document.querySelector('.wh-card')")
 await mouse('.wh-card')
 await mouse('[aria-label="Middle lane"]')
 await until("document.querySelector('.wh-forecast i')")
 console.log('Frame callbacks / second',await evaluate("Math.round(1000*(samples.length-1)/(samples.at(-1)-samples[0]))"))
 await shot('forecast')
 assert.ok(await evaluate('window.voiceCount>0'),'battle sound active')
 await mouse('[aria-label="Catch Middle"]')
 await until("document.querySelector('[aria-label=Dive]')")
 await shot('hatch')
 await press('Space')
 await until("document.querySelector('.wh-command').innerText.includes('s')",1500)
 await wait(380)
 await shot('dive')
 await press('Escape')
 await until("document.querySelector('dialog')")
 await until("window.voiceCount===0")
 await textButton('Restart')
 await size(360,800)
 const card=await center('.wh-card',.8,.3)
 await touch('touchStart',card)
 await touch('touchMove',await center('.wh-drop'))
 await touch('touchCancel')
 await wait(100)
 assert.equal(await evaluate("document.querySelector('.wh-card').ariaPressed"),'false')
 await shot('narrow')
 const dragCard=await center('.wh-card',.8,.3)
 const drop=await center('.wh-drop')
 await touch('touchStart',dragCard)
 await touch('touchMove',drop)
 await touch('touchEnd')
 await until("document.querySelector('.wh-card em')")
 await click('.wh-pause')
 await textButton('Restart')
 await until("document.querySelector('.wh-card')")
 await size(390,844)
 await touch('touchStart',await center('.wh-card',.82,.2)); await touch('touchEnd');await wait(90)
 assert.equal(await evaluate("document.querySelector('.wh-card').ariaPressed"),'true')
 await tap('[aria-label="Middle lane"]')
 await until("document.querySelector('.wh-forecast i')")
 await shot('phone')
 await press('KeyE');await press('Enter')
 await until("document.querySelector('.wh-socket.armed')")
 await press('KeyE')
 await until("!document.querySelector('.wh-socket.armed')")
 await tap('[aria-label="Catch Top"]')
 await until("document.querySelector('[aria-label=Firestorm]')")
 await tap('.wh-command')
 await size(844,390)
 await shot('landscape')
 await check()
 const other=await send('Target.createTarget',{url:'about:blank'},false)
 await send('Target.activateTarget',{targetId:other.targetId},false)
 await wait(250)
 await send('Target.activateTarget',{targetId},false)
 await send('Target.closeTarget',{targetId:other.targetId},false)
 await until("document.querySelector('dialog')")
 await textButton('Resume')
 await until("document.querySelector('.wh-card')")

 // Drive real UI against an external frame clock. Only time and player inputs change.
 await navigate(route)
 await until("document.querySelector('.play')")
 await size(768,1024)
 const profileState=()=>evaluate("JSON.parse(localStorage.getItem('tappyard.wildhatch.v1'))")
 const initClock=async()=>evaluate(`(()=>{
 let id=0,t=100,frames=new Map()
 const cancel=window.cancelAnimationFrame.bind(window)
 window.requestAnimationFrame=f=>{frames.set(--id,f);return id}
 window.cancelAnimationFrame=i=>i<0?frames.delete(i):cancel(i)
 window.advance=(n=1)=>{while(n--){const fs=[...frames.values()];frames.clear();t+=166.667;for(const f of fs)f(t)}}
 })()`)
 await initClock()
 await click('.play')
 await until("document.querySelector('.wh-card')")
 await evaluate('advance(68)')
 await wait(140)
 assert.equal(await evaluate("document.querySelector('.wh-command').getAttribute('aria-label')"),'Egg')
 await shot('miss')
 await click('.wh-pause')
 await textButton('Restart')
 const {inputs}=await import('./test-wildhatch.mjs')
 const lastStage=process.env.WH_FULL==='1'?30:6
 const pass=async(n,begin,end)=>evaluate(`(async()=>{
  const tap=(sel,i=0)=>document.querySelectorAll(sel)[i]?.click()
  const read=()=>document.querySelector('.wildhatch').innerText
  const delay=()=>new Promise(r=>setTimeout(r,0))
  const plan=${JSON.stringify(inputs[n])}
  if(${begin}===0){
   advance()
   tap('.wh-command')
   tap('.wh-drop',plan.lane)
   await delay()
  }
  for(let k=${begin};k<${end};k++){
   if(!document.querySelector('.wh-card'))break
   const action=plan.actions[k]
   if(action?.card>=0){
    tap('.wh-card',action.card)
    tap('.wh-drop',action.l)
   }
   if(action?.cast)tap('.wh-command')
   advance(2)
   if(action||k%5===0)await delay()
  }
  await delay()
  return read().slice(0,200)
 })()`)
 for(let n=1;n<=lastStage;n++){
  await until("document.querySelector('.wh-card')")
  await pass(n,0,44)
  await shot('stage'+n)
  console.log('Stage',n,(await pass(n,44,277)).split('\n').slice(0,2).join(' · '))
  await shot('result'+n)
  const p=await profileState()
  assert.equal(p.best.length,n,'campaign win')
  if(n<lastStage)await textButton('Next Stage')
 }
 if(lastStage===30)assert.ok(!await evaluate("document.querySelector('.wh-box').innerText.includes('Next Stage')"))
 await textButton('View discovery')
 await shot('reveal')
 await click('[aria-label="Back"]')
 await shot('map')
 await click('[aria-label="Stage 1"]')
 await shot('preview')
 await textButton('market')
 await shot('market')
 const gold=(await profileState()).gold
 await textButton('Buy Scorpion')
 await click('[aria-label="Next beast"]')
 await textButton('Buy Wolf')
 assert.equal((await profileState()).gold,gold-270)
 await textButton('Sell')
 await textButton('Sell Turtle')
 await textButton('Confirm sale')
 assert.equal((await profileState()).gold,gold-225)
 await click('[aria-label="Back"]')
 await textButton('lab')
 await textButton('Wolf + Scorpion')
 await shot('lab')
 await textButton('Prepare egg')
 await textButton('squad')
 await textButton('Wolf')
 await textButton('Confirm')
 await navigate(route)
 await until("document.querySelector('.play')")
 assert.equal((await profileState()).pair,2)
 assert.ok((await profileState()).squad.includes(4))
 await size(320,640)
 await textButton('Campaign')
 await textButton('market')
 await shot('small')
 await click('[aria-label="Back"]')
 await textButton('lab')
 await shot('small-lab')
 await click('[aria-label="Back"]')
 await textButton('book')
 await shot('book')
 await click('[aria-label="Back"]')
 await textButton('fort')
 await shot('fort')
 await click('[aria-label="Back"]')
 await size(1366,768)
 await textButton('market')
 await shot('market-wide')
 await click('[aria-label="Back"]')
 await textButton('lab')
 await shot('lab-wide')
 await click('[aria-label="Back"]')
 await click('[aria-label="Stage 7"]')
 await textButton('Battle · Stage 7')
 await until("document.querySelector('.wh-card')")
 await press('Digit1');await press('ArrowUp');await press('Enter')
 await wait(180)
 assert.ok(await evaluate("document.querySelector('.wh-card em')!==null"))
 await shot('desert')
 await navigate('/')
 await until("window.voiceCount===0")
 await navigate(route)
 await until("document.querySelector('.play')")
 assert.equal((await profileState()).best.length,lastStage)
  console.log('Errors',errors);assert.deepEqual(errors,[])
} finally {await cleanup()}
async function cleanup() {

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


