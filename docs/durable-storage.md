# Durable application storage

The app uses the built-in `node:sqlite` DatabaseSync API on the tested Node 26 runtime (26.13.1). Node documents this API as release candidate; the project uses its small synchronous prepared-statement interface without adding a native package. Run the existing restart and regression checks when upgrading Node.

## Supported hosting

Run **one long-lived Node process on one host**, with a local persistent volume mounted at `DATA_DIRECTORY`. SQLite WAL and FULL synchronous commits preserve completed writes. A transactional process lease rejects a second serving PID; a dead PID is reclaimed on restart. Requests in the process share the canonical in-memory session objects while every important transition is written to SQLite. This topology does not support serverless workers, horizontal scaling, a network filesystem shared by machines, or multiple PM2/cluster workers. Known Vercel/Lambda/Cloudflare Pages environments are rejected. A different multi-instance topology needs a shared database and distributed job/concurrency coordination before use.

Public `APP_URL` requires explicit `DATA_DIRECTORY` and `STORAGE_ENCRYPTION_KEY`. Generate a 32-byte random key locally, encode it as base64, and configure it as a server secret. Back up the key separately from the encrypted database and retain the same key across restarts/deploys. Missing or wrong keys fail closed; do not replace a lost key with a new one over an existing database. Use TLS at the reverse proxy and preserve streaming.

Local localhost previews default to ignored `.data/`. The app creates a mode-0600 random key file only when creating a new database. Directory permissions are 0700, database/key files 0600. Do not submit the database, WAL files, local key or actual environment values.

## Stored state and retention

Customer messages/context, request idempotency/retry state, Google pending OAuth authorization and encrypted tokens, selected profiles, analysis lifecycle/report, up to 50 immutable saved report versions and minute rate-limit windows are serialized as encrypted records. Every record uses authenticated encryption bound to namespace and guest owner; changing either invalidates the record. Signing material is separately persisted so existing signed guest cookies survive process restarts. OAuth token records retain their existing additional encryption and remain server-only.

Guest records expire with the server guest session (default one hour of inactivity, configurable within the existing bounded session limit). Ordinary requests refresh the guest expiry and related status reads refresh saved profile/report expiry. Database reads and a one-minute maintenance interval delete expired rows; logical expiry is checked before returning records. Minute rate windows expire after one minute. The system key-check and session signing material persist until the operator deletes the database. There is no cross-device history account; the latest 50 saved versions have guest expiry, business grouping and owner-only open/delete controls.

A restart clears transient busy/concurrency flags. A chat interrupted mid-turn is marked interrupted and eligible for the existing last-message retry. A running analysis is restored as failed with a retry instruction rather than pretending work resumed. Completed analysis remains unchanged. Google disconnect clears tokens/selection, invalidates the current report and deletes all Google-source saved versions, retaining labelled demo snapshots. Demo data remains explicitly labelled.

For full local erasure, stop the server and remove its dedicated data directory and backups. For hosted erasure, stop the serving process, remove the mounted app data and corresponding backups through the hosting operator, and revoke the Google app grant if needed. Restart creates a new signing key and old guest cookies no longer resolve. Do not delete storage while requests are running. Maintain encrypted backups according to the operator's retention policy and test restoration with the matching key. SQLite deletion is logical; backup and filesystem retention also matter.

## Verification

`npx vitest run tests/integration/durable-storage.test.ts` exercises separate process restart, signing secret continuity, owner isolation, encrypted file content, expiry/deletion, wrong-key fail-closed behavior, rejection of a concurrent serving PID, and dead-process lease recovery. The production HTTP restart smoke additionally checks actual chat/profile/report restoration. External Google approval is not necessary for these synthetic tests.
