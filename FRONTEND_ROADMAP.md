# NyaySeva AI · Frontend roadmap

## Steps 49–58 · Connected frontend · 16 December 2026

All 19 application routes are connected in live mode. The [API integration guide](client/API_INTEGRATION.md) walks through one checklist update and maps each screen to its requests and source files.

| Steps | Completed work |
| --- | --- |
| 49 | List and create cases for the signed-in user. |
| 50–53 | Load, edit and delete a case. Save status and checklist updates and refresh activity. |
| 54–57 | Load lawyer profiles and available times. Book, list and cancel practice consultations. |
| 58 | Link the dashboard, profile and AI assistant to the signed-in user's data and test the complete workflow. |

## Step 48 · Dashboard API · 16 December 2026

At Step 48, the client covered four account routes, three chat routes and the dashboard. See [Steps 30–43](client/FRONTEND_STEPS_30_43.md) for the earlier frontend work.

1. In [dashboard.js](client/src/services/dashboard.js), `getDashboard(signal)` calls `request('/dashboard', { signal })`. The shared request helper adds the `/api` prefix and includes the login cookie.
2. In [Dashboard.jsx](client/src/pages/Dashboard.jsx), `useEffect` loads the signed-in user's overview. The cleanup function cancels the request if you leave the page.
3. `setDashboard(data)` stores the response in React state. The three cards read `activeCases`, `needsAttention` and `upcomingConsultations`. The server counts all records and returns up to three recent cases.
4. `toCaseRow` converts MongoDB's `_id` into the component's `id` and translates category and status codes into labels. The server also provides the next step and the next appointment.
5. Clicking **Refresh** increments `attempt`, which runs the effect again. An expired login returns you to Login. Other errors show **Try again**.

**Check your work** — With `VITE_LIVE_ASSISTANT=true` in `client/.env.local`, sign in and open Overview. Open DevTools → Network → Fetch/XHR, then click **Refresh**. Inspect the response to `GET /api/dashboard` and compare the counts under `dashboard` with the cards. An empty account should show zeros. Sample cases and bookings do not change these counts.

**Step 49** connected the case list to `GET /api/cases` and the new case form to `POST /api/cases`. Check the same account's overview after creating a case.

## Earlier roadmap (historical)

**Frontend reset on 12 December 2026.** At your request, the React client now contains only `src/App.jsx` and `src/main.jsx` and displays `start`. All previous frontend forms, API calls and CSS have been removed. The backend is intact. The roadmap below records the earlier progress and planned features for rebuilding. Its completed items describe the state before this reset.

**12 December 2026**  ·  React + Vite  ·  [Backend notes and Postman examples](BACKEND_CHANGES.md)

**Start here** — Keep the working account flow. After login, render a small Overview with the current user's active case count. Learn how the data gets there before adding the rest of the dashboard.

## Progress chart

| Feature | React client | API calls connected | What to do next |
| --- | --- | ---: | --- |
| Signup, login, account and logout | Connected | 4 / 4 | Preserve the account page and logout button when adding navigation. |
| Overview | Demo only | 0 / 1 | **Next lesson** — load the dashboard after login. |
| Cases and progress | Demo only | 0 / 6 | List the user's cases, create one, then open, edit and delete it. Add the timeline. |
| Consultations | Demo only | 0 / 5 | Show lawyer profiles and open slots. Let the user book, list and cancel. |
| Legal AI | Demo only | 0 / 3 | Send a message, restore the current conversation and clear it. Add photo and voice controls. |
| **Total** | **4 connected, 15 remaining** | **4 / 19** | **21% of application API calls are connected.** |

Each HTTP method and path counts once. The health check is excluded. This measures API coverage only. Screen design, navigation, voice support, tests and deployment take different amounts of work.

## How we are learning MERN

