import type { FrameInput } from './simulation';

const movement = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowLeft',
  'ArrowDown',
  'ArrowRight',
]);
export class Controls {
  keys = new Set<string>();
  stick = { x: 0, y: 0 };
  jump = false;
  thread = false;
  pull=false;
  tie=false;
  interact=false;
  key(code: string, down: boolean, repeat = false) {
    if (movement.has(code)) {
      if (down) this.keys.add(code);
      else this.keys.delete(code);
      return true;
    }
    if(code==='KeyF'){this.pull=down;return true;}
    if (!['Space','KeyE','KeyQ','Enter'].includes(code)) return false;
    if (down && !repeat) {
      if (code === 'Space') this.jump = true;
      else if(code==='KeyE') this.thread = true;
      else if(code==='KeyQ') this.tie=true;
      else this.interact=true;
    }
    return true;
  }
  reset() {
    this.keys.clear();
    this.stick = { x: 0, y: 0 };
    this.jump = this.thread = false;
    this.pull=this.tie=this.interact=false;
  }
  sample(yaw: number): FrameInput {
    const has = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b));
    const right = this.stick.x + has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft');
    const back = this.stick.y + has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp');
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const frame = {
      x: right * c + back * s,
      z: back * c - right * s,
      jump: this.jump,
      thread: this.thread,
      pull:this.pull, tie:this.tie, interact:this.interact,
    };
    this.jump = this.thread = false;
    this.tie=this.interact=false;
    return frame;
  }
}
