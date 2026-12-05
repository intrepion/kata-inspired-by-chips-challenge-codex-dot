# Lantern Vault browser coverage

From the repository root:

```sh
npm ci --ignore-scripts
npm ci --prefix .github/coverage --ignore-scripts
npm ci --prefix .github/coverage-browser --ignore-scripts
npm run build -- --base=./
CHROMIUM_EXECUTABLE=/path/to/chromium node .github/coverage-browser/run.cjs
```

Omit `CHROMIUM_EXECUTABLE` when Playwright's pinned Chromium is available.
The optional command checks the shipped and instrumented bundles over loopback.
It uses real keyboard input to solve a practice chamber, and tests hint toggles,
saved completion and the next-chamber unlock after reload. Its counters are
combined with the existing fixtures after verifying all six authored source
maps. It does not replace the existing report or alter a gate.
