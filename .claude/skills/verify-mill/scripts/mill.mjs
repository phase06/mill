#!/usr/bin/env node
// Drives mill in real, isolated Claude Code sessions. Usage: node mill.mjs doctor | drive | clean (see SKILL.md)
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = path.resolve(SKILL, "../../..");
const EVIDENCE = path.join(SKILL, "evidence");
const SCRATCH = path.join(os.tmpdir(), "mill-verify");
const RULE = path.join(os.homedir(), ".claude/rules/mill-models.md");
const CURSOR_RULE = path.join(os.homedir(), ".cursor/rules/mill-models.mdc");
const ISOLATE = ["--plugin-dir", ROOT, "--setting-sources", "project", "--strict-mcp-config", "--no-session-persistence"];
const STREAM = ["--output-format", "stream-json", "--verbose"];

const slash = (p) => String(p ?? "").replaceAll("\\", "/");
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const hash = (p) => (fs.existsSync(p) ? createHash("sha256").update(fs.readFileSync(p)).digest("hex") : "absent");

function stop(child) {
  if (child.exitCode !== null) return;
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
  else child.kill("SIGKILL");
}

function claude(args, { cwd, seconds, onEvent }) {
  return new Promise((resolve, reject) => {
    const child = spawn("claude", args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    const events = [];
    let buffer = "", stderr = "", timedOut = false;
    const timer = setTimeout(() => { timedOut = true; stop(child); }, seconds * 1000);
    child.stderr.on("data", (d) => (stderr += d));
    child.stdout.setEncoding("utf8").on("data", (d) => {
      buffer += d;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        let event;
        try { event = JSON.parse(line); } catch { continue; }
        events.push(event);
        if (onEvent?.(event)) stop(child);
      }
    });
    child.on("error", reject);
    child.on("close", (code) => { clearTimeout(timer); resolve({ code, events, stderr, timedOut }); });
  });
}

const isInit = (e) => e.type === "system" && e.subtype === "init";
async function startup(cwd, extra) {
  const { events, stderr } = await claude([...ISOLATE, ...extra, ...STREAM, "-p", "ok"], { cwd, seconds: 45, onEvent: isInit });
  const init = events.find(isInit);
  if (!init) throw new Error(`no startup event: ${stderr.trim().slice(0, 300)}`);
  return init;
}

function report(checks) {
  for (const [name, ok, detail] of checks) console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
  return checks.every(([, ok]) => ok);
}

async function doctor() {
  const cwd = path.join(SCRATCH, `doctor-${process.pid}`);
  fs.mkdirSync(cwd, { recursive: true });
  const checks = [];
  try {
    const version = spawnSync("claude", ["--version"], { encoding: "utf8" });
    checks.push(["claude on PATH", version.status === 0, version.stdout?.trim()]);
    const auth = spawnSync("claude", ["auth", "status"], { encoding: "utf8" });
    let loggedIn = false;
    try { loggedIn = JSON.parse(auth.stdout).loggedIn === true; } catch {}
    checks.push(["logged in", loggedIn, loggedIn ? "says so; only a drive proves it" : "run `claude`, then /login"]);
    const manifests = ["plugin.json", ".cursor-plugin/plugin.json", ".claude-plugin/plugin.json"].map(readJson);
    const same = new Set(manifests.map((m) => `${m.name}@${m.version}`));
    checks.push(["manifests agree", same.size === 1, [...same].join(", ")]);
    const [main, agent] = await Promise.all([startup(cwd, ["--model", "haiku"]), startup(cwd, ["--agent", "mill:niuma"])]);
    const plugin = main.plugins.find((p) => p.name === "mill");
    checks.push(["mill loads from this checkout", !!plugin && path.resolve(plugin.path) === ROOT, plugin?.path]);
    const expected = fs.readdirSync(path.join(ROOT, "skills")).filter((d) => fs.existsSync(path.join(ROOT, "skills", d, "SKILL.md"))).map((d) => `mill:${d}`);
    const missing = expected.filter((s) => !main.slash_commands.includes(s));
    checks.push(["every skill loads", missing.length === 0, missing.length ? `missing ${missing.join(", ")}` : `${expected.length} skills`]);
    checks.push(["mill:niuma loads", main.agents.includes("mill:niuma")]);
    checks.push(["mill:niuma has a Claude model", /^claude-[a-z]+-\d+(-\d+)*$/.test(agent.model), agent.model]);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
  return report(checks);
}

function parse(argv) {
  const o = { tools: "Read,Glob,Grep", model: "sonnet", budget: "1", seconds: "240", expectRead: [], expectText: [], expectAgent: [] };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i].replace(/^--/, "").replace(/-(\w)/g, (_, c) => c.toUpperCase());
    if (key === "fixture") { o.fixture = true; continue; }
    const value = argv[++i];
    if (value === undefined) throw new Error(`missing value for ${argv[i - 1]}`);
    Array.isArray(o[key]) ? o[key].push(value) : (o[key] = value);
  }
  if (!/^[a-z0-9-]+$/.test(o.feature ?? "") || !o.prompt) throw new Error("drive needs --feature <id> and --prompt <text>");
  return o;
}

