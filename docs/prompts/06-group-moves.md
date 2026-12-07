# 06: Bigger keep-together groups

## Context (read these first)

- `src/balance.js` `neighbours()` (moves today: equal-size unit swap, pair
  block for two singles, single-player move)
- README Limits ("groups larger than two ... limit how well the rest can balance")
- `test/balance.test.js` (brute-force helper)

## Goal

Groups of three or more can also swap with a set of single players of the
same size, so big friend groups no longer hurt the balance.

## Constraints

- Generalise the pair-for-two-singles move to `size` singles from one team,
  but cap the work: for size above 2, sample at most 200 combinations per
  group per pass using the seeded RNG, so 40 players still split in under
  0.5 s.
- Keep results deterministic for a seed.
- Changing the search will change some golden outputs; regenerate with
  `make golden` and explain the diff in the PR description.

## Acceptance criteria

- `ci/run.sh` passes.
- New test: squads with one group of 3-4 players; compare against the
  brute-force optimum (extend the helper to respect groups) on squads of up
  to 10 players, optimal in at least 95% of 100 cases.
- Timing guard: a 40-player squad with two groups of 4 splits in under 0.5 s.

## Out of scope

- Changing the score priorities, new constraint types.

## Done means

The new move exists and is tested, the Limits line is updated, golden file
regenerated, the roadmap item moves to "Now".
