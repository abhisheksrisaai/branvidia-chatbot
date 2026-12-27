# Phase 8 deployment handover status

## Current state

The local production candidate builds and passes the Phase 7 suites. This project has not been deployed publicly or attached to `branvidia.com`. No deployment target, production domain, repository integration, or public-hosting authorization was supplied.

## Before a public deployment

1. Choose and provision a hosting target that supports the app's Node.js runtime, streaming route, server-side environment variables, and same-origin Google callback.
2. Use the implemented encrypted SQLite persistence with one long-lived Node26 process and a mounted local persistent volume. Set DATA_DIRECTORY and STORAGE_ENCRYPTION_KEY; preserve both across deployment. Multi-instance/serverless deployment is unsupported. See ../durable-storage.md.
3. Configure production `APP_URL`, Cloudflare credentials and any chosen AI settings as server-side secrets. Never use `NEXT_PUBLIC_*` for credentials.
4. Add the exact production callback URL `${APP_URL}/api/google/callback` to the Google OAuth web client. Keep approved test-user/publishing restrictions clear.
5. Obtain Google Business Profile API approval/quota and an owner-authorized eligible profile before claiming live review/photo analysis. Current project listing returned HTTP 429 with zero quota.
6. Run a hosted callback, account/location/profile read, review/photo analysis, actual browser microphone and full website-to-report smoke on the deployed URL. Record provider usage and tested browsers.

## Local candidate verification

The latest build was created with `NEXT_DIST_DIR=.next-phase7 npm run build`. The final results are recorded in [Phase 7 acceptance](./phase-7-acceptance.md). The production server used for local live checks was stopped after testing. The current default local preview remains `npm run dev` on port 3000.

## Delivery limitations

- This handover is not a deployment or live Google acceptance claim.
- The voice feature is turn-based; physical microphone behavior and continuous full-duplex speech have not been established.
- Report printing uses the browser's Print/Save as PDF dialog; saved analysis history and server-generated PDF files are not implemented.
- Use the explicitly labelled fictional demo when an authorized Google profile cannot be read. Never represent demo findings as real business findings.
