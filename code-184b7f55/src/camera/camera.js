import { Reader } from './reader.js';
const FILES = './vision/0.10.35/', WIDTH = 480;       // MediaPipe, served with the game itself
const BLINK = 60;       // milliseconds a usual camera needs for a picture before the browser gets it, where nobody tells
const QUIET = 1200, STUCK = 5000, BLACK = 6000;       // milliseconds without an answer: nobody knows where you are any more; and something has got stuck. So long after a phone was unlocked nobody is in the picture: perhaps it is black
const BLIND = /\bIR\b|infrared|infrarot|红外|depth|\bback\b|rear|rück|后置/i;       // cameras for unlocking a computer or for taking pictures of others
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1] || 0;
/**
 * The player's camera and the recogniser behind it. status: off, asking, loading, on, failed.
 * reader holds what the game needs: lean, held, seen. The picture stays in this page and its worker.
 */
export class Camera {
  constructor() {
    const v = this.video = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); this.status = 'off'; this.kind = 'body'; this.reader = new Reader('body'); this.progress = 0; this.problem = null; this.turn = 0; this.took = []; this.lags = []; this.taken = this.last = this.heard = 0; this.fed = null; this.pictures = []; this.device = null; this.devices = []; this.onChange = null; this.who = 'any';
    this.exists = false; navigator.mediaDevices?.enumerateDevices?.().then((all) => { this.exists = all.some((d) => d.kind === 'videoinput'); if (this.exists) this.onFound?.(); }).catch(() => {});       // only whether there is one; it stays off
    this.linger = 60000; this.napping = false; this.back = this.stuck = 0; this.doubt = false; document.addEventListener('visibilitychange', () => this.nap());
  }
  get on() { return this.status === 'on'; }
  /** There is a picture of the player, even if nobody can read it yet. */
  get seeing() { return this.on || (this.status === 'loading' && !!this.stream); }
  get busy() { return this.status === 'asking' || this.status === 'loading'; }
  set(status) { this.status = status; this.onChange?.(status); }
  /** The page is out of sight: a locked phone, or something else in front of it. After a minute nobody plays any more, so let go of the camera. Whoever comes back finds it on again. */
  nap() {
    clearTimeout(this.away); this.worker?.postMessage({ type: 'rest', on: document.hidden }); this.heard = this.back = performance.now();
    if (!document.hidden) { this.doubt = this.on; if (this.napping) this.start(); return; } this.reader.lose(); if (this.stream) this.away = setTimeout(() => this.doze(), this.linger);
  }
  doze() { this.stop(); this.napping = true; }
  /** Camera or recogniser do not answer any more, as may happen after a phone was locked: begin again with both. */
  revive() { if (++this.stuck > 2) return this.fail(Error('no answers')); console.info('camera: once more from the beginning'); this.close(); this.start(); }
  /** Call it from a click. The browser asks the player; the recogniser is only fetched after a yes. */
  async start(kind = this.kind) {
    const turn = ++this.turn; this.napping = false; this.kind = kind; this.reader = new Reader(kind); this.problem = null; this.progress = 0;
    try {
      if (!this.stream) { this.set('asking'); await this.open(turn); }
      if (turn !== this.turn) return; this.set('loading'); await this.load(kind, turn); if (turn === this.turn) { this.heard = performance.now(); this.direct(); this.set('on'); }
    } catch (e) { if (turn === this.turn) this.fail(e); }
  }
  async open(turn) {
    const media = navigator.mediaDevices; if (!media?.getUserMedia) throw Object.assign(Error('no camera access'), { name: window.isSecureContext ? 'Missing' : 'Insecure' });
    if (document.featurePolicy?.allowsFeature('camera') === false) throw Object.assign(Error('not allowed in this frame'), { name: 'Framed' });       // the page around the game keeps the camera to itself
    const which = this.device ? { deviceId: { ideal: this.device } } : { facingMode: 'user' }, stream = await media.getUserMedia({ audio: false, video: { ...which, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }), [track] = stream.getVideoTracks(), all = (await media.enumerateDevices().catch(() => [])).filter((d) => d.kind === 'videoinput' && d.deviceId), good = all.filter((d) => !BLIND.test(d.label)), id = track.getSettings?.().deviceId;
    if (turn !== this.turn) return void track.stop(); this.devices = good.length ? good : all;
    if (BLIND.test(track.label) && good.length && this.device !== good[0].deviceId) { track.stop(); this.device = good[0].deviceId; return this.open(turn); }
    this.device = id || this.device; this.stream = stream; track.onended = () => (document.hidden ? this.doze() : performance.now() - this.back < STUCK ? this.revive() : this.fail(Object.assign(Error('camera unplugged'), { name: 'NotFoundError' })));       // a locked phone takes the camera away, sometimes without a word before you are back
    this.video.srcObject = stream; await this.video.play(); this.count(stream);
  }
  /** On to the next camera of this computer. */
  swap() { const list = this.devices, i = list.findIndex((d) => d.deviceId === this.device); this.device = list[(i + 1) % list.length].deviceId; this.release(); return this.start(); }
  load(kind, turn) {
    return new Promise((done, no) => {
      if (!this.worker) { this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); this.worker.onmessage = ({ data }) => this.hear(data); this.worker.onerror = (e) => { e.preventDefault?.(); this.waiting?.no(Error(e.message || 'worker')); }; }
      this.waiting = { turn, done, no }; this.looking = false; this.worker.postMessage({ type: 'load', turn, want: kind, who: this.who, base: new URL(FILES, document.baseURI).href });
    });
  }
  /** The shortest way: the recogniser takes the pictures from the camera itself. Phones (their pictures are turned upright only in the page) and other browsers go through the page, see look(). */
  direct() {
    if (this.fed === this.stream) return; this.fed = null; const Processor = window.MediaStreamTrackProcessor, [track] = this.stream.getVideoTracks(); if (!Processor || matchMedia('(pointer:coarse)').matches) return;
    try { const { readable } = new Processor({ track, maxBufferSize: 1 }); this.worker.postMessage({ type: 'follow', readable, origin: performance.timeOrigin, blind: BLINK }, [readable]); this.fed = this.stream; this.heard = performance.now(); } catch (e) { console.info('camera: pictures go through the page', e?.message); }
  }
  hear(m) {
    if (m.type === 'seen') { this.looking = false; this.heard = performance.now(); this.stuck = this.slips = 0; if (m.kind !== this.kind || !this.on || m.time < this.back) return; if (m.aspect) this.aspect = m.aspect; this.note(this.took, m.took); this.note(this.lags, performance.now() - m.time + m.blind); this.reader.read(m.points, m.time / 1000, this.aspect); this.look(); return; }
    if (m.type === 'error' && m.step === 'follow') { console.info('camera: pictures go through the page', m.message); this.fed = null; return; }
    if (m.type === 'error' && m.step === 'look') { this.looking = false; if (++this.slips > 20) this.fail(Error(m.message)); return; }
    if (m.turn !== this.waiting?.turn) return; if (m.type === 'progress') { this.progress = m.value; return; } if (m.type === 'ready') { this.slips = 0; this.waiting.done(); } else this.waiting.no(Error(m.message));
  }
  /** Who plays, if several people are in the picture: any, middle or first. See crowd.js. */
  heed(who) { if (who === this.who) return; this.who = who; this.worker?.postMessage({ type: 'heed', who }); }
  /** Once per frame of the game. Most pictures are handed over earlier, the moment they arrive. */
  tick() {
    if (!this.on || document.hidden) return; if (this.video.paused) this.video.play().catch(() => {}); const now = performance.now(), quiet = this.stream ? now - this.heard : 0; if (this.reader.seen) this.doubt = false; if (quiet > STUCK || (this.doubt && now - this.back > BLACK)) { this.doubt = false; return this.revive(); } if (quiet > QUIET && this.reader.seen) this.reader.lose();
    if (this.fed && quiet > 2500 && now - (this.pictures.at(-1)?.[0] || 0) < 500) { this.fed = null; this.worker.postMessage({ type: 'leave' }); }       // the short way has gone quiet although the camera delivers
    this.look();
  }       // browsers pause a video that moves to another page of the game
  /** Hand over the newest picture, unless the last one is still being read. Its time is when the camera took it, where the browser knows that. */
  look() {
    const v = this.video; if (!this.on || this.fed || this.looking || document.hidden || v.readyState < 2 || v.currentTime === this.shown) return; this.shown = v.currentTime; this.looking = true; this.aspect = v.videoWidth / v.videoHeight; const width = Math.min(WIDTH, v.videoWidth), now = performance.now(), known = this.taken > now - 400 && this.taken <= now, time = this.last = Math.max(known ? this.taken : now, this.last + 1), blind = known ? 0 : BLINK;
    createImageBitmap(v, { resizeWidth: width, resizeHeight: Math.round(width / this.aspect) }).then((image) => (this.worker ? this.worker.postMessage({ type: 'look', image, time, blind }, [image]) : image.close())).catch((e) => { this.looking = false; if (++this.slips > 20) this.fail(e); });
  }
  note(list, x) { list.push(x); if (list.length > 40) list.shift(); }
  fail(e) {
    console.info('camera:', e?.name, e?.message); this.problem = e?.name || 'Error'; if (this.problem === 'NotAllowedError' && /system/i.test(e.message)) this.problem = 'System'; else if (this.problem === 'NotAllowedError' && window.top !== window && !document.featurePolicy) this.problem = 'Framed';      // browsers that do not tell in advance
    this.close(); this.set('failed');
  }
  stop() { this.turn++; this.napping = false; this.stuck = 0; this.close(); if (this.status !== 'off') this.set('off'); }
  release() { this.stream?.getTracks().forEach((s) => { s.onended = null; s.stop(); }); this.stream = this.fed = null; this.video.srcObject = null; this.pictures = []; this.took = []; this.lags = []; this.taken = 0; }
  close() { this.release(); this.worker?.terminate(); this.worker = this.waiting = null; this.looking = false; this.reader = new Reader(this.kind); }
  count(stream) { const v = this.video, go = (now, about) => { if (this.stream !== stream) return; this.taken = about.captureTime || 0; this.look(); this.pictures.push([now, about.presentedFrames]); if (this.pictures.length > 60) this.pictures.shift(); v.requestVideoFrameCallback(go); }; v.requestVideoFrameCallback?.(go); }
  /** Pictures a second the camera really delivers. In a dark room it takes its time. */
  get rate() { const p = this.pictures, a = p[0], b = p.at(-1); return p.length > 20 ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 : 30; }
  /** Milliseconds the recogniser needs for one picture, as soon as enough of them have been read. */
  get pace() { return this.took.length < 15 ? 0 : middle(this.took); }
  /** Seconds from your move to the game. */
  get delay() { return this.lags.length < 5 ? .12 : middle(this.lags) / 1000; }
}
