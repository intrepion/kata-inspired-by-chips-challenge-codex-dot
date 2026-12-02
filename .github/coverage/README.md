# Report-only coverage
From the project root, with Node 24.22.3 or newer 24.x:
```sh
npm ci --prefix .github/coverage --ignore-scripts --no-audit --no-fund
node .github/coverage/run.mjs coverage.json
```
The report includes all six authored executable TypeScript modules, with an unexecuted module counted as zero. The original engine tests run unchanged through Node with TypeScript resolution and Istanbul instrumentation. Additional tests exercise real game simulation and app handlers using explicit DOM, input, storage, audio and frame-clock doubles. These are not browser, native audio or visual fidelity checks. The command reports percentages without changing a CI gate.
