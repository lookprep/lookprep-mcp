// Node version guard, connect timeout and failure wording, from the built bridge (dist/). No request leaves the machine.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { getDefaultAutoSelectFamilyAttemptTimeout, setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { describeRemoteFailure, failureDetail, MIN_CONNECT_ATTEMPT_MS, widenConnectAttemptTimeout } from "../dist/bridge.js";

const ENDPOINT = new URL("https://mcp.lookprep.com/mcp");
const withCode = (message, code) => Object.assign(new Error(message), { code });

test("the per-address connect wait is raised to at least two seconds and never lowered", (t) => {
  const original = getDefaultAutoSelectFamilyAttemptTimeout();
  t.after(() => setDefaultAutoSelectFamilyAttemptTimeout(original));
  setDefaultAutoSelectFamilyAttemptTimeout(250);
  assert.equal(widenConnectAttemptTimeout(), MIN_CONNECT_ATTEMPT_MS);
  assert.ok(MIN_CONNECT_ATTEMPT_MS >= 2_000);
  setDefaultAutoSelectFamilyAttemptTimeout(5_000);
  assert.equal(widenConnectAttemptTimeout(), 5_000);
});

test("when every address times out, the message names the codes instead of empty brackets", () => {
  const everyAddress = Object.assign(
    new AggregateError([withCode("connect ETIMEDOUT 192.0.2.1:443", "ETIMEDOUT"), withCode("connect EHOSTUNREACH 2001:db8::1:443", "EHOSTUNREACH")], ""),
    { code: "ETIMEDOUT" }
  );
  const message = describeRemoteFailure(ENDPOINT, new TypeError("fetch failed", { cause: everyAddress }));
  assert.equal(
    message,
    "Could not reach the LookPrep MCP server at https://mcp.lookprep.com/mcp (ETIMEDOUT, EHOSTUNREACH). Check the internet connection, any proxy or firewall, and try again."
  );
});

test("the failure detail is the innermost cause that says something", () => {
  assert.equal(failureDetail(new TypeError("fetch failed", { cause: withCode("getaddrinfo ENOTFOUND mcp.lookprep.com", "ENOTFOUND") })), "getaddrinfo ENOTFOUND mcp.lookprep.com");
  assert.equal(failureDetail(new TypeError("fetch failed", { cause: withCode("", "UND_ERR_CONNECT_TIMEOUT") })), "UND_ERR_CONNECT_TIMEOUT");
  assert.equal(failureDetail(new TypeError("fetch failed", { cause: new Error("") })), "fetch failed");
  assert.equal(failureDetail(new Error("plain")), "plain");
  assert.equal(failureDetail("text"), "text");
});

const entry = fileURLToPath(new URL("../dist/index.js", import.meta.url));
/** Runs the entry point with `process.versions.node` reporting `version`, as an older Node would. */
function runAs(version, args) {
  const pretend = `data:text/javascript,Object.defineProperty(process,"versions",{value:{...process.versions,node:${JSON.stringify(version)}}})`;
  return spawnSync(process.execPath, ["--import", pretend, entry, ...args], { encoding: "utf8", env: { PATH: process.env.PATH ?? "" }, timeout: 10_000 });
}

test("on Node older than 24 the entry point says what is needed and exits 1, loading nothing else", () => {
  const run = runAs("22.11.0", ["--version"]);
  assert.equal(run.status, 1);
  assert.equal(run.stdout, "", "stdout carries the protocol, so nothing is written there");
  assert.match(run.stderr, /^lookprep-mcp needs Node\.js 24 or newer \(you have v22\.11\.0\)\. Install Node\.js 24 or newer from https:\/\/nodejs\.org/);
  assert.match(run.stderr, /connect your MCP client to https:\/\/mcp\.lookprep\.com\/mcp directly/);
});

test("on Node 24 or newer the entry point runs the bridge's command line", () => {
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const run = runAs("24.0.0", ["--version"]);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout, `${version}\n`);
});
