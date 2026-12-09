# Your PC as the app's AI backend

The app's Claude features (grading explanations, the tutor, news and govt-source mapping, revision-round
questions, answer reviews, ethics breakdowns) run on this server. It runs on your Windows PC with your own
Claude sign-in from `ant auth login`. No API key is stored anywhere: the Anthropic SDK reads the sign-in
itself. The phone reaches the PC from anywhere through a fixed https address from Tailscale Funnel.

## One-time setup

1. Install Node.js 20+ (`winget install OpenJS.NodeJS.LTS`), Git, the Anthropic CLI (`ant`) and Tailscale
   (`winget install Tailscale.Tailscale`), and sign in to Tailscale.
2. Sign in to Claude: `ant auth login`.
3. Clone this repo and run, from its folder:

   ```powershell
   powershell -ExecutionPolicy Bypass -File server\pc\setup.ps1
   ```

4. Scan the QR code it shows with the phone camera. The app opens, asks "Use this PC for Claude?", and
   tests the connection.

Run the same command again to update after `git pull`; it keeps your app key.

## What runs where

| Address | Goes to |
|---|---|
| `https://<pc>.<tailnet>.ts.net/` | this server, `127.0.0.1:8787` (app key required on every AI call) |
| `https://<pc>.<tailnet>.ts.net/studio` | TeachMeBetter Studio's phone server, `127.0.0.1:4547` |

- Starts hidden whenever you sign in to Windows (`Startup\targetupsc-server.vbs` runs `pc\run.ps1`), and
  restarts if it stops. Log: `server\data\server.log`.
- Settings live in `server\.env` (app key, port, backups folder). Encrypted phone backups go to
  `OneDrive\targetupsc-backups` when OneDrive is set up, so there is a copy off the PC too.
- Keep the PC awake and signed in. When it is off, the app uses its offline checks and retries later.
- If Claude calls start failing with "sign-in has expired", run `ant auth login` again on the PC. The
  server notices within 30 minutes; the app shows that message until then.
