# NyaySeva AI

NyaySeva AI is a MERN web app that helps people in India organize legal cases, understand notices and prepare for consultations. It covers court matters, consumer disputes and police complaints.

## Features

- **Case tracking** — Create and update cases, follow progress and work through a preparation checklist.
- **AI assistant** — Ask a question by text or voice, upload a photo of a notice and ask follow-up questions about a selected case.
- **Consultations** — Browse four fictional lawyer profiles and book or cancel 30-minute slots in Indian Standard Time. MongoDB prevents double bookings.
- **User accounts** — Sign up, log in and access a personal dashboard with recent cases and upcoming appointments.

## Tech stack

React, Vite, Node.js, Express, MongoDB, Mongoose, JWT, Groq for text and Gemini for images.

## Run the demo

With Node.js 22.22.1 and npm installed, run these commands in a terminal.

```sh
git clone https://github.com/AryanSinghal17/NyaySeva-AI.git
cd NyaySeva-AI/client
npm ci
npm run dev -- --port 3030
```

Open [localhost:3030](http://localhost:3030). The demo uses sample cases and scripted replies. It needs no database or API keys. The first run downloads about 66 MB of voice recognition files.

## Connect the backend

1. In `server`, run `npm ci` and copy [`.env.example`](server/.env.example) to `.env`.
2. Set `MONGO_URI` and a random `JWT_SECRET`. Add `GROQ_API_KEY` and `GEMINI_API_KEY` for live AI responses. Keep all secrets on the server.
3. Run `npm run seed:lawyers` once, then `npm start`. The API runs on [localhost:5000](http://localhost:5000/api/health).
4. Set `VITE_LIVE_ASSISTANT=true` in `client/.env.local`, restart the frontend and create an account.

## Tests

Run `npm test` in each folder. For the database workflow, run `npm run test:integration` in `server` with a test MongoDB connection.

> **Project scope** — Consultations are simulated. No lawyer is contacted. AI replies can be wrong, so verify important information with a qualified lawyer. Live AI requests may include your messages, photos and selected case details. Use fictional or redacted data.
