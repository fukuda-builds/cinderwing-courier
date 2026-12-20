// The three sorties of the Cinderwing Courier campaign.
import { riverCenter, groundHeight, RUNWAY } from './world.js';
import { rng } from './random.js';

export const SORTIES = [
  { id: 0, name: 'Aurora Rings', kind: 'rings',
    brief: 'Thread 10 aurora rings in order; dead-centre passes build your combo.',
    wind: 3, gust: 1.5, fuel: 100, par: 1500 },
  { id: 1, name: 'Lantern Drops', kind: 'drops',
    brief: 'Parachute lantern crates onto 5 village pads. Lead the crosswind drift.',
    wind: 9, gust: 3, fuel: 100, par: 1500 },
  { id: 2, name: 'Canyon Landing', kind: 'landing',
    brief: 'Three rings in gusty crosswind, then land on the lit runway.',
    wind: 12, gust: 6, fuel: 90, par: 1600 },
];

export const REFITS = [
  { id: 'tank', name: 'Long-Range Tank', desc: '+40% fuel capacity on every later sortie.', icon: '⛽' },
  { id: 'hull', name: 'Reinforced Hull', desc: 'Hull takes 45% less damage from strikes and hard landings.', icon: '🛡' },
  { id: 'prop', name: 'Stronger Prop', desc: '+18% thrust, faster climb and a fiercer boost.', icon: '✦' },
];

export function buildObjectives(sortie, seed) {
  const R = rng(seed * 7 + sortie.id * 131);
  const rings = [], targets = [], letters = [], birds = [];
  const ringAt = (z, spread = 85) => ({
    x: riverCenter(z) + (R() - 0.5) * 2 * spread,
    y: 95 + R() * 95, z, r: 27, done: false, centre: 0,
  });
  if (sortie.kind === 'rings') for (let i = 0; i < 10; i++) rings.push(ringAt(650 + i * 520));
  if (sortie.kind === 'landing') for (let i = 0; i < 3; i++) rings.push(ringAt(900 + i * 1150, 60));
  if (sortie.kind === 'drops') {
    const vz = [820, 1750, 2680, 3610, 4540];
    for (const z of vz) {
      const side = R() < 0.5 ? -1 : 1;
      const x = riverCenter(z) + side * (125 + R() * 35);
      targets.push({ x, z, y: groundHeight(x, z), r: 34, done: false, best: 0 });
    }
  }
  for (let i = 0; i < 14; i++) { // golden letters: score and a splash of fuel
    const z = 500 + i * 400 + R() * 160;
    letters.push({ x: riverCenter(z) + (R() - 0.5) * 190, y: 80 + R() * 120, z, got: false, spin: R() * 6.28 });
  }
  for (let i = 0; i < 9; i++) { // bird flocks crossing the canyon
    const z = 700 + i * 620 + R() * 300;
    birds.push({ x: riverCenter(z) + (R() - 0.5) * 300, y: 105 + R() * 80, z,
                 vx: (R() < 0.5 ? -1 : 1) * (7 + R() * 6), phase: R() * 6.28, hit: false });
  }
  return { rings, targets, letters, birds, runway: RUNWAY };
}

export const medalFor = (score, par) =>
  score >= par * 1.25 ? 'GOLD' : score >= par ? 'SILVER' : score >= par * 0.55 ? 'BRONZE' : '—';
