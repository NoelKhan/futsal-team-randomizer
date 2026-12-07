# Contributing to futsal-team-randomizer

Thanks for your interest! futsal-team-randomizer is a zero-build web app that
splits a squad into fair futsal teams. Issues, ideas and pull requests are all
welcome, from first-time contributors too.

## Getting started

You need Node 20+ for the tests and the CLI. The app itself needs nothing:
open `index.html` in a browser.

```bash
make demo                   # split the sample squad from the command line
make serve                  # optional: http://127.0.0.1:8765
```

## Checks

CI runs locally, so you get the same results on your machine as the maintainer:

```bash
ci/run.sh --fast            # quick: syntax checks and unit tests
ci/run.sh                   # + e2e: the CLI on every example, diffed against examples/expected-output.txt
```

If you change how teams are split on purpose, run `make golden` and commit the
updated `examples/expected-output.txt` so reviewers can see the effect.

Please run the quick checks before opening a pull request, and add or update
tests for any behaviour you change. The fairness tests in
`test/balance.test.js` are property tests over hundreds of random squads; keep
them passing rather than loosening them.

## Ground rules for the code

- No build step and no runtime dependencies. Files in `src/` are classic
  scripts that add themselves to `globalThis.Futsal` (see the README for why).
- Logic goes in the small `src/` files with tests; `src/app.js` only touches
  the DOM.
- Never put names into the page with `innerHTML`; build elements from text.
- Sample squads use made-up names only.

## Good places to start

See [ROADMAP.md](ROADMAP.md). Each item there is sized as one pull request, and
the ones under "Next" have a ready-made brief in [docs/prompts/](docs/prompts/).
Issues labelled `good first issue` or `help wanted` are a good way in. If you
plan something bigger, open an issue first so we can agree on the approach.

## Pull requests

- Keep each pull request to one change, with a short description of what and why.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/),
  e.g. `feat: add a bench column` or `fix: keep ids stable on rename`.

How changes land: this repository is published from the maintainer's main
workspace. Accepted pull requests are applied there with your authorship kept,
then synced back here, so your PR may be closed as "merged upstream" instead of
merged with the button. Your commits and credit stay intact.

## Code of conduct

Be kind and constructive. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
