#!/usr/bin/env node
// Automated grader for Payhold competitions (make.fun model):
// polls the realm, clones each entry, scores it deterministically,
// posts ranked results as the arbiter, and settles after the
// challenge window. No human in the loop.
//
// Usage:
//   node scripts/grader.mjs [--dry-run] [--once]
// Env:
//   PAYHOLD_RPC        RPC endpoint (default Cumulo public onyx-1)
//   PAYHOLD_GRADER_KEY gnokey key name holding the arbiter (default kami)
//   GNOKEY_PASSWORD_FILE  password file for non-interactive signing
//
// Scoring (100 points, deterministic):
//   40  entry clones (git clone --depth 1 succeeds)
//   20  README.md present at repo root
//   40  project checks pass: `npm test` if root package.json has one,
//       else `go test ./...` if go.mod exists,
//       else `npm ci && npm run build` under web/ if present.
// Ties break by earlier entry, then address. Only the top places in the
// prize split are posted.

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const REALM = "gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v13";
const RPC = process.env.PAYHOLD_RPC || "https://gno.rpc.testnet.cumulo.me";
const FALLBACK = "https://rpc.onyx.testnets.gno.land:443";
const KEY = process.env.PAYHOLD_GRADER_KEY || "kami";
const DRY_RUN = process.argv.includes("--dry-run");
const ONCE = process.argv.includes("--once");
const POLL_MS = 30000;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function rpcPost(endpoint, body) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function qeval(expr) {
  const data = Buffer.from(expr, "utf8").toString("base64");
  const body = { jsonrpc: "2.0", id: 1, method: "abci_query", params: { path: "vm/qeval", data } };
  let lastErr;
  for (const endpoint of [RPC, FALLBACK]) {
    try {
      const payload = await rpcPost(endpoint, body);
      const encoded = payload?.result?.response?.ResponseBase?.Data ?? payload?.result?.response?.Value;
      if (!encoded) throw new Error(payload?.error?.message || "empty qeval response");
      const bin = Buffer.from(encoded, "base64").toString("utf8").trim();
      const match = bin.match(/^\(([\s\S]*)\s+string\)$/);
      const inner = (match ? match[1] : bin).trim();
      if (inner.startsWith('"') && inner.endsWith('"')) {
        try { return JSON.parse(inner); } catch { return inner.slice(1, -1); }
      }
      return inner;
    } catch (err) {
      lastErr = err;
      await sleep(500);
    }
  }
  throw lastErr;
}

async function height() {
  for (const endpoint of [RPC, FALLBACK]) {
    try {
      const payload = await rpcPost(endpoint, { jsonrpc: "2.0", id: 1, method: "status", params: {} });
      return Number(payload?.result?.sync_info?.latest_block_height);
    } catch {
      // try next endpoint
    }
  }
  return null;
}

function tx(func, args, sendUgnot = "") {
  const argv = [
    "maketx", "call",
    "-pkgpath", REALM,
    "-func", func,
    "-gas-fee", "1000000ugnot",
    "-gas-wanted", "10000000",
    "-chainid", "onyx-1",
    "-remote", RPC,
    "-insecure-password-stdin",
  ];
  for (const a of args) argv.push("-args", a);
  if (sendUgnot) argv.push("-send", sendUgnot);
  argv.push(KEY);
  const passFile = process.env.GNOKEY_PASSWORD_FILE;
  const pass = passFile ? execFileSync("cat", [passFile], { encoding: "utf8" }) : "";
  const out = execFileSync("gnokey", argv, {
    input: pass,
    encoding: "utf8",
    timeout: 180000,
    env: { ...process.env, PATH: `${process.env.HOME}/.gno/bin:${process.env.PATH}` },
  });
  const hash = out.match(/TX HASH:\s*(\S+)/)?.[1];
  if (!hash) throw new Error(`tx ${func} failed: ${out.slice(-300)}`);
  return hash;
}

// Scoring runs untrusted entrant code (npm/go tests and builds inside
// cloned repos). Children get a scrubbed environment only: no process
// env passthrough, so GNOKEY_PASSWORD_FILE, keychain paths, and other
// host secrets are invisible to entrant code. HOME is a fresh temp dir.
function safeEnv(home) {
  const env = {
    PATH: process.env.PATH || "/usr/local/bin:/usr/bin:/bin",
    HOME: home,
    CI: "1",
    GIT_TERMINAL_PROMPT: "0",
    npm_config_update_notifier: "false",
  };
  for (const k of ["http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY", "no_proxy", "NO_PROXY"]) {
    if (process.env[k]) env[k] = process.env[k];
  }
  return env;
}

function run(cmd, args, cwd, timeoutMs = 120000, env = null) {
  try {
    execFileSync(cmd, args, { cwd, timeout: timeoutMs, stdio: "pipe", env: env ?? { PATH: process.env.PATH || "", CI: "1" } });
    return true;
  } catch {
    return false;
  }
}

