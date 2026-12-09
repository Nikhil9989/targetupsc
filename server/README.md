# targetupsc server

A small Node server that holds the Claude API key, so the key never ships inside the phone app. The app calls it for:

| Route | What it does |
| --- | --- |
| `POST /v1/explain/grade` | Grades an explain-in-your-own-words attempt: accuracy, completeness, links (0–5 each), quotes what landed and what's wrong, a student's follow-up question, gap cards |
| `POST /v1/tutor` | Teach Me Better: breaks a topic into steps, ends with a check question |
| `POST /v1/cards` | Makes recall cards from a topic or notes |
| `GET /health` | Is it up, which model |

Model: `claude-opus-5-5` (set `CLAUDE_MODEL` to change), structured outputs, server-side fallback when a request is declined.

## Run it

```bash
cd server
npm install
npm run build
ANTHROPIC_API_KEY=sk-ant-...  APP_KEY=$(openssl rand -hex 24)  PORT=8787  npm start
```

Every request from the app must carry `x-app-key: <APP_KEY>`. `DAILY_LIMIT` (default 300) caps AI calls per day.

Where to run it:

- **On the desktop next to TeachMeBetter Studio.** The phone reaches it over Wi-Fi at `http://<desktop-ip>:8787` (the app allows plain http on the local network).
- **On any small host** (Render, Fly.io, a VPS) for use away from home. Put it behind https.

`npm test` checks the auth and input validation without calling Claude.
