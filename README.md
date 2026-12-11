# Futsal Team Randomizer

Fair futsal teams in a few taps. Add your squad with a rating and position for
each player, choose how many teams you want, and get a split where the team
totals are as close as they can be, the keepers are spread out, and friends
you've paired up stay together (or rivals stay apart). Press **Reshuffle** for
a different split that is just as fair. A match timer with a rolling-subs plan
makes sure everyone gets the same minutes.

It is one static page with no build step, no server and no tracking. Open
`index.html` in any browser (from disk is fine) or host the folder anywhere
static, such as GitHub Pages.

**Try it:** <https://noelkhan.github.io/futsal-team-randomizer/> (served from
this repo by GitHub Pages; your squads stay in your own browser).

## Quick start

```bash
git clone https://github.com/NoelKhan/futsal-team-randomizer
cd futsal-team-randomizer
open index.html            # or double-click it; Linux: xdg-open index.html
```

Press **Load sample** on the Squad tab, then **Split teams** on the Teams tab.

With Node 20+ you also get the tests and a command-line splitter:

```bash
make demo                  # split examples/tuesday-five-a-side.csv into 2 teams
make ci                    # the full local CI (syntax, unit + property tests, e2e)
make serve                 # optional: serve on http://127.0.0.1:8765
```

## Features

- **Squad:** name, rating (1-10, halves allowed) and position (keeper, defence,
  attack or any) per player. Untick anyone who isn't playing today.
- **Balanced split:** any number of teams, or a number of players per team.
  Team sizes never differ by more than one.
- **Rules:** keepers are spread (one per team when there are enough); "keep
  together" and "keep apart" pairs; defenders and attackers spread out.
- **Seeded:** the same squad and seed always give the same teams. Reshuffle
  picks a new seed and steers away from the split you just had.
- **Saved squads** in your browser (localStorage), **import/export** as JSON
  or CSV, paste a plain list of names, and a **share link** that carries the
  whole squad, the pairs and the seed in the URL hash (nothing goes to a server).
- **Match tab:** countdown timer (start, pause, reset), a rolling-subs plan that
  shares the minutes evenly, the "next change" call-out, and a beep plus
  vibration when it's time to swap.
- Mobile first, keyboard and screen-reader friendly, light and dark themes
  (follows your system, or pick one with the Theme button).

## Examples

Every file in [examples/](examples/) imports into the app and runs through the
CLI. Their split for seed `e2e` is pinned in
[examples/expected-output.txt](examples/expected-output.txt) by the e2e test.

| File                                                        | What it shows                                      |
| ----------------------------------------------------------- | -------------------------------------------------- |
| [tuesday-five-a-side.csv](examples/tuesday-five-a-side.csv) | 12 players, 2 keepers, CSV with a header           |
| [league-night.json](examples/league-night.json)             | 20 players, 4 keepers, together and apart pairs    |
| [old-app-tiers.txt](examples/old-app-tiers.txt)             | the previous version's `Name, senior` skill tiers  |
| [names-only.txt](examples/names-only.txt)                   | one name per line; everyone gets the middle rating |

`make demo` (real output):

```text
tuesday-five-a-side: 12 players, seed "demo"

Team 1  total 34.5  keepers 1
  Avery Stone           8  GK
  Kit Brennan         7.5  ANY
  Dana Petrov           7  ATT
  Gray Lindqvist      5.5  ANY
  Jules Haddad        3.5  DEF
  Lane Osei             3  ANY

Team 2  total 35  keepers 1
  Casey Moreno          9  ATT
  Ellis Nakamura      6.5  DEF
  Frankie Adeyemi       6  DEF
  Harper Silva          5  ANY
  Blake Okafor        4.5  GK
  Indy Kowalski         4  ATT

Gap between strongest and weakest team: 0.5
```

`node bin/split.js examples/league-night.json --teams 4 --seed demo` puts one
keeper in each team, keeps Dev & Eden and Bex & Cam together, keeps the two
best attackers apart, and lands the four totals at 28 / 27.5 / 27.5 / 28.
Add `--json` for machine-readable output, or `--size 5` to split by team size.

