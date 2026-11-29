# Its Bot Panel
Made by Mayank Keer. Minecraft AFK bot panel (mineflayer) for Ubuntu 24.04 VPS. Max 3 bots by default (change in Settings).

## Install / update / reinstall - ONE command
    curl -fsSL https://raw.githubusercontent.com/itsmkplays05-cmyk/ITS_AFK_BOT_FILES/main/install.sh | sudo bash

Options: `curl ... | sudo PORT=3000 PASSWORD=mypass bash`

## Commands
itspanel start | stop | restart | status | logs | url | password NEW | port N | update | reinstall | uninstall

Panel: http://YOUR_VPS_IP:3000   (open the port in your provider firewall)
Data/bots: /var/lib/itsbotpanel   App: /opt/itsbotpanel

## Railway / cloud hosts
Set the variable `PANEL_PASSWORD` to choose your login password (it overrides the saved one on every start).
Mount a volume at `/app/data` (or set `DATA_DIR`) to keep bots between deploys.
