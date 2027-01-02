/**
 * Does the camera see enough of you? Says what to change, the most important thing first:
 * none (nobody there), near, low (hands and hips are cut off below, the picture above you is empty), high (your head is cut off),
 * left, right (go there), or '' when all is well. It is advice: playing works long before the picture is perfect.
 * points: from the Reader, seen from the player, in picture heights.
 */
export const FIT = Object.freeze({ near: .31, low: .6, high: .09, side: .23 });       // shoulder width; height of the shoulders; height of the nose; how close to the edge the middle of you may be, in picture widths
export function fit(kind, points, aspect = 4 / 3) {
  if (!points) return 'none'; if (kind !== 'body') return '';
  const [nose, , , l, r, , , , , hl, hr] = points, x = (l[0] + r[0]) / 2, y = (l[1] + r[1]) / 2, size = Math.max(Math.abs(l[0] - r[0]), ((hl[1] + hr[1]) / 2 - y) / 1.55);
  if (size > FIT.near) return 'near'; if (x < aspect * FIT.side) return 'right'; if (x > aspect * (1 - FIT.side)) return 'left'; if (y > FIT.low) return 'low'; return nose[1] < FIT.high ? 'high' : '';
}
