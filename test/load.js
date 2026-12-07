import { Futsal } from '../src/node.js';

export const F = Futsal;

// A random squad for property tests, driven by the app's own seeded RNG.
export function randomSquad(seed, opts = {}) {
  const rng = F.rng.makeRng('squad-' + seed);
  const n = opts.size || 6 + Math.floor(rng() * 25);
  const positions = ['GK', 'DEF', 'ATT', 'ANY', 'ANY'];
  const rows = Array.from({ length: n }, (_, i) => ({
    name: 'P' + i,
    rating: opts.integers ? 1 + Math.floor(rng() * 10) : 1 + Math.round(rng() * 90) / 10,
    position: positions[Math.floor(rng() * positions.length)],
  }));
  return F.players.normaliseSquad(rows);
}
