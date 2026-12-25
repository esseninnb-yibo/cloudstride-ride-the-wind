// Finds a body or a hand in the camera's pictures, on a processor core of its own so the game keeps its rhythm.
// Pictures come in, a few points go out. Nothing is stored and nothing is sent anywhere.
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
  finder = want === 'body' ? await vision.PoseLandmarker.createFromOptions(files, { baseOptions, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5 })
    : await vision.HandLandmarker.createFromOptions(files, { baseOptions, runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5 });
  kind = want; tell({ type: 'ready' });
}
function look({ image, time }) {
  let points = null; const from = performance.now();
  try { if (finder) { const list = finder.detectForVideo(image, time).landmarks[0]; if (list) points = (kind === 'body' ? BODY.map((i) => list[i]) : list).map((p) => [p.x, p.y, p.visibility ?? 1]); } } finally { image.close(); }
  postMessage({ type: 'seen', kind, time, points, took: performance.now() - from });
}
onmessage = async ({ data }) => { try { if (data.type === 'load') { turn = data.turn; await load(data); } else look(data); } catch (e) { tell({ type: 'error', step: data.type, message: String(e?.message || e) }); } };
