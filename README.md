# Bot Manager

Minecraft bot manager for Termux. Minecraft-style web GUI, 1 bot per phone (light on RAM/CPU),
Discord alerts, auto-reconnect, auto-update, auto-start on boot.

## Install (one command)
Install **Termux** and **Termux:Boot** from F-Droid, open Termux:Boot once, then in Termux:

    pkg install -y git && git clone https://github.com/USER/REPO.git && bash REPO/install.sh

Open http://localhost:3000 in Chrome (menu > Add to Home screen).

## Phone settings (once)
- Battery: Termux and Termux:Boot -> Unrestricted
- Termux notification -> Acquire wakelock

## Update
Automatic: `start.sh` runs `git pull` and updates mineflayer on every start/restart.
Manual: `cd REPO && git pull`, then restart.

## Notes
- Each bot needs a unique username. Config is stored in `data/` (not in git).
- Discord: Channel > Integrations > Webhooks, paste URL via the Discord button in the GUI.
- Logs: `~/bots.log`
