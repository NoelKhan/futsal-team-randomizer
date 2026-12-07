// The page: state, rendering and event wiring. All the logic it calls lives in
// the other src/ files, which have unit tests; this file only touches the DOM.
/* global document, window, navigator, localStorage, FileReader */
(function (root) {
  'use strict';
  const F = root.Futsal;
  if (typeof document === 'undefined') {
    return;
  }

  const Node = root.Node;
  const history = root.history;
  const $ = (id) => document.getElementById(id);
  const POSITION_LABEL = { GK: 'Keeper', DEF: 'Defence', ATT: 'Attack', ANY: 'Any' };
  const BIBS = ['Red', 'Blue', 'Green', 'Yellow', 'Orange', 'Purple', 'White', 'Black'];

  // Builds elements from text nodes only, so names from files or links can't inject markup.
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v === null || v === undefined) {
        continue;
      }
      if (k.startsWith('on')) {
        el.addEventListener(k.slice(2), v);
      } else if (k === 'class') {
        el.className = v;
      } else {
        el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const c of children.flat()) {
      if (c !== null && c !== undefined && c !== false) {
        el.append(c instanceof Node ? c : document.createTextNode(String(c)));
      }
    }
    return el;
  }
  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  // ---------- state ----------
  const store = F.storage.createStore(localStorage);
  const state = {
    squad: store.loadCurrent() || F.io.emptySquad(),
    absent: new Set(),
    result: null,
    seed: F.rng.newSeed(),
    timer: F.match.createTimer(40),
    plan: null,
    lastShift: -1,
  };

  function persist() {
    store.saveCurrent(state.squad);
  }

  const playing = () => state.squad.players.filter((p) => !state.absent.has(p.id));
  const playerName = (id) => (state.squad.players.find((p) => p.id === id) || { name: id }).name;

  function setSquad(squad, message) {
    state.squad = squad;
    state.absent = new Set();
    state.result = null;
    persist();
    renderAll();
    if (message) {
      toast(message);
    }
  }

  // ---------- tabs ----------
  function showView(name) {
    for (const v of ['squad', 'teams', 'match']) {
      $('view-' + v).hidden = v !== name;
      if (v === name) {
        $('tab-' + v).setAttribute('aria-current', 'page');
      } else {
        $('tab-' + v).removeAttribute('aria-current');
      }
    }
    if (name === 'match') {
      renderMatchSetup();
    }
  }

  // ---------- theme ----------
  const THEMES = ['auto', 'light', 'dark'];
  function applyTheme(theme) {
    if (theme === 'auto') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
    $('themeBtn').textContent = 'Theme: ' + theme;
    localStorage.setItem('futsal.theme', theme);
  }

  // ---------- squad view ----------
  function renderSaved() {
    const sel = $('savedSelect');
    sel.replaceChildren(h('option', { value: '' }, 'Choose a saved squad'));
    for (const name of store.list()) {
      sel.append(h('option', { value: name, selected: name === state.squad.name }, name));
    }
  }

  function positionSelect(value, label, onchange) {
    return h(
      'select',
      { 'aria-label': label, onchange },
      F.players.POSITIONS.map((p) => h('option', { value: p, selected: p === value }, POSITION_LABEL[p]))
    );
  }

  function renderPlayers() {
    const list = $('playerList');
    list.replaceChildren();
    for (const p of state.squad.players) {
      const here = !state.absent.has(p.id);
      list.append(
        h(
          'li',
          { class: here ? 'player' : 'player away' },
          h(
            'label',
            { class: 'here' },
            h('input', {
              type: 'checkbox',
              checked: here,
              'aria-label': p.name + ' is playing today',
              onchange: (e) => {
                if (e.target.checked) {
                  state.absent.delete(p.id);
                } else {
                  state.absent.add(p.id);
                }
                renderPlayers();
              },
            })
          ),
          h('span', { class: 'name' }, p.name),
          h('input', {
            type: 'number',
            min: 1,
            max: 10,
            step: 0.5,
            value: p.rating,
            class: 'rating',
            'aria-label': 'Rating for ' + p.name,
            onchange: (e) => {
              p.rating = F.players.normRating(e.target.value);
              e.target.value = p.rating;
              persist();
            },
          }),
          positionSelect(p.position, 'Position for ' + p.name, (e) => {
            p.position = e.target.value;
            persist();
            renderPlayers();
          }),
          h(
            'button',
            {
              type: 'button',
              class: 'icon danger',
              'aria-label': 'Remove ' + p.name,
              onclick: () => removePlayer(p.id),
            },
            '×'
          )
        )
      );
    }
    const n = state.squad.players.length;
    $('playerCount').textContent = n ? '(' + playing().length + ' of ' + n + ' playing)' : '';
    $('emptyHint').hidden = n > 0;
    renderPairs();
  }

  function removePlayer(id) {
    const sq = state.squad;
    const p = sq.players.find((x) => x.id === id);
    sq.players = sq.players.filter((x) => x.id !== id);
    sq.together = sq.together.filter((pair) => !pair.includes(id));
    sq.apart = sq.apart.filter((pair) => !pair.includes(id));
    state.absent.delete(id);
    persist();
    renderPlayers();
    toast('Removed ' + (p ? p.name : 'player'));
  }

  function renderPairs() {
    const opts = () => state.squad.players.map((p) => h('option', { value: p.id }, p.name));
    $('pairA').replaceChildren(...opts());
    $('pairB').replaceChildren(...opts());
    if (state.squad.players.length > 1) {
      $('pairB').selectedIndex = 1;
    }
    const list = $('pairList');
    list.replaceChildren();
    const row = (kind, pair, i) =>
      h(
        'li',
        {},
        h('span', { class: 'badge ' + kind }, kind === 'together' ? 'Together' : 'Apart'),
        ' ' + playerName(pair[0]) + ' & ' + playerName(pair[1]) + ' ',
        h(
          'button',
          {
            type: 'button',
            class: 'icon',
            'aria-label': 'Remove pair ' + playerName(pair[0]) + ' and ' + playerName(pair[1]),
            onclick: () => {
              state.squad[kind].splice(i, 1);
              persist();
              renderPairs();
            },
          },
          '×'
        )
      );
    state.squad.together.forEach((p, i) => list.append(row('together', p, i)));
    state.squad.apart.forEach((p, i) => list.append(row('apart', p, i)));
  }

  function addPair(kind) {
    const a = $('pairA').value;
    const b = $('pairB').value;
    if (!a || !b || a === b) {
      toast('Pick two different players.');
      return;
    }
    const same = (p) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a);
    const other = kind === 'together' ? 'apart' : 'together';
    state.squad[other] = state.squad[other].filter((p) => !same(p));
    if (!state.squad[kind].some(same)) {
      state.squad[kind].push([a, b]);
    }
    persist();
    renderPairs();
  }

  function importText(text, name) {
    try {
      const squad = F.io.parseAny(text, name);
      if (!squad.players.length) {
        toast('No players found in that text.');
        return;
      }
      setSquad(squad, 'Imported ' + squad.players.length + ' players');
    } catch (e) {
      toast(e.message);
    }
  }

  function download(filename, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = h('a', { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const fileBase = () =>
    state.squad.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'squad';

  async function copy(text, done) {
    try {
      await navigator.clipboard.writeText(text);
      toast(done);
    } catch {
      window.prompt('Copy this:', text);
    }
  }

  function shareLink() {
    const extra = state.result ? { seed: state.result.seed, teams: state.result.teams.length } : {};
    const here = playing();
    const squad = Object.assign({}, state.squad, { players: here });
    const url = window.location.href.split('#')[0] + '#' + F.io.encodeShare(squad, extra);
    copy(url, 'Share link copied');
  }

  // ---------- teams view ----------
  function splitOptions() {
    const n = Math.max(1, Math.floor(Number($('splitValue').value) || 2));
    return $('splitMode').value === 'size' ? { teamSize: n } : { teams: n };
  }

  function split(reshuffle) {
    const players = playing();
    if (reshuffle) {
      state.seed = F.rng.newSeed();
      $('seedInput').value = state.seed;
    }
    const seed = $('seedInput').value.trim() || state.seed;
    try {
      state.result = F.balance.splitTeams(
        players,
        Object.assign(splitOptions(), {
          seed,
          together: state.squad.together,
          apart: state.squad.apart,
          avoid: reshuffle && state.result ? state.result.signature : null,
        })
      );
    } catch (e) {
      state.result = null;
      $('splitSummary').textContent = e.message;
      $('teamsOut').replaceChildren();
      return;
    }
    renderTeams();
  }

  function renderTeams() {
    const out = $('teamsOut');
    out.replaceChildren();
    const r = state.result;
    if (!r) {
      $('splitSummary').textContent = playing().length ? 'Press "Split teams" to make teams.' : 'Add players first.';
      return;
    }
    const broken = r.brokenRules ? ' Some pair rules could not all be kept.' : '';
    $('splitSummary').textContent =
      r.teams.length +
      ' teams, seed "' +
      r.seed +
      '". Gap between strongest and weakest: ' +
      r.spread +
      ' rating points.' +
      broken;
    r.teams.forEach((t, i) => {
      out.append(
        h(
          'article',
          { class: 'team bib-' + (i % BIBS.length), 'aria-label': teamName(i) },
          h(
            'header',
            {},
            h('h3', {}, teamName(i)),
            h('span', { class: 'muted' }, 'Total ' + t.total + ' · ' + t.players.length + ' players')
          ),
          h(
            'ul',
            {},
            t.players.map((p) =>
              h(
                'li',
                {},
                h('span', { class: 'name' }, p.name),
                h('span', { class: 'badge ' + p.position.toLowerCase() }, p.position),
                h('span', { class: 'rating-tag' }, p.rating)
              )
            )
          )
        )
      );
    });
  }

  const teamName = (i) => 'Team ' + BIBS[i % BIBS.length] + (i >= BIBS.length ? ' ' + (i + 1) : '');

  function teamsAsText() {
    const r = state.result;
    if (!r) {
      return '';
    }
    return r.teams
      .map((t, i) => teamName(i) + ' (' + t.total + ')\n' + t.players.map((p) => '- ' + p.name).join('\n'))
      .join('\n\n');
  }

  // ---------- match view ----------
  function renderMatchSetup() {
    const sel = $('matchTeam');
    const keep = sel.value;
    sel.replaceChildren();
    if (state.result) {
      state.result.teams.forEach((_, i) => sel.append(h('option', { value: i }, teamName(i))));
    }
    sel.append(h('option', { value: 'all' }, 'Everyone playing today'));
    if (keep && Array.from(sel.options).some((o) => o.value === keep)) {
      sel.value = keep;
    }
    renderKeeperSelect();
    buildPlan();
  }

  function matchPlayers() {
    const v = $('matchTeam').value;
    return state.result && v !== 'all' && state.result.teams[v] ? state.result.teams[v].players : playing();
  }

  function renderKeeperSelect() {
    const sel = $('matchKeeper');
    const players = matchPlayers();
    const keep = sel.value;
    const gk = players.find((p) => p.position === 'GK');
    sel.replaceChildren(h('option', { value: '' }, 'Nobody (keeper rotates too)'));
    players.forEach((p) => sel.append(h('option', { value: p.id }, p.name)));
    sel.value = players.some((p) => p.id === keep) ? keep : gk ? gk.id : '';
  }

  function buildPlan() {
    const minutes = Math.max(1, Number($('matchMinutes').value) || 40);
    state.plan = F.match.rotationPlan({
      players: matchPlayers().map((p) => p.id),
      keeper: $('matchKeeper').value || null,
      onCourt: Number($('onCourt').value) || 5,
      matchMinutes: minutes,
      shiftMinutes: Number($('shiftMinutes').value) || 5,
    });
    if (!F.match.isRunning(state.timer) && state.timer.elapsedMs === 0) {
      state.timer = F.match.createTimer(minutes);
    }
    const list = $('planList');
    list.replaceChildren();
    for (const s of state.plan.shifts) {
      const change =
        s.start === 0
          ? 'Start: ' + s.court.map(playerName).join(', ')
          : s.on.length
            ? 'On: ' + s.on.map(playerName).join(', ') + ' · Off: ' + s.off.map(playerName).join(', ')
            : 'No change';
      list.append(h('li', {}, h('strong', {}, s.start + "'"), ' ' + change));
    }
    $('minutesEach').textContent = Object.entries(state.plan.minutes)
      .map(([id, m]) => playerName(id) + ' ' + m)
      .join(', ');
    state.lastShift = -1;
    tick();
  }

  function beep() {
    try {
      const AC = root.AudioContext || root.webkitAudioContext;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      osc.frequency.value = 880;
      osc.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
      if (navigator.vibrate) {
        navigator.vibrate([200, 100, 200]);
      }
    } catch {
      // Sound is optional.
    }
  }

  function tick() {
    const now = Date.now();
    const t = state.timer;
    $('clock').textContent = F.match.formatClock(F.match.remaining(t, now));
    $('startBtn').textContent = F.match.isRunning(t) ? 'Pause' : t.elapsedMs ? 'Resume' : 'Start';
    if (!state.plan || !state.plan.shifts.length) {
      return;
    }
    const minute = F.match.elapsed(t, now) / 60000;
    const idx = state.plan.shifts.indexOf(F.match.shiftAt(state.plan, minute));
    const current = state.plan.shifts[idx];
    $('onCourtList').replaceChildren(...current.court.map((id) => h('li', {}, playerName(id))));
    const next = state.plan.shifts.slice(idx + 1).find((s) => s.on.length);
    if (F.match.remaining(t, now) === 0) {
      $('nextChange').textContent = 'Full time.';
    } else if (next) {
      const left = F.match.formatClock(next.start * 60000 - F.match.elapsed(t, now));
      $('nextChange').textContent =
        'Next change in ' +
        left +
        ': ' +
        next.on.map(playerName).join(', ') +
        ' on for ' +
        next.off.map(playerName).join(', ') +
        '.';
    } else {
      $('nextChange').textContent = 'No more changes.';
    }
    if (idx !== state.lastShift) {
      if (state.lastShift >= 0 && current.on.length && F.match.isRunning(t)) {
        beep();
        toast('Change: ' + current.on.map(playerName).join(', ') + ' on');
      }
      state.lastShift = idx;
    }
  }

  // ---------- wiring ----------
  function renderAll() {
    $('squadName').value = state.squad.name;
    renderSaved();
    renderPlayers();
    renderTeams();
  }

  function wire() {
    for (const v of ['squad', 'teams', 'match']) {
      $('tab-' + v).addEventListener('click', () => showView(v));
    }
    $('themeBtn').addEventListener('click', () => {
      const cur = localStorage.getItem('futsal.theme') || 'auto';
      applyTheme(THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length]);
    });
    $('squadName').addEventListener('change', (e) => {
      state.squad.name = F.players.cleanName(e.target.value) || 'My squad';
      persist();
    });
    $('saveBtn').addEventListener('click', () => {
      store.save(state.squad);
      renderSaved();
      toast('Saved "' + state.squad.name + '"');
    });
    $('loadBtn').addEventListener('click', () => {
      const name = $('savedSelect').value;
      const sq = name && store.load(name);
      if (sq) {
        setSquad(sq, 'Loaded "' + name + '"');
      } else {
        toast('Choose a saved squad first.');
      }
    });
    $('deleteBtn').addEventListener('click', () => {
      const name = $('savedSelect').value;
      if (name && window.confirm('Delete the saved squad "' + name + '"?')) {
        store.remove(name);
        renderSaved();
        toast('Deleted "' + name + '"');
      }
    });
    $('newBtn').addEventListener('click', () => setSquad(F.io.emptySquad(), 'New squad'));
    $('sampleBtn').addEventListener('click', () => importText(F.sampleCSV, 'Tuesday five-a-side'));
    $('addForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('addName').value;
      const next = F.players.normaliseSquad(
        state.squad.players.concat([{ name, rating: $('addRating').value, position: $('addPosition').value }])
      );
      if (next.length === state.squad.players.length) {
        return;
      }
      // Keep existing ids stable; only the new player gets a fresh one.
      state.squad.players.push(next[next.length - 1]);
      persist();
      renderPlayers();
      $('addName').value = '';
      $('addName').focus();
    });
    $('togetherBtn').addEventListener('click', () => addPair('together'));
    $('apartBtn').addEventListener('click', () => addPair('apart'));
    $('pasteBtn').addEventListener('click', () => {
      importText($('pasteArea').value, 'Pasted squad');
      $('pasteArea').value = '';
    });
    $('fileInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) {
        return;
      }
      const reader = new FileReader();
      reader.onload = () => importText(String(reader.result), file.name.replace(/\.[^.]+$/, ''));
      reader.readAsText(file);
      e.target.value = '';
    });
    $('exportJsonBtn').addEventListener('click', () =>
      download(fileBase() + '.json', F.io.toJSON(state.squad), 'application/json')
    );
    $('exportCsvBtn').addEventListener('click', () =>
      download(fileBase() + '.csv', F.io.toCSV(state.squad), 'text/csv')
    );
    $('shareBtn').addEventListener('click', shareLink);
    $('splitBtn').addEventListener('click', () => split(false));
    $('reshuffleBtn').addEventListener('click', () => split(true));
    $('copyTeamsBtn').addEventListener('click', () => {
      if (state.result) {
        copy(teamsAsText(), 'Teams copied');
      } else {
        toast('Split the teams first.');
      }
    });
    $('splitMode').addEventListener('change', () => {
      $('splitValue').value = $('splitMode').value === 'size' ? 5 : 2;
    });
    $('matchTeam').addEventListener('change', () => {
      renderKeeperSelect();
      buildPlan();
    });
    for (const id of ['matchKeeper', 'matchMinutes', 'shiftMinutes', 'onCourt']) {
      $(id).addEventListener('change', buildPlan);
    }
    $('startBtn').addEventListener('click', () => {
      const now = Date.now();
      state.timer = F.match.isRunning(state.timer) ? F.match.pause(state.timer, now) : F.match.start(state.timer, now);
      tick();
    });
    $('resetBtn').addEventListener('click', () => {
      state.timer = F.match.createTimer(Number($('matchMinutes').value) || 40);
      state.lastShift = -1;
      tick();
    });
    setInterval(() => {
      if (F.match.isRunning(state.timer)) {
        tick();
      }
    }, 250);
  }

  function loadFromHash() {
    try {
      const shared = F.io.decodeShare(window.location.hash);
      if (!shared) {
        return false;
      }
      state.squad = shared.squad;
      persist();
      if (shared.seed) {
        state.seed = shared.seed;
      }
      if (shared.teams) {
        $('splitMode').value = 'teams';
        $('splitValue').value = shared.teams;
      }
      history.replaceState(null, '', window.location.pathname + window.location.search);
      toast('Loaded shared squad "' + shared.squad.name + '"');
      return Boolean(shared.seed);
    } catch (e) {
      toast(e.message);
      return false;
    }
  }

  function init() {
    applyTheme(localStorage.getItem('futsal.theme') || 'auto');
    wire();
    const sharedSplit = loadFromHash();
    $('seedInput').value = state.seed;
    renderAll();
    if (sharedSplit) {
      split(false);
      showView('teams');
    } else {
      showView('squad');
    }
  }

  init();
})(globalThis);
