import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomBytes } from "node:crypto";
const moduleUrl = new URL(`file://${resolve("src/server/storage/durable.ts")}`)
  .href;
function run(
  directory: string,
  code: string,
  extra: Record<string, string> = {},
) {
  return spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import { durableGet, durablePut, durableDelete, durableSecret, durableTouchGuest } from ${JSON.stringify(moduleUrl)}; ${code}`,
    ],
    {
      env: {
        ...process.env,
        DATA_DIRECTORY: directory,
        APP_URL: "http://localhost:3000",
        ...extra,
      },
      encoding: "utf8",
      timeout: 10000,
    },
  );
}
describe("encrypted durable storage", () => {
  it("survives a process restart, preserves signing secret and deletes/isolates owners", () => {
    const dir = mkdtempSync(join(tmpdir(), "branvidia-storage-"));
    try {
      const first = run(
        dir,
        `durablePut('session','guest-a',{private:'synthetic-private-value'},Date.now()+60000); console.log(durableSecret().toString('hex'));`,
      );
      expect(first.status, first.stderr).toBe(0);
      const second = run(
        dir,
        `if(durableGet('session','guest-b')!==undefined) throw Error('owner leak'); if(durableGet('session','guest-a').private!=='synthetic-private-value') throw Error('lost'); console.log(durableSecret().toString('hex')); durableDelete('session','guest-a'); if(durableGet('session','guest-a')) throw Error('not deleted');`,
      );
      expect(second.status, second.stderr).toBe(0);
      expect(second.stdout.trim()).toBe(first.stdout.trim());
      expect(
        readFileSync(join(dir, "branvidia.sqlite")).includes(
          Buffer.from("synthetic-private-value"),
        ),
      ).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("purges expired records and rejects the wrong encryption key", () => {
    const dir = mkdtempSync(join(tmpdir(), "branvidia-storage-"));
    try {
      const key = randomBytes(32).toString("base64");
      const first = run(
        dir,
        `durablePut('session','expired',{private:'old'},Date.now()-1); if(durableGet('session','expired')) throw Error('expired leak'); durablePut('session','active',{private:'retained'},Date.now()+60000);`,
        { STORAGE_ENCRYPTION_KEY: key },
      );
      expect(first.status, first.stderr).toBe(0);
      const wrong = run(dir, `durableGet('session','active');`, {
        STORAGE_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
      });
      expect(wrong.status).not.toBe(0);
      expect(wrong.stderr).not.toContain("retained");
      const correct = run(
        dir,
        `if(durableGet('session','active').private!=='retained') throw Error('lost');`,
        { STORAGE_ENCRYPTION_KEY: key },
      );
      expect(correct.status, correct.stderr).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("rejects simultaneous serving processes and recovers a dead process lease", () => {
    const dir = mkdtempSync(join(tmpdir(), "branvidia-storage-"));
    try {
      // A live PID is inserted transactionally to represent a different serving process.
      const lease = run(
        dir,
        `durablePut('x','x',true,Date.now()+60000); const {DatabaseSync}=await import('node:sqlite'); const db=new DatabaseSync(${JSON.stringify(join(dir, "branvidia.sqlite"))}); db.prepare('UPDATE process_owner SET pid=?').run(${process.pid}); db.close();`,
      );
      expect(lease.status, lease.stderr).toBe(0);
      const denied = run(dir, `durableGet('x','x');`);
      expect(denied.status).not.toBe(0);
      // Parent simulates operator recovery only after the old serving PID has exited.
      const { status, stderr } = spawnSync(
        process.execPath,
        [
          "--input-type=module",
          "-e",
          `import {DatabaseSync} from 'node:sqlite';const db=new DatabaseSync(${JSON.stringify(join(dir, "branvidia.sqlite"))});db.prepare('UPDATE process_owner SET pid=?').run(2147483647);db.close();`,
        ],
        { encoding: "utf8" },
      );
      expect(status, stderr).toBe(0);
      expect(
        run(dir, `if(durableGet('x','x')!==true) throw Error('lost');`).status,
      ).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

it("refreshes active guest snapshots without touching expired or other-owner data", () => {
  const dir = mkdtempSync(join(tmpdir(), "branvidia-touch-"));
  try {
    const result = run(
      dir,
      `const now=Date.now(); durablePut('analysis-history','owner',{v:'active'},now+60000); durablePut('google','owner',{v:'expired'},now-1); durablePut('analysis-history','other',{v:'other'},now+60000); durableTouchGuest('owner',now+3600000); const {DatabaseSync}=await import('node:sqlite'); const db=new DatabaseSync(${JSON.stringify(join("REPLACE_DIRECTORY", "branvidia.sqlite"))}); const rows=db.prepare('SELECT namespace,owner,expires FROM records WHERE owner IN (?,?)').all('owner','other'); if(rows.find(r=>r.namespace==='analysis-history'&&r.owner==='owner').expires!==now+3600000)throw Error('not refreshed'); if(rows.find(r=>r.namespace==='analysis-history'&&r.owner==='other').expires!==now+60000)throw Error('owner leak'); if(rows.find(r=>r.namespace==='google'&&r.owner==='owner').expires!==now-1)throw Error('resurrected'); db.close();`.replace(
        "REPLACE_DIRECTORY",
        dir,
      ),
    );
    expect(result.status, result.stderr).toBe(0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
