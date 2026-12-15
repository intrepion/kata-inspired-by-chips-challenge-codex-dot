# Lantern Vault authored coverage
Run from the repository root with Node 24:

```sh
npm ci --ignore-scripts
npm ci --prefix tools/coverage --ignore-scripts
node tools/coverage/node_modules/playwright/cli.js install chromium
node tools/coverage/run.mjs
```

The report merges node tests with Chromium tests against an instrumented Vite build
on a temporary loopback port. Both passes must report the same source positions;
UI statements count as uncovered until the browser executes them. Tests exercise
ordinary keyboard, pointer and menu handlers. The timed route uses a controlled
animation-frame clock; separate scenarios exercise browser timing, pausing,
persistence, and progress restoration. No game state is injected for the practice
or timed route. The GitHub workflow reports coverage without setting thresholds
or changing how production builds are deployed.
