#!/data/data/com.termux/files/usr/bin/bash
# Auto-updating, auto-restarting launcher.
cd "$(dirname "$0")"
termux-wake-lock 2>/dev/null
# If node is broken (library mismatch), repair Termux packages first.
if ! node -v >/dev/null 2>&1; then
  echo "Node is broken, upgrading Termux packages..."
  pkg update -y; pkg upgrade -y -o Dpkg::Options::=--force-confnew; pkg install -y nodejs-lts libc++
fi
WAIT=5
while true; do
  git pull --ff-only >/dev/null 2>&1
  npm install --no-audit --no-fund --silent
  npm update mineflayer --no-audit --no-fund --silent
  [ -f "$HOME/bots.log" ] && [ "$(stat -c%s "$HOME/bots.log")" -gt 524288 ] && : > "$HOME/bots.log"
  npm cache clean --force >/dev/null 2>&1
  echo "Open http://localhost:3000"
  START=$(date +%s)
  node --max-old-space-size=192 --expose-gc server.js
  # back off if it keeps crashing quickly (avoid log spam / battery drain)
  if [ $(( $(date +%s) - START )) -lt 20 ]; then WAIT=$(( WAIT * 2 )); [ $WAIT -gt 120 ] && WAIT=120; else WAIT=5; fi
  echo "Stopped, restarting in ${WAIT}s..."; sleep $WAIT
done