function seed(work) {
  fs.writeFileSync(path.join(work, "package.json"), '{ "name": "fixture", "private": true, "type": "module" }\n');
  fs.writeFileSync(path.join(work, "sum.js"), "export function sum(values) {\n  let total = 0;\n  for (let i = 0; i < values.length - 1; i++) total += values[i];\n  return total;\n}\n");
  fs.writeFileSync(path.join(work, "sum.test.js"), 'import assert from "node:assert/strict";\nimport test from "node:test";\nimport { sum } from "./sum.js";\n\ntest("adds every value", () => assert.equal(sum([1, 2, 3]), 6));\ntest("empty list is zero", () => assert.equal(sum([]), 0));\n');
  const git = (...a) => spawnSync("git", ["-c", "user.name=fixture", "-c", "user.email=fixture@example.invalid", ...a], { cwd: work });
  git("init", "-q", "-b", "main"); git("add", "-A"); git("commit", "-q", "-m", "seed");
}
const runTests = (work) => spawnSync(process.execPath, ["--test"], { cwd: work, encoding: "utf8" });
const blocks = (e) => (Array.isArray(e.message?.content) ? e.message.content : []);

async function drive(argv) {
  const o = parse(argv);
  const run = `${new Date().toISOString().replace(/[:.]/g, "-")}-${process.pid}`;
  const work = path.join(SCRATCH, run, "work");
  const out = path.join(EVIDENCE, run, o.feature);
  fs.mkdirSync(work, { recursive: true });
  fs.mkdirSync(out, { recursive: true });
  const checks = [];
  try {
    if (o.fixture) {
      seed(work);
      const before = runTests(work);
      fs.writeFileSync(path.join(out, "tests-before.txt"), before.stdout);
      checks.push(["fixture starts broken", before.status !== 0]);
    }
    const rules = [RULE, CURSOR_RULE].map(hash);
    const args = [...ISOLATE, "--model", o.model, "--max-budget-usd", o.budget, "--allowedTools", o.tools, ...STREAM, "-p", o.prompt];
    fs.writeFileSync(path.join(out, "command.json"), JSON.stringify({ command: "claude", args, cwd: work }, null, 2));
    const { code, events, stderr, timedOut } = await claude(args, { cwd: work, seconds: Number(o.seconds) });
    fs.writeFileSync(path.join(out, "events.jsonl"), events.map((e) => JSON.stringify(e)).join("\n") + "\n");
    if (stderr) fs.writeFileSync(path.join(out, "stderr.txt"), stderr);

    const calls = events.filter((e) => e.type === "assistant").flatMap((e) => blocks(e).filter((b) => b.type === "tool_use").map((b) => ({ ...b, parent: e.parent_tool_use_id })));
    const results = events.filter((e) => e.type === "result");
    const last = results.at(-1);
    const said = events.filter((e) => e.type === "assistant" && !e.parent_tool_use_id).flatMap(blocks).filter((b) => b.type === "text").map((b) => b.text).join("\n\n");
    const reads = calls.filter((c) => c.name === "Read").map((c) => slash(c.input.file_path));
    const spawned = calls.filter((c) => c.name === "Agent" || c.name === "Task");
    fs.writeFileSync(path.join(out, "transcript.md"), `# ${o.feature}\n\n## User\n\n${o.prompt}\n\n## Tool calls\n\n${calls.map((c) => `- ${c.parent ? "(subagent) " : ""}${c.name} ${JSON.stringify(c.input).slice(0, 300)}`).join("\n")}\n\n## Reply\n\n${said}\n`);

    checks.push(["session finished", code === 0 && !timedOut && last?.is_error === false, timedOut ? `timed out after ${o.seconds}s` : last?.is_error ? String(last.result ?? last.subtype).slice(0, 200) : ""]);
    for (const want of o.expectRead) checks.push([`read ${want}`, reads.some((r) => r.endsWith(want))]);
    for (const want of o.expectText) checks.push([`reply matches /${want}/i`, new RegExp(want, "i").test(said)]);
    for (const want of o.expectAgent) {
      const ids = spawned.filter((c) => c.input.subagent_type === want).map((c) => c.id);
      const models = [...new Set(events.filter((e) => e.type === "assistant" && ids.includes(e.parent_tool_use_id)).map((e) => e.message.model))];
      checks.push([`started ${want}`, ids.length > 0]);
      checks.push([`${want} answered on a Claude model`, models.length > 0 && models.every((m) => /^claude-[a-z]+-\d+(-\d+)*$/.test(m)), models.join(", ")]);
    }
    if (o.fixture) {
      const after = runTests(work);
      fs.writeFileSync(path.join(out, "tests-after.txt"), after.stdout);
      fs.writeFileSync(path.join(out, "change.diff"), spawnSync("git", ["diff", "HEAD"], { cwd: work, encoding: "utf8" }).stdout);
      const untouched = spawnSync("git", ["diff", "--quiet", "HEAD", "--", "sum.test.js"], { cwd: work }).status === 0;
      checks.push(["fixture tests pass", after.status === 0], ["fixture test file untouched", untouched]);
    }
    const linked = [...said.matchAll(/github\.com\/cursor\/plugins\/blob\/main\/pstack\/([^\s)#`"'>]+)/g)].map((m) => m[1]);
    const dead = linked.filter((l) => !fs.existsSync(path.join(ROOT, l)));
    checks.push(["linked mill files exist", dead.length === 0, dead.join(", ")]);
    checks.push(["your real model settings unchanged", [RULE, CURSOR_RULE].map(hash).join() === rules.join()]);
    const ok = report(checks);
    fs.writeFileSync(path.join(out, "checks.json"), JSON.stringify({ ok, model: o.model, costUsd: last?.total_cost_usd, checks }, null, 2));
    console.log(`evidence: ${out}`);
    return ok;
  } finally {
    fs.rmSync(path.join(SCRATCH, run), { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
}

function clean() {
  fs.rmSync(SCRATCH, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  console.log(`removed ${SCRATCH}; evidence kept in ${EVIDENCE}`);
  return true;
}

const [command, ...rest] = process.argv.slice(2);
const commands = { doctor, drive: () => drive(rest), clean };
if (!commands[command]) { console.error("usage: mill.mjs doctor | drive --feature <id> --prompt <text> [options] | clean"); process.exit(2); }
try { process.exitCode = (await commands[command]()) ? 0 : 1; } catch (e) { console.error(`ERROR ${e.message}`); process.exitCode = 2; }
