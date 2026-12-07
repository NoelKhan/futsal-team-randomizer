# 03: Match history and goals

## Context (read these first)

- `src/storage.js`, `src/squad-io.js` (JSON format, version 1)
- `src/app.js` Teams and Match views
- `test/squad-io.test.js` storage tests

## Goal

After a game, record which split was played (its signature and seed), the
score, and optionally who scored, and see a short history per squad.

## Constraints

- New `src/history.js` with pure functions: `addResult(history, entry)`,
  `standings(history, playerIds)` (games, wins, draws, losses, goals per player).
- Store history in localStorage next to the squad, keyed by squad name. Do not
  change the squad JSON or the share-link format; export history as its own
  JSON file (`format: "futsal-history"`, `version: 1`).
- UI: a "Record result" panel on the Match tab (team A score, team B score,
  goal scorers from the team lists), and a History list on the Squad tab.
- Ids in history refer to player ids; renamed or removed players still show
  by the name stored in the entry.

## Acceptance criteria

- `ci/run.sh` passes.
- `test/history.test.js`: adding results, standings maths over a small fixed
  history, import/export round trip, and junk in localStorage handled.
- Manual: record two results, reload, see both; export and re-import.

## Out of scope

- Changing ratings from results (that is prompt 04), charts, multi-device sync.

## Done means

History is recorded, shown, exported and tested; README Features updated; the
roadmap item moves to "Now".
