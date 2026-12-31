# Phase 03 • Specialist discovery

## Public screens

The homepage submits directory searches and shows up to three eligible results. /specialists renders a public directory with six results per page. Use the heading search or Apply filters to submit a combined search. Location fields and consultation modes stay synchronized. Both modes selected means no mode restriction. Date and time use UTC. Sort updates reset pagination. Each card links to /specialists/[id] with the result filters preserved. The detail view shows reviewed professional details, affiliations, published ratings and reviews, and upcoming times grouped by day.

The Next server needs access to NEXT_PUBLIC_API_URL. It reads only the public endpoints with caching disabled and does not forward account cookies. The browser separately checks the existing session for account navigation. Search terms are reflected in URLs. Keep personal information out of searches, disable query logging on deployment infrastructure and avoid third-party tracking. Direct profile requests return an unavailable state when the API withholds a profile. No booking, appointment selection, saved profiles or account mutations were added.

## Figma mapping

The uploaded CareSync.fig digest matched the existing Phase 01B archive. The desktop references are [7:4134](../phase-01b/frame-02.png) and [7:4669](../phase-01b/frame-03.png). The implementation uses the shared header, footer, brand marks, palette, display stack, rounded panels and 1280px shell. Directory uses a filter rail and two columns. Detail pairs biography and reviews with an availability panel.

Booking and saving controls were excluded because the actions are outside scope. Cards show next availability instead. Times are informational. No invented data fills empty fields. Portraits use approved local PNG names or initials. Review text is anonymous. No verification claim about a consultation is inferred from profile approval. Content height varies, fonts depend on local availability, and tablet, narrow and dark variants adapt the shared system. No pixel-perfect claim.

## Verification procedure

Use the sibling CareSync-Server checkout with both lockfiles installed, a built client pointing to the loopback API on port 4000 and Playwright Chromium. Run npm run typecheck, npm run lint, npm run build, npm test, npm run test:identity and npm audit. Run npm run test:identity:mongo and npm run test:specialists sequentially with an empty dedicated local caresync_test database, TEST_MONGODB_URI set in the test process only, and ports 4000, 3345 and 3350 free. Keep development and Atlas credentials out of the client. The specialist test rejects non-loopback targets. It inserts synthetic examples inside the isolated test fixture and cleans up through the existing collection identity safeguards. CAPTURE=1 optionally saves development screenshots under /tmp.

## Local results

Production-build browser coverage passed for the streamed loading notice, empty dataset, homepage keyboard search, combined department, date and mode filters, clearing filters, pagination, detail, filtered return, missing profile, missing availability, fee exclusion and offline state. Both routes had zero automated axe violations in the tested light and dark layouts at 360, 768, 1024 and 1280 px. Automated checks cannot certify all accessibility or browser behavior.

The three existing asset, theme and visual tests and both existing identity browser tests passed. The homepage geometry regression accounts for variable featured content height while retaining downstream size and position checks. TypeScript, ESLint, production build and npm audit passed. This run used local MongoDB. No Phase 03 Atlas, production data or deployment verification is claimed.
