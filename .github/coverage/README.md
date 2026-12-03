# Tideline Six authored coverage

Run `npm ci --ignore-scripts`, `npm ci --prefix .github/coverage --ignore-scripts`, and `node .github/coverage/run.mjs` with Node 24. The report counts five authored TypeScript modules, including any unloaded logic. It uses shipped unit tests and deterministic browser-API fixtures for the complete meet, practice, inputs, rendering calls, and save behavior. It does not verify visual fidelity. Existing tests and Pages are unchanged.
