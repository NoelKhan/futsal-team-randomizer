// Seeded randomness: the same seed always gives the same split, so a shared
// link or a test failure can be replayed exactly.
//
// Every file in src/ is written to work two ways: as a classic <script> (so
// index.html runs straight from file://, where browsers block ES module
// imports) and as an ES module imported by node:test. Files never use
// import/export; each one adds its functions to globalThis.Futsal.
(function (root) {
  'use strict';
  const F = (root.Futsal = root.Futsal || {});

  // FNV-1a over the string, so any text ("tuesday-5aside") can be a seed.
  function hashSeed(seed) {
    const text = String(seed);
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  // mulberry32: small, fast and good enough for shuffling a squad.
  function makeRng(seed) {
    let a = hashSeed(seed);
    return function next() {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(items, rng) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  // A short, readable seed for the "reshuffle" button and share links.
  function newSeed(rng) {
    const r = rng || Math.random;
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    let s = '';
    for (let i = 0; i < 6; i++) {
      s += alphabet[Math.floor(r() * alphabet.length)];
    }
    return s;
  }

  F.rng = { hashSeed, makeRng, shuffle, newSeed };
})(globalThis);
