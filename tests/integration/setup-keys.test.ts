import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
const script = resolve("src/tooling/generate-local-keys.mjs");
describe("local setup keys", () => {
  it("preserves configured Google and existing database keys without printing values", () => {
    const directory = mkdtempSync(join(tmpdir(), "branvidia-setup-"));
    try {
      mkdirSync(join(directory, ".data"));
      const storageKey = Buffer.alloc(32, 17);
      writeFileSync(join(directory, ".data", "local.key"), storageKey);
      writeFileSync(join(directory, ".data", "branvidia.sqlite"), "synthetic existing database");
      writeFileSync(join(directory, ".env.local"), "GOOGLE_TOKEN_ENCRYPTION_KEY=existing-google-value\nSTORAGE_ENCRYPTION_KEY=\n");
      const env = { ...process.env, DATA_DIRECTORY: "" };
      const first = spawnSync(process.execPath, [script], { cwd: directory, env, encoding: "utf8" });
      expect(first.status).toBe(0);
      expect(first.stdout).not.toContain(storageKey.toString("base64"));
      const saved = readFileSync(join(directory, ".env.local"), "utf8");
      expect(saved).toContain("GOOGLE_TOKEN_ENCRYPTION_KEY=existing-google-value");
      expect(saved).toContain(`STORAGE_ENCRYPTION_KEY=${storageKey.toString("base64")}`);
      expect(spawnSync(process.execPath, [script], { cwd: directory, env }).status).toBe(0);
      expect(readFileSync(join(directory, ".env.local"), "utf8")).toBe(saved);
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
});
