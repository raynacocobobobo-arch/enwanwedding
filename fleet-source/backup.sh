#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 ]] || { echo '请 sudo bash backup.sh [独立备份目录]'; exit 1; }
D=/var/lib/enwan-fleet; B=${1:-/opt/enwan-fleet/backups}
umask 077
python3 /opt/enwan-fleet/current/local_storage.py backup "$D" "$B"
