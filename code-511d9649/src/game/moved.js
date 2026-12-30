/**
 * What you have really done in front of the camera: seconds on your feet, arms opened wide, squats. These are counted. Kilocalories can only be estimated: MET x kilograms x hours, and how hard it was
 * is the middle of two answers: 3.0 for a game played with the upper body (2024 Adult Compendium of Physical Activities), or 1.5 for standing and on top of it what a study with a Kinect has measured
 * for every arm swing and every squat (PMC4441447). Both are made for adults, and a third too much or too little is quite possible: the pages say "about", and nothing at all until a weight has been chosen.
 */
const GAME = 3, STANDING = 1.5, SWING = .0342, SQUAT = .0816;       // MET; the last two for one of them a minute
export const WEIGHTS = Object.freeze([45, 60, 75, 90, 105]);       // kilograms. There is none for small children, because the numbers above do not fit them
export const LEAST = 3;       // seconds: whoever has moved for less has only tried whether it works
export const still = () => ({ seconds: 0, arms: 0, squats: 0 });
export const plus = (a, b) => ({ seconds: a.seconds + b.seconds, arms: a.arms + b.arms, squats: a.squats + b.squats });
export const minus = (a, b) => ({ seconds: a.seconds - b.seconds, arms: a.arms - b.arms, squats: a.squats - b.squats });
/** Kilocalories for somebody who weighs so much; 0 as long as nobody has said how much. */
export const kcal = (kg, { seconds, arms, squats }) => kg / 2 * ((GAME + STANDING) * seconds / 3600 + (SWING * arms + SQUAT * squats) / 60);
/** Today where you are, and not in Greenwich. */
export const dayHere = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
