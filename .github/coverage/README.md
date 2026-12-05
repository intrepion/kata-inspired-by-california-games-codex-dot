# Tideline Six authored coverage

Run `npm ci --ignore-scripts`, `npm ci --prefix .github/coverage --ignore-scripts`, and `node .github/coverage/run.mjs` with Node 24. The report counts five authored TypeScript modules, including any unloaded logic. It uses shipped unit tests and deterministic browser-API fixtures for the complete meet, practice, inputs, rendering calls, and save behavior. It does not verify visual fidelity. Existing tests and Pages are unchanged.

To include real Chromium coverage, install the locked root and coverage packages
with `npm ci --ignore-scripts` and
`npm ci --prefix .github/coverage --ignore-scripts`, then run:

```sh
CHROMIUM_EXECUTABLE=/path/to/chromium node .github/coverage/browser.mjs
```

Omit `CHROMIUM_EXECUTABLE` when the Playwright-pinned Chromium is installed.
This optional report runs the existing eight browser scenarios against a
temporary instrumented build served only on loopback, retains counters across
reload, and combines them with the existing fixture report after checking exact
maps for all five authored runtime modules. Production bundles are unchanged.
