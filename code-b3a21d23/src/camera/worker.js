// Finds a body or a hand in the camera's pictures, on a processor core of its own so the game keeps its rhythm.
// Pictures come in, a few points go out. Nothing is stored and nothing is sent anywhere.
import { Crowd } from './crowd.js';
const RUNTIME = 'vision_wasm_module_internal', MODELS = { body: 'pose_landmarker_lite.task', hand: 'hand_landmarker.task' };
const SIZES = { [RUNTIME + '.wasm']: 11153641, [MODELS.body]: 5777746, [MODELS.hand]: 7819105 };       // unpacked bytes, for the progress ring
// Which points of the body matter: nose, ears, shoulders, elbows, wrists, hips, knees, ankles.
const BODY = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
let vision = null, runtime = null, finder = null, kind = null, turn = 0, tries = 0; const kept = new Map(), tell = (m) => postMessage({ turn, ...m });

async function bytes(base, names) {
  const total = names.reduce((n, f) => n + SIZES[f], 0); let got = 0, told = 0;
  return Promise.all(names.map(async (name) => {
    const r = await fetch(base + name); if (!r.ok) throw Error(`${r.status} ${name}`); const parts = [], reader = r.body.getReader();
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (got - told > total / 60) { told = got; tell({ type: 'progress', value: Math.min(1, got / total) }); } }
    return new Blob(parts, { type: name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream' });
  }));
}
async function load({ base, want, delegate = 'CPU' }) {      // the graphics chip would be faster, but it belongs to the game and needs seconds to get going
  finder?.close(); finder = null; const missing = [RUNTIME + '.wasm', MODELS[want]].filter((n) => !kept.has(n)), blobs = await bytes(base, missing); missing.forEach((n, i) => kept.set(n, blobs[i]));
  vision ||= await import(base + 'vision_bundle.mjs'); runtime ||= URL.createObjectURL(kept.get(RUNTIME + '.wasm'));
  // The loader leaves its factory behind only the first time it is imported, so every start asks for it under a new name.
  const files = { wasmLoaderPath: `${base}${RUNTIME}.js?${++tries}`, wasmBinaryPath: runtime }, baseOptions = { modelAssetBuffer: new Uint8Array(await kept.get(MODELS[want]).arrayBuffer()), delegate };
  // Left alone, the recogniser reads the browser's name to find out what it can do. It does not know Chrome and Firefox on an iPhone, looks for a page to put its canvas on, and a worker has none.
  const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(1, 1) : undefined;
  finder = want === 'body' ? await vision.PoseLandmarker.createFromOptions(files, { baseOptions, canvas, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5 })
    : await vision.HandLandmarker.createFromOptions(files, { baseOptions, canvas, runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5 });
  kind = want; tell({ type: 'ready' });
}
/** The same picture with only one part left, or with nothing in it. */
const crowd = new Crowd(), veil = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(4, 3) : null, pen = veil?.getContext('2d', { alpha: false }); let known = null;
function covered(image) {
  const w = image.displayWidth || image.width, h = image.displayHeight || image.height, a = w * crowd.from, b = w * (crowd.to - crowd.from); if (veil.width !== w || veil.height !== h) { veil.width = w; veil.height = h; }
  pen.fillStyle = '#8a8f8c'; pen.fillRect(0, 0, w, h); if (!crowd.blank && b > 1) pen.drawImage(image, a, 0, b, h, a, 0, b, h); return veil;
}
function look({ image, time, blind = 0, aspect = 0 }) {
  let points = null; const from = performance.now();
  try { if (finder) { const many = kind === 'body' && !!pen, list = finder.detectForVideo(many && !crowd.whole ? covered(image) : image, time).landmarks[0], word = many ? crowd.judge(list ? (list[11].x + list[12].x + list[23].x + list[24].x) / 4 : null, time / 1000) : list ? 'yes' : 'no'; if (word === 'same') points = known; else if (word === 'yes') points = known = (kind === 'body' ? BODY.map((i) => list[i]) : list).map((p) => [p.x, p.y, p.visibility ?? 1]); } } finally { image.close(); }
  postMessage({ type: 'seen', kind, time, blind, aspect, points, took: performance.now() - from });
}
/**
 * Where the browser allows it the pictures come straight from the camera, past the page and its rhythm. Only the newest one counts.
 * Their times are told on the page's clock (origin) and keep the camera's own beat, so that speeds come out right.
 */
let source = null, resting = false, last = 0; const { port1, port2 } = new MessageChannel(), breathe = () => new Promise((r) => { port1.onmessage = r; port2.postMessage(0); });
async function follow({ readable, origin, blind }) {
  const mine = source = readable.getReader(), ahead = performance.timeOrigin - origin; let gap = Infinity; for (;;) {
    const { done, value: image } = await mine.read(); if (done) return; if (mine !== source) { image.close(); return void mine.cancel().catch(() => {}); } if (!finder || resting) { image.close(); continue; }
    const now = ahead + performance.now(), taken = image.timestamp / 1000; gap = Math.min(gap + .1, now - taken); last = Math.max(taken + gap, last + 1); const aspect = image.displayWidth / image.displayHeight; try { look({ image, time: last, blind, aspect }); } catch (e) { tell({ type: 'error', step: 'look', message: String(e?.message || e) }); } await breathe();       // let other messages in
  }
}
onmessage = async ({ data }) => { try { if (data.type === 'load') { turn = data.turn; known = null; crowd.reset(); crowd.heed(data.who); await load(data); } else if (data.type === 'heed') crowd.heed(data.who); else if (data.type === 'follow') await follow(data); else if (data.type === 'leave') source = null; else if (data.type === 'rest') resting = data.on; else look(data); } catch (e) { tell({ type: 'error', step: data.type, message: String(e?.message || e) }); } };
