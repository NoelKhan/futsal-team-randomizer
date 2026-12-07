// Import and export: JSON, CSV (or plain lists) and a share-link hash.
(function (root) {
  'use strict';
  const F = (root.Futsal = root.Futsal || {});

  const FORMAT = 'futsal-squad';
  const VERSION = 1;

  function emptySquad(name) {
    return { name: name || 'My squad', players: [], together: [], apart: [] };
  }

  // Keeps only pairs whose two ids are in the squad.
  function cleanPairs(pairs, ids) {
    return (Array.isArray(pairs) ? pairs : [])
      .filter((p) => Array.isArray(p) && p.length === 2 && p[0] !== p[1] && ids.has(p[0]) && ids.has(p[1]))
      .map((p) => [String(p[0]), String(p[1])]);
  }

  function normaliseSquadDoc(doc) {
    const players = F.players.normaliseSquad(Array.isArray(doc) ? doc : doc && doc.players);
    const ids = new Set(players.map((p) => p.id));
    // Pairs may refer to players by name in hand-written files.
    const byName = new Map(players.map((p) => [p.name.toLowerCase(), p.id]));
    const resolve = (pairs) =>
      (Array.isArray(pairs) ? pairs : []).map((pair) =>
        Array.isArray(pair) ? pair.map((x) => (ids.has(x) ? x : byName.get(String(x).toLowerCase()) || x)) : pair
      );
    return {
      name: (doc && !Array.isArray(doc) && F.players.cleanName(doc.name)) || 'Imported squad',
      players,
      together: cleanPairs(resolve(doc && doc.together), ids),
      apart: cleanPairs(resolve(doc && doc.apart), ids),
    };
  }

  function toJSON(squad) {
    const doc = {
      format: FORMAT,
      version: VERSION,
      name: squad.name,
      players: squad.players.map((p) => ({ name: p.name, rating: p.rating, position: p.position })),
      together: squad.together.map((pair) => pair.map((id) => nameOf(squad, id))),
      apart: squad.apart.map((pair) => pair.map((id) => nameOf(squad, id))),
    };
    return JSON.stringify(doc, null, 2) + '\n';
  }

  function nameOf(squad, id) {
    const p = squad.players.find((x) => x.id === id);
    return p ? p.name : id;
  }

  function fromJSON(text) {
    let doc;
    try {
      doc = JSON.parse(text);
    } catch (e) {
      throw new Error('Not valid JSON: ' + e.message);
    }
    return normaliseSquadDoc(doc);
  }

  // RFC 4180-ish: quotes, doubled quotes and commas inside quotes.
  function parseCSVLine(line) {
    const cells = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          quoted = false;
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        quoted = true;
      } else if (ch === ',' || ch === ';' || ch === '\t') {
        cells.push(cell.trim());
        cell = '';
      } else {
        cell += ch;
      }
    }
    cells.push(cell.trim());
    return cells;
  }

  // Accepts "name,rating,position" with or without a header, "Name, senior"
  // lines from the old app, and plain one-name-per-line lists.
  function fromCSV(text, name) {
    const lines = String(text)
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    let cols = { name: 0, rating: 1, position: 2 };
    if (lines.length && parseCSVLine(lines[0]).some((h) => /^name$/i.test(h))) {
      const header = parseCSVLine(lines.shift()).map((h) => h.toLowerCase());
      const find = (re, fallback) => {
        const i = header.findIndex((h) => re.test(h));
        return i < 0 ? fallback : i;
      };
      cols = { name: find(/^name/, 0), rating: find(/^(rating|skill|level)/, -1), position: find(/^pos/, -1) };
    }
    const rows = lines.map((line) => {
      const c = parseCSVLine(line);
      return { name: c[cols.name], rating: c[cols.rating], position: c[cols.position] };
    });
    return Object.assign(normaliseSquadDoc({ players: rows }), { name: name || 'Imported squad' });
  }

  function csvCell(value) {
    const s = String(value);
    return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function toCSV(squad) {
    const rows = squad.players.map((p) => [p.name, p.rating, p.position].map(csvCell).join(','));
    return ['name,rating,position'].concat(rows).join('\n') + '\n';
  }

  // Guess the format from the text itself.
  function parseAny(text, name) {
    const t = String(text).trim();
    return t.startsWith('{') || t.startsWith('[') ? fromJSON(t) : fromCSV(t, name);
  }

  // Share links: compact JSON, UTF-8, base64url, in the URL hash (never sent to a server).
  const POS_CODE = { GK: 'g', DEF: 'd', ATT: 'a', ANY: '' };
  const CODE_POS = { g: 'GK', d: 'DEF', a: 'ATT', '': 'ANY' };

  function b64urlEncode(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64urlDecode(text) {
    const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }

  function encodeShare(squad, extra) {
    const index = new Map(squad.players.map((p, i) => [p.id, i]));
    const payload = {
      v: VERSION,
      n: squad.name,
      p: squad.players.map((p) => [p.name, p.rating, POS_CODE[p.position]]),
      t: squad.together.map((pair) => pair.map((id) => index.get(id))),
      x: squad.apart.map((pair) => pair.map((id) => index.get(id))),
    };
    if (extra && extra.seed) {
      payload.s = extra.seed;
    }
    if (extra && extra.teams) {
      payload.k = extra.teams;
    }
    return 'squad=' + b64urlEncode(JSON.stringify(payload));
  }

  // Returns { squad, seed, teams } or null when the hash holds no squad.
  function decodeShare(hash) {
    const m = /(?:^|[#&])squad=([A-Za-z0-9_-]+)/.exec(String(hash || ''));
    if (!m) {
      return null;
    }
    let payload;
    try {
      payload = JSON.parse(b64urlDecode(m[1]));
    } catch {
      throw new Error('This share link is damaged or incomplete.');
    }
    if (!payload || !Array.isArray(payload.p)) {
      throw new Error('This share link holds no squad.');
    }
    const players = F.players.normaliseSquad(
      payload.p.map((r) => ({ name: r[0], rating: r[1], position: CODE_POS[r[2] || ''] }))
    );
    const ids = new Set(players.map((p) => p.id));
    const byIndex = (pairs) => (pairs || []).map((pair) => pair.map((i) => players[i] && players[i].id));
    return {
      squad: {
        name: F.players.cleanName(payload.n) || 'Shared squad',
        players,
        together: cleanPairs(byIndex(payload.t), ids),
        apart: cleanPairs(byIndex(payload.x), ids),
      },
      seed: payload.s ? String(payload.s) : null,
      teams: payload.k ? Number(payload.k) : null,
    };
  }

  F.io = {
    emptySquad,
    normaliseSquadDoc,
    toJSON,
    fromJSON,
    toCSV,
    fromCSV,
    parseCSVLine,
    parseAny,
    encodeShare,
    decodeShare,
  };
})(globalThis);
