// Authored runtime code. Do not omit the UI just because node tests do not import it.
export const scope = [
  "src/engine.ts",
  "src/levels.ts",
  "src/main.ts",
  "src/realtime.ts",
  "src/trial.ts",
  "src/viewport.ts",
];
export const instrumentOptions = {
  esModules: true,
  parserPlugins: ["typescript"],
  compact: false,
  coverageGlobalScope: "globalThis",
  coverageGlobalScopeFunc: false,
};
