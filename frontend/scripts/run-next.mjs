import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const nextBin = require.resolve("next/dist/bin/next");

if (!process.env.NEXT_TEST_WASM_DIR) {
  const wasmPkgPath = require.resolve("@next/swc-wasm-nodejs/package.json");
  process.env.NEXT_TEST_WASM_DIR = path.dirname(wasmPkgPath);
}

const args = process.argv.slice(2);
const child = spawn(process.execPath, [nextBin, ...args], {
  stdio: "inherit",
  env: process.env,
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
