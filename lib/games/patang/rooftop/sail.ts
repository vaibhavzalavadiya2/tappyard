export const sails = [
  {name:'Suraj', light:'#ff9e12', main:'#fa3816', dark:'#af0919', tip:'#541024'},
  {name:'Neel', light:'#39f3ff', main:'#0090f3', dark:'#1652a7', tip:'#092243'},
  {name:'Gulal', light:'#ffafd5', main:'#f32b85', dark:'#af1363', tip:'#4a124c'},
  {name:'Panna', light:'#a9ef55', main:'#02bd87', dark:'#00877a', tip:'#003e4f'},
]
type Brush = CanvasRenderingContext2D
const ivory = '#fff3c3'
const tau = Math.PI * 2
function stroke(c: Brush, path: Path2D, color: string, width: number) {
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke(path)
}

// Reuse a seamless grain tile. Painting thousands of tiny rectangles for
// each new sail used to dominate the main thread on the first frame.
function paperGrain(c: Brush) {
  const tile = document.createElement('canvas')
  tile.width=tile.height=128
  const brush = tile.getContext('2d')!
  let seed = 88
  const rnd = () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296)
  for (let i=0;i<520;i++) {
    brush.fillStyle = rnd() > .45 ? '#fffac51c' : '#4b141a19'
    brush.fillRect(rnd()*128,rnd()*128,.5+rnd()*6,rnd()*2)
  }
  return c.createPattern(tile,'repeat')
}

let grain: CanvasPattern | null = null

// Paint tissue once. Coordinates run from -500 to 500 with the knot at the origin.
export function makePaper(index: number, resolution = 1024) {
  const surface = document.createElement('canvas')
  surface.width = surface.height = resolution
  const c = surface.getContext('2d')!
  c.scale(resolution/1024,resolution/1024)
  c.translate(512,512)
  const s = sails[index]
  const paper = new Path2D('M0 -500 Q230 -250 500 -26 Q233 185 0 460 Q-223 185 -500 -26 Q-230 -250 0 -500Z')
  c.save()
  c.clip(paper)
  const tint = c.createRadialGradient(-115,115,10,0,-40,580)
  tint.addColorStop(0,s.light)
  tint.addColorStop(.54,s.main)
  tint.addColorStop(1,s.dark)
  c.fillStyle = tint
  c.fillRect(-510,-510,1020,1020)
  c.fillStyle = s.tip
  c.fill(new Path2D('M-515 -300 Q-255 135 0 255 Q255 135 515 -300 L510 500 H-515Z'))
  c.fillStyle = ivory
  c.fill(new Path2D('M-515 -309 Q-255 126 0 246 Q255 126 515 -309 L515 -253 Q255 159 0 286 Q-255 159 -515 -253Z'))
  c.fillStyle = s.dark
  c.fill(new Path2D('M0 310 L175 470 H-175Z'))
  c.fillStyle = ivory
  c.fill(new Path2D('M-100 -525 L0 -355 L100 -525Z'))
  c.beginPath()
  c.arc(0,-43,134,0,tau)
  if(index%2) c.arc(0,-76,116,0,tau,true)
  c.fill('evenodd')
  for (let i=0;i<32;i++) {
    c.save()
    c.translate(0,-43)
    c.rotate(i*tau/32)
    c.fill(new Path2D(i%2 ? 'M-4 148 L0 163 L4 148Z' : 'M-7 148 L0 190 L7 148Z'))
    c.restore()
  }

  let seed = 88
  const rnd = () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296)
  grain ??= paperGrain(c)
  if (grain) {
    c.fillStyle = grain
    c.fillRect(-500,-500,1000,1000)
  }
  for(const side of [-1,1]) {
    c.save()
    c.scale(side,1)
    const sheen = c.createLinearGradient(0,0,470,0)
    sheen.addColorStop(0,'#4d070945')
    sheen.addColorStop(.15,'#fcfaa51a')
    sheen.addColorStop(.8,side===1?'#42142a42':'#fff0aa24')
    sheen.addColorStop(1,'#52142866')
    c.fillStyle = sheen
    c.fillRect(0,-510,510,1020)
    for(let i=0;i<105;i++) {
      const x = rnd()*490
      const y = rnd()>.5 ? 445-x*.97 : -500+x*.94
      c.fillStyle = rnd()>.5 ? '#45081212' : '#fffbc715'
      c.beginPath()
      c.moveTo(x,y)
      c.lineTo(x+3+rnd()*10,y)
      c.lineTo(x*.71 + rnd()*75,y*(.25+rnd()*.7))
      c.fill()
    }
    c.restore()
  }
  stroke(c,paper,'#751620aa',18)
  stroke(c,paper,'#fff2b6d9',7)
  c.restore()
  const bow = new Path2D('M-500 -26 Q0 -508 500 -26 M0 -500 V460')
  stroke(c,bow,'#391d21a8',10)
  stroke(c,bow,'#ad622b',5.5)
  stroke(c,bow,'#ffd586',2)
  c.fillStyle = s.tip
  c.fill(new Path2D('M0 374 L-112 476 Q0 445 112 476Z'))
  stroke(c,new Path2D('M-89 457 Q0 430 89 457'),'#ffd981',9)
  for(const y of [-266,110]) {
    c.fillStyle = '#401a25'
    c.fillRect(-10,y-6,20,12)
    c.fillStyle = ivory
    c.fillRect(-8,y-2,16,4)
  }
  return surface
}

// Curve the paper across the bamboo bow. Project strips independently to
// shorten the far wing as the sail banks, keeping the bridle fixed.
export function drawSail(c: Brush, paper: HTMLCanvasElement, index: number, x: number, y: number,
  width: number, roll: number, bank: number, t: number) {
  c.save()
  c.translate(x,y)
  c.rotate(roll)
  c.scale(width/1024, width/1024)
  const strips = width > 190 ? 64 : 24
  const step = 1024 / strips
  const sourceStep = paper.width / strips
  const projected = (u: number) => u * (1 - .28 * bank * bank + .23 * bank * u/512)
  for(let i=0; i<strips; i++) {
    const u = i*step - 512
    const edge = Math.abs(u/512)
    const billow = edge*edge*(37 + 13 * Math.sin(t*5+u*.004)) + edge*4*Math.sin(t*13+u*.023)
    const h = 1024 - 78*edge*edge + 24*bank*u/512
    c.drawImage(paper,i*sourceStep,0,sourceStep,paper.height,projected(u),-h/2+billow,projected(u+step)-projected(u)+.8,h)
  }
  const s = sails[index]
  for(let i=-9; i<=9; i++) {
    const sway = 35*Math.sin(t*6+i*.28)+18*Math.cos(t*11+i*.6)
    c.beginPath()
    c.moveTo(i*8,451)
    c.quadraticCurveTo(i*11+sway*.3,506,i*13+sway,558-5*Math.abs(i)+10*Math.sin(i+t*9))
    c.lineWidth = 10
    c.strokeStyle = i%3 ? s.main : ivory
    c.stroke()
  }
  const knot = new Path2D('M0 -265 L0 0 L0 110')
  c.transform(1,0,-.12*bank,1,0,0)
  stroke(c,knot,'#fff7d4de',2.4)
  c.restore()
}
