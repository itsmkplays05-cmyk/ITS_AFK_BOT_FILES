#!/data/data/com.termux/files/usr/bin/bash
# Auto-updating, auto-restarting launcher.
cd "$(dirname "$0")"
termux-wake-lock 2>/dev/null
while true; do
  git pull --ff-only >/dev/null 2>&1          # get new code from GitHub
  npm install --no-audit --no-fund --silent   # make sure deps exist
  npm update mineflayer --no-audit --no-fund --silent  # newest Minecraft support
  [ -f "$HOME/bots.log" ] && [ "$(stat -c%s "$HOME/bots.log")" -gt 524288 ] && : > "$HOME/bots.log"  # keep log small
  npm cache clean --force >/dev/null 2>&1
  echo "Open http://localhost:3000"
  node --max-old-space-size=192 --expose-gc server.js
  echo "Crashed/stopped, restarting in 5s..."; sleep 5
done