### File formats

CSV (comma, semicolon or tab; header optional, columns in any order):

```csv
name,rating,position
Avery Stone,8,GK
"Okafor, Blake",4.5,keeper
```

Positions accept `GK`/`keeper`/`goalie`, `DEF`/`fixo`/`defender`,
`ATT`/`pivot`/`forward`, and anything else (or blank) means "any". JSON is the
app's own export, `{ "name", "players": [...], "together": [[a, b]], "apart": [[a, b]] }`,
with pairs written as player names. A bare array of players also works.

## How the split works

[src/balance.js](src/balance.js) scores a split in strict priority order:

1. broken rules (a "keep apart" pair on one team, uneven sizes)
2. keepers out of balance (team keeper counts differing by more than one)
3. the gap between the strongest and weakest team's total rating
4. defenders and attackers out of balance

"Keep together" pairs are merged into blocks first (union-find), so they can
never be broken. The search starts from a random greedy split (keepers and
blocks first, each to the weakest team with room), then hill-climbs over
swaps of two players, swaps of a pair block for two singles, and moves of one
player to a smaller team, until nothing improves. That runs from 16 random
starts. The seed decides the random choices, and the final pick is made at
random among the equally best splits found, which is what makes Reshuffle
fair.

The property tests in [test/balance.test.js](test/balance.test.js) check this
over hundreds of random squads: every player placed once, sizes within one,
keepers spread, pairs honoured, the gap never wider than the rating range,
and, against an exhaustive search on small squads, the optimum found in at
least 97% of cases and never more than half a point off.

## Architecture

```text
index.html        markup only; loads the scripts below in order
styles.css        mobile-first layout, light and dark themes
src/rng.js        seeded RNG (mulberry32 over an FNV-1a hash of the seed text)
src/players.js    player records, rating and position clean-up, old tiers
src/balance.js    the split (see above)
src/squad-io.js   JSON, CSV and share-link encode/decode
src/storage.js    saved squads over localStorage (injectable for tests)
src/match.js      timer state machine and rolling-subs plan (pure, clock passed in)
src/sample.js     the bundled sample squad
src/app.js        DOM rendering and events, nothing else
src/node.js       Node entry point for the CLI and tests
bin/split.js      command-line splitter
test/             node:test unit, property and page-integrity tests
ci/run.sh         local CI: preflight, static, unit, e2e
```

**Why not `<script type="module">`?** Browsers refuse to load ES modules from
`file://` pages, and opening `index.html` straight from disk is a feature. So
each `src/` file is written to be valid both as a classic script and as an ES
module: it has no `import`/`export` and adds its functions to
`globalThis.Futsal`. The browser loads them with plain `<script src>` tags;
Node imports them for its side effect through `src/node.js`. No bundler needed.

## Limits

- Ratings are your own judgement; the split is only as fair as they are.
- Balance is on total rating. When the squad doesn't divide evenly, the team
  that is one player short gets stronger players so the totals still match.
- The search is a strong heuristic, not a proof of optimality. On big squads
  it is fast (40 players into 2 to 8 teams in about 0.1 s on a laptop) but may
  sit a fraction of a point off the true best.
- "Keep together" groups larger than two are honoured but only move as a
  whole when swapped with an equal-sized group, so they limit how well the
  rest can balance.
- Saved squads live in one browser's localStorage. Use Export or a share link
  to move them between devices.
- The share link holds the squad in the URL hash. Long squads make long links;
  30 players is about 1 KB.
- There is no headless-browser test yet; the UI was checked by hand on phone
  and desktop sizes. See the roadmap.

## Roadmap and growing it with Claude

[ROADMAP.md](ROADMAP.md) lists what's next, each item sized as one pull
request. [docs/prompts/](docs/prompts/) has ready-to-paste briefs for the next
items, for working on them with Claude Code or another assistant.

## Contributing

Issues and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md)
and the [code of conduct](CODE_OF_CONDUCT.md). Run `ci/run.sh --fast` before
opening a pull request.

## License

[MIT](LICENSE) © 2026 Noel Khan
