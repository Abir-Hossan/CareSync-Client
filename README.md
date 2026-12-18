# CareSync Client

Phase 01 foundation for specialist care and telehealth. No patient data or booking workflows are implemented.

## Run locally

Use Node 26.13.1 and npm 12.2.3 (tested on Windows). From this repository run `npm ci`. Copy `.env.example` to `.env.local`. Run `npm run dev`. Open http://localhost:3000. Set NEXT_PUBLIC_API_URL to the public server base including /api before building. Never put credentials here.

Run `npm run typecheck`, `npm run lint`, `npm run build` and `npm test` in that order. Install Chromium with `npx playwright install chromium` before testing. Port 3341 must be free. Set CAPTURE=1 for screenshots. Start the compiled application with `npm start`.

## Architecture and configuration

Next.js App Router and React with strict TypeScript. src/app owns the sole route, HTML shell and Tailwind utilities. src/components contains native form controls and theme context. src/config/api.mjs validates the API base. No feature API calls yet.

System preference is the default. The inline head script restores an explicit localStorage choice before hydration. With storage disabled the selector works for the current document. The server never receives theme preferences. Browser Canvas and CanvasText are temporary defaults. Approved fonts, tokens, component states and layout remain blocked on source access.

Use only verified local PNGs in public/images. Run node scripts/images.mjs and record origin, destination, dimensions and usage in docs/images.md. Optimization is off to preserve PNG responses. tests covers asset rejection and Chromium behavior.

## Release limitations

The Phase 00 audit, integration handoff and original brief were unavailable. Reconcile these before starting Phase 02. The offline cache supplied deprecated ESLint 9.39.5. Upgrade and audit dependencies with registry access before deployment. Only Windows x64 was tested.

