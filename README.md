# Its Bot Panel
Made by Mayank Keer. Minecraft AFK bot panel (mineflayer). 3 bots are pre-created: `bot1.json`, `bot2.json`, `bot3.json`.

## Setup = edit the config files (no setup inside the panel)
Each bot has its own file. Fill in at least `host` and `username`, then restart the panel (or press Start in the panel).

| field | meaning |
|---|---|
| `enabled` / `autostart` | use this bot / start it when the panel launches |
| `host`, `port`, `username`, `version` | server address and bot name (`version` blank = auto) |
| `joinCommands` | chat commands sent after join, e.g. `["/login pass"]` |
| `afk` | movement: every `minSeconds`..`maxSeconds` the bot does a tiny forward/back step or a hop (CrustyAFK style) |
| `autoMessage` | repeat a chat message every N seconds |
| `reconnect` | auto rejoin after disconnect |
| `discord.webhook` | this bot's own Discord webhook; `discord.events` turns individual alerts on/off |

Need more bots? Copy `bot3.json` to `bot4.json` (up to 10 are loaded).

## Install / update on an Ubuntu VPS (one command)
    curl -fsSL https://raw.githubusercontent.com/itsmkplays05-cmyk/ITS_AFK_BOT_FILES/main/install.sh | bash
Commands: `itspanel start | stop | restart | status | logs | url | config | port N | update | reinstall | uninstall`
Config files on the VPS: `/opt/itsbotpanel/bot*.json` (the update command overwrites them from GitHub, so edit them on GitHub).

## Railway / other hosts
Uses `PORT` automatically. Optional: set `PANEL_PASSWORD` to require a login (off by default).
