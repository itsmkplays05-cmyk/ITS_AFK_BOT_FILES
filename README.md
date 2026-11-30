# Its Bot Panel v4.4
Made by Mayank Keer.

## Start
- Linux / VPS / Termux: `bash install.sh`  |  Docker / Railway: use the Dockerfile  |  or `npm install && npm start`
- Panel: `http://localhost:3000` (port via `PORT`). Optional password: `PANEL_PASSWORD` or `panel.json`.

## Setup
1. Open `bot1.json`, set `host` and `username`. Bots 2 and 3 have their own files (`bot2.json`, `bot3.json`).
2. Open the panel, pick a bot on the left (bottom on phones) and press Start.
3. Logo: put your file next to server.js as `logo.png` (or .svg / .jpg / .webp). It shows top-left.

## Panel
- Left: console (refreshes every second) with a command box. Right: radar (players blue, hostile mobs red, animals yellow) and controls. Bottom: live details.
- Everything the bot does is set in its json file: roaming (100 block radius, sprint, jumps), running away from mobs, anti-AFK, auto eat, fight, chat message, rejoin, Discord alerts.
- The bot joins with the right Minecraft version by itself (1.8 up to the newest the installed mineflayer supports). No RAM or disk limits are set by the panel.
