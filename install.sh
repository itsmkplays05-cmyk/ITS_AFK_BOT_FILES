#!/data/data/com.termux/files/usr/bin/bash
# One-shot installer: packages + dependencies + boot auto-start + launch.
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
echo "[1/4] Installing packages..."
pkg update -y >/dev/null 2>&1 || true
pkg install -y git nodejs-lts
echo "[2/4] Installing dependencies..."
cd "$DIR" && npm install --no-audit --no-fund
echo "[3/4] Setting up auto-start on boot (needs Termux:Boot app)..."
mkdir -p ~/.termux/boot
cat > ~/.termux/boot/bots.sh <<BOOT
#!/data/data/com.termux/files/usr/bin/sh
termux-wake-lock
bash "$DIR/start.sh" >> "\$HOME/bots.log" 2>&1
BOOT
chmod +x ~/.termux/boot/bots.sh "$DIR/start.sh"
echo "[4/4] Starting... open http://localhost:3000 in Chrome"
exec bash "$DIR/start.sh"