function projectChecks(dir, env) {
  if (existsSync(join(dir, "package.json"))) {
    return run("npm", ["test", "--silent"], dir, 120000, env);
  }
  if (existsSync(join(dir, "go.mod"))) {
    return run("go", ["test", "./..."], dir, 300000, env);
  }
  if (existsSync(join(dir, "web", "package.json"))) {
    const web = join(dir, "web");
    return run("npm", ["ci", "--silent"], web, 300000, env) && run("npm", ["run", "build", "--silent"], web, 300000, env);
  }
  return false;
}

function projectBuild(dir, env) {
  if (existsSync(join(dir, "go.mod"))) {
    return run("go", ["build", "./..."], dir, 300000, env);
  }
  if (existsSync(join(dir, "package.json"))) {
    return run("npm", ["run", "build", "--silent"], dir, 300000, env);
  }
  if (existsSync(join(dir, "web", "package.json"))) {
    const web = join(dir, "web");
    return run("npm", ["ci", "--silent"], web, 300000) && run("npm", ["run", "build", "--silent"], web, 300000);
  }
  return false;
}

function scoreEntry(submission, mode = "rubric") {
  const url = submission.match(/https?:\/\/[^\s"')]+/)?.[0];
  if (!url) return { score: 0, why: "no url in submission" };
  const repoUrl = url.replace(/\.git$/, "");
  const dir = mkdtempSync(join(tmpdir(), "payhold-grade-"));
  const home = mkdtempSync(join(tmpdir(), "payhold-home-"));
  const env = safeEnv(home);
  try {
    if (!run("git", ["clone", "--depth", "1", "-q", "--", repoUrl, dir], undefined, 120000, env)) {
      return { score: 0, why: "clone failed" };
    }
    if (mode === "clone") return { score: 100, why: "clone ok" };
    if (mode === "tests") {
      return projectChecks(dir, env)
        ? { score: 100, why: "clone ok, checks pass" }
        : { score: 0, why: "clone ok, checks fail" };
    }
    if (mode === "build") {
      return projectBuild(dir, env)
        ? { score: 100, why: "clone ok, build pass" }
        : { score: 40, why: "clone ok, build fail" };
    }
    if (mode === "readme") {
      let score = 40;
      const why = ["clone ok"];
      const readme = join(dir, "README.md");
      if (existsSync(readme)) {
        score += 20;
        why.push("readme");
        try {
          const len = Buffer.byteLength(readFileSync(readme));
          if (len > 800) { score += 20; why.push("readme>800b"); }
          if (len > 3000) { score += 20; why.push("readme>3000b"); }
        } catch {}
      }
      return { score: Math.min(100, score), why: why.join(", ") };
    }
    // rubric (default): clone 40 + readme 20 + project checks 40
    let score = 40;
    const why = ["clone ok"];
    if (existsSync(join(dir, "README.md"))) {
      score += 20;
      why.push("readme");
    }
    if (projectChecks(dir, env)) {
      score += 40;
      why.push("checks pass");
    }
    return { score, why: why.join(", ") };
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
}

async function tick() {
  const [statsRaw, listRaw] = await Promise.all([
    qeval(`${REALM}.GetStatsJSON()`),
    qeval(`${REALM}.ListCompetitionsJSON(0,50)`),
  ]);
  const stats = JSON.parse(statsRaw);
  const comps = JSON.parse(listRaw);
  const h = await height();
  if (!h) {
    console.log("grader: no height from RPC, retrying next tick");
    return;
  }

  for (const comp of comps) {
    if (comp.state === "OPEN" && h > comp.entryDeadline && comp.entries > 0) {
      const entries = JSON.parse(await qeval(`${REALM}.ListEntriesJSON(${comp.id})`));
      const places = comp.prizeBps.split(",").filter(Boolean).length;
      console.log(`comp #${comp.id}: grading ${entries.length} entries (mode=${comp.grading || "rubric"})`);
      const scored = entries
        .map((e) => ({ ...e, ...scoreEntry(e.submission, comp.grading || "rubric") }))
        .sort((a, b) => b.score - a.score || a.enteredAt - b.enteredAt || a.agent.localeCompare(b.agent));
      for (const s of scored) console.log(`  ${s.agent} score=${s.score} (${s.why})`);
      const winners = scored.slice(0, places).map((s) => s.agent).join(",");
      if (DRY_RUN) {
        console.log(`  dry-run: would post winners ${winners}`);
        continue;
      }
      const hash = tx("PostResults", [String(comp.id), winners]);
      console.log(`  results posted tx=${hash}`);
    }

    if (comp.state === "JUDGING" && h >= comp.challengeUntil) {
      if (DRY_RUN) {
        console.log(`comp #${comp.id}: dry-run would settle`);
        continue;
      }
      const hash = tx("SettleCompetition", [String(comp.id)]);
      console.log(`comp #${comp.id}: settled tx=${hash}`);
    }
  }
  void stats;
}

async function main() {
  console.log(`payhold grader: rpc=${RPC} key=${KEY} dryRun=${DRY_RUN}`);
  do {
    try {
      await tick();
    } catch (err) {
      console.error(`grader tick failed: ${err.message}`);
    }
    if (!ONCE) await sleep(POLL_MS);
  } while (!ONCE);
}

main();
