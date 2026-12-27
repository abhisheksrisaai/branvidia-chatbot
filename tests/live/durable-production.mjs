/** One real demo inference, then a full production-process restart; synthetic data only. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const directory = await mkdtemp(join(tmpdir(), "branvidia-restart-"));
const base = new URL("http://127.0.0.1:3112");
let child;
let cookie;
async function start() {
  child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", base.port], {
    env: { ...process.env, DATA_DIRECTORY: directory, APP_URL: base.origin }, stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.resume();
  child.stderr.resume();
  for (let index = 0; index < 100; index++) {
    if (child.exitCode !== null) throw new Error(`Production server exited (${child.exitCode}). Inspect local configuration.`);
    try { const response = await fetch(base); if (response.ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw new Error("Production server did not become ready.");
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  const finished = new Promise(resolve => child.once("exit", resolve));
  child.kill("SIGTERM");
  await finished;
}
async function request(path, body, useCookie = true) {
  const response = await fetch(new URL(path, base), {
    method: body === undefined ? "GET" : "POST",
    headers: { ...(cookie && useCookie ? { Cookie: cookie } : {}), ...(body === undefined ? {} : { Origin: base.origin, "Content-Type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20000),
  });
  const value = await response.json();
  assert.ok(response.ok, `${path} failed with ${response.status}: ${value?.error?.code || "unknown"}`);
  return { value, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}
try {
  await start();
  cookie = (await request("/api/session")).cookie;
  assert.ok(cookie);
  const context = { businessName: "Synthetic restart shop", category: "Shop", offer: "Fruit", audience: "Families", goals: "Clear pickup instructions" };
  const saved = (await request("/api/business-context", { context, version: 0, confirmed: true })).value;
  await request("/api/google/demo", { contextVersion: saved.context.version });
  const accountName = (await request("/api/google/accounts")).value.accounts[0].name;
  const locationName = (await request(`/api/google/locations?accountName=${encodeURIComponent(accountName)}`)).value.locations[0].name;
  await request("/api/google/select", { accountName, locationName });
  await request("/api/analysis/start", {});
  let before;
  for (let index = 0; index < 65; index++) {
    before = (await request("/api/analysis")).value;
    if (before.status !== "running") break;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  assert.equal(before.status, "complete", before.error || "Analysis incomplete");
  assert.equal(before.report.sections.photoInsights.length, 3);
  const pdf = await fetch(new URL(`/api/analysis/pdf?id=${before.report.id}`, base), { headers: { Cookie: cookie } });
  assert.equal(pdf.status, 200);
  const pdfBytes = Buffer.from(await pdf.arrayBuffer());
  assert.equal(pdfBytes.subarray(0, 5).toString(), "%PDF-");
  if (process.env.PDF_EVIDENCE_PATH) await writeFile(process.env.PDF_EVIDENCE_PATH, pdfBytes);
  assert.equal((await request("/api/analysis/history")).value.total, 1);
  assert.deepEqual((await request(`/api/analysis/history/${before.report.id}`)).value.report, before.report);
  await stop();
  await start();
  assert.equal((await request("/api/analysis/history")).value.total, 1);
  assert.deepEqual((await request(`/api/analysis/history/${before.report.id}`)).value.report, before.report);
  assert.deepEqual((await request("/api/session")).value.context, saved.context);
  assert.equal((await request("/api/google/status")).value.selectedProfile.name, locationName);
  const after = (await request("/api/analysis")).value;
  assert.equal(after.status, "complete");
  assert.deepEqual(after.report, before.report);
  const other = await request("/api/session", undefined, false);
  assert.equal(other.value.context.confirmed, false);
  const forbidden = await fetch(new URL(`/api/analysis/history/${before.report.id}`, base), { headers: { Cookie: other.cookie } });
  assert.equal(forbidden.status, 404);
  await request("/api/google/disconnect", {});
  assert.equal((await request("/api/analysis")).value.report, null);
  console.log(JSON.stringify({ status: "PASS", productionRestart: true, contextRestored: true, demoSelectionRestored: true, immutableReportRestored: true, separateGuestIsolated: true, disconnectClearsReport: true, realDemoInference: true }));
} finally {
  await stop();
  await rm(directory, { recursive: true, force: true });
}
