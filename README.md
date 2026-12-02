# Its Bot Panel v4.6
Made by Mayank Keer.

## Start
`bash install.sh` (Linux / VPS / Termux), the Dockerfile (Docker / Railway), or `npm install && npm start`. Panel: `http://localhost:3000` (`PORT` variable). Logo: `logo.png`.

## Settings
- `panel.json`: server for ALL bots, shifts, group time, radar range, optional password.
- `bot1.json` ... `bot3.json` (only these 3 bots are used): ITS_GG_1, ITS_GG_2, ITS_GG_3.

## What the bots do
- After joining a bot stands still (physics paused, nothing is sent) for `joinWaitSeconds` (default 15 s) and until the chunks are loaded, then roams inside the 100 block radius like a normal player (pauses, look-around, jumps, sprint, runs from mobs).
- Invalid movement packets (NaN / huge values) are blocked before they reach the server. If the server still rejects the movement, the bot waits longer, stops sprinting and jumping, and tries again by itself. It never sprints when hungry.
- Shifts: one bot per hour, the next joins before the old one leaves. Once every 24 h (`groupTimes`, default 00:00) all three play together for 1 hour, then the shifts start again.
- Console: text = chat, `/cmd` = Minecraft command, `!help` = panel commands (`!test`, `!group <minutes>`, `!rotate`, `!goto x y z` ...). Header buttons: enable / reconnect / disable, show server chat, copy, clear.
- Safe mode: if the server kicks the bot for "invalid player movement", the next joins send NO movement packets and the bot stays online standing still (`!unfreeze` allows movement again). The first movement packets that are actually sent are printed in the console as `[packet] ...` for diagnosis.
- Login menus (nLogin GUI): when a window opens after joining, the console prints `[gui] window "..." : slot=item ...`. Set `guiLogin` in the bot file (`enabled: true`, `items: ["confirm"]` or `pin: "1234"` or `slots: [13]`) to click it automatically.
- Controls appear only while the bot is online.

## Control center and consoles
- Click the logo: control center with every button: join all 3 together (30 min / 1 h / 2 h / until you stop), leave all, back to shifts, switch shift now, enable all, and per bot enable / disable / reconnect / open.
- Bell button in the console header: Discord console (everything the panel sends to Discord, with sent / failed status). `!discord` sends a test message.
- Controls: the Movement button turns movement on / off (off = safe mode: the bot only stays online). Keys: W A S D, Space, Shift.
- Cleaner: RAM is trimmed automatically every minute (`!clean` does it now). No log files are written, so storage does not grow.
