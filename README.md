# Its Bot Panel v4.3
Made by Mayank Keer. Minecraft AFK bot panel (mineflayer) with a sidebar UI. Same files work on Railway, Docker, Render, a VPS, or your PC.

## Deploy anywhere (no commands to run)
1. Upload these files to a GitHub repo and deploy it (Railway: New Project > Deploy from GitHub). The `Dockerfile` / `package.json` already contain the build and start commands.
2. Set variables (Railway > Variables) instead of editing files:
   `BOT1_HOST=play.example.com`  `BOT1_USERNAME=MyBot`  (optional: `BOT1_PORT`, `BOT1_VERSION`, `BOT1_AUTH`, `BOT1_PASSWORD`, `BOT1_WEBHOOK`, `PANEL_PASSWORD`)
   Bots 2 and 3 use `BOT2_...`, `BOT3_...`. `MC_HOST`, `MC_PORT`, `MC_VERSION`, `DISCORD_WEBHOOK` apply to every bot.
3. Open the generated URL. The port is taken from `PORT` automatically. Health check: `/health`.

Without Docker: `npm install && npm start`. If a dependency is ever missing, the panel installs it by itself at start.

## Problems tab (self-diagnosis)
Each bot has a **Problems** tab next to Console. When something fails (wrong host, server refused, not whitelisted, premium server, version problem, throttled, kicked, wrong AuthMe password ...) it explains the cause in plain English, says how to fix it, and marks **Auto-fixed** when the panel fixed it itself (bad username cleaned, wrong version dropped, slower rejoin when throttled, register format retried, forced memory cleanup, dependencies installed). A startup check also tests DNS and the server port. Problems are also written to `logs/<bot>-problems.log` and sent to Discord (turn off with `events.problem: false`). Panel-wide problems show on the Overview page.

## Login / register
`authMe` is ON by default and only reacts when the server asks. A stable password is generated automatically (same after every redeploy); set `authMe.password` or `BOT1_PASSWORD` to choose your own, and `passwordSalt` in `panel.json` to make the generated ones private. Handles `/register pw pw`, `/register pw`, email prompts, `/login`, wrong-password detection.

## Join fix (v4.2)
- **Automatic version**: before joining, the panel asks the server which Minecraft version it runs and joins with exactly that one. Every release from 1.8 up to the newest the installed mineflayer supports (1.21.11, 26.1, 26.1.x ...). If a join fails because of the version, the next closest versions are tried by itself; kick messages like "Outdated client! Please use 1.21.4" are read and followed.
- **Always a recent library**: `package.json` needs mineflayer ^4.39. If an older one is installed the panel upgrades it at start.
- Offline (cracked) is the default; `"auth": "microsoft"` joins with a real account (sign-in link + code in Console / Problems tab). Set `microsoft.switchFromOffline: true` to switch automatically when a server turns out to be premium.
- Minecraft 26.2 (protocol 776) is not in the published mineflayer yet: it only works if the server has ViaVersion. The panel tells you when the server is newer than the library.
- Rejoin / reconnect logic is unchanged.

## Panel
- **Console**: refreshes every second, coloured by type (ok / warn / error / chat / commands), keeps history in `logs/<bot>-console.log`, has a command box (chat or /command) and a Clear button. The panel polls the server, so it keeps working behind proxies; a red notice appears only if the panel itself cannot be reached and it reconnects by itself.
- **Radar**: live circle around the bot (range `radarRange` in panel.json) with players (blue, with name), hostile mobs such as zombies (red), animals (yellow) and a list with distance and direction.
- **Controls**: movement keys, jump / sprint / sneak, attack, use, look at player, respawn, roaming on/off. Click the radar and use W A S D + Space too.
- **Bot details**: account, server, version, health, food, position, ping, movement, rejoins.

## Config (short)
`bot1.json` ... `bot3.json`: host, port, username, auth, version, password, joinCommands, roam, radius, centerX/Z, afk, jumpEverySeconds, autoEat, fight, message, rejoin, webhook. `panel.json`: title, password, radarRange.

## Random roaming
ON by default, radius 100 blocks around the spawn point (`roam` section). Pauses while you drive the bot manually.

## Config files (every option is explained with comments inside)
`bot1.json`, `bot2.json`, `bot3.json` (copy to `bot4.json` ... up to 10) and `panel.json`. Comments with `//` are allowed. Files reload every 5 s; restart a bot to apply connection changes.
Sections: basic, connection, join commands + authMe, roam, afk, chat, autoMessage, reconnect, discord.

RAM note: all bots share one Node process, so each running bot shows an equal share. The RAM bar size is detected from the container limit (`ramLimitMB: 0`). Storage shows the app folder size.
Railway note: files are reset on every redeploy, so keep settings in the repo or in variables.

## VPS one-command installer (optional, unchanged)
`install.sh` and the `itspanel` command still work.
