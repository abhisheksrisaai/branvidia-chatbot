# Google Cloud setup for the Branvidia assignment

Verified against Google's official documentation on 27 December 2026. This project uses server-side OAuth and reads Business Profile information after the customer opts in. Creating an OAuth client does not grant Business Profile API approval or make a business accessible to your account.

## Use the assignment's explicit demo path now

The user has confirmed that no approved API project or managed profile is available and has chosen the PDF-permitted realistic demo path. **Google Cloud setup is optional for that demonstration.** The application still includes the real OAuth/profile-read adapter for a later authorized test.

1. Start a website conversation and provide the five business facts.
2. Review and explicitly confirm the business summary.
3. Choose **Use demo profile**. This is a separate, visible choice; a failed live request never switches to demo automatically.
4. Choose a **Demo business account**, then a **Demo Business Profile**, and select **Use this demo profile**.
5. The preview must remain labelled **Fictional demo data** and **No Google authorization**. It displays fictional, realistic fixture information; it does not authenticate Google or prove access to a real business.
6. Choose **Exit demo** to clear the selection. Ordinary chat stays available.

This completes the Phase 3 demonstration path permitted by PDF section 6. The demo review/photo analysis and final report are implemented and verified with real AI. The live review/media branch is implemented and tested against synthetic transport boundaries. Live Google OAuth and Business Profile retrieval remain **unverified and externally blocked**, independently of successful demo tests. The steps below apply when an authorized approved Google project and legitimate managed profile become available.

## 1. Create or select the Google Cloud project

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Open the project selector at the top, select **New project**, and name it **Branvidia Internship**. If Branvidia provides an approved project, select that authorized project instead.
3. After creation, select the project and open its dashboard. Record the **Project number**, which is different from the project ID. Google asks for this number in its Business Profile API application.

## 2. Check the Business Profile access prerequisite

Google currently requires an API applicant to manage a **verified, active Google Business Profile for at least 60 days**, with a website representing that business. Apply through Google's [Business Profile API prerequisites and access form](https://developers.google.com/my-business/content/prereqs), choosing **Application for Basic API Access**. Use an email listed as an owner or manager of the actual profile.

The user does not currently have an approved project or managed profile. Ask Branvidia whether they can provide an approved project and authorize access to a legitimate test business if live verification is needed. Do not create a fake listing. There is no GBP sandbox. The user has explicitly chosen the assignment's labelled demo alternative for the current demonstration; it does not establish live Google access.

