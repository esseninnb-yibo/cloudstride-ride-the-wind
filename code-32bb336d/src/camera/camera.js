import { Reader } from './reader.js';
const FILES = './vision/0.10.35/', WIDTH = 480;       // MediaPipe, served with the game itself
const BLIND = /\bIR\b|infrared|infrarot|红外|depth|\bback\b|rear|rück|后置/i;       // cameras for unlocking a computer or for taking pictures of others
/**
 * The player's camera and the recogniser behind it. status: off, asking, loading, on, failed.
 * reader holds what the game needs: lean, held, seen. The picture stays in this page and its worker.
 */
export class Camera {
  constructor() {
    const v = this.video = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); this.status = 'off'; this.kind = 'body'; this.reader = new Reader('body'); this.progress = 0; this.problem = null; this.turn = 0; this.took = []; this.pictures = []; this.device = null; this.devices = []; this.onChange = null;
    document.addEventListener('visibilitychange', () => { clearTimeout(this.away); if (document.hidden && this.stream) this.away = setTimeout(() => this.stop(), 60000); });       // nobody is playing any more: let go of the camera
  }
  get on() { return this.status === 'on'; }
  get busy() { return this.status === 'asking' || this.status === 'loading'; }
  set(status) { this.status = status; this.onChange?.(status); }
  /** Call it from a click. The browser asks the player; the recogniser is only fetched after a yes. */
  async start(kind = this.kind) {
    const turn = ++this.turn; this.kind = kind; this.reader = new Reader(kind); this.problem = null; this.progress = 0;
    try {
      if (!this.stream) { this.set('asking'); await this.open(turn); }
      if (turn !== this.turn) return; this.set('loading'); await this.load(kind, turn); if (turn === this.turn) this.set('on');
    } catch (e) { if (turn === this.turn) this.fail(e); }
  }
  async open(turn) {
    const media = navigator.mediaDevices; if (!media?.getUserMedia) throw Object.assign(Error('no camera access'), { name: window.isSecureContext ? 'Missing' : 'Insecure' });
    if (document.featurePolicy?.allowsFeature('camera') === false) throw Object.assign(Error('not allowed in this frame'), { name: 'Framed' });       // the page around the game keeps the camera to itself
    const which = this.device ? { deviceId: { ideal: this.device } } : { facingMode: 'user' }, stream = await media.getUserMedia({ audio: false, video: { ...which, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }), [track] = stream.getVideoTracks(), all = (await media.enumerateDevices().catch(() => [])).filter((d) => d.kind === 'videoinput' && d.deviceId), good = all.filter((d) => !BLIND.test(d.label)), id = track.getSettings?.().deviceId;
    if (turn !== this.turn) return void track.stop(); this.devices = good.length ? good : all;
    if (BLIND.test(track.label) && good.length && this.device !== good[0].deviceId) { track.stop(); this.device = good[0].deviceId; return this.open(turn); }
    this.device = id || this.device; this.stream = stream; track.onended = () => this.fail(Object.assign(Error('camera unplugged'), { name: 'NotFoundError' })); this.video.srcObject = stream; await this.video.play(); this.count(stream);
  }
  /** On to the next camera of this computer. */
  swap() { const list = this.devices, i = list.findIndex((d) => d.deviceId === this.device); this.device = list[(i + 1) % list.length].deviceId; this.release(); return this.start(); }
  load(kind, turn) {
    return new Promise((done, no) => {
      if (!this.worker) { this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); this.worker.onmessage = ({ data }) => this.hear(data); this.worker.onerror = (e) => { e.preventDefault?.(); this.waiting?.no(Error(e.message || 'worker')); }; }
      this.waiting = { turn, done, no }; this.looking = false; this.worker.postMessage({ type: 'load', turn, want: kind, base: new URL(FILES, document.baseURI).href });
    });
  }
  hear(m) {
    if (m.type === 'seen') { this.looking = false; if (m.kind !== this.kind || !this.on) return; this.took.push(m.took); if (this.took.length > 40) this.took.shift(); this.reader.read(m.points, m.time / 1000, this.aspect); return; }
    if (m.type === 'error' && m.step === 'look') { this.looking = false; if (++this.slips > 20) this.fail(Error(m.message)); return; }
    if (m.turn !== this.waiting?.turn) return; if (m.type === 'progress') { this.progress = m.value; return; } if (m.type === 'ready') { this.slips = 0; this.waiting.done(); } else this.waiting.no(Error(m.message));
  }
  /** Once per frame of the game: hand over the newest picture as soon as the last one has been read. */
  tick(now) {
    const v = this.video; if (this.on && v.paused) v.play().catch(() => {});       // browsers pause a video that moves to another page of the game
    if (!this.on || this.looking || document.hidden || v.readyState < 2 || v.currentTime === this.shown) return; this.shown = v.currentTime; this.looking = true; this.aspect = v.videoWidth / v.videoHeight; const width = Math.min(WIDTH, v.videoWidth);
    createImageBitmap(v, { resizeWidth: width, resizeHeight: Math.round(width / this.aspect) }).then((image) => (this.worker ? this.worker.postMessage({ type: 'look', image, time: now }, [image]) : image.close())).catch((e) => { this.looking = false; if (++this.slips > 20) this.fail(e); });
  }
  fail(e) {
    console.info('camera:', e?.name, e?.message); this.problem = e?.name || 'Error'; if (this.problem === 'NotAllowedError' && /system/i.test(e.message)) this.problem = 'System'; else if (this.problem === 'NotAllowedError' && window.top !== window && !document.featurePolicy) this.problem = 'Framed';      // browsers that do not tell in advance
    this.close(); this.set('failed');
  }
  stop() { this.turn++; this.close(); if (this.status !== 'off') this.set('off'); }
  release() { this.stream?.getTracks().forEach((s) => { s.onended = null; s.stop(); }); this.stream = null; this.video.srcObject = null; this.pictures = []; }
  close() { this.release(); this.worker?.terminate(); this.worker = this.waiting = null; this.looking = false; this.reader = new Reader(this.kind); }
  count(stream) { const v = this.video, go = (now, about) => { if (this.stream !== stream) return; this.pictures.push([now, about.presentedFrames]); if (this.pictures.length > 60) this.pictures.shift(); v.requestVideoFrameCallback(go); }; v.requestVideoFrameCallback?.(go); }
  /** Pictures a second the camera really delivers. In a dark room it takes its time. */
  get rate() { const p = this.pictures, a = p[0], b = p.at(-1); return p.length > 20 ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 : 30; }
  /** Milliseconds the recogniser needs for one picture. */
  get pace() { const t = [...this.took].sort((a, b) => a - b); return t[t.length >> 1] || 0; }
}
