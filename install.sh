#!/usr/bin/env bash
# Its Bot Panel - ONE-command installer / updater for Ubuntu 24.04 | Made by Mayank Keer
#   From GitHub:   curl -fsSL https://raw.githubusercontent.com/itsmkplays05-cmyk/ITS_AFK_BOT_FILES/main/install.sh | sudo bash
#   Options (env): PORT=3000  PASSWORD=yourpass  REPO=user/repo  BRANCH=main
set -e
REPO="${REPO:-itsmkplays05-cmyk/ITS_AFK_BOT_FILES}"; BRANCH="${BRANCH:-main}"
APP=/opt/itsbotpanel; DATA=/var/lib/itsbotpanel; PORT="${PORT:-3000}"; NODEV=v22.11.0
[ "$(id -u)" -eq 0 ] || { echo "Run as root:  sudo bash install.sh"; exit 1; }
G='\033[1;32m'; N='\033[0m'; say(){ echo -e "${G}==>${N} $*"; }
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a NEEDRESTART_SUSPEND=1

say "[1/5] Preparing system (no prompts, no lock waiting)"
systemctl stop unattended-upgrades apt-daily.service apt-daily-upgrade.service 2>/dev/null || true
for i in $(seq 1 60); do fuser /var/lib/dpkg/lock-frontend >/dev/null 2>&1 || break; sleep 2; done
dpkg --configure -a >/dev/null 2>&1 || true
cat >/etc/apt/apt.conf.d/99itsbot <<'CONF'
Acquire::ForceIPv4 "true";
Acquire::Retries "3";
Acquire::http::Timeout "20";
APT::Install-Recommends "false";
APT::Install-Suggests "false";
DPkg::Lock::Timeout "300";
Dpkg::Options { "--force-confdef"; "--force-confold"; };
CONF
apt-get update -qq && apt-get install -y -qq curl ca-certificates tar xz-utils procps >/dev/null

say "[2/5] Installing Node.js (fast official binary)"
if ! node -v 2>/dev/null | grep -qE '^v(2[2-9]|[3-9][0-9])'; then
  case "$(uname -m)" in x86_64) A=x64;; aarch64|arm64) A=arm64;; *) A=x64;; esac
  if curl -fsSL --retry 3 --connect-timeout 20 "https://nodejs.org/dist/$NODEV/node-$NODEV-linux-$A.tar.xz" | tar -xJ -C /usr/local --strip-components=1 --no-same-owner; then :; else
    echo "Node binary download failed, falling back to apt"; apt-get install -y -qq nodejs npm >/dev/null; fi
fi
node -v >/dev/null || { echo "Node install failed"; exit 1; }

say "[3/5] Fetching panel files from GitHub ($REPO)"
mkdir -p "$APP" "$DATA"
SRC="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || true)"
if [ -f "$SRC/server.js" ] && [ -f "$SRC/index.html" ] && [ -z "$FORCE_GITHUB" ]; then
  cp -f "$SRC"/server.js "$SRC"/index.html "$SRC"/package.json "$APP"/
else
  T=$(mktemp -d); curl -fsSL --retry 3 "https://github.com/$REPO/archive/refs/heads/$BRANCH.tar.gz" | tar -xz -C "$T" --strip-components=1
  cp -f "$T"/server.js "$T"/index.html "$T"/package.json "$APP"/; rm -rf "$T"
fi
printf 'REPO=%s\nBRANCH=%s\n' "$REPO" "$BRANCH" > "$DATA/install.env"

say "[4/5] Installing bot library (mineflayer)"
cd "$APP"
npm install --omit=dev --no-audit --no-fund --no-progress --fetch-retries=5 --fetch-timeout=60000 --loglevel=error
node -e "require('mineflayer')" || { echo "mineflayer failed to install"; exit 1; }

