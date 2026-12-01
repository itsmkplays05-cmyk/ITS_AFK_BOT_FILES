# Its Bot Panel v4.6
Made by Mayank Keer.

## Start
`bash install.sh` (Linux / VPS / Termux), the Dockerfile (Docker / Railway), or `npm install && npm start`. Panel: `http://localhost:3000` (`PORT` variable). Logo: `logo.png`.

## Settings
- `panel.json`: server for ALL bots, shifts, group time, radar range, optional password.
- `bot1.json` ... `bot3.json` (only these 3 bots are used): ITS_GG_1, ITS_GG_2, ITS_GG_3.

## What the bots do
- After joining a bot stands still for `joinWaitSeconds` (5-10 s), then roams inside the 100 block radius (sprint, jumps, runs from mobs). If the server keeps correcting its position, it stops, turns sprint off and continues calmly.
- Shifts: one bot per hour, the next joins before the old one leaves. Once every 24 h (`groupTimes`, default 00:00) all three play together for 1 hour, then the shifts start again.
- Console: text = chat, `/cmd` = Minecraft command, `!help` = panel commands, `@...` or the sparkle button = tell the built-in AI what to do (Hindi / English): join all for 1 hour, go to coordinates, why not joining, normal. No API key is used anywhere.
