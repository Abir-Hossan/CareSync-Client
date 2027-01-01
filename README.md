# CareSync Client

Phase 02 identity integration. Booking and clinical workflows are outside this milestone.

## Run locally

Use Node 24.24.0 and npm 12.2.3 for the Client's Vercel staging runtime. This temporary Node 24 pin keeps built-in fetch on HTTP/1.1 while we isolate intermittent upstream 502s; Node 26 enables HTTP/2 for built-in fetch. The Server can remain on Node 26.15.1. From this repository run `npm ci`. Copy `.env.example` to `.env.local`. Run `npm run dev`. Open http://localhost:3000. Set NEXT_PUBLIC_API_URL to the public server base including /api before building. Never put credentials here.

Run `npm run typecheck`, `npm run lint`, `npm run build` and `npm test` in that order. Install Chromium with `npx playwright install chromium` before testing. Keep ports 3341 and 3342 free. Set CAPTURE=1 before npm test to refresh the Chromium evidence, then run node scripts/compare.mjs from the repository root. This validates the 15 indexed PNGs and compares the current 1280px light capture with frame 01. Start the compiled application with `npm start`.

## Architecture and configuration

Next.js App Router and React with strict TypeScript. src/app owns the public and identity routes, HTML shell and Tailwind utilities. src/components contains native form controls and theme context. src/config/api.mjs validates the API base. src/config/auth.ts connects the identity forms to Express. See [integration and screenshots](docs/phase-02/README.md).

System preference is the default. The inline head script restores an explicit localStorage choice before hydration. With storage disabled the selector works for the current document. The server never receives theme preferences. The homepage is a static rendering of the recovered desktop layout, including the source placeholders. No provider, verification, review or availability information is live. See [Phase 01B verification](docs/phase-01b/acceptance.md) for evidence, unavailable references and remaining visual differences.

Use only verified local PNGs in public/images. Run node scripts/images.mjs and record origin, destination, dimensions and usage in docs/images.md. Optimization is off to preserve PNG responses. Tests cover asset rejection and Chromium behavior.

## Release limitations

The Phase 00 audit, integration handoff and original brief were unavailable. Reconcile these before release. The offline cache supplied deprecated ESLint 9.39.5. Upgrade and audit dependencies with registry access before deployment. Only Windows x64 was tested.

## Local implementation update · 30 December 2026

Use Node 26.15.1 and npm 12.2.3. Install with npm ci, copy .env.example to .env.local and set NEXT_PUBLIC_API_URL to the server API including /api. Run npm run dev. Before staging run npm run typecheck, npm run lint, npm test and npm run build. Use npm start for the built application. Run npm run test:responsive and the existing isolated integration scripts only after verifying test configuration.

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

## Same-origin staging (not deployed)
Use Node 24.24.0 / npm 12.2.3 for the Client. In hosted staging, NEXT_PUBLIC_CARESYNC_ENV=staging and NEXT_PUBLIC_API_URL=/api. Set CARESYNC_STAGING_ORIGIN to the owner-approved exact HTTPS Vercel-assigned hostname and CARESYNC_RENDER_ORIGIN to the owner-approved exact HTTPS Render-assigned hostname; set CARESYNC_PROXY_SECRET to a separate strong randomly generated server-only key also configured on Render. Do not use portfolio domains or arbitrary preview aliases. Never expose the server-only variables via NEXT_PUBLIC_. Do not activate integrations. The dynamic Next route proxies the API; home, specialists and clinics use authenticated server-side directory reads, without forwarding browser cookies. Local development uses the existing loopback HTTP API. The hosted branch is staging-only; production frontend activation requires separate approval. No external rewrite.

The proxy accepts GET, HEAD, POST, PATCH and OPTIONS, uses a 4,000,000-byte cap on request and response, 15s bounded deadline, fixed HTTPS target, no cache and no mutation retries. Browser-facing session cookie flags remain unchanged. For test fixtures run node --test tests/api-config.mjs tests/api-proxy.mjs against matching isolated Server working copy; build with staging public variables and run test:staging:browser using installed Chromium. Browser fixture maps synthetic provider names locally and never calls public hosted APIs. Do not use real provider secrets for tests. Hosted origin, platform ingress, single-instance replay limitations and shared throttle policy require owner review before activation.
