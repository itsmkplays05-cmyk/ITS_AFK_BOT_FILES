#!/data/data/com.termux/files/usr/bin/bash
# Bot Manager - control menu. Run:  bash install.sh
DIR="$(cd "$(dirname "$0")" && pwd)"; cd "$DIR"
BOOT="$HOME/.termux/boot/bots.sh"; LOG="$HOME/bots.log"
running(){ pgrep -f "node .*server.js" >/dev/null 2>&1; }
pause(){ echo; read -rp "Press Enter to continue..." _; }
do_install(){
  echo "[1/4] Packages..."; pkg update -y -o Dpkg::Options::=--force-confnew || true; pkg upgrade -y -o Dpkg::Options::=--force-confnew || true; pkg install -y -o Dpkg::Options::=--force-confnew git nodejs-lts procps
  echo "[2/4] Dependencies..."; npm install --no-audit --no-fund
  echo "[3/4] Boot auto-start..."; boot_on
  echo "[4/4] Starting..."; do_start
  echo "DONE. Open http://localhost:3000 in Chrome."; }
boot_on(){ mkdir -p "$(dirname "$BOOT")"
  printf '#!/data/data/com.termux/files/usr/bin/sh\ntermux-wake-lock\nbash "%s/start.sh" >> "$HOME/bots.log" 2>&1\n' "$DIR" > "$BOOT"; chmod +x "$BOOT" "$DIR/start.sh"; }
do_start(){ if running; then echo "Already running."; return; fi
  chmod +x start.sh; nohup bash start.sh >> "$LOG" 2>&1 & sleep 3
  running && echo "Started -> http://localhost:3000" || echo "Failed to start. Check option 6."; }
do_stop(){ pkill -f "$DIR/start.sh" 2>/dev/null; pkill -f "node .*server.js" 2>/dev/null; sleep 1; running && echo "Could not stop." || echo "Stopped."; }
do_update(){ echo "Pulling from GitHub..."; git pull --ff-only; npm install --no-audit --no-fund --silent
  npm update mineflayer --no-audit --no-fund --silent; echo "Updated."
  if running; then echo "Restarting..."; do_stop; do_start; fi; }
do_status(){
  running && { P=$(pgrep -f "node .*server.js"|head -1); echo "Panel: RUNNING (RAM $(( $(ps -o rss= -p "$P" 2>/dev/null|tr -d ' ') / 1024 )) MB)"; } || echo "Panel: STOPPED"
  [ -f "$BOOT" ] && echo "Boot auto-start: ON" || echo "Boot auto-start: OFF"
  echo "Version: $(git log -1 --format='%h %cd' --date=short 2>/dev/null)"; echo "--- Bots ---"
  node -e "fetch('http://localhost:3000/api/bots').then(r=>r.json()).then(a=>{console.log('Total bots: '+a.length+' / 1');a.forEach(b=>console.log('- '+b.name+' ('+b.username+') @ '+b.host+':'+b.port+' ['+b.status+']'+(b.health!=null?' HP '+b.health+' food '+b.food:'')))}).catch(()=>{try{const a=JSON.parse(require('fs').readFileSync('data/bots.json','utf8'));console.log('(panel off) saved bots: '+a.length);a.forEach(b=>console.log('- '+b.name+' ('+b.username+') @ '+b.host+':'+b.port))}catch{console.log('No bots yet')}})"; }
do_logs(){ [ -f "$LOG" ] && tail -n 40 "$LOG" || echo "No log yet."; }
do_boot(){ if [ -f "$BOOT" ]; then rm -f "$BOOT"; echo "Boot auto-start: OFF"; else boot_on; echo "Boot auto-start: ON"; fi; }
do_clean(){ : > "$LOG"; npm cache clean --force >/dev/null 2>&1; pkg clean >/dev/null 2>&1; echo "Logs and cache cleaned."; }
do_fix(){ do_stop; pkg update -y || true; pkg upgrade -y -o Dpkg::Options::=--force-confnew || true; pkg install -y nodejs-lts libc++; rm -rf node_modules; npm install --no-audit --no-fund; echo "Dependencies reinstalled."; }
while true; do
  clear; echo "=========== BOT MANAGER ==========="
  running && echo "Status: RUNNING" || echo "Status: STOPPED"
  [ -d node_modules ] || echo "(not installed yet - choose 0)"
  cat <<M
 0) Install everything (first time)
 1) Update from GitHub
 2) Start panel
 3) Stop panel
 4) Restart panel
 5) Status & bots list
 6) View last log lines
 7) Boot auto-start ON/OFF
 8) Clean logs & cache
 9) Fix / reinstall dependencies
 q) Quit
M
  read -rp "Choose: " c; echo
  case "$c" in 0)do_install;;1)do_update;;2)do_start;;3)do_stop;;4)do_stop;do_start;;5)do_status;;6)do_logs;;7)do_boot;;8)do_clean;;9)do_fix;;q|Q)exit 0;;*)echo "Invalid";;esac
  pause
done
