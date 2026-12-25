import { approach, clamp } from '../core/math.js';
/**
 * One verb pair, many hands: keys, one thumb, mouse, gamepad, a tilting phone, or you in front of a camera.
 * read() gives { lean: -1..1, leap: held }.
 */
export class Input {
  constructor(stage) {
    this.stage = stage; this.scheme = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys'; this.keys = new Set(); this.live = false; this.lean = 0; this.touches = new Map(); this.mouse = { x: 0, down: false, on: false }; this.tiltOn = false; this.tilt = 0; this.press = 0; this.onScheme = null; this.onAction = null; this.padWas = {}; this.home = this.scheme; this.eye = null; this.handsAt = -1e4;
    const left = ['KeyA', 'ArrowLeft'], right = ['KeyD', 'ArrowRight'], leap = ['Space', 'KeyW', 'ArrowUp']; this.map = new Map([...left.map((k) => [k, 'left']), ...right.map((k) => [k, 'right']), ...leap.map((k) => [k, 'leap'])]);
    addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement) return; const a = this.map.get(e.code); if (a && this.live) { e.preventDefault(); this.keys.add(a); this.use('keys'); } if (!e.repeat) this.onAction?.(e.code, e); }); addEventListener('keyup', (e) => { const a = this.map.get(e.code); if (a) this.keys.delete(a); }); addEventListener('blur', () => this.release());
    stage.addEventListener('pointerdown', (e) => this.down(e)); addEventListener('pointermove', (e) => this.move(e)); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => this.up(e)); stage.addEventListener('contextmenu', (e) => e.preventDefault()); stage.addEventListener('touchstart', (e) => { if (this.live) e.preventDefault(); }, { passive: false });
  }
  /** The player steers with the body or a hand, seen by the camera (eye). */
  get watched() { return this.scheme === 'body' || this.scheme === 'hand'; }
  watch(camera) { this.eye = camera; if (camera) this.use(camera.kind); else if (this.watched) this.use(this.home); }
  use(scheme) { if (this.scheme === scheme) return; this.scheme = scheme; if (scheme !== 'mouse') this.mouse.on = false; this.onScheme?.(scheme); }
  release() { this.keys.clear(); this.touches.clear(); this.mouse.down = false; }
  start() { this.live = true; this.release(); this.lean = 0; this.tap = 0; if (this.eye) this.use(this.eye.kind); }
  stop() { this.live = false; this.release(); }
  down(e) {
    if (!this.live) return; try { this.stage.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    if (e.pointerType === 'mouse') { this.use('mouse'); this.mouse.on = true; this.mouse.x = e.clientX; if (e.button === 0) this.mouse.down = true; return; }
    this.use('touch'); const steering = [...this.touches.values()].some((t) => t.kind === 'lean'), wide = innerWidth > innerHeight; const kind = steering || (wide && e.clientX > innerWidth * .62) ? 'leap' : 'lean'; this.touches.set(e.pointerId, { kind, at: performance.now(), from: [e.clientX, e.clientY], x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), leap: kind === 'leap', trail: [[performance.now(), e.clientY]] });
    if (kind === 'leap') this.press = 1;
  }
  move(e) {
    if (e.pointerType === 'mouse') { this.mouse.x = e.clientX; return; } const t = this.touches.get(e.pointerId); if (!t) return; t.x = e.clientX; t.y = e.clientY; if (t.kind !== 'lean') return;
    const reach = this.reach; if (t.x - t.x0 > reach) t.x0 = t.x - reach; if (t.x0 - t.x > reach) t.x0 = t.x + reach;       // the stick follows the thumb
    // A flick is measured from the lowest place of the last quarter second. The place where the thumb rested counts too: a slow phone may report the whole flick in one piece.
    const now = performance.now(), trail = t.trail; trail.push([now, t.y]); while (trail[1][0] < now - 260) trail.shift(); if (!t.leap && Math.max(...trail.map((p) => p[1])) - t.y > 34) { t.leap = true; this.tap = .2; } else if (t.leap && t.y > t.top + 24) this.rest(t); t.top = t.leap ? Math.min(t.top ?? t.y, t.y) : undefined;
  }
  /** A steering thumb that has leapt is ready for its next flick: after pulling back a little, or once the feet are down. */
  rest(t) { t.leap = false; t.top = undefined; t.trail = [[performance.now(), t.y]]; }
  landed() { for (const t of this.touches.values()) if (t.kind === 'lean' && t.leap) this.rest(t); }
  up(e) { if (e.pointerType === 'mouse') { if (e.button === 0 || e.type === 'pointercancel') this.mouse.down = false; return; } const t = this.touches.get(e.pointerId); if (this.live && e.type === 'pointerup' && t?.kind === 'lean' && !t.leap && performance.now() - t.at < 220) { const dx = Math.abs(e.clientX - t.from[0]), up = t.from[1] - e.clientY; if (Math.hypot(dx, up) < 12 || (up > 10 && up > dx)) this.tap = .2; } this.touches.delete(e.pointerId); } // a tap, or a short swipe up
  get reach() { return clamp(Math.min(innerWidth, innerHeight) * .16, 44, 96); }
  async enableTilt(on) {
    if (!on) { this.tiltOn = false; return true; } try { const D = window.DeviceOrientationEvent; if (!D) return false; if (D.requestPermission && await D.requestPermission() !== 'granted') return false; } catch { return false; }
    if (!this.tiltBound) { this.tiltBound = true; addEventListener('deviceorientation', (e) => { if (e.gamma === null) return; const a = (screen.orientation?.angle ?? window.orientation ?? 0) % 360; this.tilt = a === 90 ? e.beta : a === 270 || a === -90 ? -e.beta : e.gamma; }); } this.tiltOn = true; return true;
  }
  pad() {
    const p = navigator.getGamepads ? [...navigator.getGamepads()].find((g) => g && g.connected) : null; if (!p) return null; const x = Math.abs(p.axes[0]) > .16 ? p.axes[0] : (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0), leap = !!(p.buttons[0]?.pressed || p.buttons[7]?.pressed); if (x || leap) this.use('pad');
    for (const [i, code] of [[0, 'Enter'], [1, 'Escape'], [9, 'KeyP'], [3, 'KeyR']]) { const d = !!p.buttons[i]?.pressed; if (d && !this.padWas[i]) this.onAction?.(code, null); this.padWas[i] = d; } return { x, leap };
  }
  read(dt) {
    const pad = this.pad(); let want = 0, leap = false, rate = 15; const k = this.keys;
    // Whoever touches something steers. With hands off, the first clear move brings the camera back.
    if (this.eye) { const now = performance.now(), r = this.eye.reader; if (k.size || this.touches.size || this.mouse.down || pad?.x || pad?.leap) this.handsAt = now; else if (this.scheme !== this.eye.kind && now - this.handsAt > 700 && (Math.abs(r.lean) > .35 || r.held)) this.use(this.eye.kind); }
    if (this.watched) { const r = this.eye?.reader; want = r?.lean || 0; leap = !!r?.held; rate = 30; }
    else if (this.scheme === 'keys') { want = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0); leap = k.has('leap'); }
    else if (this.scheme === 'pad' && pad) { want = clamp(pad.x * 1.1, -1, 1); leap = pad.leap; rate = 30; }
    else if (this.scheme === 'mouse') { const o = (this.mouse.x - innerWidth / 2) / (Math.min(innerWidth, 1400) * .24); want = Math.abs(o) < .08 ? 0 : clamp(o, -1, 1); leap = this.mouse.down || k.has('leap'); rate = 24; }
    else { for (const t of this.touches.values()) { if (t.kind === 'lean') { const o = (t.x - t.x0) / this.reach; want = Math.abs(o) < .10 ? 0 : clamp(o * 1.08, -1, 1); if (t.leap) leap = true; } else leap = true; } if (this.tap > 0) { this.tap -= dt; leap = true; } if (this.tiltOn && !want) { const o = this.tilt / 22; want = Math.abs(o) < .12 ? 0 : clamp(o, -1, 1); } rate = 24; }
    if (this.press) { leap = true; this.press = 0; } this.lean = Math.abs(want - this.lean) < .004 ? want : approach(this.lean, want, rate, dt); return { lean: this.lean, leap };
  }
}
