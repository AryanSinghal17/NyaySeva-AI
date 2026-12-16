# NyaySeva AI · Connecting React to Express

## Steps 50–58 · 16 December 2026

The React app calls all 19 application routes. The separate `GET /api/health` endpoint returns 200 when MongoDB is connected and 503 when unavailable. See [final testing and production setup](../FINAL_TESTING_AND_SECURITY.md) for the latest backend changes.

## Try one request first

In development, set `VITE_LIVE_ASSISTANT=true` in `client/.env.local` for the entire connected app. With `false`, development uses sample data. Restart Vite after changing the flag. Keep the database URL and API keys in the server environment. The production command `npm run build` creates the connected app in `dist`. Use `npm run build:demo` for a separate sample build in `dist-demo`.

1. If you need to restart the project, run `npm start` inside `server` and `npm run dev -- --port 3030` inside `client` in two terminals.
2. Open [NyaySeva](http://localhost:3030/), sign up with a phone number and log in. Use fictional data for testing.
3. Open **DevTools → Network → Fetch/XHR** before clicking **New case**. Save a fictional case and click its title.
4. In **Preparation Checklist**, tick **Review case details**. Select the **PATCH** request ending in the case ID. The Payload tab should show this JSON.

```json
{ "checklist": { "details": true } }
```

5. In the Response tab, inspect `case.checklist`, `case.progress` and `case.activity`. Reload the page. The checkbox should stay checked because the next GET reads the saved case from MongoDB.

### Follow that checkbox through the code

[PreparationChecklist.jsx](src/components/PreparationChecklist.jsx) calls the function it received from [CaseDetails.jsx](src/pages/CaseDetails.jsx). The page sends the changed checkbox to `updateCase` in [cases.js](src/services/cases.js). The shared [request helper](src/services/session.js) adds `/api`, includes the login cookie and sends JSON. Express checks the logged-in user's ownership and saves the change. The page calls `details.replace(saved)` with the response so React redraws the checkbox, progress and activity together.

## What each step adds

| Step | User action | React code and API |
| --- | --- | --- |
| 50 | Open a case from Overview or My Cases | [CaseDetails](src/pages/CaseDetails.jsx) reads the ID from the URL. `GET /api/cases/:id` loads the case, checklist, progress, activity and next appointment. |
| 51 | Edit a case, change status or tick a checklist item | [cases.js](src/services/cases.js) sends only the changed fields to `PATCH /api/cases/:id`. The saved status and the displayed progress can differ when a consultation is booked. |
| 52 | Confirm **Delete Case** | `DELETE /api/cases/:id` removes the case. The page returns to My Cases after success. Upcoming appointments stay booked until separately cancelled. |
| 53 | Click **Refresh activity** | [ActivityTimeline](src/components/ActivityTimeline.jsx) displays events from `GET /api/cases/:id/activity`. Event dates come from the server. |
| 54 | Open Consultations | [Consultations](src/pages/Consultations.jsx) loads `GET /api/lawyers` and the user's cases. The specialty filter runs in React. |
| 55 | Choose a lawyer and a date | [BookingForm](src/components/BookingForm.jsx) calls `GET /api/consultations/available-slots?lawyerId=…&date=YYYY-MM-DD`. Times are in IST. Changing the date clears the selected time. |
| 56 | Confirm a booking and view appointments | [consultations.js](src/services/consultations.js) sends `caseId`, `lawyerId`, `date` and `time` to `POST /api/consultations`. The page reloads `GET /api/consultations` for saved appointments and names. If a slot was just taken, HTTP 409 triggers a fresh availability check. |
| 57 | Cancel a future appointment | `PATCH /api/consultations/:id/cancel` uses the booking ID. [UpcomingConsultations](src/components/UpcomingConsultations.jsx) keeps cancellation available even if the linked case was deleted. |
| 58 | Check the account, dashboard and assistant together | [Profile](src/pages/Profile.jsx) uses dashboard counts. [AI Assistant](src/pages/AiAssistant.jsx) offers the signed-in user's cases. Changing the selected case starts a fresh chat. |

### Practice lawyer directory and bookings

Run `npm run seed:lawyers` in `server` to populate a new database. Running it again preserves existing IDs and bookings. The court, consumer and police filters each show the relevant specialist plus the generalist. All four are fictional profiles. The contact message simulates a callback and no real calls are placed.

MongoDB saves the signed-in user, their case, the lawyer and the appointment start in `scheduledAt`. The separate `createdAt` field records when the booking was made. The UI displays times in IST, so **2:00 PM** is sent as `14:00` and stored as `08:30 UTC` on that date.

Two unique indexes apply to scheduled consultations. One reserves the lawyer's time across all users, and the other reserves the user's time across all cases. A second person can book a different lawyer at 2 PM. A cancellation frees both calendars. Run `npm run test:integration` in `server` to exercise the two-account test in a temporary database.

## How the remaining routes fit together

| Feature | Requests | What to check |
| --- | --- | --- |
| Account | `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` | [Account](src/context/Account.jsx) restores the current user on reload. Profile shows the saved phone number. |
| Overview and profile | `GET /api/dashboard` | [Dashboard](src/pages/Dashboard.jsx) shows the current user's counts, recent cases, suggested action and next appointment. |
| Case list and creation | `GET /api/cases`, `POST /api/cases` | [Cases](src/pages/Cases.jsx) lists the signed-in user's cases. Search and category filtering run on that list. |
| AI assistant | `POST /api/ai/chat`, `GET /api/ai/chat`, `DELETE /api/ai/chat` | [assistant.js](src/services/assistant.js) sends text as JSON and photos as FormData. The case ID is optional. Follow-ups use the current tab's `X-Chat-Id` header. |

[useApi.js](src/services/useApi.js) handles loading, errors and cancellation for shared reads. It ignores late replies when you change pages or dates. `reload()` fetches again and `replace(data)` uses a response you already received. HTTP 401 returns you to Login.

### Check chat memory

Choose a fictional case, send a question and refresh the tab. The current chat and case selection should return. If restoration fails, refresh or select **New Chat** before sending. New Chat clears the tab's chat ID and requests deletion on the server. Logging out clears the login's chats. The tab stores the chat ID in session storage. Server memory expires separately.

In live mode, Groq receives text and Gemini receives photos and captions. Both may receive the conversation and selected case details.

### Dictate a question

1. Open [AI Assistant](http://localhost:3030/ai), press the microphone and allow access. Wait for **Listening** before you speak in English.
2. Pause for about two seconds or click the square to finish. Each recording lasts at most 28 seconds. **Cancel** discards the recording. Eight seconds of silence produces a microphone check message.
3. Review and edit the transcript before pressing **Send**. Only the text gets added to your draft. A question is never sent automatically.

The [microphone service](src/services/dictation.js) captures mono 16 kHz audio. A [local worker](public/voice/transcribe.js) uses [Whisper Tiny English](https://huggingface.co/onnx-community/whisper-tiny.en) for transcription. Audio stays in memory on this device in that mode. Older browsers without the required audio features can use their own speech recognition, which may process audio online.

On a fresh checkout, `npm run dev` and `npm run build` run [voice setup](scripts/prepare-voice.mjs). It downloads about 66 MB of model and runtime files once and checks their SHA-256 hashes. The browser requests them from the app when you use the microphone. Keep the `dist/voice` directory when deploying and serve the site over HTTPS or localhost. You can run `npm run voice:setup` to restore missing assets.

## Verification

Run these from the client folder. The service tests simulate HTTP responses and require no credentials.

```sh
npm run lint
npm test
npm run build
```

- [API tests](tests/api.test.js) check the requests, responses, selected case, missing case links, expired sessions and booking conflicts.
- The integration check used the built React app in a simulated browser, Express, two fictional users and an isolated MongoDB database. All 19 application routes succeeded. The test database was removed afterward.
- A Chromium test passed a synthetic Indian English question through the microphone input and the real local transcriber. The text appeared in the draft without sending. [Voice tests](tests/voice.test.js) cover silence, pauses, manual stop, the recording limit and error messages. A physical microphone remains untested.
- A separate local HTTPS run reached both live providers. Groq recalled a refund amount after refresh and Gemini read a fictional receipt. These external calls are separate from `npm test`.
