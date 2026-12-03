#!/bin/bash
cd "$(dirname "$0")" || exit 1

if fuser 3003/tcp >/dev/null 2>&1; then
    echo "Port 3003 is already in use. Run ./stop.sh first."
    exit 1
fi

LOG_FILE="/tmp/tfd-tasks-dev.log"
nohup php -d upload_max_filesize=32M -d post_max_size=32M -d memory_limit=256M \
    -S 127.0.0.1:3003 -t public router.php </dev/null >"$LOG_FILE" 2>&1 &
PID=$!
disown "$PID" 2>/dev/null || true

sleep 0.3
if kill -0 "$PID" 2>/dev/null; then
    echo "Dev tasks server started on port 3003 (PID $PID)"
else
    echo "Failed to start dev tasks server on port 3003:"
    cat "$LOG_FILE"
    exit 1
fi
