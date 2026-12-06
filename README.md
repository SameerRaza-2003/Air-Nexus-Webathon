# Saathi

A small team of agents for university students (built for Air University): deadlines from Google Classroom on your calendar, alerts before things are due, grades from the student portal turned into a study plan, internships from your inbox matched against your CV, and **Hamkhayal**, for finding classmates who share your taste.

## Agents

| Agent | Reads | Does |
| --- | --- | --- |
| Deadlines | Google Classroom coursework, submissions, announcements | Adds every pending item to Google Calendar with reminders; pulls quiz and exam dates out of announcements |
| Alerts | Deadlines, attendance | Overdue / due-in-24h / this-week alerts, browser notifications, emailed digest |
| Portal | AU portal pages (browser extension, or paste / screenshot) | Extracts marks, credit hours and attendance per course |
| Planner | Marks, deadlines, your calendar | Ranks subjects by weakness × credit hours × how close the next assessment is; schedules study blocks in free time |
| Hamkhayal | Letterboxd RSS, Goodreads RSS, Spotify/Strava screenshots, your profile | Matches you with people at your university by shared music, films, books, sports and hobbies |
| Internships | Gmail | Finds internship mail, scores it against your CV, drafts the application; sends it with your CV when the listing only needs an email (Autopilot) |

The orchestrator runs them in order (button on Today, and daily via Vercel Cron at 07:00 PKT).

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the values
npx drizzle-kit push         # creates janus.db
npm run dev
```

### Google OAuth
1. Google Cloud Console → new project → enable **Google Classroom API**, **Google Calendar API**, **Gmail API**.
2. OAuth consent screen → External, Testing → add your university Google account as a test user.
3. Credentials → OAuth client ID (Web) → redirect URI `http://localhost:3000/api/auth/callback/google` (and your deployed URL).
4. Put the client ID and secret in `.env.local`.

### Portal extension
`chrome://extensions` → Developer mode → Load unpacked → `extension/`. Paste the Saathi URL and sync token from Settings into the popup, then press **Sync this page to Saathi** on your marks or attendance page.

## Deploy (Vercel + Turso)

```bash
turso db create saathi && turso db show saathi --url && turso db tokens create saathi
DATABASE_URL=libsql://... DATABASE_AUTH_TOKEN=... npx drizzle-kit push
vercel --prod   # set the same env vars, with APP_URL=https://<your-domain>
```

## Stack
Next.js 16 (app router, server actions), Drizzle + libSQL, Vercel AI SDK with OpenRouter (`qwen/qwen4-35b-a3b`, structured outputs only), Google REST APIs over `fetch`.
