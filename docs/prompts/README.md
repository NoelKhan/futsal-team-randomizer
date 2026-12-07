# Prompts for growing this project with Claude

Each `NN-<feature>.md` file is a self-contained brief for one roadmap item,
written to be pasted into a fresh Claude Code session (or any coding
assistant) opened at the repository root. They follow
[\_template.md](_template.md), so the assistant knows what to read first, what
not to touch, and which exact commands must pass before it is done.

## How to use one

1. Pick the next item in [ROADMAP.md](../../ROADMAP.md) and open its prompt.
2. Start a new session in the repository and paste the whole file.
3. Let it work; it should finish with `ci/run.sh` green and a short summary.
4. Review the diff like any pull request. If the split itself changed on
   purpose, the diff of `examples/expected-output.txt` shows how.
5. Tick the item off in ROADMAP.md (move it to "Now") in the same change.

## Writing a new one

Copy `_template.md` to the next free number, fill every section, and keep the
scope to one pull request. Good prompts name real files and real test
commands, say what must not change (no build step, no dependencies, no
`innerHTML`), and define "done" as something a command can check.

| Prompt                                                 | Roadmap item                     |
| ------------------------------------------------------ | -------------------------------- |
| [01-browser-smoke-test.md](01-browser-smoke-test.md)   | Headless browser smoke test      |
| [02-offline-pwa.md](02-offline-pwa.md)                 | Installable offline app          |
| [03-match-history.md](03-match-history.md)             | Match history and goals          |
| [04-rating-suggestions.md](04-rating-suggestions.md)   | Ratings that learn               |
| [05-lock-to-team.md](05-lock-to-team.md)               | Lock a player to a team          |
| [06-group-moves.md](06-group-moves.md)                 | Bigger keep-together groups      |
| [07-positional-rotation.md](07-positional-rotation.md) | Rotation that respects positions |
