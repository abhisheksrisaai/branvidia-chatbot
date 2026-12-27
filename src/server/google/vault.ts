import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { requireGoogleSettings } from "./settings";

/** Authenticated encryption using the guest owner as additional authenticated data. */
export function sealForGuest(owner: string, value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", requireGoogleSettings().key, iv);
  cipher.setAAD(Buffer.from(owner));
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
    "base64",
  );
}

export function openForGuest<T>(owner: string, value: string): T {
  const bytes = Buffer.from(value, "base64");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    requireGoogleSettings().key,
    bytes.subarray(0, 12),
  );
  decipher.setAAD(Buffer.from(owner));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      decipher.update(bytes.subarray(28)),
      decipher.final(),
    ]).toString("utf8"),
  ) as T;
}
