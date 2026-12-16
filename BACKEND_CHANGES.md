# NyaySeva AI backend changes

**Update on 16 December 2026.** The React client has been rebuilt and connected. See [final testing and production setup](FINAL_TESTING_AND_SECURITY.md) for the latest fixes. The notes below describe the earlier backend milestone.

12 December 2026 · Express, MongoDB and CommonJS

All five items in the current backend plan are implemented. There are 19 application routes plus the health check. The only new route is `GET /api/cases/:id/activity`. Existing case, consultation, dashboard and AI routes now return or accept more information.

## What the UI can use

| Screen | What changed | Where to read it |
| --- | --- | --- |
| Signup and account | The React form sends a required mobile number. MongoDB stores it on the user. | `POST /api/auth/signup`, `POST /api/auth/login` and `GET /api/auth/me` → `user.phone` |
| My cases | Each row includes the current stage, next action and lawyer for the next booking. | `GET /api/cases` → `cases[]` |
| Case details | The progress steps, preparation checklist, next booking and activity come from the case owner's data. | `GET /api/cases/:id` → `case` |
| Activity | Newest events appear first. The response includes a count. | `GET /api/cases/:id/activity` → `activity[]` |
| Dashboard | New `needsAttention` count and a `nextStep` card with the case ID, title, category, stage and suggested action. | `GET /api/dashboard` → `dashboard` |
| AI assistant | Users can choose a case and reply language. One photo up to 10 MiB is supported. | `POST /api/ai/chat` |

The React client connects to the account APIs. The separate UI prototype uses sample data for all screens. Notifications remain deferred.

## 1. Case progress and preparation

Use the existing `PATCH /api/cases/:id` route. Send only the fields you want to edit. The user can update their own progress. The labels describe the user's tracking record and do not confirm action by a lawyer or a court.

| Stored status | Label in the UI | When to use it |
| --- | --- | --- |
| `open` | Submitted | Default for a new case |
| `draft_ready` | Draft ready | Only for the `fir` category |
| `in_progress` | In review | Work is in progress |
| `needs_review` | Needs your review | The case needs the user's attention |
| `completed` | Completed | Work is finished |
| `closed` | Closed | The case is closed |

For compatibility the API also accepts `submitted`, `in_review` and `needs_your_review` on updates. Existing records keep their original status codes. No migration is required.

**Which field should React show?** Display `case.progress.label` and use `case.progress.steps` for the progress tracker. Each step has a key, label and current flag. Use `case.status` to edit the underlying saved status. A future scheduled consultation can make the display stage `consultation_booked`. The server computes it and rejects attempts to save it manually. Review, completed and closed stages take priority over the booking badge.

The three checklist values are booleans. `details` means the case information has been checked, `papers` means the relevant papers or messages have been collected, and `questions` means questions are ready. A partial update preserves the other boxes.

## 2. Activity and lawyer linking

- MongoDB records changes to case fields, status transitions and checklist updates with their timestamps. Repeating an unchanged update adds no event. If two edits conflict, reload the case after a `409` before retrying.
- The activity response combines those edits with the case creation date and the owner's booking and cancellation records. Existing case edits from before this feature cannot be reconstructed. Older cancellations use the booking's update time when no cancellation date was recorded.
- `case.lawyer` contains the name, specialty, city and ID from the earliest upcoming scheduled consultation. `case.nextConsultation` contains its ID, start time and duration. The lawyer link lasts only while the appointment is upcoming.
- Cancelling the earliest appointment reveals the next one. Without a future booking both fields become `null`, and the saved stage is shown again. Existing case deletion behavior is unchanged. Deleting a case leaves its bookings intact, so cancel any unwanted appointment separately.

## 3. Dashboard

Completed and closed cases count as resolved. All other stored stages count as active. The `needsAttention` count includes only cases marked `needs_review`. These are a subset of active cases, so do not add that number to the total again.

The next action prioritizes the latest case needing review, then the active case linked to the next appointment, then the most recently edited active case. When none applies, `nextStep` is `null`. The three recent case previews use the display stage in their `status` field.

