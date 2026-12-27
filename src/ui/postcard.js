import { constellation } from './stars.js';
/** A picture of the moment, framed like the game: made in the browser, saved by the player. */
export async function postcard(view, run, { place, score, stars, distance, lit = '', title, pose = null, you = null }) {
  try {
    const W = 1600, H = 1000, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), shot = view.snapshot(run, you); if (!shot) return false; const pad = 46, w = W - pad * 2, h = H - pad * 2 - 74, k = Math.max(w / shot.width, h / shot.height);
    g.fillStyle = '#f8f1de'; g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.rect(pad, pad, w, h); g.clip(); g.drawImage(shot, pad + (w - shot.width * k) / 2, pad + (h - shot.height * k) * .42, shot.width * k, shot.height * k); g.restore();
    if (pose) { g.save(); g.shadowColor = '#0d231e88'; g.shadowBlur = 34; g.shadowOffsetY = 8; g.fillStyle = '#17332d'; g.beginPath(); g.arc(pad + 236, pad + 236, 190, 0, 7); g.fill(); g.restore(); constellation(g, pose, pad + 236, pad + 236, 192, { time: 1 }); }       // your own pose, in the sky
    g.strokeStyle = '#c3a05c'; g.lineWidth = 2; g.strokeRect(pad - 10, pad - 10, w + 20, h + 20); g.lineWidth = 1; g.strokeRect(18, 18, W - 36, H - 36); const serif = "Georgia,'Noto Serif SC','Songti SC',serif"; g.fillStyle = '#24453d'; g.textBaseline = 'middle'; g.font = `44px ${serif}`; g.fillText(place, pad + 2, H - 62); const pw = g.measureText(place).width; g.fillStyle = '#9b7c3f'; g.font = `26px ${serif}`; g.fillText(distance ? [lit, `${distance.toLocaleString('en-US')} m`].filter(Boolean).join(' · ') : '✦'.repeat(stars), pad + pw + 26, H - 60);
    g.textAlign = 'right'; g.fillStyle = '#24453d'; g.font = `40px ${serif}`; g.fillText(score.toLocaleString('en-US'), W - pad - 2, H - 62); const sw = g.measureText(score.toLocaleString('en-US')).width; g.fillStyle = '#9b7c3f'; g.font = `24px ${serif}`; g.fillText(title, W - pad - sw - 28, H - 60);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', .92)); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cloudstride-postcard.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return true;
  } catch (e) { console.warn(e); return false; }
}
