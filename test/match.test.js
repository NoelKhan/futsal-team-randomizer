import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { F } from './load.js';

const m = F.match;

describe('match timer', () => {
  it('counts down, pauses, resumes, stops at zero and resets', () => {
    let t = m.createTimer(10);
    assert.equal(m.remaining(t, 0), 600000);
    t = m.start(t, 1000);
    assert.equal(m.remaining(t, 61000), 540000);
    t = m.pause(t, 61000);
    assert.equal(m.remaining(t, 999999), 540000, 'paused clock does not move');
    t = m.start(t, 100000);
    assert.equal(m.formatClock(m.remaining(t, 130500)), '08:30');
    assert.equal(m.remaining(t, 10 ** 9), 0);
    assert.equal(m.start(m.pause(t, 10 ** 9), 10 ** 9 + 1).startedAt, null, 'cannot start a finished clock');
    assert.equal(m.remaining(m.reset(t), 0), 600000);
  });
});

describe('rotation plan', () => {
  const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i);

  it('shares minutes evenly (within one shift) for every squad and bench size', () => {
    for (let n = 5; n <= 12; n++) {
      for (const shift of [2, 3, 4, 5, 7]) {
        for (const keeper of [null, 'p0']) {
          const plan = m.rotationPlan({ players: ids(n), onCourt: 5, keeper, matchMinutes: 40, shiftMinutes: shift });
          const outfield = ids(n).filter((id) => id !== keeper);
          const mins = outfield.map((id) => plan.minutes[id]);
          assert.ok(Math.max(...mins) - Math.min(...mins) <= shift, `n=${n} shift=${shift} ${mins}`);
          const onCourtMinutes = Object.values(plan.minutes).reduce((a, b) => a + b, 0);
          assert.equal(onCourtMinutes, 5 * 40, 'five on court all match');
          for (const s of plan.shifts) {
            assert.equal(s.court.length, 5);
            assert.equal(s.on.length, s.start === 0 ? 5 - (keeper ? 1 : 0) : s.off.length);
          }
          if (keeper) {
            assert.equal(plan.minutes[keeper], 40);
          }
        }
      }
    }
  });

  it('makes no changes when there is no bench, and finds the shift at a minute', () => {
    const plan = m.rotationPlan({ players: ids(5), onCourt: 5, matchMinutes: 20, shiftMinutes: 5 });
    assert.ok(plan.shifts.slice(1).every((s) => s.on.length === 0 && s.off.length === 0));
    assert.equal(m.shiftAt(plan, 12).start, 10);
    assert.equal(m.shiftAt(plan, 99).start, 15);
  });
});
