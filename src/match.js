// Match timer and rolling-subs rotation. Pure functions: the clock is passed
// in, so tests do not need to wait for real time.
(function (root) {
  'use strict';
  const F = (root.Futsal = root.Futsal || {});

  function createTimer(minutes) {
    return { durationMs: Math.max(1, minutes) * 60000, elapsedMs: 0, startedAt: null };
  }

  const isRunning = (t) => t.startedAt !== null;

  function elapsed(t, now) {
    const ms = t.elapsedMs + (isRunning(t) ? now - t.startedAt : 0);
    return Math.min(t.durationMs, Math.max(0, ms));
  }

  const remaining = (t, now) => t.durationMs - elapsed(t, now);

  function start(t, now) {
    return isRunning(t) || remaining(t, now) <= 0 ? t : Object.assign({}, t, { startedAt: now });
  }

  function pause(t, now) {
    return isRunning(t) ? Object.assign({}, t, { elapsedMs: elapsed(t, now), startedAt: null }) : t;
  }

  const reset = (t) => Object.assign({}, t, { elapsedMs: 0, startedAt: null });

  function formatClock(ms) {
    const total = Math.ceil(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  /**
   * rotationPlan({ players, onCourt, keeper, matchMinutes, shiftMinutes })
   *   players   ids of one team, in the order they were listed
   *   onCourt   how many play at once, keeper included (5 for futsal)
   *   keeper    id of a fixed keeper who never rotates, or null
   * Each shift, the outfield players with the fewest minutes so far go on
   * (ties: whoever is already on court stays, to keep changes small).
   * Returns { shifts: [{ start, end, on, off, court }], minutes: { id: minutes } }.
   */
  function rotationPlan(opts) {
    const keeper = opts.keeper || null;
    const pool = opts.players.filter((id) => id !== keeper);
    const slots = Math.max(0, Math.min(pool.length, (opts.onCourt || 5) - (keeper ? 1 : 0)));
    const matchMinutes = Math.max(1, opts.matchMinutes || 40);
    const shiftMinutes = Math.max(1, Math.min(matchMinutes, opts.shiftMinutes || 5));
    const minutes = {};
    opts.players.forEach((id) => (minutes[id] = 0));
    const order = new Map(pool.map((id, i) => [id, i]));
    let court = new Set(pool.slice(0, slots));
    const shifts = [];
    for (let at = 0; at < matchMinutes; at += shiftMinutes) {
      const len = Math.min(shiftMinutes, matchMinutes - at);
      const pick = pool
        .slice()
        .sort(
          (a, b) =>
            minutes[a] - minutes[b] || Number(court.has(b)) - Number(court.has(a)) || order.get(a) - order.get(b)
        )
        .slice(0, slots);
      const next = new Set(pick);
      shifts.push({
        start: at,
        end: at + len,
        on: at === 0 ? pick.slice() : pick.filter((id) => !court.has(id)),
        off: at === 0 ? [] : Array.from(court).filter((id) => !next.has(id)),
        court: (keeper ? [keeper] : []).concat(pick),
      });
      court = next;
      pick.forEach((id) => (minutes[id] += len));
      if (keeper) {
        minutes[keeper] += len;
      }
    }
    return { shifts, minutes };
  }

  // The shift in play at a given match minute (or the last one at full time).
  function shiftAt(plan, minute) {
    return plan.shifts.find((s) => minute >= s.start && minute < s.end) || plan.shifts[plan.shifts.length - 1];
  }

  F.match = { createTimer, isRunning, elapsed, remaining, start, pause, reset, formatClock, rotationPlan, shiftAt };
})(globalThis);
