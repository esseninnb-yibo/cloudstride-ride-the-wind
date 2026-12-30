import { approach, clamp } from '../core/math.js';
import { hangs } from '../core/course.js';
import { Fingers } from './fingers.js';
const LEVEL = 2, FULL = 20;       // degrees: held level enough to go straight, and tilted for a full lean
/** How much lower the right edge of the picture hangs than the left one, in degrees, whether the phone lies flat or stands upright, and whichever side is up. beta, gamma: what the phone tells, angle: how its picture is turned. */
export function slant(beta, gamma, angle = 0) { const r = Math.PI / 180, x = Math.cos(beta * r) * Math.sin(gamma * r), y = Math.sin(beta * r), d = { 90: y, 180: -x, 270: -y }[(angle + 360) % 360] ?? x; return Math.asin(clamp(d, -1, 1)) / r; }
/**
 * One verb pair, many hands: keys, one thumb, mouse, gamepad, a tilting phone, or you in front of a camera.
 * read() gives { lean: -1..1, leap: held, open: the cloak is held open without a new leap, down: duck }.
 */
export class Input {
  constructor(stage) {
    this.stage = stage; this.scheme = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys'; this.keys = new Set(); this.live = false; this.lean = 0; this.fingers = new Fingers(); this.mouse = { x: 0, down: false, low: false, on: false }; this.cut = false; this.tiltOn = false; this.tilt = null; this.coast = 0; this.onScheme = null; this.onAction = null; this.padWas = {}; this.home = this.scheme; this.eye = null; this.handsAt = this.padAt = -1e4;
    const left = ['KeyA', 'ArrowLeft'], right = ['KeyD', 'ArrowRight'], leap = ['Space', 'KeyW', 'ArrowUp'], down = ['KeyS', 'ArrowDown']; this.map = new Map([...down.map((k) => [k, 'down']), ...left.map((k) => [k, 'left']), ...right.map((k) => [k, 'right']), ...leap.map((k) => [k, 'leap'])]);
    addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement) return; const a = this.map.get(e.code); if (a && this.live) { e.preventDefault(); this.keys.add(a); this.use('keys'); } if (!e.repeat) this.onAction?.(e.code, e); }); addEventListener('keyup', (e) => { const a = this.map.get(e.code); if (a) this.keys.delete(a); }); addEventListener('blur', () => this.release());
    stage.addEventListener('pointerdown', (e) => this.down(e)); addEventListener('pointermove', (e) => this.move(e)); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => this.up(e)); stage.addEventListener('contextmenu', (e) => e.preventDefault()); stage.addEventListener('touchstart', (e) => { if (this.live) e.preventDefault(); }, { passive: false });
  }
  /** The player steers with the body or a hand, seen by the camera (eye). */
  get watched() { return this.scheme === 'body' || this.scheme === 'hand'; }
  watch(camera) { this.eye = camera; if (camera) this.use(camera.kind); else if (this.watched) this.use(this.home); }
  use(scheme) { if (this.scheme === scheme) return; this.scheme = scheme; if (scheme !== 'mouse') this.mouse.on = false; this.onScheme?.(scheme); }
  /** The phone itself is the stick, and the thumbs only leap and fly. */
  get tilted() { return this.tiltOn && this.tilt !== null; }
  /** Somebody holds something right now, although nothing new may happen. */
  get busy() { return !!(this.keys.size || this.fingers.size || this.mouse.down || this.mouse.low) || performance.now() - this.padAt < 500; }
  /** Whose words tell you what to do. */
  get words() { return this.scheme === 'touch' && this.tilted ? 'tilt' : this.scheme; }
  release() { this.keys.clear(); this.fingers.clear(); this.mouse.down = this.mouse.low = false; }
  /** coast: for so many seconds the cloak stays open by itself, until your hands are back from the button. */
  start(coast = 0) { this.live = true; this.release(); this.lean = 0; this.coast = coast; if (this.eye) this.use(this.eye.kind); }
  stop() { this.live = false; this.release(); }
  down(e) {
    if (!this.live) return; try { this.stage.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    if (e.pointerType === 'mouse') { this.use('mouse'); this.mouse.on = true; this.mouse.x = e.clientX; this.click(e, true); return; }
    this.use('touch'); this.fingers.down(e.pointerId, e.clientX, e.clientY);
  }
  click(e, on) { if (e.button === 0) this.mouse.down = on; else if (e.button === 2) this.mouse.low = on; }
  /** While one button of the mouse is held, the others report as a move. */
  move(e) { if (e.pointerType === 'mouse') { this.mouse.x = e.clientX; if (e.button >= 0 && this.live && this.mouse.on) this.click(e, !!(e.buttons & (e.button === 2 ? 2 : 1))); } else this.fingers.move(e.pointerId, e.clientX, e.clientY); }
  up(e) { if (e.pointerType !== 'mouse') this.fingers.up(e.pointerId, e.clientX, e.clientY, this.live && e.type === 'pointerup'); else this.mouse.down = this.mouse.low = false; }
  /** Steer by tilting the phone. Some phones ask first, and only right after a tap. Gives '' when all is well, or why it does not work: 'denied', or 'none' when there is nothing to feel. */
  async enableTilt(on) {
    const turn = this.turn = {}, D = window.DeviceOrientationEvent; this.tiltOn = false; if (on) {
      let answer = 'granted'; if (!D) return 'none'; try { if (D.requestPermission) answer = await D.requestPermission(); } catch { answer = ''; } if (turn !== this.turn) return ''; if (answer !== 'granted') return 'denied';
      if (!this.tiltBound) { this.tiltBound = true; addEventListener('deviceorientation', (e) => { if (e.beta !== null && e.gamma !== null) this.tilt = slant(e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0); }); }       // the last value is kept: a phone that lies still has nothing new to tell
      for (let i = 0; i < 24 && this.tilt === null && turn === this.turn; i++) await new Promise((r) => setTimeout(r, 50)); if (turn !== this.turn) return ''; if (this.tilt === null) return 'none'; this.tiltOn = true;
    }
    this.onScheme?.(this.scheme); return '';
  }
  pad() {
    const p = navigator.getGamepads ? [...navigator.getGamepads()].find((g) => g && g.connected) : null; if (!p) return null; const x = Math.abs(p.axes[0]) > .16 ? p.axes[0] : (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0), leap = !!(p.buttons[0]?.pressed || p.buttons[7]?.pressed), low = !!(p.buttons[6]?.pressed || p.buttons[13]?.pressed || p.axes[1] > .6); if (x || leap || low) { this.use('pad'); this.padAt = performance.now(); }
    for (const [i, code] of [[0, 'Enter'], [1, 'Escape'], [9, 'KeyP'], [3, 'KeyR']]) { const d = !!p.buttons[i]?.pressed, was = this.padWas[i]; this.padWas[i] = d; if (d && !was) this.onAction?.(code, null); }
    const way = Math.abs(x) > .5 ? Math.sign(x) : 0; if (way && way !== this.padWas.way) this.onAction?.(way < 0 ? 'ArrowLeft' : 'ArrowRight', null); this.padWas.way = way; return { x, leap, low };
  }
  read(dt, run = null) {
    const pad = this.pad(), k = this.keys, f = this.fingers; let want = 0, leap = false, open = false, low = false, wide = false, rate = 15; if (run) { f.air = !run.grounded; f.sky = !!run.sky; const beam = run.course?.obstacles.find((o) => hangs(o) && o.s > run.s && o.s < run.s + run.v * 1.6); f.wary = !!beam && !(run.floorAt && (!run.floorAt(run.s, run.x, .6) || run.edgeAhead(beam.s - run.s))); }       // not while there is still a gap to leap over
    f.tilted = this.tilted; if (this.eye) this.eye.reader.wary = f.wary;
    // Whoever touches something steers. With hands off, the first clear move brings the camera back.
    if (this.eye) { const now = performance.now(), r = this.eye.reader; if (k.size || f.size || this.mouse.down || this.mouse.low || pad?.x || pad?.leap || pad?.low) this.handsAt = now; else if (this.scheme !== this.eye.kind && now - this.handsAt > 700 && (Math.abs(r.lean) > .35 || r.held || r.down)) this.use(this.eye.kind); }
    if (this.watched) { const r = this.eye?.reader; want = r?.lean || 0; leap = !!r?.held; low = !!r?.down && !(this.scheme === 'hand' && !f.wary && run?.grounded && run.edgeAhead?.(run.v * .5)); wide = !!r?.wings; rate = 30; }       // a hand that flicks open at an edge often nods as well: there it means the leap
    else if (this.scheme === 'keys') { want = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0); leap = k.has('leap'); low = k.has('down'); }
    else if (this.scheme === 'pad' && pad) { want = clamp(pad.x * 1.1, -1, 1); leap = pad.leap; low = pad.low; rate = 30; }
    else if (this.scheme === 'mouse') { const o = (this.mouse.x - innerWidth / 2) / (Math.min(innerWidth, 1400) * .24); want = Math.abs(o) < .08 ? 0 : clamp(o, -1, 1); leap = this.mouse.down || k.has('leap'); low = this.mouse.low || k.has('down'); rate = 24; }
    else { ({ want, leap, open, low } = f.read(dt)); if (this.tilted) want = Math.sign(this.tilt) * clamp((Math.abs(this.tilt) - LEVEL) / (FULL - LEVEL)); rate = 24; }
    // Going down closes the cloak: in open sky for as long as you hold it, over the path until you open it anew, or you would leap again as soon as you land.
    if (!leap) this.cut = false; else if (low && !this.watched && run && !run.grounded) { if (!run.sky) this.cut = true; leap = open = false; } if (this.cut) leap = false;
    if (this.coast > 0) { this.coast = leap || open ? 0 : this.coast - dt; open = true; }
    this.lean = Math.abs(want - this.lean) < .004 ? want : approach(this.lean, want, rate, dt); return { lean: this.lean, leap, open, down: low, wide };
  }
}