## 4. AI chat and photo uploads

| Optional input | Accepted values | Behavior |
| --- | --- | --- |
| `caseId` | A case ID from the signed-in account | Adds that case to a new chat. The server verifies ownership on every turn. |
| `language` | `English`, `Hindi`, `en`, `hi` | Overrides the chat preference, then the case language. Without a preference, the model follows the question's language. |
| `category` | `court`, `consumer`, `fir` | Gives general help a topic. A selected case supplies its own category. |
| `photo` | One JPEG, PNG or WebP file | Send as multipart form data. The server checks the declared type, initial file signature and size up to 10,485,760 bytes. |

Text uses Groq. A request containing a photo uses Gemini. Selecting a case sends its title, description, category, city, status and language to the provider along with the question and recent chat context. Up to eight exchanges remain in server memory for the current login. Answers can cross providers when you alternate between text and photos. Use fictional or redacted examples and explain this data sharing before connecting real users.

A chat stays linked to one case. To change cases, start a new chat. Reusing an existing chat ID with a different case returns `409`. Deleting a case clears its linked chats. Photos are not kept in chat history. Model replies and topic filtering can be wrong.

## 5. Try it in Postman

Use your running server at `http://localhost:5000`. For a fresh setup, see [server/.env.example](server/.env.example). Put your values in the untracked `server/.env` file. Keep any existing values. Run `npm start` from the server folder if needed.

Keep the cookie jar enabled. Use **Body → raw → JSON** for POST and PATCH requests unless sending a photo.

### Sign up with a mobile number

**POST** `/api/auth/signup`

```json
{
  "name": "Sample User",
  "email": "sample@example.invalid",
  "phone": "98765 43210",
  "password": "DemoOnly-8192"
}
```

1. Use a fresh test email. Send `phone` as a JSON string. The signup form and API accept 10 digits starting with 6–9, with an optional `+91` prefix. Spaces and hyphens are removed.
2. Expect HTTP 201 and `user.phone` equal to `"+919876543210"`. Missing or invalid numbers return HTTP 400. The email remains the unique account identifier. There is no SMS or OTP verification.
3. Send just `email` and `password` to **POST** `/api/auth/login`. With the returned cookie, call **GET** `/api/auth/me`. Both responses include the stored phone. Older accounts without one return `phone: null`. Phone numbers stay out of JWTs.

### Try the React form

Run `npm start` in `server` and `npm run dev` in `client` in separate terminals. For a fresh checkout, run `npm ci` in each folder first. Open the local URL printed by Vite. It forwards `/api` to Express on port 5000.

Create an account, log in with its email and password, then refresh the account screen. It reloads your details from `/api/auth/me`. The React app keeps the number out of browser storage. The separate standalone HTML prototype only validates sample input and never creates a database record.

### Create a case

**POST** `/api/cases`

```json
{
  "title": "Refund for a sample order",
  "description": "The sample seller has not refunded a cancelled order of 1200 rupees.",
  "category": "consumer",
  "city": "Delhi",
  "language": "English"
}
```

Copy `case._id` from the response into a Postman variable named `caseId`. Use the same account for the rest of the test.

### Request review and tick one box

**PATCH** `/api/cases/{{caseId}}`

```json
{
  "status": "needs_review",
  "checklist": {
    "details": true
  }
}
```

Check that `case.progress.label` says **Needs your review**. Send `GET /api/dashboard` to see the updated count. Send `GET /api/cases/{{caseId}}/activity` to see the creation, status and checklist events. Repeating the same PATCH should keep the event count unchanged.

### Confirm the lawyer follows the booking

1. Send `PATCH /api/cases/{{caseId}}` with `{"status":"in_progress"}`.
2. Get a profile from `GET /api/lawyers`. Save its `_id` as `lawyerId` and set `date` to a future date in `YYYY-MM-DD` format.
3. Send `GET /api/consultations/available-slots?lawyerId={{lawyerId}}&date={{date}}`. Set `time` to an available time in 24-hour IST format.
4. Send **POST** `/api/consultations` with this body.

