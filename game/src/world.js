// The aurora canyon: a meandering teal river between snow walls, pine forests,
// lantern villages and one lit runway. Everything is seeded and deterministic.
import { clamp, smooth, COURSE_END } from './config.js';
import { rng, hash2 } from './random.js';

export const RUNWAY = { x: 40, z0: 5450, z1: 6250, halfW: 26, y: 6 };

export const riverCenter = z => Math.sin(z * 0.00055) * 150 + Math.sin(z * 0.0017 + 1.3) * 55;

export function groundHeight(x, z) {
  const rc = riverCenter(z);
  const d = Math.abs(x - rc);
  // river channel and flood plain
  let h = -4 + smooth(30, 82, d) * 14;                       // water -> bank
  h += smooth(95, 230, d) * 46;                              // meadow bench
  // canyon walls: steep rise levelling into high snow shoulders (~300 m)
  const wall = Math.max(0, d - 225);
  h += 330 * (1 - Math.exp(-wall / 430)) + wall * 0.055;
  // ridges and gullies carved into the walls
  const ridge = Math.sin(z * 0.004 + Math.sin(x * 0.002) * 2.2) * 26
              + Math.sin(z * 0.011 + x * 0.004) * 11
              + Math.sin((x + z) * 0.0016) * 34;
  h += ridge * smooth(180, 520, d);
  h += Math.sin(z * 0.02 + x * 0.013) * 2.2 * smooth(60, 200, d);
  // flatten a bench for the runway and its apron
  const rdx = Math.abs(x - RUNWAY.x), rdz = z < RUNWAY.z0 ? RUNWAY.z0 - z : z > RUNWAY.z1 ? z - RUNWAY.z1 : 0;
  const rBlend = smooth(150, 40, Math.max(rdx - RUNWAY.halfW, rdz));
  if (rBlend > 0) h = h * (1 - rBlend) + RUNWAY.y * rBlend;
  return h;
}
export const isWater = (x, z) => groundHeight(x, z) < 1.5 && Math.abs(x - riverCenter(z)) < 60;

const VILLAGE_Z = [620, 1500, 2380, 3260, 4140, 4980];

export function buildWorld(seed) {
  const R = rng(seed);
  const trees = [], houses = [], lanterns = [], rocks = [], villages = [];
  for (const vz of VILLAGE_Z) {
    const side = R() < 0.5 ? -1 : 1;
    const cx = riverCenter(vz) + side * (128 + R() * 40);
    villages.push({ x: cx, z: vz, name: ['Emberford', 'Larkspur', 'Tallowmere', 'Briarwick', 'Solace', 'Glimmerholt'][villages.length] });
    const n = 9 + (R() * 6 | 0);
    for (let i = 0; i < n; i++) {
      const hx = cx + (R() - 0.5) * 190, hz = vz + (R() - 0.5) * 300;
      if (Math.abs(hx - riverCenter(hz)) < 78) continue;
      houses.push({ x: hx, z: hz, w: 19 + R() * 15, d: 16 + R() * 12, h: 12 + R() * 10,
                    roof: ['#7a3b3b', '#5d4a7a', '#8a5a2e', '#3f5d6e'][R() * 4 | 0], seed: R() * 100 });
    }
    for (let i = 0; i < 16; i++) { // lantern strings along the village lane
      const t = i / 15, lz = vz - 150 + t * 300;
      lanterns.push({ x: cx + Math.sin(t * 9) * 26, z: lz, y: groundHeight(cx, lz) + 13 + Math.sin(t * 40) * 1.5, hue: R() });
    }
  }
  for (let i = 0; i < 2600; i++) {
    const z = -300 + R() * (COURSE_END + 900);
    const side = R() < 0.5 ? -1 : 1;
    const x = riverCenter(z) + side * (105 + Math.pow(R(), 1.4) * 620);
    const h = groundHeight(x, z);
    if (h < 8 || h > 300) continue;
    if (Math.abs(x - RUNWAY.x) < 90 && z > RUNWAY.z0 - 160 && z < RUNWAY.z1 + 160) continue;
    trees.push({ x, z, y: h, s: 0.75 + R() * 0.9, tint: R() });
  }
  for (let i = 0; i < 240; i++) {
    const z = R() * COURSE_END, side = R() < 0.5 ? -1 : 1;
    const x = riverCenter(z) + side * (70 + R() * 260);
    rocks.push({ x, z, y: groundHeight(x, z), s: 2 + R() * 6, seed: R() * 10 });
  }
  const stars = [];
  for (let i = 0; i < 340; i++) stars.push({ x: R(), y: Math.pow(R(), 1.6) * 0.62, r: 0.5 + R() * 1.5, tw: R() * 6.28 });
  const peaks = []; // far silhouette ranges for parallax
  for (let layer = 0; layer < 3; layer++) {
    const pts = []; let y = 0.30 + layer * 0.075;
    for (let i = 0; i <= 40; i++) { y = clamp(y + (R() - 0.5) * 0.10, 0.16 + layer * 0.06, 0.46 + layer * 0.05); pts.push(y); }
    peaks.push(pts);
  }
  return { trees, houses, lanterns, rocks, villages, stars, peaks, seed };
}

// Colour of a terrain quad from height, slope, wetness and a stable hash sparkle.
export function terrainColour(x, z, h, slope, dist) {
  const rc = Math.abs(x - riverCenter(z));
  let c;
  if (h < 1.6 && rc < 44) {                       // river
    const glint = hash2((x / 26) | 0, (z / 64) | 0);
    c = glint > 0.9 ? [70, 180, 188] : glint > 0.5 ? [22, 112, 130] : [14, 84, 104];
  } else if (h < 7) c = [140, 148, 170];          // gravel shore
  else if (h < 60) c = slope > 0.34 ? [88, 86, 116] : [138, 152, 184];   // snowy meadow bench
  else if (h < 165) c = slope > 0.62 ? [84, 80, 110] : [52, 96, 88];     // pine forest band
  else if (h < 265) c = slope > 0.60 ? [92, 88, 118] : [188, 198, 230];   // rock and snowfields
  else c = [216, 226, 248];                        // high snow
  const sparkle = hash2((x / 37) | 0, (z / 37) | 0);
  if (h >= 7 && sparkle > 0.93) c = c.map(v => Math.min(255, v + 26));
  const shade = clamp(1.08 - slope * 0.55, 0.55, 1.12);
  const fogT = clamp((dist - 500) / 2100, 0, 0.82);
  const fog = [176, 130, 138];
  return `rgb(${c.map((v, i) => Math.round((v * shade) * (1 - fogT) + fog[i] * fogT)).join(',')})`;
}
