// Saved squads in localStorage (or any object with getItem/setItem, for tests).
(function (root) {
  'use strict';
  const F = (root.Futsal = root.Futsal || {});

  const KEY = 'futsal.squads.v1';
  const CURRENT = 'futsal.current.v1';

  function read(store, key, fallback) {
    try {
      const raw = store.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function createStore(store) {
    const all = () => read(store, KEY, {});
    return {
      list() {
        return Object.keys(all()).sort((a, b) => a.localeCompare(b));
      },
      load(name) {
        const doc = all()[name];
        return doc ? F.io.normaliseSquadDoc(doc) : null;
      },
      save(squad) {
        const data = all();
        data[squad.name] = JSON.parse(F.io.toJSON(squad));
        store.setItem(KEY, JSON.stringify(data));
      },
      remove(name) {
        const data = all();
        delete data[name];
        store.setItem(KEY, JSON.stringify(data));
      },
      // The squad being edited, so a reload does not lose it.
      loadCurrent() {
        const doc = read(store, CURRENT, null);
        return doc ? F.io.normaliseSquadDoc(doc) : null;
      },
      saveCurrent(squad) {
        store.setItem(CURRENT, F.io.toJSON(squad));
      },
    };
  }

  function memoryStorage() {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: (k) => m.delete(k),
    };
  }

  F.storage = { createStore, memoryStorage };
})(globalThis);
