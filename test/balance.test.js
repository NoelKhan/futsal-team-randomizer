// Fairness properties of the split, checked over hundreds of random squads.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { F, randomSquad } from './load.js';

const { splitTeams, SplitError } = F.balance;
const spread = (a) => Math.max(...a) - Math.min(...a);
const round = (x) => Math.round(x * 10) / 10;

// Exhaustive search with the same priorities (sizes, then keepers, then rating gap).
function bruteForceSpread(players, k) {
  let best = Infinity;
  const team = new Array(players.length);
  const visit = (i) => {
    if (i === players.length) {
      const size = new Array(k).fill(0);
      const total = new Array(k).fill(0);
      const gk = new Array(k).fill(0);
      players.forEach((p, j) => {
        size[team[j]]++;
        total[team[j]] += p.rating;
        gk[team[j]] += p.position === 'GK' ? 1 : 0;
      });
      if (spread(size) <= 1 && spread(gk) <= 1) {
        best = Math.min(best, round(spread(total)));
      }
      return;
    }
    for (let t = 0; t < (i === 0 ? 1 : k); t++) {
      team[i] = t;
      visit(i + 1);
    }
  };
  visit(0);
  return best;
}

function checkInvariants(players, result, k, { keepers = true } = {}) {
  assert.equal(result.teams.length, k);
  const ids = result.teams.flatMap((t) => t.players.map((p) => p.id));
  assert.deepEqual(ids.slice().sort(), players.map((p) => p.id).sort(), 'every player exactly once');
  assert.ok(spread(result.teams.map((t) => t.players.length)) <= 1, 'sizes differ by at most one');
  if (keepers) {
    assert.ok(spread(result.teams.map((t) => t.keepers)) <= 1, 'keepers spread out');
  }
  const totals = result.teams.map((t) => t.total);
  assert.equal(result.spread, round(spread(totals)), 'reported spread matches the teams');
}

describe('splitTeams fairness (property tests)', () => {
  it('keeps the invariants over 400 random squads and 2-5 teams', () => {
    for (let s = 0; s < 400; s++) {
      const players = randomSquad(s);
      const k = 2 + (s % 4);
      if (players.length < k) {
        continue;
      }
      const result = splitTeams(players, { teams: k, seed: 'p' + s });
      checkInvariants(players, result, k);
      const ratings = players.map((p) => p.rating);
      // A swap-optimal split never leaves a gap wider than the rating range when
      // teams are the same size, or than the best player's rating when they are not.
      const bound = players.length % k ? Math.max(...ratings) : spread(ratings);
      assert.ok(result.spread <= bound + 1e-9, `seed ${s}: spread ${result.spread}`);
    }
  });

  it('matches the brute-force optimum on small squads (at most a 0.5 point miss, rarely)', () => {
    let optimal = 0;
    let cases = 0;
    for (let s = 0; s < 150; s++) {
      const k = s % 2 ? 2 : 3;
      const players = randomSquad('bf' + s, { size: k === 2 ? 6 + (s % 7) : 6 + (s % 4) });
      const best = bruteForceSpread(players, k);
      const got = splitTeams(players, { teams: k, seed: s }).spread;
      cases++;
      optimal += Math.abs(got - best) < 1e-9 ? 1 : 0;
      assert.ok(got - best <= 0.5 + 1e-9, `seed ${s}: got ${got}, optimum ${best}`);
    }
    assert.ok(optimal / cases >= 0.97, `optimal in ${optimal}/${cases}`);
  });

  it('is deterministic for a seed and varies across seeds', () => {
    const players = randomSquad('det', { size: 14 });
    const a = splitTeams(players, { teams: 2, seed: 'tuesday' });
    const b = splitTeams(players, { teams: 2, seed: 'tuesday' });
    assert.equal(a.signature, b.signature);
    const seen = new Set();
    for (let s = 0; s < 30; s++) {
      seen.add(splitTeams(players, { teams: 2, seed: s }).signature);
    }
    assert.ok(seen.size > 3, `only ${seen.size} different splits over 30 seeds`);
  });

  it('reshuffle (avoid) gives a different split that is just as fair, when one exists', () => {
    for (let s = 0; s < 60; s++) {
      const players = randomSquad('rs' + s, { size: 10 + (s % 10), integers: true });
      const first = splitTeams(players, { teams: 2, seed: s });
      const again = splitTeams(players, { teams: 2, seed: s + 'b', avoid: first.signature });
      assert.notEqual(again.signature, first.signature, `seed ${s}`);
      assert.ok(again.spread <= first.spread + 1, `seed ${s}: ${again.spread} vs ${first.spread}`);
    }
  });

  it('spreads keepers: one per team when there are enough', () => {
    for (let s = 0; s < 100; s++) {
      const k = 2 + (s % 3);
      const players = randomSquad('gk' + s, { size: 15 }).map((p, i) => ({
        ...p,
        position: i < k ? 'GK' : p.position === 'GK' ? 'ANY' : p.position,
      }));
      const result = splitTeams(players, { teams: k, seed: s });
      assert.deepEqual(
        result.teams.map((t) => t.keepers),
        new Array(k).fill(1)
      );
    }
  });

  it('honours keep-together and keep-apart pairs', () => {
    for (let s = 0; s < 150; s++) {
      const players = randomSquad('pairs' + s, { size: 10 + (s % 15) });
      const ids = players.map((p) => p.id);
      const together = [
        [ids[0], ids[1]],
        [ids[2], ids[3]],
      ];
      const apart = [
        [ids[0], ids[4]],
        [ids[5], ids[6]],
        [ids[1], ids[7]],
      ];
      const k = 2 + (s % 2);
      const result = splitTeams(players, { teams: k, seed: s, together, apart });
      // Two keepers asked to play together cannot be spread out.
      const byId = new Map(players.map((p) => [p.id, p]));
      const gkPair = together.some((pair) => pair.every((id) => byId.get(id).position === 'GK'));
      checkInvariants(players, result, k, { keepers: !gkPair });
      assert.equal(result.brokenRules, 0);
      const teamOf = new Map();
      result.teams.forEach((t, i) => t.players.forEach((p) => teamOf.set(p.id, i)));
      for (const [a, b] of together) {
        assert.equal(teamOf.get(a), teamOf.get(b), `seed ${s}: ${a} with ${b}`);
      }
      for (const [a, b] of apart) {
        assert.notEqual(teamOf.get(a), teamOf.get(b), `seed ${s}: ${a} apart from ${b}`);
      }
    }
  });

  it('splits by team size as well as team count', () => {
    const players = randomSquad('size', { size: 17 });
    const result = splitTeams(players, { teamSize: 5, seed: 1 });
    assert.equal(result.teams.length, 4);
    assert.deepEqual(result.teams.map((t) => t.players.length).sort(), [4, 4, 4, 5]);
  });

  it('rejects impossible requests with a clear error', () => {
    const players = randomSquad('err', { size: 6 });
    assert.throws(() => splitTeams(players.slice(0, 2), { teams: 3 }), SplitError);
    assert.throws(() => splitTeams(players, { teams: 1 }), SplitError);
    const [a, b] = [players[0].id, players[1].id];
    assert.throws(() => splitTeams(players, { teams: 2, together: [[a, b]], apart: [[a, b]] }), /both/);
    const group = players.slice(0, 4).map((p, i, arr) => [p.id, arr[(i + 1) % 4].id]);
    assert.throws(() => splitTeams(players, { teams: 2, together: group }), /fit in one team/);
  });
});