NyaySeva is a fresher portfolio project inspired by the earlier Door Seva workflow. The goal is to explain every feature in an interview. The backend was built first. Now work through the frontend one feature at a time, connect it to the existing APIs and test the full app before deployment.

- **You write the logic.** Each lesson should name the file, explain one React concept in simple English, show a short code example, then give one or two tests with expected results. Review your attempt before moving on when you are coding along.
- **AI helps with presentation.** Use the existing teal and navy theme, spacing, icons and responsive layout. Keep the forms simple. Use one clear error message where possible.
- Use ES modules in React. Keep the Express backend in CommonJS with `require`. Keep API keys and the MongoDB URI on the server. Use fictional details for testing.

## Where the work lives

| Location | Purpose |
| --- | --- |
| [client/src/App.jsx](client/src/App.jsx) | Real React app. Owns the current user, restores the profile after refresh and shows the account card. |
| [client/src/components/AuthForm.jsx](client/src/components/AuthForm.jsx) | Working signup and login forms. |
| [client/src/services/auth.js](client/src/services/auth.js) | Example of a service using `fetch` and `credentials: 'include'`. Its helper is specific to auth and returns `data.user`. |
| [client/vite.config.js](client/vite.config.js) | Proxies local `/api` requests to Express on port 5000. |
| [server/src/routes](server/src/routes) and [controllers](server/src/controllers) | Existing API paths and response shapes. MongoDB Atlas stores the user, case and consultation records. |
| `outputs/nyayseva-ui/src` in the original Codex workspace | React design reference. Reuse layout ideas from `main.jsx`, `ChatAssistant.jsx` and `PhotoSource.jsx`. Its sample cases, local bookings and simulated replies must stay separate from real accounts. |

Start two terminals at the project root. Run `cd server` then `npm start` in one, and `cd client` then `npm run dev` in the other. Open the URL printed by Vite. The standalone `NyaySeva-UI.html` is a demo and cannot save a real account.

## Build order and checkpoints

### 1. Account flow · connected

- [x] `POST /api/auth/signup` sends name, email, phone and password. The form checks password confirmation locally. New accounts require an Indian mobile number with 10 digits starting with 6–9. MongoDB stores a string with `+91`. No OTP is sent.
- [x] `POST /api/auth/login` uses email and password. Express sets the one-hour HttpOnly JWT cookie. The browser handles the cookie. Keep tokens out of React storage.
- [x] `GET /api/auth/me` restores the profile. Older accounts without a phone still work and display “Not provided”.
- [x] `POST /api/auth/logout` signs out and clears server chat memory for that login. Clear the client conversation too when adding AI.

### 2. Overview · next lesson

- [ ] Create `client/src/services/dashboard.js`. Write a function called `getDashboard` that calls `GET /api/dashboard` with credentials, checks the response and returns `data.dashboard`.
- [ ] Create `client/src/pages/Dashboard.jsx`. Use `useState` for data, loading and an error. Use `useEffect` to load the data when the signed-in page opens. Clean up the request on unmount.
- [ ] Render `activeCases` first. A new account should show **0**. A loading state must look different from zero. If the login expires, return to login and clear private state.
- [ ] Add `totalCases`, `resolvedCases`, `needsAttention`, `upcomingConsultations`, `recentCases`, `nextStep` and `nextConsultation`. Review cases already count as active. Show a helpful empty state when there is no next action.
- [ ] Add navigation for Overview, My cases, Consultations, AI and Account. Use one English interface with a light theme, compact spacing and mobile navigation.

**Test** — Log in with a fresh account. Confirm zero active cases. Create one case with Postman using the same account and reload Overview. Expect one active case. Sign out and check that no previous counts remain visible.

**Interview practice** — Explain how the browser cookie identifies the user, how Express scopes the query and why React rerenders when the request completes.

### 3. Cases and progress