```json
{
  "caseId": "{{caseId}}",
  "lawyerId": "{{lawyerId}}",
  "date": "{{date}}",
  "time": "{{time}}"
}
```

5. Check `GET /api/cases/{{caseId}}` for **Consultation booked** and the lawyer's name.
6. Use the new test booking's `consultation._id` as `bookingId`. Send `PATCH /api/consultations/{{bookingId}}/cancel` with no body. Check the case and activity again.

### Ask for a reply in Hindi

**POST** `/api/ai/chat` without the `X-Chat-Id` header for the first question.

```json
{
  "caseId": "{{caseId}}",
  "language": "hi",
  "message": "What refund amount did I mention in this consumer case?"
}
```

For follow-ups set **Headers → X-Chat-Id** to the returned `chatId` value without quotes. Send only the new message. For a photo use **Body → form-data** with `photo` set to File. Use Text for `message`, `language` and `caseId`. Each live AI request can use provider quota.

## Code map

| File | Responsibility |
| --- | --- |
| [AuthForm.jsx](client/src/components/AuthForm.jsx) and [auth.js](client/src/services/auth.js) | Collect the phone at signup, check it, and send it to Express with the other signup fields |
| [User.js](server/src/models/User.js) and [authController.js](server/src/controllers/authController.js) | Validate and store the number as a string with the country code |
| [authMiddleware.js](server/src/middleware/authMiddleware.js) and [authRoutes.js](server/src/routes/authRoutes.js) | Load the account owner's phone and return it on the profile route |
| [case.js](server/src/models/case.js) | Stored status, checklist, edit events and concurrent update checks |
| [caseProgress.js](server/src/services/caseProgress.js) | Display stages, next actions and event ordering |
| [caseView.js](server/src/services/caseView.js) | Look up bookings for the owner's cases and attach the correct lawyer |
| [caseController.js](server/src/controllers/caseController.js) and [caseRoutes.js](server/src/routes/caseRoutes.js) | Validate partial edits and expose the activity route |
| [Consultation.js](server/src/models/Consultation.js) and [consultationController.js](server/src/controllers/consultationController.js) | Keep cancellation times and limit case lookups to the booking owner |
| [dashboardController.js](server/src/controllers/dashboardController.js) | Counts, priority case and next step |
| [aiController.js](server/src/controllers/aiController.js), [aiService.js](server/src/services/aiService.js) and [chatMemory.js](server/src/services/chatMemory.js) | Check case access, select language, pass case details and clear related chats |
| [aiRoutes.js](server/src/routes/aiRoutes.js) | Multipart fields, file signatures and photo size |
| [index.js](server/index.js) | Return JSON for malformed input, prevent API caching and allow isolated HTTP tests |
| [package.json](server/package.json) | Two repeatable test commands. No additional packages were needed. |

## Verification

Run these commands from `server`.

```powershell
npm test
npm run test:integration
```

| Checks on 12 December 2026 | Result |
| --- | --- |
| [Local progress and timeline tests](server/test/progress.test.js) | 8 passed |
| [HTTP workflows](server/test/workflow.integration.cjs) | 8 scenarios passed with MongoDB and simulated AI providers, including invalid phones and legacy accounts |
| Existing backend regression suite | 169 checks passed |
| React account flow | Lint and production build passed. The browser test used a temporary in-memory account. The HTTP workflow checked persistence separately in MongoDB. |
| Earlier live AI and session checks | 46 checks passed before this signup change, including English and Hindi replies from fictional text and photo inputs |

The first command runs offline. The second uses the MongoDB connection in `.env` with a separate randomly named test database. It verifies that the database is empty before testing and drops only that database after the run. The regression and live API checks were separate runs. Temporary test databases were removed.

React now connects signup, login, profile and logout to Express. Connecting the dashboard, case, consultation and AI screens, including the per-tab chat ID, remains for the next phase. Advanced search, pagination, account recovery, email verification and notifications are outside this release.
