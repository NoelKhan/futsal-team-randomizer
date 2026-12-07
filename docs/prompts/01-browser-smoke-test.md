# 01: Headless browser smoke test

## Context (read these first)

- `README.md` (Architecture, Limits: "no headless-browser test yet")
- `ci/run.sh` and `ci/e2e.sh` (stage pattern, `SKIP:` convention)
- `test/page.test.js` (the static page checks that exist today)
- `src/app.js` `loadFromHash()`: a share link with a seed splits on load

## Goal

Add a `browser` stage to `ci/run.sh` that opens the real page in a headless
Chromium-family browser, from `file://`, and checks it works end to end.

## Constraints

- No npm dependencies. Drive the browser through its own command line
  (`--headless=new --dump-dom`) or the DevTools protocol over a WebSocket using
  only Node built-ins (Node 22 has a global `WebSocket`).
- Find a browser from `$FUTSAL_BROWSER`, then the usual Chrome, Chromium,
  Edge and Brave paths on macOS and Linux. If none is found, print
  `SKIP: no headless browser` and exit 0.
- Keep the browser profile, temp files and crash dumps under `.data/browser/`
  (pass `--user-data-dir`, `--crash-dumps-dir`, `--disable-crash-reporter`) and
  give it a hard timeout (kill after 30 s). An earlier attempt with Brave hung
  in a GPU and network-service crash loop: try `--disable-gpu`,
  `--disable-features=NetworkServiceSandbox` and `--no-sandbox`, and make a
  hang fail the stage rather than block CI.
- The page's 250 ms `setInterval` runs forever; `--virtual-time-budget` may
  never finish with it. Prefer the DevTools protocol, or add a tiny
  `?smoke` query flag that skips starting the interval.

## Acceptance criteria

- `ci/run.sh` runs `preflight static unit e2e browser`; `--fast` still skips it.
- The stage builds a share link with `Futsal.io.encodeShare` (sample squad,
  seed `smoke`, 3 teams), loads `index.html#<link>`, and asserts the DOM shows
  3 `.team` cards whose player names match `splitTeams` run in Node with the
  same seed.
- It also asserts there were no console errors.
- With `FUTSAL_BROWSER=/nonexistent` the stage prints `SKIP:` and passes.

## Out of scope

- Visual regression screenshots, Playwright or Puppeteer, cloud CI.

## Done means

`ci/browser.sh` exists, `ci/run.sh` passes with and without a browser, the
README Limits line about the missing browser test is removed, and the roadmap
item moves to "Now".
