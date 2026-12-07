// Player records: { id, name, rating, position }.
// rating is 1-10 (decimals allowed); position is GK, DEF, ATT or ANY.
(function (root) {
  'use strict';
  const F = (root.Futsal = root.Futsal || {});

  const POSITIONS = ['GK', 'DEF', 'ATT', 'ANY'];
  const MIN_RATING = 1;
  const MAX_RATING = 10;
  const DEFAULT_RATING = 5;

  // Older versions of this app used skill tiers instead of numbers.
  const TIER_RATINGS = { experienced: 8, senior: 7, intermediate: 5, beginner: 3, uncategorized: 5 };

  const POSITION_ALIASES = {
    gk: 'GK',
    goalkeeper: 'GK',
    keeper: 'GK',
    goalie: 'GK',
    def: 'DEF',
    defence: 'DEF',
    defense: 'DEF',
    defender: 'DEF',
    fixo: 'DEF',
    att: 'ATT',
    attack: 'ATT',
    attacker: 'ATT',
    forward: 'ATT',
    pivot: 'ATT',
    pivo: 'ATT',
    any: 'ANY',
    '': 'ANY',
    ala: 'ANY',
    winger: 'ANY',
    utility: 'ANY',
  };

  function normPosition(value) {
    const key = String(value ?? '')
      .trim()
      .toLowerCase();
    return POSITION_ALIASES[key] || 'ANY';
  }

  function normRating(value) {
    if (typeof value === 'string') {
      const tier = TIER_RATINGS[value.trim().toLowerCase()];
      if (tier !== undefined) {
        return tier;
      }
    }
    const n = Number(value);
    if (value === '' || value === null || value === undefined || !Number.isFinite(n)) {
      return DEFAULT_RATING;
    }
    return Math.min(MAX_RATING, Math.max(MIN_RATING, Math.round(n * 10) / 10));
  }

  function cleanName(name) {
    return String(name ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40);
  }

  function slug(name) {
    return (
      cleanName(name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'player'
    );
  }

  // Turns loose input into clean players with unique ids; drops nameless rows.
  function normaliseSquad(rows) {
    const used = new Set();
    const out = [];
    for (const row of rows || []) {
      const name = cleanName(row && row.name);
      if (!name) {
        continue;
      }
      let id = slug(name);
      for (let n = 2; used.has(id); n++) {
        id = slug(name) + '-' + n;
      }
      used.add(id);
      out.push({ id, name, rating: normRating(row.rating), position: normPosition(row.position) });
    }
    return out;
  }

  F.players = {
    POSITIONS,
    MIN_RATING,
    MAX_RATING,
    DEFAULT_RATING,
    TIER_RATINGS,
    normPosition,
    normRating,
    cleanName,
    normaliseSquad,
  };
})(globalThis);
