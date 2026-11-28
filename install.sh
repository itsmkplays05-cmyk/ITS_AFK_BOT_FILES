#!/data/data/com.termux/files/usr/bin/bash
# One command: install / update / start everything.   bash install.sh
# Extra (optional): stop | restart | status | logs | reinstall
export DEBIAN_FRONTEND=noninteractive
DIR="$(cd "$(dirname "$0")" && pwd)"; cd "$DIR"
BOOT="$HOME/.termux/boot/bots.sh"; LOG="$HOME/bots.log"
PK="-o Dpkg::Options::=--force-confold -o Dpkg::Options::=--force-confdef"
running(){ pgrep -f "node .*server.js" >/dev/null 2>&1; }
node_ok(){ node -v >/dev/null 2>&1; }
pk(){ pkg update -y $PK; pkg upgrade -y $PK; pkg install -y $PK git nodejs-lts libc++ procps; }
boot_on(){ mkdir -p "$(dirname "$BOOT")"
  printf '#!/data/data/com.termux/files/usr/bin/sh\ntermux-wake-lock\nbash "%s/start.sh" >> "$HOME/bots.log" 2>&1\n' "$DIR" > "$BOOT"; chmod +x "$BOOT" start.sh; }
do_stop(){ pkill -f "$DIR/start.sh" 2>/dev/null; pkill -f "node .*server.js" 2>/dev/null; sleep 1; }
do_start(){ do_stop; nohup bash start.sh >> "$LOG" 2>&1 & sleep 5
  if running; then echo; echo "DONE: running. Open Chrome -> http://localhost:3000"; echo "Auto-starts on reboot (Termux:Boot). Update later: bash $DIR/install.sh"
  else echo "FAILED to start. Last log:"; tail -n 10 "$LOG"; fi; }
do_all(){ git pull --ff-only >/dev/null 2>&1
  if node_ok; then echo "[1/3] Packages OK (skipped)"; else echo "[1/3] Installing packages (a few minutes)..."; pk; fi
  echo "[2/3] Dependencies..."; npm install --no-audit --no-fund --silent && npm update mineflayer --no-audit --no-fund --silent
  boot_on; node_ok && node -e "require('mineflayer')" 2>/dev/null || { echo "Node/mineflayer problem -> run: bash $DIR/install.sh reinstall"; exit 1; }
  echo "[3/3] Starting..."; do_start; }
case "$1" in
  stop) do_stop; echo Stopped;;
  restart) do_start;;
  status) running && echo "RUNNING" || echo "STOPPED"; node_ok && echo "node $(node -v)"; tail -n 5 "$LOG" 2>/dev/null;;
  logs) tail -n 40 "$LOG";;
  reinstall) do_stop; B="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo main)"; git fetch --all && git reset --hard "origin/$B"
    rm -rf node_modules package-lock.json; pk; do_all;;
  *) do_all;;
esac