In the project's **APIs & Services → Enabled APIs & services → relevant Business Profile API → Quotas**, a limit of **0 queries per minute** means access has not been approved; Google's guidance is to apply for basic access rather than request a quota increase. OAuth can succeed while Business Profile reads remain blocked. These requirements are documented in [Google's prerequisites](https://developers.google.com/my-business/content/prereqs).

## 3. Enable the relevant APIs after approval

In **APIs & Services → Library**, enable:

- **My Business Account Management API** for accessible accounts.
- **My Business Business Information API** for location lists and profile details.

Also enable the **Google My Business API** (`mybusiness.googleapis.com`), whose v4 review and owner-media list endpoints are used by the live analysis pipeline. Google's [basic setup guide](https://developers.google.com/my-business/content/basic-setup) lists the wider Business Profile API family and explains visibility restrictions. An API missing from the library may indicate approval has not been granted. For a Google Workspace account, the administrator must also allow Google Business Profile.

## 4. Configure Google Auth Platform

1. Open **Google Auth Platform → Branding**. If prompted, select **Get started**.
2. App name: **Branvidia Internship Assistant**. Use your own reachable email for **User support email** and **Developer contact information**. Represent this honestly as the internship project; do not imply an approved public Branvidia launch.
3. Under **Audience**, choose **External** when using a personal Google account. Keep **Publishing status: Testing**.
4. Under **Test users**, add your own Google email and any business owner explicitly authorized to test.
5. Under **Data Access → Add or remove scopes**, add exactly:

   ```text
   https://www.googleapis.com/auth/business.manage
   ```

   This is broad management permission in Google's consent screen. The application restricts its own behavior to reads; it must not describe the OAuth permission itself as read-only. Gmail, Calendar, Drive and unrelated identity scopes are unnecessary for this flow.
6. Save the changes. Configure any requested app URLs or verified domains truthfully using destinations you control. Production publication and scope verification are separate from local test-user setup.

Google documents the current navigation in [Configure OAuth consent](https://developers.google.com/workspace/guides/configure-oauth-consent). Test-user membership and API approval are independent.

## 5. Create the web OAuth client

1. Open **Google Auth Platform → Clients → Create client**.
2. Application type: **Web application**.
3. Name: **Branvidia local web client**.
4. Add this exact **Authorized redirect URI**:

   ```text
   http://localhost:3000/api/google/callback
   ```

   The application derives the callback from `APP_URL`. Scheme, hostname, port and path must match. Open the app through `http://localhost:3000` for this local setup; `127.0.0.1` is a different hostname and does not share its guest cookie. Authorized JavaScript origins are not required by this server-side authorization-code flow.
5. Create the client and copy the client ID and client secret into the local file described next. Do not paste the secret into chat or submit the downloaded credential file. See Google's [OAuth client instructions](https://developers.google.com/workspace/guides/create-credentials).

## 6. Configure the ignored local environment

Edit the existing `.env.local` in the project root. Keep the working Cloudflare settings. Add the following names with the values you obtained locally:

```dotenv
APP_URL=http://localhost:3000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_TOKEN_ENCRYPTION_KEY=
```

`GOOGLE_TOKEN_ENCRYPTION_KEY` must be a base64-encoded 32-byte random key. The project maintainer can generate and write it directly to the ignored file without printing it. This key belongs to the application's server-side token encryption; it is not obtained from Google. Changing it invalidates existing encrypted connections.

Use `.env.local`, **not `.env.example`**. `.env.example` is a distributable template and must remain blank for secrets. Restart the server after editing local configuration. Never prefix these names with `NEXT_PUBLIC_`.

## 7. Exercise the actual customer flow

1. Start the production build using the verified project commands and open `http://localhost:3000`.
2. Start a website conversation, provide the five business facts, and explicitly confirm the summary.
3. Open the optional Google disclosure, review what is requested, and choose to continue to Google.
4. On Google's own page, choose an authorized test user and grant the Business Profile permission. You can cancel; the app should return to the same conversation without claiming connection.
5. Select an accessible account and then a managed location. Check that the preview displays actual retrieved fields and their retrieval time.
6. Open the report view and choose **Analyze Google profile** after reviewing the AI-sharing disclosure. Verify real review/photo coverage, all eight sections, unavailable/partial evidence labels and draft-only recommendations. Test disconnect and verify that ordinary chat remains available and the report is cleared. Do not record OAuth codes, tokens, client secrets, business customer data or callback URLs containing authorization codes in submission evidence.

Success requires all three conditions: OAuth client configured correctly, Google project granted Business Profile API access, and the selected Google user authorized to manage the business. Missing any condition should produce a clear recoverable state. No fixtures may silently replace failed live reads.

## Troubleshooting and release boundaries

| Symptom | Check |
| --- | --- |
| `redirect_uri_mismatch` | Match the exact callback above and `APP_URL`; restart after a configuration edit. |
| Test user cannot authorize | Confirm the correct project, External/Testing audience, and the exact account under Test users. |
| Google permission denied or API not enabled | Confirm API approval, API enablement, Workspace admin permission and the granted Business Profile scope. |
| OAuth succeeds but no businesses appear | Verify that the chosen account is an actual owner/manager; OAuth alone does not add that role. |
| API quota is 0 QPM | Apply for Basic API Access or use a company-authorized approved project. |
| Reconnect required | Reauthorize after revocation or expiration. External apps in Testing generally receive refresh tokens lasting seven days when requesting scopes such as Business Profile; this is documented in [Google's refresh-token rules](https://developers.google.com/identity/protocols/oauth2#expiration). |
| Connection lost on restart | Keep the same DATA_DIRECTORY, storage encryption key and Google token encryption key across restarts. The supported host is one Node26 process with a persistent local volume; see docs/durable-storage.md. |

For a deployed environment, register the exact HTTPS callback for its controlled hostname, set `APP_URL` to that origin, configure production secrets on the server, and assess Google's app publication/verification requirements. The Phase 3 fixture suite cannot prove live OAuth, approved API access or successful profile retrieval; record those live results separately.
