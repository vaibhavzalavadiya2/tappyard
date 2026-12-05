import { ruins, type V3 } from './level';

export type Milestone = 'broken' | 'tied' | 'rescued' | 'restored';
export type ToolTarget = 'bridge' | 'latch';
export type StoryEvent = 'tied' | 'misaligned' | 'rescued' | 'restored';
const raisedAngle = .97;

/** One rotational degree of freedom. The counterweight raises the span when the thread is cut. */
export class Bridge {
  angle = raisedAngle;
  speed = 0;
  seated = false;
  reset(tied: boolean) {
    this.angle = tied ? 0 : raisedAngle;
    this.speed = 0;
    this.seated = tied;
  }
  get ring(): V3 {
    const [x,y,z]=ruins.hinge;
    return [x,y+.42+ruins.span*Math.sin(this.angle),z+ruins.span*Math.cos(this.angle)];
  }
  step(dt:number, attached:boolean, pulling:boolean, tied:boolean) {
    if(tied)return;
    if(!attached)this.seated=false;
    const target=attached && (pulling || this.seated) ? 0 : raisedAngle;
    this.speed += (15*(target-this.angle)-6.1*this.speed)*dt;
    this.angle = Math.max(0,Math.min(raisedAngle,this.angle+this.speed*dt));
    if(attached && pulling && this.angle<.045)this.seated=true;
  }
}

export class Chapter {
  bridge=new Bridge();
  tool:ToolTarget|null=null;
  latch=0;
  private latchSpeed=0;
  pip:V3=[...ruins.cage];
  constructor(public milestone:Milestone='broken'){this.reset();}
  get tied(){return this.milestone!=='broken';}
  get rescued(){return this.milestone==='rescued'||this.milestone==='restored';}
  reset(player?:V3){
    this.tool=null;
    this.bridge.reset(this.tied);
    this.latch=this.rescued ? 1 : 0;
    this.latchSpeed=0;
    this.pip=this.rescued && player ? [player[0]+.78,player[1]+.65,player[2]+.35] : [ruins.cage[0],ruins.cage[1]+.86,ruins.cage[2]];
  }
  get latchRing():V3{return [ruins.cage[0]+.82,ruins.cage[1]+1.25+this.latch*.95,ruins.cage[2]+.72];}
  follow(dt:number,player:V3,heading:number){
    if(!this.rescued)return;
    const target:V3=[player[0]+.85*Math.cos(heading)+.45*Math.sin(heading),player[1]+.58,player[2]-.85*Math.sin(heading)+.45*Math.cos(heading)];
    const blend=1-Math.exp(-3.7*dt);
    for(const axis of [0,1,2] as const)this.pip[axis]+=(target[axis]-this.pip[axis])*blend;
  }
  step(dt:number,pull:boolean,tie:boolean):StoryEvent|undefined{
    this.bridge.step(dt,this.tool==='bridge',pull,this.tied);
    if(tie && this.tool==='bridge'){
      if(!this.bridge.seated)return 'misaligned';
      this.milestone='tied';this.reset();return 'tied';
    }
    if(this.tied && !this.rescued){
      const target=this.tool==='latch' && pull ? 1 : 0;
      this.latchSpeed+=(28*(target-this.latch)-8.2*this.latchSpeed)*dt;
      this.latch=Math.max(0,Math.min(1,this.latch+this.latchSpeed*dt));
      if(this.latch>=.965){
        this.milestone='rescued';
        this.reset();
        return 'rescued';
      }
    }
  }
}
