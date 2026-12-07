// The balanced split.
//
// Goal, in priority order:
//   1. hard rules: "keep together" groups share a team, "keep apart" pairs do not
//   2. goalkeepers spread out (team GK counts differ by at most one)
//   3. smallest gap between the strongest and weakest team's total rating
//   4. defenders and attackers spread out
// Team sizes always differ by at most one.
//
// Method: seeded random greedy start, then hill-climbing over swaps and moves,
// repeated from several random starts. The best few distinct splits are kept,
// and the seed picks one of the equally good ones, so "reshuffle" gives a
// different split that is just as fair.
(function (root) {
  'use strict';
  const F = (root.Futsal = root.Futsal || {});

  const W_HARD = 1e9;
  const W_GK = 1e6;
  const W_SPREAD = 1000;
  const W_POS = 1;

  class SplitError extends Error {}

  function teamCount(playerCount, opts) {
    let k = opts && opts.teams ? Math.floor(opts.teams) : 0;
    if (!k && opts && opts.teamSize) {
      k = Math.ceil(playerCount / Math.max(1, Math.floor(opts.teamSize)));
    }
    k = k || 2;
    if (k < 2) {
      throw new SplitError('Need at least 2 teams.');
    }
    if (playerCount < k) {
      throw new SplitError('Need at least ' + k + ' players for ' + k + ' teams.');
    }
    return k;
  }

  // Union-find over "keep together" pairs: each unit is placed as one block.
  function buildUnits(players, together) {
    const index = new Map(players.map((p, i) => [p.id, i]));
    const parent = players.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    for (const pair of together || []) {
      const a = index.get(pair[0]);
      const b = index.get(pair[1]);
      if (a !== undefined && b !== undefined) {
        parent[find(a)] = find(b);
      }
    }
    const groups = new Map();
    players.forEach((p, i) => {
      const r = find(i);
      if (!groups.has(r)) {
        groups.set(r, []);
      }
      groups.get(r).push(p);
    });
    return Array.from(groups.values()).map((members) => ({
      members,
      size: members.length,
      rating: members.reduce((s, p) => s + p.rating, 0),
      gk: members.filter((p) => p.position === 'GK').length,
      def: members.filter((p) => p.position === 'DEF').length,
      att: members.filter((p) => p.position === 'ATT').length,
    }));
  }

  function spreadOf(values) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of values) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    return hi - lo;
  }

  // Excess imbalance beyond the unavoidable one.
  const excess = (values) => Math.max(0, spreadOf(values) - 1);

  function makeScorer(units, k, apartPairs) {
    const unitOf = new Map();
    units.forEach((u, ui) => u.members.forEach((p) => unitOf.set(p.id, ui)));
    const apart = [];
    for (const pair of apartPairs || []) {
      const a = unitOf.get(pair[0]);
      const b = unitOf.get(pair[1]);
      if (a === undefined || b === undefined) {
        continue;
      }
      if (a === b) {
        throw new SplitError('A pair is marked both "keep together" and "keep apart".');
      }
      apart.push([a, b]);
    }
    return function score(teamOf) {
      const total = new Array(k).fill(0);
      const size = new Array(k).fill(0);
      const gk = new Array(k).fill(0);
      const def = new Array(k).fill(0);
      const att = new Array(k).fill(0);
      units.forEach((u, ui) => {
        const t = teamOf[ui];
        total[t] += u.rating;
        size[t] += u.size;
        gk[t] += u.gk;
        def[t] += u.def;
        att[t] += u.att;
      });
      let hard = excess(size);
      for (const [a, b] of apart) {
        if (teamOf[a] === teamOf[b]) {
          hard++;
        }
      }
      const spread = Math.round(spreadOf(total) * 10) / 10;
      const cost = hard * W_HARD + excess(gk) * W_GK + spread * W_SPREAD + (excess(def) + excess(att)) * W_POS;
      return { cost, hard, spread, total, size };
    };
  }

  function capacities(n, k) {
    const base = Math.floor(n / k);
    return Array.from({ length: k }, (_, t) => base + (t < n % k ? 1 : 0));
  }

  // Random greedy: big blocks and keepers first, then each unit to the
  // weakest team that still has room.
  function greedyStart(units, k, n, rng) {
    const shuffle = F.rng.shuffle;
    const cap = shuffle(capacities(n, k), rng);
    const order = shuffle(
      units.map((_, i) => i),
      rng
    ).sort((a, b) => units[b].size - units[a].size || units[b].gk - units[a].gk);
    const teamOf = new Array(units.length);
    const total = new Array(k).fill(0);
    const free = cap.slice();
    for (const ui of order) {
      const u = units[ui];
      let best = -1;
      for (const t of shuffle(
        Array.from({ length: k }, (_, i) => i),
        rng
      )) {
        if (free[t] >= u.size && (best < 0 || total[t] < total[best])) {
          best = t;
        }
      }
      if (best < 0) {
        // No team has room for the whole block; the score marks it as a broken rule.
        best = free.indexOf(Math.max(...free));
      }
      teamOf[ui] = best;
      total[best] += u.rating;
      free[best] -= u.size;
    }
    return teamOf;
  }

  // All the neighbouring splits: swap two equal-sized units, swap a pair block
  // for two single players, or move a single player to a smaller team.
  function neighbours(units, teamOf, k, rng) {
    const moves = [];
    const singles = [];
    units.forEach((u, i) => {
      if (u.size === 1) {
        singles.push(i);
      }
    });
    for (let a = 0; a < units.length; a++) {
      for (let b = a + 1; b < units.length; b++) {
        if (teamOf[a] !== teamOf[b] && units[a].size === units[b].size) {
          moves.push([
            [a, teamOf[b]],
            [b, teamOf[a]],
          ]);
        }
      }
      if (units[a].size === 2) {
        for (let i = 0; i < singles.length; i++) {
          for (let j = i + 1; j < singles.length; j++) {
            const s1 = singles[i];
            const s2 = singles[j];
            if (teamOf[s1] === teamOf[s2] && teamOf[s1] !== teamOf[a]) {
              moves.push([
                [a, teamOf[s1]],
                [s1, teamOf[a]],
                [s2, teamOf[a]],
              ]);
            }
          }
        }
      }
      if (units[a].size === 1) {
        for (let t = 0; t < k; t++) {
          if (t !== teamOf[a]) {
            moves.push([[a, t]]);
          }
        }
      }
    }
    return F.rng.shuffle(moves, rng);
  }

  function hillClimb(units, teamOf, k, score, rng) {
    let current = score(teamOf);
    for (let pass = 0; pass < 50; pass++) {
      let improved = false;
      for (const move of neighbours(units, teamOf, k, rng)) {
        const before = move.map(([ui]) => teamOf[ui]);
        move.forEach(([ui, t]) => (teamOf[ui] = t));
        const next = score(teamOf);
        if (next.cost < current.cost) {
          current = next;
          improved = true;
        } else {
          move.forEach(([ui], i) => (teamOf[ui] = before[i]));
        }
      }
      if (!improved) {
        break;
      }
    }
    return current;
  }

  function buildTeams(units, teamOf, k) {
    const teams = Array.from({ length: k }, () => []);
    units.forEach((u, ui) => teams[teamOf[ui]].push(...u.members));
    // Canonical order, so the same split always looks (and hashes) the same.
    teams.forEach((t) => t.sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name)));
    const key = (t) =>
      t
        .map((p) => p.id)
        .slice()
        .sort()
        .join(',');
    teams.sort((a, b) => (key(a) < key(b) ? -1 : 1));
    const signature = teams.map(key).join('|');
    return {
      signature,
      teams: teams.map((players) => ({
        players,
        total: Math.round(players.reduce((s, p) => s + p.rating, 0) * 10) / 10,
        keepers: players.filter((p) => p.position === 'GK').length,
      })),
    };
  }

  /**
   * splitTeams(players, options)
   *   players  normalised players ({ id, name, rating, position })
   *   options  { teams | teamSize, seed, together: [[id, id]], apart: [[id, id]],
   *              restarts = 16, avoid: signature of a split to steer away from }
   * Returns { teams: [{ players, total, keepers }], spread, signature, seed, brokenRules }.
   */
  function splitTeams(players, options) {
    const opts = options || {};
    const k = teamCount(players.length, opts);
    const seed = String(opts.seed ?? 'futsal');
    const rng = F.rng.makeRng(seed);
    const units = buildUnits(players, opts.together);
    const maxCap = Math.ceil(players.length / k);
    if (units.some((u) => u.size > maxCap)) {
      throw new SplitError('A "keep together" group has more players than fit in one team (' + maxCap + ').');
    }
    const score = makeScorer(units, k, opts.apart);
    const restarts = opts.restarts || 16;
    const found = new Map();
    for (let r = 0; r < restarts; r++) {
      const teamOf = greedyStart(units, k, players.length, rng);
      const result = hillClimb(units, teamOf, k, score, rng);
      const built = buildTeams(units, teamOf, k);
      if (!found.has(built.signature)) {
        found.set(
          built.signature,
          Object.assign(built, { cost: result.cost, spread: result.spread, hard: result.hard })
        );
      }
    }
    const ranked = Array.from(found.values()).sort((a, b) => a.cost - b.cost);
    const bestCost = ranked[0].cost;
    let pool = ranked.filter((c) => c.cost === bestCost && c.signature !== opts.avoid);
    if (!pool.length) {
      // Only the split to avoid is optimal: take the next best of the same quality tier.
      pool = ranked.filter((c) => c.signature !== opts.avoid && c.cost < bestCost + W_GK / 2).slice(0, 1);
    }
    if (!pool.length) {
      pool = ranked.slice(0, 1);
    }
    const pick = pool[Math.floor(rng() * pool.length)];
    return {
      teams: pick.teams,
      spread: pick.spread,
      signature: pick.signature,
      seed,
      brokenRules: pick.hard,
    };
  }

  F.balance = { splitTeams, teamCount, capacities, SplitError };
})(globalThis);
