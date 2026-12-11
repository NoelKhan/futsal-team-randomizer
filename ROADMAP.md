# Roadmap

Each item is meant to be one small pull request. Items under **Next** have a
ready-made brief in [docs/prompts/](docs/prompts/).

## Now (shipped in 1.0)

- Balanced split with keepers spread, keep-together and keep-apart pairs,
  seeded reshuffle that avoids the previous split
- Squads in localStorage, JSON and CSV import/export, share links
- Match timer and rolling-subs plan
- Property tests for fairness, golden-file e2e of the CLI, page-integrity test
- Mobile-first, accessible, light and dark
- Live on GitHub Pages: <https://noelkhan.github.io/futsal-team-randomizer/>

## Next

1. **Headless browser smoke test** ([prompt](docs/prompts/01-browser-smoke-test.md)):
   open the page, load the sample, split, check the DOM; skip when no browser.
2. **Installable offline app** ([prompt](docs/prompts/02-offline-pwa.md)):
   web manifest and a service worker, served pages only (file:// stays as is).
3. **Match history and goals** ([prompt](docs/prompts/03-match-history.md)):
   record results per split and a simple goal log, stored with the squad.
4. **Ratings that learn** ([prompt](docs/prompts/04-rating-suggestions.md)):
   suggest rating nudges from recorded results (Elo-style), never applied silently.
5. **Lock a player to a team** ([prompt](docs/prompts/05-lock-to-team.md)):
   pin a player (for example a host or a bib owner) to a given team before splitting.
6. **Bigger keep-together groups** ([prompt](docs/prompts/06-group-moves.md)):
   let groups of three or more swap with matching sets of single players.
7. **Rotation that respects positions** ([prompt](docs/prompts/07-positional-rotation.md)):
   keep at least one defender on court when the plan rotates.

## Later

- Translations (the page text is small; start with Portuguese and Spanish)
- Print view of the teams for a noticeboard
- QR code for the share link, drawn locally with no library
- Import from a group-chat poll paste (names with emoji and ticks)
- Multi-pitch nights: split into teams and a fixture list for 3+ teams
