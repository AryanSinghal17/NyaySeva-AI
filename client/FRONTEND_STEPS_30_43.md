# NyaySeva AI frontend · Steps 30–43

These 14 steps build on the existing case and consultation pages. All paths below start in `client/`.

| Part | Steps | Count |
| --- | --- | ---: |
| AI chat, photos and voice | 30–36 | 7 |
| Profile and logout | 37–39 | 3 |
| CSS, responsive design and testing | 40–43 | 4 |

## Try the preview

Start Vite with `npm run dev` and open the address it prints. Demo mode starts with a sample account. Use fictional questions, photos and login details. You can open the profile by clicking the name at the bottom of the sidebar. On phones, open the menu first.

### Chat, photos and voice

| Step | What to read | What to try |
| --- | --- | --- |
| 30 | [AiAssistant.jsx](src/pages/AiAssistant.jsx) renders example prompts and a controlled textarea. React stores the draft in `question`. | Select Consumer issue. Edit the text before sending. |
| 31 | [assistant.js](src/services/assistant.js) prepares a sample reply or a request for the server. | Send “The seller refused a ₹5,000 refund. What should I prepare?” Then ask an unrelated question. |
| 32 | [AiAssistant.jsx](src/pages/AiAssistant.jsx) uses `pending` to block a second send. A ref points to the scrollable thread. | Press Enter to send and Shift+Enter to add a line. Follow the latest reply while the input stays visible. |
| 33 | [PhotoPreview.jsx](src/components/PhotoPreview.jsx) makes a temporary image URL and releases it when the preview goes away. | Add, replace or remove one JPEG, PNG or WebP up to 10 MiB. You can also drop or paste a photo. |
| 34 | [useVoice.js](src/components/useVoice.js) appends the recognised words to the draft. | Press the microphone, speak and review the text before sending. You can keep typing if access is denied. |
| 35 | The chat page copies reply text through the browser clipboard. | Click Copy under a reply and check that the label changes to Copied. |
| 36 | [session.js](src/services/session.js) keeps the current conversation in this tab. New Chat clears it. There's no conversation list. | Refresh and ask “How much money did I mention earlier?” Then select New Chat and repeat the question. The old amount should be gone. |

The demo provides scripted examples. It keeps up to eight text exchanges in session storage, including the questions you type. Photos stay in memory and disappear after refresh or leaving the AI page. Choosing a different sample case starts a fresh conversation. Browser speech features depend on the browser, device and permissions. Some browsers process speech online.

### Account and logout

| Step | What to read | What to try |
| --- | --- | --- |
| 37 | [Account.jsx](src/context/Account.jsx) shares the current user with the sidebar, dashboard and profile. [App.jsx](src/App.jsx) sends signed-out visitors to login. | Log out and try opening `/cases` directly. |
| 38 | [Profile.jsx](src/pages/Profile.jsx) reads the signed-in name, email and mobile number from context. | Use Sign Up with a fictional Indian mobile number, then check My profile. |
| 39 | The sidebar and profile call the same logout function. It clears the chat and closes the current workspace. | Log out, choose Explore sample account and open AI Assistant. The previous chat should be empty. |

Demo signup and login only simulate an account in the tab. Passwords are never saved or verified in demo mode. Demo login uses the email prefix as the display name. Use demo signup to try a custom full name and phone number. The profile is read-only.

### CSS and responsive design

| Step | What to read | What to try |
| --- | --- | --- |
| 40 | [base.css](src/styles/base.css) defines shared fonts, colors, buttons, inputs, sidebar and header. | Follow the `--teal` variable to the primary button. |
| 41 | [workspace.css](src/styles/workspace.css) styles dashboard cards, cases, booking forms and account screens. [chat.css](src/styles/chat.css) separates the toolbar, scrolling conversation and message box. | Open a case, tick a task and check its activity list. |
| 42 | [responsive.css](src/styles/responsive.css) changes columns and navigation at smaller widths. [Navbar.jsx](src/components/Navbar.jsx) opens a mobile navigation dialog. | Try a 375 px wide window, open the menu, visit Profile and return to the assistant. |
| 43 | [Assistant tests](tests/assistant.test.js) and [consultation tests](tests/consultations.test.js) run with Node. | Run the commands below in the client folder. |

```sh
npm run lint
node --test tests/assistant.test.js tests/consultations.test.js
npm run build
```

## Optional connected accounts and AI

1. Start the existing Express server on port 5000 with its database and provider configuration.
2. Set `VITE_LIVE_ASSISTANT=true` in `client/.env.local`. Keep all secrets on the server.
3. Restart Vite and log in. Vite forwards `/api` requests to the server. Set the flag to `false` and restart to return to the preview.

Connected mode uses the existing signup, login, profile and logout endpoints. It sends text questions to the backend for Groq and photos with their accompanying text for Gemini. Conversation context may also be shared. Use fictional data when testing. Voice dictation fills in the text locally in the app before you send it.

The app stores the current chat ID in session storage and sends it in the `X-Chat-Id` header. The server restores up to eight exchanges on refresh. New Chat requests deletion. Logout clears the login's conversations. Closing a tab removes access through that tab during normal use. Server memory expires separately.

Connected mode now loads the dashboard, cases, activity, lawyer profiles and consultations from the backend. You can optionally select a saved case in the assistant. See [Steps 50–58](API_INTEGRATION.md) for the full route list, code walkthrough and test instructions.

The early preview tests used simulated responses. The later integration check exercised Express and MongoDB with fictional accounts. The microphone now supports [on-device dictation](API_INTEGRATION.md#dictate-a-question), tested in Chromium with a synthetic voice.
