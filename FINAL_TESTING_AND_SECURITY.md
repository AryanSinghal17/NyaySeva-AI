# NyaySeva AI testing and production review

16 December 2026 · Node.js 22.22.1 · React, Express and MongoDB

**Result.** The connected build passed local HTTPS testing, including real requests to Groq and Gemini with fictional data. The clean server install started with production dependencies only. The app has not been deployed to a public domain.

## Errors reproduced and fixed

| Problem | Change | Result after the fix |
| --- | --- | --- |
| Groq returned HTTP 200 but dismissed “How much money did I mention earlier?” as unrelated. The follow-up was missing after refresh. | [AI service](server/src/services/aiService.js) sends earlier questions and replies in order as separate messages and explains how to handle legal follow-ups. | The live answer included ₹2,840. Both turns restored. An unrelated cooking question still received the law-only response. A [regression test](server/test/aiService.test.js) checks the message order and New Chat without API charges. |
| Clearing the cookie on logout left a previously issued token usable until expiry. | [Logout](server/src/controllers/authController.js) records the login ID in [MongoDB](server/src/models/RevokedLogin.js) until expiry, clears its chat and removes the cookie. [Authentication](server/src/middleware/authMiddleware.js) checks for revoked logins. The AI handler rechecks before saving a reply. | Reusing the logged-out cookie returned 401. A separate login stayed valid. |
| The photo route could accept corrupt data with a valid image header. Original camera metadata could travel with an upload. | The [photo route](server/src/routes/aiRoutes.js) decodes the image, checks type and dimensions, rotates it, limits size and creates a fresh JPEG without the original metadata or filename. | Corrupt and oversized files were rejected. The real Gemini service read ₹3,740 from a fictional image after processing. |
| The server dependency audit reported two moderate findings through the development watcher. | [Server dependencies](server/package.json) keep nodemon in development and pin its minimatch dependency to 11.0.13. See the [first](https://github.com/advisories/GHSA-g3hv-75wg-m249) and [second](https://github.com/advisories/GHSA-c859-jr93-m5j4) advisories. | Full npm audits for both folders reported zero known vulnerabilities. The production install excludes nodemon. |
| A development flag could accidentally produce a sample-data release. | [Build selection](client/src/services/session.js) makes the normal production build use the API. The explicit demo build writes to a different folder. | Connected mode worked even with the development flag set to false. Both builds succeeded. |
| Lint picked up the generated demo bundle and reported 334 findings. | [ESLint](client/eslint.config.js) skips generated demo output. The source rules remain enabled. | Client lint passed with both builds present. |

## Additional production safeguards

- [Startup](server/index.js) validates [configuration](server/src/config/environment.js), checks for the built frontend, connects to MongoDB and waits for required indexes. The health endpoint returns 503 when the database is disconnected. Startup and shutdown handle database connections explicitly.
- Express serves React and the API from one origin. Direct visits to application pages work after refresh. Unknown API paths return JSON. API responses use `Cache-Control: no-store`. Malformed JSON returns 400 and JSON above 32 KiB returns 413.
- [Production middleware](server/src/middleware/security.js) requires HTTPS except for the health check, rejects browser writes from foreign origins and applies security headers. The microphone is allowed for the app's origin. The content policy permits the local transcription worker and WebAssembly.
- A session lasts one hour from login. Production cookies use `Secure`, `HttpOnly` and `SameSite=Lax`. Authentication distinguishes an unavailable database from an invalid login. Server errors omit raw provider messages and database details.
- Production limits each IP to 10 failed login attempts per 15 minutes and 10 signup requests per hour. Each signed-in user can submit 12 AI requests per minute. The server applies this limit before processing photos.
- [AI requests](server/src/controllers/aiController.js) have a 30-second provider timeout and no automatic retries. The API handles busy providers, timeouts and incomplete responses. One still JPEG, PNG or WebP is allowed per request, up to 10 MiB and 40 megapixels. The longest side sent to Gemini is at most 2,400 pixels.

## Verification results

| Check | Outcome |
| --- | --- |
| Client lint, tests and builds | Lint passed, 26 tests passed, connected and demo builds succeeded. |
| Server tests | 11 passed, including production settings, request checks, AI message order and case progress. |
| [HTTP integration](server/test/workflow.integration.cjs) | All 13 checks passed, including the parent workflow, 11 scenarios and a nested one-hour session expiry check. The test uses a temporary database and simulated AI responses. |
| Account and case isolation | Phone validation, login, profile, owner-only access, checklist persistence, activity, dashboard counts, case changes and logout passed. |
| Consultation booking | Four practice profiles loaded. A second user could not reserve the same lawyer at 2 PM IST on the same date. The slot reopened after cancellation. |
| Local HTTPS browser run | All 19 application API routes passed. Checked page reloads, live chat, New Chat, photo preview, live photo reading, booking, cancellation and logout, including a 375-pixel mobile layout. |
| Voice | Chromium sent generated English speech through the actual local transcriber. The draft appeared without auto-sending. A physical microphone has not been tested. |
| Clean production install | Verified the production start command, health, HTTPS enforcement, unauthenticated requests, all eight page URLs and exclusion of private source and environment files. |
| Client bundle and dependency checks | None of the four configured server secret values appeared in the connected build. Both npm audits reported zero known vulnerabilities. |

Live checks used fictional inputs and isolated databases. The temporary databases were removed. The browser and live provider checks were separate from the repeatable npm tests.

## Repeat the automated checks

Use a development checkout with Node.js 22.22.1 or a compatible version. Run from the project root. The integration command requires a MongoDB test account that can create and remove a temporary database on the configured host. Use a dedicated test environment.

```sh
cd client
npm ci
npm run lint
npm test
npm run build
npm run build:demo
npm audit
cd ../server
npm ci
npm test
npm run test:integration
npm audit
```

For local development, run `npm start` in `server` and `npm run dev -- --port 3030` in `client`. Set `VITE_LIVE_ASSISTANT=true` in `client/.env.local` for connected development. See the [frontend guide](client/API_INTEGRATION.md).

To repeat the live checks, sign in with a test account, ask about a fictional ₹2,840 refund, refresh and ask how much you mentioned. Start a new chat and verify the old messages are gone. Upload a fictional receipt for ₹3,740 and check the amount in the reply. These actions use provider credits. Omit personal information from the image and the conversation.

## Configure a production host

1. Keep `client` and `server` side by side. Build with client development dependencies installed. The build downloads and verifies voice assets on first use. Include all of `client/dist`, especially `dist/voice`. Keep the demo build out of the public site.
2. Set server variables using [server/.env.example](server/.env.example) as the list. Keep credentials in the hosting service's secret settings. Supply a dedicated `MONGO_URI` with a database name, a fresh random `JWT_SECRET` of at least 32 bytes, `GROQ_API_KEY` and `GEMINI_API_KEY`. Never put these in Vite variables. Generate a signing secret privately with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
3. Set `NODE_ENV=production`, the assigned `PORT` or 5000, and the exact public `APP_ORIGIN` such as `https://app.example.com` without a path or trailing slash. Production uses system DNS unless `DNS_SERVERS` is supplied.
4. Configure a trusted HTTPS reverse proxy. Use `TRUST_PROXY=loopback` for a proxy on the same machine, or specify the actual proxy IP. Limit direct access to Express to that proxy. Have it overwrite forwarded headers, including `X-Forwarded-Proto` and `X-Forwarded-For`. Forward the frontend and API together. Allow room for multipart overhead above the 10 MiB photo limit.
5. Use the following commands from the project root in a clean deployment checkout. The production command sets production mode and runs Node directly.

```sh
cd client
npm ci --include=dev
npm run build
cd ../server
npm ci --omit=dev
npm run start:prod
```

6. If a new practice database needs the example profiles, run `npm run seed:lawyers` once in the server folder with that database selected. The profiles are fictional. Booking a practice appointment does not contact a lawyer.
7. Verify `/api/health` returns 200 on the public domain, refresh `/ai`, check the microphone on a real device, then repeat login, booking and logout. The public domain, TLS certificate and hosting secrets have not been provisioned in this review.

## Remaining limits

- Use one Node process for now. Each process stores its own rate counters and up to eight conversation turns per chat in memory. Restarting clears that state. Use shared storage before scaling to multiple processes. User data, cases, appointments and session revocations are in MongoDB.
- A clean install emits a deprecation warning for `node-domexception@1.0.0` through the Google SDK's dependency chain. It did not fail installation or the audit. Track the upstream update instead of forcing an incompatible dependency.
- Photo processing removes embedded metadata. Visible names and numbers remain readable. Redact sensitive text before uploading. Live tests verify the sampled behavior and connectivity. AI answers still need human review.
- This review covered the application and a local HTTPS setup. Recheck the actual hosting environment before inviting users.

Security references used during the review include [Express production guidance](https://expressjs.com/en/advanced/best-practice-security.html), [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies.html), [OWASP session invalidation](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html) and [OWASP origin checks](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).
