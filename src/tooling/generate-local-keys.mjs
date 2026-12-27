import { readFileSync, writeFileSync, chmodSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
const path = ".env.local";
let text = existsSync(path) ? readFileSync(path, "utf8") : "";
let generated = 0;
for (const name of ["GOOGLE_TOKEN_ENCRYPTION_KEY", "STORAGE_ENCRYPTION_KEY"]) {
  const pattern = new RegExp(`^${name}=(.*)$`, "m");
  const match = pattern.exec(text);
  if (match?.[1].trim()) continue;
  let value = randomBytes(32).toString("base64");
  if (name === "STORAGE_ENCRYPTION_KEY") {
    const directory = process.env.DATA_DIRECTORY || /^DATA_DIRECTORY=(.*)$/m.exec(text)?.[1].trim().replace(/^["']|["']$/g, "") || ".data";
    const localKey = join(directory, "local.key");
    if (existsSync(localKey)) value = readFileSync(localKey).toString("base64");
    else if (existsSync(join(directory, "branvidia.sqlite"))) throw new Error("Existing database needs its original storage key. Restore it before generating keys.");
  }
  const line = `${name}=${value}`;
  text = match ? text.replace(pattern, () => line) : `${text.trimEnd()}\n${line}\n`;
  generated++;
}
writeFileSync(path, text, { mode: 0o600 });
chmodSync(path, 0o600);
console.log(`Configured ${generated} missing encryption key(s) in ignored .env.local. Existing keys were preserved; no values were printed.`);