say "[5/5] Starting service"
if [ -n "$PASSWORD" ]; then PW_NEW="$PASSWORD"
elif [ ! -f "$DATA/auth.json" ]; then PW_NEW="$(tr -dc 'A-Za-z0-9' </dev/urandom | head -c 10)"; fi
[ -n "$PW_NEW" ] && DATA_DIR=$DATA node "$APP/server.js" setpw "$PW_NEW" >/dev/null
cat >/etc/systemd/system/itsbotpanel.service <<UNIT
[Unit]
Description=Its Bot Panel
After=network-online.target
Wants=network-online.target
[Service]
WorkingDirectory=$APP
Environment=DATA_DIR=$DATA
Environment=PORT=$PORT
ExecStart=/usr/local/bin/node --max-old-space-size=512 --expose-gc $APP/server.js
Restart=always
RestartSec=3
[Install]
WantedBy=multi-user.target
UNIT
# keep chosen port if re-running without PORT
cat >/usr/local/bin/itspanel <<'CLI'
#!/usr/bin/env bash
D=/var/lib/itsbotpanel; A=/opt/itsbotpanel; U=/etc/systemd/system/itsbotpanel.service; . $D/install.env 2>/dev/null
port(){ grep -oP 'PORT=\K[0-9]+' $U; }
case "$1" in
 start|stop|restart) systemctl $1 itsbotpanel && echo "$1 ok";;
 status) systemctl status itsbotpanel --no-pager | head -12;;
 logs) journalctl -u itsbotpanel -f -n 60;;
 url) echo "http://$(curl -4 -s --max-time 4 ifconfig.me || hostname -I | cut -d' ' -f1):$(port)";;
 password) [ -n "$2" ] || { echo "usage: itspanel password NEWPASS"; exit 1; }; DATA_DIR=$D node $A/server.js setpw "$2" && systemctl restart itsbotpanel;;
 port) [ -n "$2" ] || { echo "usage: itspanel port 3000"; exit 1; }; sed -i "s/^Environment=PORT=.*/Environment=PORT=$2/" $U; systemctl daemon-reload; systemctl restart itsbotpanel; ufw allow "$2"/tcp >/dev/null 2>&1; echo "port $2";;
 update) curl -fsSL "https://raw.githubusercontent.com/$REPO/$BRANCH/install.sh" | REPO=$REPO BRANCH=$BRANCH PORT=$(port) FORCE_GITHUB=1 bash;;
 reinstall) systemctl stop itsbotpanel; rm -rf $A/node_modules; curl -fsSL "https://raw.githubusercontent.com/$REPO/$BRANCH/install.sh" | REPO=$REPO BRANCH=$BRANCH PORT=$(port) FORCE_GITHUB=1 bash;;
 uninstall) read -p "Delete panel AND all bot data? (yes/no) " x; [ "$x" = yes ] && { systemctl disable --now itsbotpanel; rm -rf $A $D $U /usr/local/bin/itspanel; echo removed; };;
 *) echo "Its Bot Panel - itspanel {start|stop|restart|status|logs|url|password NEW|port N|update|reinstall|uninstall}";;
esac
CLI
chmod +x /usr/local/bin/itspanel
systemctl daemon-reload; systemctl enable itsbotpanel >/dev/null 2>&1; systemctl restart itsbotpanel
command -v ufw >/dev/null && ufw status 2>/dev/null | grep -q "Status: active" && ufw allow "$PORT"/tcp >/dev/null 2>&1 || true
sleep 2; systemctl is-active --quiet itsbotpanel || { echo "Service failed:"; journalctl -u itsbotpanel -n 20 --no-pager; exit 1; }
IP=$(curl -4 -s --max-time 4 ifconfig.me || hostname -I | cut -d' ' -f1)
echo; say "Its Bot Panel is running!"
echo "   URL:       http://$IP:$PORT"
if [ -n "$PW_NEW" ]; then echo "   Password:  $PW_NEW   (change it in Settings)"; else echo "   Password:  unchanged"; fi
echo "   Manage:    itspanel help"
echo "   NOTE: open port $PORT in your VPS provider firewall / security group."
