# Its Bot Panel v4.5
Made by Mayank Keer.

## Start
`bash install.sh` (Linux / VPS / Termux), the Dockerfile (Docker / Railway), or `npm install && npm start`. Panel: `http://localhost:3000` (`PORT` variable). Logo: `logo.png`.

## Settings
- `panel.json`: the server for ALL bots (`server`), the shifts (`rotation`), radar range, optional password.
- `bot1.json` ... `bot3.json`: what each bot does (username, auth, version, roaming radius, sprint, jump, mob avoidance, afk, auto eat, message, Discord events).

## Shifts
One bot stays `stayMinutes` (60). Then the next bot joins first; after `overlapSeconds` both are online, then the old one leaves, so the server never goes empty. If the next bot cannot join, the current one stays and the engine keeps trying. At every time in `groupTimes` (default 00:00 and 12:00, clock = `timezone`) ALL bots join for `groupMinutes`, then the shifts start again with bot 1. There is no rejoin timer: a bot that should be online reconnects by itself.
Start / Stop buttons enable / disable a bot (a disabled bot leaves and is skipped).

## Console
- Plain text = chat. `/command` = Minecraft command. `!command` = panel command: `!help` lists them (`!status !pos !hp !players !nearby !inv !version !shift !rotate !group !roam !sprint !goto !look !restart !start !stop !clear !ai`).
- Logs button (shield icon): every problem with cause and fix, and the AI doctor (explains in English). Set `ANTHROPIC_API_KEY` for AI answers; without it a built-in analysis is used.
- Auto-fixes: version detection and fallback, /register + /login, invalid usernames, throttling, AFK kicks, offline / starting server (waits and joins when it is up).
