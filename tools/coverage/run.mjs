import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout } from "node:timers/promises";
import libCoverage from "istanbul-lib-coverage";
import { chromium } from "playwright";
import { browserCases } from "./browser-cases.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "lantern-vault-browser-"));
const nodeReport = path.join(temp, "node.json");
const bundle = path.join(temp, "bundle");
const vite = path.join(root, "node_modules/vite/bin/vite.js");
const run = (...args) => execFileSync(process.execPath, args, { cwd: root, stdio: "inherit", timeout: 120000 });
let server, browser;
try {
  run(path.join(here, "node.mjs"), nodeReport);
  run(vite, "build", "--config", path.join(here, "vite.config.mjs"), "--configLoader", "native", "--outDir", bundle);
  const socket = net.createServer();
  await new Promise((resolve, reject) => socket.once("error", reject).listen(0, "127.0.0.1", resolve));
  const { port } = socket.address();
  await new Promise((resolve) => socket.close(resolve));
  const origin = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, [vite, "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort", "--outDir", bundle], { cwd: root, stdio: "inherit" });
  let ready = false;
  for (let i = 0; i < 60 && !ready; i += 1) {
    if (server.exitCode !== null) throw new Error("Coverage preview exited");
    try { ready = (await fetch(origin, { signal: AbortSignal.timeout(1000) })).ok; } catch { /* Wait for startup. */ }
    if (!ready) await setTimeout(100);
  }
  assert.ok(ready, "Loopback production preview must be ready");
  const baseline = JSON.parse(fs.readFileSync(nodeReport, "utf8"));
  const coverage = libCoverage.createCoverageMap(baseline);
  const observed = new Set();
  browser = await chromium.launch({ headless: true });
  await browserCases(browser, origin, async (page) => {
    const counters = await page.evaluate(() => JSON.parse(JSON.stringify(globalThis.__coverage__)));
    assert.ok(counters?.["src/main.ts"], "The browser UI must report instrumented coverage");
    for (const [name, data] of Object.entries(counters)) {
      assert.ok(Object.hasOwn(baseline, name), name);
      for (const field of ["statementMap", "fnMap", "branchMap"]) assert.deepEqual(data[field], baseline[name][field], `${name} ${field}`);
      observed.add(name);
    }
    coverage.merge(counters);
  });
  assert.deepEqual([...observed].sort(), Object.keys(baseline).sort());
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(coverage.toJSON()), { flag: "wx" });
  for (const kind of ["lines", "branches"]) {
    const { covered, total } = coverage.getCoverageSummary()[kind];
    console.log(`Combined authored ${kind}: ${covered}/${total} (${(100 * covered / total).toFixed(2)}%)`);
  }
} finally {
  if (browser) await browser.close();
  if (server && server.exitCode === null) {
    await new Promise((resolve) => { server.once("exit", resolve); server.kill(); });
  }
  fs.rmSync(temp, { recursive: true, force: true });
}
