import { Vector3 } from 'three'
import { dt, KiteBody, Manja, origin, pech, ray } from './aero'

export type Mode = 'festival' | 'free'
export type Point = { x: number; y: number }
export type Controls = { aim: Point | null; dx: number; dy: number; pull: boolean; slack: boolean }
export const neutral = (): Controls => ({ aim: null, dx: 0, dy: 0, pull: false, slack: false })
export const STEP = dt
export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n))
const approach = (n: number, target: number, speed: number) => n + (target - n) * (1 - Math.exp(-speed * STEP))
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const rivals = ['Aarav', 'Meera', 'Kabir', 'Zoya', 'Dev', 'Isha']
export type FlightEvent = 'cross' | 'hit' | 'warn' | 'dodge' | 'cut' | 'lost' | 'catch' | 'pull' | 'hurt'

export class Flight {
  readonly player = { x: .34, y: .38 }
  readonly rival = { x: .68, y: .28 }
  readonly body = new KiteBody()
  readonly line = new Manja()
  readonly other = new Manja()
  readonly terrace = new Vector3(4.8,3.6,-7)
  readonly opponent = new Vector3()
  edge = .57
  stroke = 0
  feeding = 0
  readonly events: FlightEvent[] = []
  contact: Vector3 | null = null
  time = 0
  age = 0
  heading = 0
  spin = 0
  wind = 0
  tension = .42
  length = 52
  strength = 100
  enemy = 100
  cuts = 0
  warning = false
  attack = 0
  falling = 0
  caught = false
  pulse = 0
  held = 0
  cooldown = 0
  feedback = ''
  feedbackTime = 0
  private slackTime = 0
  private lastPull = false
  private nextStrike = 4.5
  private readonly fallVelocity = new Vector3()
  private saved = false
  constructor(readonly mode: Mode, readonly seed = 0) {
    this.line.shape(origin,this.body.position,this.length,0,5)
    this.flyRival()
  }

  private flyRival() {
    const elevation = .56-this.rival.y*.51
    const azimuth = (this.rival.x-.5)*2.22*this.edge
    ray(azimuth,elevation,this.opponent).multiplyScalar(49).add(this.terrace)
    this.other.shape(this.terrace,this.opponent,49,this.wind, this.attack ? 15 : 4)
  }

  get name() { return rivals[this.cuts % rivals.length] }
  get over() { return this.strength <= 0 }
  get strain() { return this.held > 1.05 || this.length < 17 }
  get hint() {
    if (this.falling) return this.caught ? 'Caught! String repaired' : 'Catch the falling kite to repair'
    if (this.feedbackTime > 0) return this.feedback
    if (this.strain) return 'Release Kheench · give Dheel'
    if (this.mode === 'free') return this.time < 5 ? 'Drag or use arrows to steer' : 'Dheel to turn · Kheench to dive'
    if (this.contact && (this.warning || this.attack > 0)) return 'Hold Dheel to slip their pull'
    if (this.contact) return 'Pecha! Tap Kheench in short pulls'
    return this.cuts % 2 ? 'Fly left across the rival’s string' : 'Drag or steer right to cross strings'
  }

