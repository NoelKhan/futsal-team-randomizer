# 07: Rotation that respects positions

## Context (read these first)

- `src/match.js` `rotationPlan()`
- `test/match.test.js` (even-minutes property test)
- `src/app.js` `buildPlan()`

## Goal

The rolling-subs plan keeps at least one defender on court (when the team has
one available) while still sharing minutes evenly.

## Constraints

- `rotationPlan` gains an optional `players` entry shape: accept either ids
  (today) or `{ id, position }` objects, and a `minDefenders` option (default 0,
  so today's behaviour and tests are unchanged).
- Selection stays greedy by fewest minutes, but if the pick has fewer than
  `minDefenders` defenders, swap the highest-minutes non-defender out for the
  lowest-minutes defender on the bench.
- The even-minutes guarantee may loosen only for defenders; state the new
  bound in a comment and test it.

## Acceptance criteria

- `ci/run.sh` passes with the existing match tests untouched.
- New property test over squads of 6-12 with 1-3 defenders: every shift has a
  defender on court; non-defenders' minutes still differ by at most one shift.
- The Match tab has a "Keep a defender on" checkbox wired to `minDefenders: 1`.

## Out of scope

- Keeper rotation rules, per-player minute targets.

## Done means

Option implemented and tested, the Match tab checkbox works, README Features
mentions it, the roadmap item moves to "Now".
