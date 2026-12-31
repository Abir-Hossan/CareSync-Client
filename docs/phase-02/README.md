# Browser identity integration

The homepage retains its shared shell. Login and registration use the recovered [frames 05 and 06](../phase-01b/frames.md). Dark and narrow layouts extend existing responsive rules. No approved dark or mobile frame was available. Google sign-in remains disabled. The password hint reflects server validation.

Registration requires a separate login. Doctor and operator applications require review. /forgot initiates recovery and /reset accepts the emailed fragment. /account checks /auth/me before showing private details. The API enforces permissions independently. There are no role dashboards.

Use the sibling CareSync-Server installation. Set NEXT_PUBLIC_API_URL=http://localhost:4000/api before npm run build. For manual use allow http://localhost:3000 in Server configuration and provide MongoDB. Keep production on the same HTTPS site. Session cookies travel with fetch and never enter browser storage APIs.

Run npm run test:identity after installing Chromium and building. The test starts Express with isolated storage and captures reset links locally. Set CAPTURE=1 to refresh evidence. Automated layout and axe checks cover six widths in each mode.

| Screen | Desktop | Narrow |
|---|---|---|
| Login | [Light](login-light-1280.png), [Dark](login-dark-1280.png) | [Light](login-light-360.png), [Dark](login-dark-360.png) |
| Register | [Light](register-light-1280.png), [Dark](register-dark-1280.png) | [Light](register-light-360.png), [Dark](register-dark-360.png) |

## Phase 02B

npm run test:identity passed with isolated storage. The browser now submits PATCH /api/auth/me through credentialed fetch, reloads to verify the name, then signs in with the changed password. This tests profile updates without adding an edit screen. The UI is unchanged.

npm run test:identity:mongo uses the sibling Server tests/live.mjs and a fresh, temporary database. Use only a dedicated test instance via TEST_MONGODB_URI or local port 27017. Recovery links still go to the controlled callback. The live run failed during connection setup before Chromium launched. No database-backed browser coverage is claimed.
