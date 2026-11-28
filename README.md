# Bot Manager (Termux) - 1 bot, Minecraft-style panel, Discord alerts

## 1. Phone setup (once)
- Install Termux + Termux:Boot from F-Droid. Open Termux:Boot once.
- Battery: Termux & Termux:Boot -> Unrestricted. Termux notification -> Acquire wakelock.

## 2. First install (ONE command, in Termux)
    pkg install -y git && git clone https://github.com/USER/REPO.git && bash REPO/install.sh install

## 3. Daily commands (cd REPO first)
    bash install.sh            # menu
    bash install.sh start      # start panel
    bash install.sh stop
    bash install.sh restart
    bash install.sh status     # panel, RAM, bots, node check
    bash install.sh logs
    bash install.sh update     # pull from GitHub
    bash install.sh reinstall  # FULL reinstall from GitHub (keeps bots)
    bash install.sh fix        # repair node/deps
    bash install.sh clean

## 4. If everything is broken (repo gone / folder corrupted)
    pkill -f server.js; rm -rf ~/REPO; pkg update -y && pkg upgrade -y && pkg install -y git && git clone https://github.com/USER/REPO.git && bash REPO/install.sh install

Panel: http://localhost:3000  |  Log: ~/bots.log