  step(input: Controls) {
    if (this.over) return
    this.time += STEP
    this.feedbackTime -= STEP
    this.age += STEP
    const t = this.time + this.seed
    this.wind = 12 * Math.sin(t * .71) + 6 * Math.cos(t * 1.55) + 7 * Math.sin(t * .32)
    const pull = input.pull && !input.slack
    this.cooldown = Math.max(0, this.cooldown - STEP)
    this.pulse = Math.max(0, this.pulse - STEP)
    if (pull && !this.lastPull && !this.cooldown) {
      this.cooldown = .34
      this.pulse = .2
      this.events.push('pull')
    }
    this.lastPull = pull
    this.slackTime = input.slack ? this.slackTime + STEP : 0
    this.held = pull ? this.held + STEP : Math.max(0, this.held - STEP * (input.slack ? 4 : 2))
    const tug = !input.slack && (pull || this.pulse > 0)
    const reel = input.slack ? 16 : tug ? -10 : (52 - this.length) * .42
    const before = this.length
    this.length = clamp(before + reel * STEP, 12, 96)
    const rate = (this.length-before)/STEP
    this.feeding = approach(this.feeding, input.slack ? 1 : 0, 12)
    const yank = this.pulse > 0 ? 1 : pull ? .55+.4*Math.cos(15*this.held) : 0
    this.stroke = approach(this.stroke, input.slack ? 0 : yank, 19)

    // Pointing commands a bearing, never a position. The sail rotates freely
    // under slack and locks onto its current bearing as the line goes taut.
    const { player: k } = this
    const x = input.aim ? input.aim.x - k.x : input.dx
    const y = input.aim ? input.aim.y - k.y : input.dy
    const steer = clamp(Math.hypot(x, y) * (input.aim ? 8 : 1))
    const target = steer > .08 ? Math.atan2(x, -y) : tug ? this.heading : this.wind * .015
    const torque = input.slack && steer < .08 ? (this.wind >= 0 ? 4 : -4) :
      clamp(wrap(target - this.heading) * (input.slack ? 14 : tug ? 4 : 9), -7, 7)
    this.spin = approach(this.spin, torque, 17)
    this.heading = wrap(this.heading + this.spin * STEP)
    this.body.advance(t,this.wind,this.heading,this.spin,steer,input.slack,tug,this.length,rate,this.edge)
    this.tension = this.body.tension
    this.line.shape(origin,this.body.position,this.length,this.wind,this.body.load)
    k.x = .5 + this.body.azimuth / (2.35*this.edge)
    k.y = (.78-this.body.elevation*1.04)
    if (this.mode === 'free') return

    if (this.falling > 0) {
      this.falling -= STEP
      // The cut sail loses lift, drifts with the gust and tumbles down.
      const v = this.fallVelocity
      v.x = approach(v.x,this.wind/4 + Math.sin(t*6)*2,2)
      v.y = approach(v.y,-8.3,1.2)
      v.z = approach(v.z,1.8,.9)
      this.opponent.addScaledVector(v,STEP)
      if (!this.caught && this.falling < 2.1 && this.body.position.distanceTo(this.opponent) < 4.5) {
        this.caught = true
        this.strength = Math.min(100, this.strength + 22)
        this.events.push('catch')
      }
      if (this.falling <= 0) {
        this.falling = this.age = 0
        this.nextStrike = 4.8 - Math.min(1.6, this.cuts * .16)
        // Rivals launch from opposite terraces. A player parked against
        // either edge must turn around to contest the next line.
        this.terrace.x = this.cuts % 2 ? -4.8 : 4.8
        this.rival.x = this.cuts % 2 ? .2 : .8
        this.rival.y = .2
        this.caught = false
        this.enemy = 100
        this.flyRival()
      }
      return
    }
    this.duel(input.slack, tug)
  }

  private duel(slack: boolean, tug: boolean) {
    const difficulty = Math.min(1, this.cuts / 9)
    const a = this.age * (1 + difficulty * .55)
    const sweep = .46 + .26 * Math.cos(a * .88) + .06 * Math.sin(a * 2.3 + this.cuts)
    const targetX = this.cuts % 2 ? 1 - sweep : sweep
    this.rival.x = approach(this.rival.x, targetX, 3)
    this.rival.y = approach(this.rival.y, .315 + .105 * Math.sin(a * 1.45 + this.cuts), 3)
    this.flyRival()
    const last = this.contact
    this.contact = pech(this.line, this.other, !!last)
    if (this.contact && !last) this.events.push('cross')
    if (!this.warning && this.age >= this.nextStrike - .95 && !this.attack) {
      this.saved = false
      this.warning = true
      if (this.contact) this.events.push('warn')
    }
    if (this.age >= this.nextStrike) {
      this.attack = .65
      this.warning = false
      this.nextStrike += 4.2 - difficulty * 1.45
    }
    this.attack = Math.max(0, this.attack - STEP)
    if (this.strain && tug) this.strength -= 25 * STEP
    if (this.contact || (last && slack)) {
      if ((this.attack || this.warning) && slack && this.slackTime <= .45 && !this.saved) {
        this.saved = true
        this.enemy -= 24
        this.feedback = 'Clean slip! Their string took damage'
        this.feedbackTime = 1
        this.events.push('dodge')
      }
      if (!slack && !(this.saved && this.attack)) {
        this.strength -= STEP * (this.attack ? 52 + difficulty * 25 : 3 + difficulty * 3)
        if (this.attack > .64) {
          this.feedback = 'Rival pulling! Hold Dheel'
          this.feedbackTime = .6
          this.events.push('hurt')
        }
        if (tug && !this.strain && !this.attack) {
          const bite = this.pulse > 0 ? 180 : 36
          this.enemy -= STEP * bite * (.5 + .62 * this.tension) / (1 + difficulty * .6)
          if (this.pulse > .195) this.events.push('hit')
        }
      }
    }
    if (this.over) {
      this.strength = 0
      this.events.push('lost')
    } else if (this.enemy <= 0) {
      this.contact = null
      this.enemy = this.attack = 0
      this.warning = false
      this.cuts++
      this.fallVelocity.set(this.cuts%2 ? -2 : 2,-.5,0)
      this.falling = 2.4
      this.events.push('cut')
    }
  }
}
