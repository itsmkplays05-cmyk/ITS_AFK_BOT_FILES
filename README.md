# Its Bot Panel v5.0
Made by Mayank Keer. Runs on Node.js (JavaScript), not Python. Node 18+ (22 recommended).

## Start
`npm install && npm start` (panel: http://localhost:3000), or `bash install.sh`, or the Dockerfile (Railway / Docker). Logo: `logo.png`.

## Settings
ONE file, `config.json`, controls all three bots and the panel: server, usernames (ITS_GG_01/02/03), shifts, login, skin, movement, Discord.

## Login (AuthMe etc.)
Answered automatically: chat commands (/register password password, /login password), 1.21.6+ login dialogs (text fields + button), anvil-style password windows, and `guiLogin` (items / PIN / slots) for inventory menus. `password` empty = a different stable password per bot.

## Skin
`skin.url` is applied ONCE per bot after its first join (`/skin url ...`). Each bot has a Skin button in the controls panel and in the control center (logo menu).

## Panel
Logo = control center (join all together, leave all, shifts, per-bot enable / reconnect / skin, game mode for all). Bell = Discord console. Controls: movement on/off, keys, Survival / Creative / Spectator / Adventure, Skin. Console: text = chat, /cmd = Minecraft command, !help = panel commands.
