# 05: Lock a player to a team

## Context (read these first)

- `src/balance.js` (units, `greedyStart`, `neighbours`, scorer)
- `test/balance.test.js` (property tests and helpers)
- `src/squad-io.js` (JSON and share-link format)

## Goal

Let the organiser pin a player to a given team (for example "Avery is always
Team Red, they brought the bibs") before splitting.

## Constraints

- New option `locks: { [playerId]: teamIndex }` for `splitTeams`. A locked
  unit (a lock on any member of a keep-together block locks the block) never
  moves in `greedyStart` or `hillClimb`.
- Two locks that contradict a keep-together or keep-apart rule raise a
  `SplitError` with a clear message.
- Teams are currently sorted into a canonical order after the split; with
  locks, team order must follow the lock indexes instead.
- Add `locks` to the JSON format and the share link without breaking files
  and links made by version 1 (absent means no locks).

## Acceptance criteria

- `ci/run.sh` passes, including the unchanged property tests.
- New property test: over 200 random squads with 1-3 random locks, every
  locked player is on its team and all the existing invariants still hold.
- Round-trip tests for locks in JSON and share links; a version 1 link still loads.

## Out of scope

- Locking to positions or bib colours, UI drag and drop.

## Done means

A lock control per player on the Squad tab, tests above pass, README Features
and file-format sections updated, the roadmap item moves to "Now".
