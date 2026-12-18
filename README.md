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
