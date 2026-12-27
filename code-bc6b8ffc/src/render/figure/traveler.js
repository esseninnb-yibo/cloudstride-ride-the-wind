import * as T from '../../../vendor/three.module.js';
import { Cape } from './soft.js';
import { bareCape, capeMaterial } from './cloak.js';
import { approach, clamp } from '../../core/math.js';
import { CLOAKS } from '../../data/cloaks.js';

export const TRAVELERS = [
  { id: 'aerin', gender: 'boy', eyes: 0x519ab7, cloth: 0x2f6a60, lining: 0x16413f, trim: '#f0cd84', hair: [0xe0b058, 0x9a6a30, 0xffe6ae], skin: 0xf2c8aa, legs: 0x3c4140, cape: { length: 1.08, bottom: 1.34 } },
  { id: 'lyra', gender: 'girl', eyes: 0x69a78a, cloth: 0x7cc3b4, lining: 0x3d8a80, trim: '#fff0c0', hair: [0xecca86, 0xb48c4a, 0xfff2cc], skin: 0xf7d3b6, legs: 0xe6dac3, cape: { length: .98, bottom: 1.36 } },
  { id: 'faye', gender: 'girl', eyes: 0x4bada4, cloth: 0xcf5f4c, lining: 0x7e2f33, trim: '#ffd98c', hair: [0xe0a548, 0x9a6526, 0xffdc92], skin: 0xf6ccae, legs: 0xf1c9aa, cape: { length: .80, bottom: 1.18 } },
];
// One step of a run, from the moment the foot lands: thigh, knee and ankle in degrees. The foot is down for the first fifth.
const STEP = [[0, 28, 18, 4], [.06, 14, 32, 14], [.12, -2, 30, 10], [.18, -20, 16, -22], [.27, -27, 38, -28], [.38, -15, 82, -18], [.50, 14, 108, -6], [.62, 44, 100, 2], [.74, 58, 74, 6], [.86, 50, 36, 6], [.95, 36, 18, 5], [1, 28, 18, 4]], N = 64, WALK = [1, 2, 3].map((c) => { let a = Float32Array.from({ length: N }, (_, i) => { const t = i / N, n = STEP.findIndex((r) => r[0] > t), [x, y] = [STEP[n - 1], STEP[n]]; return (x[c] + (y[c] - x[c]) * (t - x[0]) / (y[0] - x[0])) / 57.3; }); for (let r = 0; r < 3; r++) a = a.map((v, i) => v * .5 + (a[(i + 1) % N] + a[(i + N - 1) % N]) * .25); return a; });
const stepAt = (c, t) => { const u = (t - Math.floor(t)) * N, i = Math.floor(u) % N, a = WALK[c]; return a[i] + (a[(i + 1) % N] - a[i]) * (u - Math.floor(u)); };
/** One traveler: the poses, the cloak and the air around them. `build` makes the body: ./model.js the sculpted one, ./drawn.js the one drawn by code. bare: without paint on the cloak, for ./spirit.js. */
export class Traveler {
  constructor(id, cloak, build, { bare = false } = {}) {
    const own = TRAVELERS.find((c) => c.id === id) || TRAVELERS[0], woven = cloak?.cloth ? cloak : CLOAKS[cloak]; this.cloak = cloak; const config = this.config = cloak && woven ? { ...own, cloth: woven.cloth, lining: woven.lining, trim: woven.trim, dyed: true } : { ...own }, root = this.root = new T.Group(), body = this.body = new T.Group(); root.add(body);
    this.thigh = .41; this.shin = .51; this.made = build(this, config);          // sets head, skull, legs, knees, ankles, arms, elbows, wrists and hair
    this.cape = new Cape(bare ? bareCape() : capeMaterial(config), this.made.cape); root.add(this.cape.mesh); if (this.hair) root.add(this.hair.mesh);
    this.w = { run: 1, idle: 0, leap: 0, fall: 0, glide: 0, soar: 0, dive: 0, ride: 0, duck: 0, hit: 0, cheer: 0, tumble: 0, follow: 0 }; this.you = { left: 0, right: 0, open: 0 }; this.pose = new Float32Array(23); this.tmp = new Float32Array(23); this.air = new T.Vector3(); this.phase = 0; this.squash = 0; this.hands = [new T.Vector3(), new T.Vector3()]; this.m = new T.Matrix4(); this.h = new T.Matrix4(); this.inv = new T.Matrix4();
  }
  // Pose slots: 0 pitch 1 yaw 2 height 3-5 head | per leg: swing, spread, knee, ankle (6-9, 10-13) | per arm: swing, spread, elbow (14-16, 17-19) | 20-21 arm twist | 22 back
  static POSES = {
    run(o, p, { k, thigh, shin }) {
      o[0] = -.13 - .10 * k; o[1] = Math.sin(p) * .13; const wide = .78 + .22 * k, turn = p / (Math.PI * 2) + .5;
      for (let i = 0; i < 2; i++) { const q = p + i * Math.PI, at = turn + i * .5, j = 6 + i * 4, m = 14 + i * 3; o[j] = stepAt(0, at) * wide; o[j + 2] = -stepAt(1, at) * (.88 + .12 * k); o[j + 3] = stepAt(2, at); o[m] = -Math.sin(q) * (.72 + .3 * k) + .06; o[m + 1] = .17; o[m + 2] = 1.32 + .25 * Math.sin(q); }
      o[2] = (thigh + shin) * .0415 * Math.cos((turn - .27) * Math.PI * 4); o[3] = .13 + .08 * k; o[4] = -o[1] * .7;
    },
    idle(o, p, { time }) { o[0] = .01; o[2] = Math.sin(time * 1.7) * .005; o[7] = o[11] = .04; o[8] = o[12] = -.04; o[14] = .10 + Math.sin(time * .8) * .03; o[17] = -.05; o[15] = o[18] = .12; o[16] = .28; o[19] = .22; o[4] = Math.sin(time * .43) * .10; o[3] = .02; },
    /** Does what the player in front of the camera does. */
    follow(o, p, info) { Traveler.POSES.idle(o, p, info); const y = info.you, k = 1 - y.open; o[14] = o[17] = .05; o[15] = Math.max(.12, y.left / 57.3); o[18] = Math.max(.12, y.right / 57.3); o[16] = .28 * k + .05; o[19] = .22 * k + .05; o[0] = -.10 * y.open; o[3] = .02 + .08 * y.open; },
    leap(o) { o[0] = -.10; o[2] = .02; o[6] = 1.15; o[8] = -1.35; o[9] = -.1; o[10] = -.62; o[12] = -.62; o[13] = -.5; o[14] = -.55; o[15] = .95; o[16] = .35; o[17] = .85; o[18] = 1.05; o[19] = .35; o[3] = .16; },
    fall(o, p, { time }) { o[0] = -.05; o[6] = .55; o[8] = -.75; o[10] = -.15; o[12] = -.55; o[15] = 1.55 + Math.sin(time * 9) * .06; o[18] = 1.55 - Math.sin(time * 9) * .06; o[14] = -.2; o[17] = -.2; o[16] = o[19] = .15; o[3] = -.05; },
    glide(o, p, { time }) { o[0] = -.66; o[2] = .05; o[6] = -.30 + Math.sin(time * 2.6) * .07; o[8] = -.28; o[10] = -.44 - Math.sin(time * 2.6) * .07; o[12] = -.18; o[9] = o[13] = -.55; o[14] = .10; o[17] = .10; o[15] = o[18] = 1.46 + Math.sin(time * 3.1) * .04; o[16] = o[19] = .06; o[3] = .52; },
    /** Lying on the wind, far above the clouds. */
    soar(o, p, { time, climb }) { o[0] = -1.22 + climb * .34; o[2] = .62; o[22] = .62; o[6] = -.10 + Math.sin(time * 2.1) * .05; o[10] = -.18 - Math.sin(time * 2.1) * .05; o[7] = o[11] = .03; o[8] = -.16; o[12] = -.10; o[9] = o[13] = -.75; o[14] = o[17] = .02; o[15] = o[18] = 1.52 + Math.sin(time * 2.7) * .035; o[16] = o[19] = .05; o[3] = .74 - climb * .2; },
    /** Wings closed, head first. */
    dive(o, p, { time, climb }) { o[0] = -1.52 + climb * .34; o[2] = .72; o[22] = .72; o[6] = -.04; o[10] = -.08; o[8] = -.06; o[12] = -.10; o[9] = o[13] = -.9; o[14] = o[17] = -.34; o[15] = o[18] = .30 + Math.sin(time * 17) * .015; o[16] = o[19] = .08; o[3] = .62; },
    ride(o, p, { dir, time, thigh, shin }) { const s = dir > 0 ? 0 : 1, f = 6 + s * 4, b = 6 + (1 - s) * 4; o[0] = -.12; o[1] = dir * -.42; o[2] = -.114 * (thigh + shin) + Math.sin(time * 7) * .006; o[f] = .62; o[f + 1] = .16; o[f + 2] = -.92; o[f + 3] = .28; o[b] = -.34; o[b + 1] = .20; o[b + 2] = -.62; o[b + 3] = .60; o[14 + s * 3] = .25; o[15 + s * 3] = 1.05; o[16 + s * 3] = .22; o[14 + (1 - s) * 3] = -.32; o[15 + (1 - s) * 3] = 1.72; o[16 + (1 - s) * 3] = .30; o[3] = .08; o[4] = dir * .36; },
    /** Sliding along like somebody on skis: one knee almost on the ground, the back bent, the arms swept behind like closed wings, the eyes ahead. The model bends the back. */
    duck(o, p, { time, thigh, shin }) { const h = thigh + shin; o[0] = -.30; o[2] = -.55 * h + Math.sin(time * 9) * .004; o[22] = .35 * h; o[6] = 1.90; o[7] = .10; o[8] = -2.33; o[9] = .62; o[10] = .80; o[11] = .14; o[12] = -2.42; o[13] = .62; o[14] = -.22 + Math.sin(time * 7) * .02; o[17] = -.14 - Math.sin(time * 7) * .02; o[15] = .46; o[18] = .50; o[16] = .12; o[19] = .16; o[3] = .46; o[4] = .06; },
    hit(o, p, { time }) { o[0] = .16; o[2] = -.05; o[6] = .55; o[8] = -.8; o[10] = -.2; o[12] = -.7; for (const m of [14, 17]) { o[m] = Math.sin(time * 24 + m) * .5; o[m + 1] = 1.25 + Math.cos(time * 21 + m) * .3; o[m + 2] = .7; } o[3] = -.2; },
    cheer(o, p, { time }) { o[0] = .05; o[2] = Math.abs(Math.sin(time * 4.4)) * .06; o[7] = o[11] = .07; o[8] = o[12] = -.12; o[17] = .28; o[18] = 2.72; o[19] = .12; o[14] = -.1; o[15] = .42; o[16] = 1.5; o[3] = -.26; },
    tumble(o, p, { time }) { o[0] = -.2; o[6] = .7 + Math.sin(time * 11) * .3; o[8] = -1; o[10] = -.1 - Math.sin(time * 11) * .3; o[12] = -1; o[14] = o[17] = -.3; o[15] = 2.3 + Math.sin(time * 13) * .25; o[18] = 2.3 - Math.sin(time * 13) * .25; o[16] = o[19] = .4; o[3] = -.3; },
  };
  /** state: {want: weights of the poses, speed, vx, vy, lean, wind, flow, time, stride, calm, light, you} */
  update(dt, st) {
    const W = this.w, target = st.want; for (const k in W) W[k] = approach(W[k], target[k] || 0, k === 'glide' || k === 'soar' ? 9 : k === 'ride' || k === 'dive' ? 10 : k === 'duck' ? 22 : 15, dt); let sum = 0; for (const k in W) sum += W[k];
    this.phase = st.stride; const o = this.pose, t = this.tmp; o.fill(0); const wide = W.glide + W.soar, info = { climb: this.climb = approach(this.climb || 0, clamp(st.vy / 9, -1, .8), 6, dt), k: clamp((st.speed - 5) / 7), time: st.time, dir: st.wind ? Math.sign(st.wind) : this.dir || 1, you: this.you, thigh: this.thigh, shin: this.shin }; for (const k in this.you) this.you[k] = approach(this.you[k], Math.min(st.you?.[k] || 0, 165), st.calm ? 14 : 22, dt); if (st.wind) this.dir = info.dir;
    for (const k in W) { const w = W[k] / (sum || 1); if (w < .004) continue; t.fill(0); Traveler.POSES[k](t, this.phase, info); for (let i = 0; i < 23; i++) o[i] += t[i] * w; }
    // In front of a camera the arms are yours. They rise the moment you raise your own, before the leap itself can arrive, and tip like wings when you do.
    const mine = this.mine = approach(this.mine || 0, st.you && !st.calm ? 1 : 0, 8, dt), free = mine * (1 - Math.min(1, (W.hit + W.cheer + W.tumble + W.follow) / (sum || 1))); if (free > .01) for (const [m, up] of [[14, this.you.left], [17, this.you.right]]) { const k = free * clamp((up - 22) / 30), to = Math.max(up, wide * 58) / 57.3; o[m] += (.06 - o[m]) * k; o[m + 1] += (to - o[m + 1]) * k; o[m + 2] += (.10 - o[m + 2]) * k; }
    this.squash = approach(this.squash, 0, 11, dt); this.made.move(o, st, W, this.squash, dt, this.phase);
    // the air that the cloth feels
    this.root.updateMatrixWorld(true); const inv = this.inv.copy(this.root.matrixWorld).invert(); this.m.multiplyMatrices(inv, this.body.matrixWorld); this.h.multiplyMatrices(inv, this.skull.matrixWorld); this.wrists.forEach((w, i) => w.getWorldPosition(this.hands[i]).applyMatrix4(inv));
    this.air.set(clamp((st.wind || 0) * 1.1 - st.vx * 1.3, -12, 12), clamp(-st.vy * .85, -7, 9), Math.max(st.calm ? 1 + 5 * W.follow * this.you.open : 1.6, st.speed * .98));
    this.cape.soft.passes = st.light ? 2 : 3; if (this.hair) this.hair.soft.passes = st.light ? 1 : 3;
    this.cape.update(dt, st.time, this.m, this.air, Math.max(wide, (W.follow + free * .7) * this.you.open), this.hands, inv); this.hair?.update(dt, st.time, this.h, this.air, wide, this.m);
  }
  dispose() { const free = (m) => { m.userData.dispose?.(); if (!m.userData.shared) m.dispose(); }; free(this.cape.mesh.material); this.cape.geometry.dispose(); if (this.hair) { this.hair.geometry.dispose(); free(this.hair.mesh.material); } this.root.remove(this.cape.mesh); if (this.hair) this.root.remove(this.hair.mesh); this.made.dispose(); this.root.removeFromParent(); }
}
