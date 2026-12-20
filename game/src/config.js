// Cinderwing Courier — shared constants and palette.
export const W = 1280, H = 720;
export const FOCAL = 880;
export const STALL_SPEED = 31;          // m/s, below this the wing lets go
export const MAX_SPEED = 82;
export const COURSE_END = 6400;         // metres of canyon per sortie

export const PAL = {
  skyTop: '#070d2e', skyMid: '#1d2f63', skyLow: '#5a4a7d', horizon: '#f0a56b',
  fog: [232, 150, 105],
  snow: '#d9e2f6', snowShade: '#a9b6dd', rock: '#4c4564', rockDark: '#37314e',
  pine: '#14382f', pineLit: '#1e5240', meadow: '#7d8fae',
  river: '#177e8f', riverDeep: '#0d5568', riverGlint: '#7fe3dd',
  gold: '#ffc857', amber: '#ff9d45', cream: '#fff3d6',
  crimson: '#c63b3b', teal: '#1b7f8c', ink: '#10142b',
  hudBg: 'rgba(10,14,38,0.62)', hudLine: 'rgba(255,200,120,0.55)',
};

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export function wrapAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
export const deg = r => ((r * 180 / Math.PI) % 360 + 360) % 360;
export function mixc(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
}
export const hexRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
