import { DatabaseSync } from "node:sqlite";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  chmodSync,
} from "node:fs";
import { resolve, join } from "node:path";

/** One Node process and a local persistent volume. Never share this database across hosts. */
type Storage = { db: DatabaseSync; key: Buffer };
const globals = globalThis as typeof globalThis & {
  __branvidiaDurable?: Storage;
};
function disabled() {
  return process.env.VITEST === "true" && !process.env.DATA_DIRECTORY;
}
function storage(): Storage {
  if (globals.__branvidiaDurable) return globals.__branvidiaDurable;
  const publicHost = new URL(process.env.APP_URL || "http://localhost:3000")
    .hostname;
  const hosted = !["localhost", "127.0.0.1", "[::1]"].includes(publicHost);
  if (
    process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.CF_PAGES
  )
    throw new Error(
      "Durable storage requires a single Node server with a persistent local volume.",
    );
  if (
    hosted &&
    (!process.env.DATA_DIRECTORY || !process.env.STORAGE_ENCRYPTION_KEY)
  )
    throw new Error(
      "Hosted storage requires DATA_DIRECTORY and STORAGE_ENCRYPTION_KEY.",
    );
  const directory = resolve(process.env.DATA_DIRECTORY || ".data");
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  chmodSync(directory, 0o700);
  const dbPath = join(directory, "branvidia.sqlite");
  const keyPath = join(directory, "local.key");
  let key: Buffer;
  if (process.env.STORAGE_ENCRYPTION_KEY) {
    key = Buffer.from(process.env.STORAGE_ENCRYPTION_KEY, "base64");
    if (
      key.length !== 32 ||
      key.toString("base64") !== process.env.STORAGE_ENCRYPTION_KEY
    )
      throw new Error("STORAGE_ENCRYPTION_KEY must encode 32 random bytes.");
  } else if (existsSync(keyPath)) key = readFileSync(keyPath);
  else {
    if (existsSync(dbPath))
      throw new Error(
        "Storage key is missing; restore the original key before starting.",
      );
    key = randomBytes(32);
    writeFileSync(keyPath, key, { mode: 0o600, flag: "wx" });
  }
  if (key.length !== 32) throw new Error("Storage key is invalid.");
  let opened: DatabaseSync | undefined;
  try {
    const db = new DatabaseSync(dbPath);
    opened = db;
    chmodSync(dbPath, 0o600);
    db.exec(
      "PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS records (namespace TEXT NOT NULL, owner TEXT NOT NULL, value BLOB NOT NULL, expires INTEGER NOT NULL, PRIMARY KEY(namespace, owner)); CREATE TABLE IF NOT EXISTS process_owner (singleton INTEGER PRIMARY KEY CHECK(singleton=1), pid INTEGER NOT NULL); PRAGMA user_version=1;",
    );
    db.exec("BEGIN IMMEDIATE");
    try {
      const previous = db
        .prepare("SELECT pid FROM process_owner WHERE singleton=1")
        .get() as { pid: number } | undefined;
      if (previous && previous.pid !== process.pid) {
        try {
          process.kill(previous.pid, 0);
          throw new Error("Storage is owned by another Node process.");
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
        }
      }
      db.prepare(
        "INSERT INTO process_owner(singleton,pid) VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET pid=excluded.pid",
      ).run(process.pid);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    const state = { db, key };
    globals.__branvidiaDurable = state;
    const check = durableGet<string>("system", "key-check");
    if (check && check !== "branvidia-storage-v1")
      throw new Error("Storage key verification failed.");
    if (!check)
      durablePut(
        "system",
        "key-check",
        "branvidia-storage-v1",
        Number.MAX_SAFE_INTEGER,
      );
    const cleanup = setInterval(() => {
      try {
        db.prepare("DELETE FROM records WHERE expires <= ?").run(Date.now());
      } catch {}
    }, 60_000);
    cleanup.unref();
    process.once("exit", () => {
      clearInterval(cleanup);
      try {
        db.prepare("DELETE FROM process_owner WHERE singleton=1 AND pid=?").run(
          process.pid,
        );
        db.close();
      } catch {}
    });
    return state;
  } catch {
    globals.__branvidiaDurable = undefined;
    try {
      opened
        ?.prepare("DELETE FROM process_owner WHERE singleton=1 AND pid=?")
        .run(process.pid);
      opened?.close();
    } catch {}
    throw new Error(
      "Durable storage could not be opened; check its key, permissions and volume.",
    );
  }
}
export function durableGet<T>(namespace: string, owner: string): T | undefined {
  if (disabled()) return undefined;
  const { db, key } = storage();
  db.prepare("DELETE FROM records WHERE expires <= ?").run(Date.now());
  const row = db
    .prepare("SELECT value FROM records WHERE namespace = ? AND owner = ?")
    .get(namespace, owner) as { value: Uint8Array } | undefined;
  if (!row) return undefined;
  const bytes = Buffer.from(row.value);
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(JSON.stringify([namespace, owner])));
  decipher.setAuthTag(bytes.subarray(12, 28));
  try {
    return JSON.parse(
      Buffer.concat([
        decipher.update(bytes.subarray(28)),
        decipher.final(),
      ]).toString("utf8"),
    ) as T;
  } catch {
    throw new Error(
      "Durable record authentication failed. Restore the correct storage key.",
    );
  }
}
export function durablePut(
  namespace: string,
  owner: string,
  value: unknown,
  expiresAt: number,
): void {
  if (disabled()) return;
  const { db, key } = storage();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(JSON.stringify([namespace, owner])));
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  db.prepare(
    "INSERT INTO records(namespace, owner, value, expires) VALUES (?, ?, ?, ?) ON CONFLICT(namespace, owner) DO UPDATE SET value=excluded.value, expires=excluded.expires",
  ).run(
    namespace,
    owner,
    Buffer.concat([iv, cipher.getAuthTag(), ciphertext]),
    expiresAt,
  );
}
/** Refresh existing guest data only; expired snapshots must never be resurrected. */
export function durableTouchGuest(owner: string, expiresAt: number): void {
  if (disabled()) return;
  const now = Date.now();
  if (expiresAt <= now) return;
  storage()
    .db.prepare(
      "UPDATE records SET expires = ? WHERE owner = ? AND namespace IN ('google','analysis','analysis-history') AND expires > ?",
    )
    .run(expiresAt, owner, now);
}
export function durableDelete(namespace: string, owner: string): void {
  if (!disabled())
    storage()
      .db.prepare("DELETE FROM records WHERE namespace = ? AND owner = ?")
      .run(namespace, owner);
}
export function durableSecret(): Buffer {
  if (disabled()) return randomBytes(32);
  let secret = durableGet<string>("system", "session-signing");
  if (!secret) {
    secret = randomBytes(32).toString("base64");
    durablePut("system", "session-signing", secret, Number.MAX_SAFE_INTEGER);
  }
  return Buffer.from(secret, "base64");
}