- [ ] `GET /api/cases` → `data.cases`. Render a list with stable `_id` keys, stage and next action. Show a useful empty state.
- [ ] `POST /api/cases` sends `title`, `description`, `category`, `city` and `language`. The categories are `court`, `consumer` and `fir`. The server determines who owns the case.
- [ ] `GET /api/cases/:id` → `data.case`. Display `progress.label`, `progress.steps`, the linked lawyer and the next booking if present.
- [ ] `PATCH /api/cases/:id` sends changed fields only. Edit the stored `status`. The server computes `consultation_booked`. The checklist contains `details`, `papers` and `questions`. Reload conflicting edits after HTTP 409.
- [ ] `GET /api/cases/:id/activity` shows the newest events first. Use this and Overview for updates. Progress reflects the user's tracker, with no official court or lawyer confirmation.
- [ ] `DELETE /api/cases/:id` needs a clear confirmation. Explain that existing bookings remain until cancelled. Refresh affected views.

**Test** — Create a case, check one preparation item, refresh and confirm it stayed checked. Switch accounts and verify that the case is absent.

### 4. Consultations

- [ ] `GET /api/lawyers` lists the sample lawyer profiles. Keep their sample status clear. Do not add lawyer logins.
- [ ] `GET /api/consultations/available-slots?lawyerId=…&date=YYYY-MM-DD` returns times for the selected lawyer and date. Show times in India Standard Time.
- [ ] `POST /api/consultations` sends `caseId`, `lawyerId`, `date` and `time`. If a slot fills, refresh availability.
- [ ] `GET /api/consultations` shows the signed-in user's bookings.
- [ ] `PATCH /api/consultations/:id/cancel` cancels a booking. Refresh availability, Overview and the related case.

**Test** — Book a future slot, see it disappear from availability, then cancel and check that it becomes available again.

### 5. Legal AI, photos and voice

- [ ] `POST /api/ai/chat` sends `message` and optionally `caseId`, `language` or `category`. Show `reply` in a ChatGPT-style board. Text uses Groq and photos use Gemini. Keep questions law-related. Off-topic questions should receive the short request to ask about law. A rejected opening question may return a null chat ID.
- [ ] Keep the active `chatId` in `sessionStorage` for this tab. Put the actual ID in the **X-Chat-Id request header** on follow-ups, reads and resets. Never send it as a form field. Avoid saving message text, photos or passwords in local storage.
- [ ] `GET /api/ai/chat` restores `turns` after refresh. Keep only the active conversation visible. The server remembers up to eight exchanges for the login. No history sidebar.
- [ ] `DELETE /api/ai/chat` clears the conversation on New Chat. Clear the local ID and turns on reset, logout and expiry. Changing cases starts a new chat. Closing the tab should end local access. Server memory expires separately, so do not promise instant server deletion on close.
- [ ] Support optional microphone input, typed fallback and read-aloud. Let the user preview, replace or remove one JPEG, PNG or WebP up to 10 MiB. Send `photo` via `FormData` and let the browser set the multipart boundary. Explain when a selected case, message or image will be sent to an AI provider.

**Test** — Use a fictional legal question with an amount, ask a follow-up after refresh, then start a new chat and confirm it has no earlier amount. Also check an unrelated question, invalid image and denied microphone access.

### 6. Finish and deploy

- [ ] Verify loading, empty, error and retry states on every page. Check keyboard access, focus, labels and narrow screens. Avoid large unused gaps.
- [ ] Run `npm run lint` and `npm run build` in `client`. Run `npm test` and `npm run test:integration` in `server` with the test database setup in the backend notes.
- [ ] Test with two accounts, refresh, expired sessions and logout. Check the deployed API path, cookies and HTTPS before sharing the portfolio link.

**Keep out of this phase** — Notifications, advanced search and filters, pagination, account recovery, verification, separate lawyer or client modes, video demos, video consultations, a document library and saved chat history. Photo attachment stays inside AI.

**How to resume** — “Teach me the Dashboard API service first. Give me one short step, explain the code and let me write it.”
