# CareSync Client

Phase 02 identity integration. Booking and clinical workflows are outside this milestone.

## Run locally

Use Node 26.13.1 and npm 12.2.3 (tested on Windows). From this repository run `npm ci`. Copy `.env.example` to `.env.local`. Run `npm run dev`. Open http://localhost:3000. Set NEXT_PUBLIC_API_URL to the public server base including /api before building. Never put credentials here.

Run `npm run typecheck`, `npm run lint`, `npm run build` and `npm test` in that order. Install Chromium with `npx playwright install chromium` before testing. Keep ports 3341 and 3342 free. Set CAPTURE=1 before npm test to refresh the Chromium evidence, then run node scripts/compare.mjs from the repository root. This validates the 15 indexed PNGs and compares the current 1280px light capture with frame 01. Start the compiled application with `npm start`.

## Architecture and configuration

Next.js App Router and React with strict TypeScript. src/app owns the public and identity routes, HTML shell and Tailwind utilities. src/components contains native form controls and theme context. src/config/api.mjs validates the API base. src/config/auth.ts connects the identity forms to Express. See [integration and screenshots](docs/phase-02/README.md).

System preference is the default. The inline head script restores an explicit localStorage choice before hydration. With storage disabled the selector works for the current document. The server never receives theme preferences. The homepage is a static rendering of the recovered desktop layout, including the source placeholders. No provider, verification, review or availability information is live. See [Phase 01B verification](docs/phase-01b/acceptance.md) for evidence, unavailable references and remaining visual differences.

Use only verified local PNGs in public/images. Run node scripts/images.mjs and record origin, destination, dimensions and usage in docs/images.md. Optimization is off to preserve PNG responses. Tests cover asset rejection and Chromium behavior.

## Release limitations

The Phase 00 audit, integration handoff and original brief were unavailable. Reconcile these before release. The offline cache supplied deprecated ESLint 9.39.5. Upgrade and audit dependencies with registry access before deployment. Only Windows x64 was tested.

## Local implementation update · 30 December 2026

Use Node 26 and npm 12. Install with npm ci, copy .env.example to .env.local and set NEXT_PUBLIC_API_URL to the server API including /api. Run npm run dev. Before staging run npm run typecheck, npm run lint, npm test and npm run build. Use npm start for the built application. Run npm run test:responsive and the existing isolated integration scripts only after verifying test configuration.

Login continues to /account. Open dashboard selects /dashboard/patient, /dashboard/operator or /dashboard/admin from the authenticated role. /settings edits private details. /clinics, /about, /contact and /assistant are new public page shells. Assistant submission requires a patient session. The dashboard uses authenticated API calls, with server checks for each action. Visit notes download as text. No live payment processing or verified e-prescription service exists.

These changes have unit coverage only. No live deployment URL or approved demo credentials are available. Use synthetic data. Review CareSync-Reports before release.

## Local launch (31 December 2026)

Start the loopback MongoDB replica set and Server first using the Server README. From the project root in another PowerShell terminal:

```powershell
Set-Location CareSync-Client
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd run dev -- -H 127.0.0.1
```

Open `http://127.0.0.1:3000`. The API example uses `http://127.0.0.1:4000/api`. For production-mode local verification, run `npm.cmd run build` and `npm.cmd start -- -H 127.0.0.1` instead. Use the same hostname for browser and API so cookie authentication works. The admin clinic form now supplies the venue address, city and IANA time zone required for booking; reviewed doctor publication is a trusted Server CLI workflow documented in its README. No provider credentials are necessary for local account, clinic management or in-person scheduling. External authentication, image hosting, assistant responses, online payment and refund settlement require valid provider setup.

## Provider availability and published-directory status (31 December 2026)

The current local application uses live local API data for published specialist results, clinic listings and role dashboards. Homepage care-category tiles are curated navigation, not a count of active departments. Login, recovery, assistant and online-payment controls use `GET /api/capabilities`; an unavailable control does not imply an external verification attempt. Configuration flags indicate availability only, not provider health. Consultation and sandbox fees are denominated in USD.

For isolated production browser tests when port 4000 is occupied, choose a free loopback API port, set `CARESYNC_TEST_API_PORT` to that number and `NEXT_PUBLIC_API_URL` to the same origin plus `/api` before `npm.cmd run build`. Run the existing dashboard, specialist and identity suites against an isolated MongoDB replica set. Restore the normal API URL and rebuild after testing. Never stop another user's process to obtain a free port.

## Assigned-clinic maintenance

An active clinic operator can edit the public description of their own assigned active clinic from the Clinic activity dashboard. The existing protected API validates the assignment and description; doctors, patients and unassigned operators cannot edit it. Department labels come from reviewed doctor listings, not a separate editable department registry. Clinic creation creates an active venue; assignment is performed by an administrator.

## Standard-port readiness check

When the documented local stack is already running, build the Client for `http://127.0.0.1:4000/api` and run `node tests/standard-readiness.mjs` with the existing Chromium installed. This read-only browser/API check validates public routes, responsive layout, persistent theme controls, unavailable providers, the published directory contract and unauthenticated access denial. It reports whether the running layout chunk matches the local build and does not create accounts or change the persistent database. Use the Server's `node tests/local-startup.mjs` separately for a clean startup against a disposable test database with the standard ports free.

## Staging remediation — deployment settings (approval required)

Use Node **24.24.0** / npm **11.21.3** as the locally verified staging baseline; Vercel uses the Node 24.x managed runtime. Older version directions above are historical. Hosted Vercel builds must specify `NEXT_PUBLIC_CARESYNC_ENV=staging` (or production for non-staging) and an absolute HTTPS `NEXT_PUBLIC_API_URL` with exact `/api` pathname. For staging the sole approved API origin is `https://api-staging.abirhossan.com` and frontend origin `https://app-staging.abirhossan.com`. No DNS availability or public certificate is assumed. Loopback HTTP remains valid for local-only builds/tests, never for hosted staging. These are public non-secret values; do not expose backend keys.

Set both variables before building; use `npm ci --include=dev` and `npm run build`. Do not point a staging build at production or arbitrary preview domains. The existing credentialed fetches and backend host-only Secure/HttpOnly/SameSite=Lax cookies use the approved same-site sibling-origin arrangement; verify real HTTPS, CORS, login persistence and revocation before deployment acceptance.

`npm test` includes URL validation. With the remediated Server checkout as a sibling and no database connection, build using the approved staging configuration then run `npm run test:staging:browser`. The harness maps both canonical hostnames to independently bound local TLS fixtures, uses synthetic credentials only, verifies actual Next UI login, reload, cookie scope, credential omission, logout and old-cookie replay, and blocks other origins. Requires Playwright Chromium and OpenSSL. Never run against public domains; its locally generated TLS cert does not prove valid hosted certificates. Rebuild for loopback before running local integration suites. No deployment is authorized by this document.
