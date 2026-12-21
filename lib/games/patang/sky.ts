// The distant terraces are painted once per sky. Only the near flag, birds,
// clouds and competing kites need to move with each frame.
const cache = new Map<boolean, HTMLCanvasElement>();

function terraces(dusk: boolean) {
  const cached = cache.get(dusk);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 400;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  let seed = 42;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const plaster = dusk ? ['#885462','#9b5960','#794f66','#b16e66'] :
    ['#d99668','#d7aa78','#94aca9','#d99179','#e1b693'];
  for (let row = 0; row < 3; row++) {
    const far = row === 0;
    const ink = dusk ? '#422f51' : '#5e5261';
    const trim = dusk ? '#ed9c67' : '#ffe5a7';
    for (let x = -7; x < 400;) {
      const w = Math.floor(14 + random()*16 + row*4);
      const y = Math.floor(66 + row*35 + random()*27);
      const h = 206-y;
      const face = plaster[Math.floor(random()*plaster.length)];
      const side = Math.floor(w*0.26);
      ctx.fillStyle = face;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.38;
      ctx.fillRect(dusk ? x : x+w-side, y, side, h);
      ctx.globalAlpha = 1;
      ctx.fillStyle = trim;
      ctx.fillRect(x-1, y-1, w+2, 1.6);
      ctx.fillStyle = ink;
      ctx.fillRect(x-1, y+1, w+2, 1);
      const front = x+(dusk ? side : 0);
      for (let j = 0; j < 3; j++) {
        for (let i=front+3; i<front+w-side-4; i+=6) {
          const top = y + 5 + j*15;
          ctx.fillStyle = dusk && random() > 0.48 ? '#ffcf73' : ink;
          ctx.beginPath();
          ctx.roundRect(i,top,3.5,7,[1.75,1.75,0,0]);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(44,22,43,0.28)';
        ctx.fillRect(front,y+13+j*15,w-side,2.5);
        ctx.fillStyle = trim;
        ctx.fillRect(front-1,y+12+j*15,w-side+2,1.4);
      }
      const mid = x+w*0.5;
      if (random() < 0.23) {
        // Rooftop pavilion with open columns, curved eaves and finial.
        ctx.fillStyle = ink;
        for (const dx of [-5,0,5]) ctx.fillRect(mid+dx,y-10,1.4,9);
        ctx.fillRect(mid-8,y-11,17,2);
        ctx.fillRect(mid,y-25,1,7);
        ctx.fillStyle = face;
        ctx.beginPath();
        ctx.moveTo(mid-7,y-11);
        ctx.bezierCurveTo(mid-7,y-18,mid-2,y-16,mid,y-22);
        ctx.bezierCurveTo(mid+2,y-16,mid+7,y-18,mid+7,y-11);
        ctx.fill();
        ctx.fillStyle = trim;
        ctx.fillRect(mid-8,y-12,16,1);
      } else if (random()<0.46) {
        ctx.fillStyle = ink;
        ctx.fillRect(mid,y-16,0.8,16);
        ctx.fillRect(mid-5,y-14,10,0.8);
        ctx.fillRect(mid-3,y-11,6,0.7);
      } else {
        ctx.fillStyle = ink;
        ctx.fillRect(mid-4,y-8,9,7);
        ctx.fillRect(mid-3,y-9,7,1);
        ctx.fillStyle = trim;
        ctx.fillRect(mid-4,y-7,1,6);
      }
      x+=w;
    }
    ctx.fillStyle = dusk ? (far?'#f98e5ca8':'#c5838c42') : (far?'#ffefd7bd':'#ffeac34d');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillRect(0,0,400,200);
    ctx.globalCompositeOperation = 'source-over';
  }
  cache.set(dusk,canvas);
  return canvas;
}

export function drawCity(ctx: CanvasRenderingContext2D, dusk: boolean, offset: number) {
  ctx.drawImage(terraces(dusk), -20 + offset * 0.14, 212, 400, 200);
}

export function drawPennant(ctx: CanvasRenderingContext2D, wind: number, time: number, still: boolean) {
  ctx.save();
  ctx.translate(23, 314);
  ctx.fillStyle = '#55342b';
  ctx.fillRect(-0.8,-1,1.6,41);
  ctx.fillStyle = '#ffd577';
  ctx.beginPath();
  ctx.arc(0,-1,2,0,Math.PI*2);
  ctx.fill();
  const span = Math.tanh(wind / 13) * 22;
  const sag = (22-Math.abs(span))*0.8;
  const wave = still ? 0 : Math.sin(time*9)*2;
  ctx.fillStyle = '#d43e28';
  ctx.beginPath();
  ctx.moveTo(0,1);
  ctx.bezierCurveTo(span*0.25, -3, span*0.65, sag+wave+4, span, sag+wave);
  ctx.lineTo(span*0.74, sag+wave+5);
  ctx.lineTo(span, sag+wave+9);
  ctx.bezierCurveTo(span*0.65, sag+wave+13, span*0.25, 6, 0,10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffcc6f';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}
