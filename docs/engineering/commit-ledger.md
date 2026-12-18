# CareSync Client commit ledger

Phase 01 milestone assignments are provisional until the Phase 00 plan is recovered.

| ID | Planned change | Delivered | Commit SHA | Checks | Result |
|---|---|---|---|---|---|
| C01 | Client scaffold | Next.js shell, theme, controls and asset guard | fa1156eafc892195c02b6cf0660815030a69017b | npm ci offline, typecheck, lint, build, Chromium and PNG tests | PASS locally |
| C02 | Verification record | Ledger and final whitespace cleanup | 538416ce3d149c00da664ff0126a09ba0665d8b2 | Git diff and milestone object check | PASS locally |
| C03 | Phase 01B design recovery | Full static homepage, original assets, accessibility and visual regression evidence | 2a51c5dc0a5500117523c42a2caec19db4e3b796 | TypeScript, lint, production build, browser tests and frame comparison | PASS locally with documented visual differences |
| C04 | Phase 02 identity | Forms, session gate and Chromium coverage | 07aa152e17699c6d2e45d16d33589f30c74dcb97 | Build, static checks, browser and API integration | PASS with isolated storage. Live DB pending |
| C05 | Phase 02B | Browser profile update, post-reset login and live MongoDB test entry | git log -1 --format=%H --grep=C05: | Chromium passed with isolated store | MongoDB connection blocked |
