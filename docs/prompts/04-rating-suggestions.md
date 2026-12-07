# 04: Ratings that learn

## Context (read these first)

- Prompt 03 must be done first (`src/history.js`).
- `src/players.js` (rating range 1-10), `src/balance.js`

## Goal

From recorded results, suggest small rating changes (for example "Kit +0.5")
that the organiser can accept or ignore, so ratings drift toward reality.

## Constraints

- New `src/ratings.js`: `suggest(players, history, { k = 0.5, minGames = 3 })`
  returns `[{ id, from, to, reason }]`. Use an Elo-style update on team
  strength (sum of ratings) versus result, split across that team's players,
  rounded to 0.5 and clamped to 1-10.
- Never change a rating without the user pressing Accept; show the reason.
- Deterministic: same history, same suggestions.

## Acceptance criteria

- `ci/run.sh` passes.
- `test/ratings.test.js`: a player on a team that keeps winning by a lot gets
  a positive suggestion; balanced draws give none; fewer than `minGames`
  gives none; output is clamped and rounded.
- Property test: over random histories, the sum of suggested changes for the
  two teams of any one game is zero before rounding.

## Out of scope

- Automatic rating changes, per-position ratings, server storage.

## Done means

Suggestions appear on the Squad tab with Accept / Dismiss, tests pass, README
explains the rule in two sentences, the roadmap item moves to "Now".
