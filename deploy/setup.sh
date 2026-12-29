#!/usr/bin/env bash
set -euo pipefail

BASE=/opt/imposter
UNIT=/etc/systemd/system/imposter.service
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ "$(id -u)" -ne 0 ]; then
  echo "Run this with sudo."
  exit 1
fi

if [ -z "${PORT:-}" ] && [ -f "$UNIT" ]; then
  PORT="$(sed -n 's/^Environment=PORT=//p' "$UNIT")"
fi
PORT="${PORT:-3001}"

if ! [[ "$PORT" =~ ^[0-9]+$ ]] || [ "$PORT" -lt 1024 ] || [ "$PORT" -gt 65535 ]; then
  echo "PORT must be a number from 1024 to 65535."
  exit 1
fi

current="$(sed -n 's/^Environment=PORT=//p' "$UNIT" 2>/dev/null || true)"
if ! { [ "$current" = "$PORT" ] && systemctl is-active --quiet imposter; }; then
  if [ -n "$(ss -Hltn "sport = :$PORT")" ]; then
    echo "Port $PORT is already in use. Pick another one: sudo PORT=3100 $0"
    exit 1
  fi
fi

case "$(uname -m)" in
  x86_64) arch=x64 ;;
  aarch64) arch=arm64 ;;
  *) echo "Unsupported CPU: $(uname -m)"; exit 1 ;;
esac

id imposter >/dev/null 2>&1 || useradd --system --home-dir "$BASE" --shell /usr/sbin/nologin imposter
mkdir -p "$BASE"

if [ ! -x "$BASE/node/bin/node" ]; then
  echo "Downloading Node.js into $BASE/node"
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  url=https://nodejs.org/dist/latest-v22.x
  curl -fsSL "$url/SHASUMS256.txt" -o "$tmp/sums"
  file="$(awk -v a="linux-$arch.tar.gz" 'index($2, a) {print $2}' "$tmp/sums")"
  curl -fsSL "$url/$file" -o "$tmp/$file"
  (cd "$tmp" && grep " $file\$" sums | sha256sum -c --quiet -)
  mkdir -p "$tmp/node"
  tar -xzf "$tmp/$file" -C "$tmp/node" --strip-components=1 --no-same-owner
  chmod 755 "$tmp/node"
  rm -rf "$BASE/node"
  mv "$tmp/node" "$BASE/node"
fi

echo "Building"
rm -rf "$BASE/build"
mkdir "$BASE/build"
tar -C "$SRC" --exclude=node_modules --exclude=dist --exclude=.git -cf - . | tar -C "$BASE/build" -xf - --no-same-owner
(
  cd "$BASE/build"
  export PATH="$BASE/node/bin:$PATH"
  npm ci --include=dev --no-audit --no-fund
  npm run build
)
chmod -R a+rX "$BASE/build"
rm -rf "$BASE/previous"
[ ! -d "$BASE/app" ] || mv "$BASE/app" "$BASE/previous"
mv "$BASE/build" "$BASE/app"

cat > "$UNIT" <<UNITFILE
[Unit]
Description=Imposter party game
After=network.target

[Service]
User=imposter
WorkingDirectory=$BASE/app/server
Environment=NODE_ENV=production
Environment=PORT=$PORT
ExecStart=$BASE/node/bin/node dist/index.js
Restart=always
RestartSec=2
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNITFILE

systemctl daemon-reload
systemctl enable --quiet imposter
systemctl restart imposter

for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS --noproxy localhost "http://localhost:$PORT/health" >/dev/null 2>&1; then
    echo "Running on port $PORT."
    if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
      echo "The firewall is on. To open the port: sudo ufw allow $PORT/tcp"
    fi
    exit 0
  fi
  sleep 1
done

echo "It didn't come up. Check: sudo journalctl -u imposter -n 50"
exit 1
