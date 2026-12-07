import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { F, randomSquad } from './load.js';

const io = F.io;
const squadOf = (players, extra = {}) => ({ name: 'Test', players, together: [], apart: [], ...extra });

describe('players', () => {
  it('normalises ratings, positions, names and duplicate ids', () => {
    const out = F.players.normaliseSquad([
      { name: '  Ana  Lima ', rating: '7.25', position: 'keeper' },
      { name: 'Ana Lima', rating: 42, position: 'pivot' },
      { name: 'Bo', rating: 'senior', position: '' },
      { name: '', rating: 3 },
      { name: 'Cy', rating: 'n/a', position: 'striker?' },
    ]);
    assert.deepEqual(out, [
      { id: 'ana-lima', name: 'Ana Lima', rating: 7.3, position: 'GK' },
      { id: 'ana-lima-2', name: 'Ana Lima', rating: 10, position: 'ATT' },
      { id: 'bo', name: 'Bo', rating: 7, position: 'ANY' },
      { id: 'cy', name: 'Cy', rating: 5, position: 'ANY' },
    ]);
  });
});

describe('CSV', () => {
  it('reads a header in any column order, quotes and semicolons', () => {
    const sq = io.fromCSV('position;Name;rating\nGK;"Smith, Jo";8\nDEF;"Say ""Hi""";4\n');
    assert.deepEqual(
      sq.players.map((p) => [p.name, p.rating, p.position]),
      [
        ['Smith, Jo', 8, 'GK'],
        ['Say "Hi"', 4, 'DEF'],
      ]
    );
  });

  it('reads headerless rows, old "Name, tier" lines and plain name lists', () => {
    const sq = io.fromCSV('# comment\nAna, 6, att\nBo, beginner\nCy\n');
    assert.deepEqual(
      sq.players.map((p) => [p.name, p.rating, p.position]),
      [
        ['Ana', 6, 'ATT'],
        ['Bo', 3, 'ANY'],
        ['Cy', 5, 'ANY'],
      ]
    );
  });

  it('round-trips random squads', () => {
    for (let s = 0; s < 50; s++) {
      const players = randomSquad('csv' + s);
      assert.deepEqual(io.fromCSV(io.toCSV(squadOf(players))).players, players);
    }
  });
});

describe('JSON', () => {
  it('round-trips players and pairs (pairs stored by name)', () => {
    const players = randomSquad('json', { size: 12 });
    const squad = squadOf(players, {
      together: [[players[0].id, players[1].id]],
      apart: [[players[2].id, players[3].id]],
    });
    const text = io.toJSON(squad);
    assert.match(text, /"together": \[\s+\[\s+"P0",\s+"P1"/);
    assert.deepEqual(io.fromJSON(text), squad);
  });

  it('accepts a bare array and drops pairs that point nowhere', () => {
    const sq = io.fromJSON(
      JSON.stringify({
        players: [{ name: 'A' }, { name: 'B' }],
        apart: [
          ['A', 'Zed'],
          ['a', 'b'],
        ],
      })
    );
    assert.deepEqual(sq.apart, [['a', 'b']]);
    assert.equal(io.fromJSON('[{"name":"Solo"}]').players.length, 1);
    assert.throws(() => io.fromJSON('{nope'), /Not valid JSON/);
  });

  it('parseAny picks the format from the text', () => {
    assert.equal(io.parseAny('[{"name":"A"}]').players[0].name, 'A');
    assert.equal(io.parseAny('A, 5\nB, 6').players.length, 2);
  });
});

describe('share links', () => {
  it('round-trip squads, pairs, seed and team count, with non-ASCII names', () => {
    for (let s = 0; s < 30; s++) {
      const players = F.players.normaliseSquad(
        randomSquad('share' + s).map((p, i) => ({ ...p, name: i % 3 ? p.name : 'Zoë Ñúñez ' + i }))
      );
      const squad = squadOf(players, { name: 'Café 5s', together: [[players[0].id, players[1].id]] });
      const hash = '#' + io.encodeShare(squad, { seed: 'abc' + s, teams: 3 });
      assert.match(hash, /^#squad=[A-Za-z0-9_-]+$/);
      const back = io.decodeShare(hash);
      assert.deepEqual(back.squad, squad);
      assert.equal(back.seed, 'abc' + s);
      assert.equal(back.teams, 3);
    }
  });

  it('a 30-player squad fits in a short link', () => {
    const squad = squadOf(randomSquad('long', { size: 30 }));
    assert.ok(io.encodeShare(squad).length < 1200);
  });

  it('ignores hashes without a squad and reports damaged ones', () => {
    assert.equal(io.decodeShare('#about'), null);
    assert.throws(() => io.decodeShare('#squad=AAAA'), /damaged|no squad/);
  });
});

describe('storage', () => {
  it('saves, lists, loads and removes squads; survives junk', () => {
    const mem = F.storage.memoryStorage();
    const store = F.storage.createStore(mem);
    const a = squadOf(randomSquad('st', { size: 5 }), { name: 'Tuesday' });
    store.save(a);
    store.save({ ...a, name: 'Friday' });
    assert.deepEqual(store.list(), ['Friday', 'Tuesday']);
    assert.deepEqual(store.load('Tuesday'), a);
    store.remove('Friday');
    assert.deepEqual(store.list(), ['Tuesday']);
    assert.equal(store.load('Nope'), null);
    store.saveCurrent(a);
    assert.deepEqual(store.loadCurrent(), a);
    mem.setItem('futsal.squads.v1', '{broken');
    assert.deepEqual(store.list(), []);
  });
});
