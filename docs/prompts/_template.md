# NN: <feature name>

## Context (read these first)

- `README.md` (Architecture, How the split works, Limits)
- `CONTRIBUTING.md` (ground rules)
- <the src/ and test/ files this touches>

This is a zero-build static app: `index.html` loads classic scripts from
`src/`, each of which adds itself to `globalThis.Futsal`. Node imports the same
files through `src/node.js` for the tests and the CLI.

## Goal

<One or two sentences: what the user can do afterwards that they can't now.>

## Constraints

- No build step, no runtime dependencies, nothing that breaks opening
  `index.html` from disk.
- Logic in a small `src/` file with unit tests; `src/app.js` only does DOM work.
- Build DOM from text nodes (the `h()` helper), never `innerHTML`.
- Keep saved squads and share links from earlier versions loading.
- <feature-specific constraints>

## Acceptance criteria

- `ci/run.sh` passes (preflight, static, unit, e2e).
- <new tests, by file and what they assert>
- <manual check in the browser, phone width and desktop, light and dark>

## Out of scope

- <what not to do in this change>

## Done means

<A short, checkable statement: the tests above exist and pass, the README and
ROADMAP are updated, and the diff touches only the files listed.>
