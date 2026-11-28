#!/bin/bash
# Dev server reachable from a phone on the same Wi-Fi. Dev only; production is unaffected.
# Usage: npm run dev:lan   (override the address with LAN_HOST=192.168.x.y npm run dev:lan)
set -euo pipefail

LAN_HOST="${LAN_HOST:-$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)}"
if [ -z "$LAN_HOST" ]; then
  echo "Couldn't find this Mac's Wi-Fi address. Set it: LAN_HOST=192.168.x.y npm run dev:lan" >&2
  exit 1
fi
PORT="${PORT:-3000}"

# Login links and redirects use this origin (see src/lib/auth/redirect-origin.ts).
export NEXT_PUBLIC_SITE_URL="http://${LAN_HOST}:${PORT}"
# Lets Next serve dev assets/HMR to the phone (next.config.ts allowedDevOrigins).
export LAN_HOST

cat <<EOF

  On your phone (same Wi-Fi):
    App:      http://${LAN_HOST}:${PORT}
    Mailpit:  http://${LAN_HOST}:54324   (login emails land here)

  Login links only work on the phone if Supabase was started with the LAN address:
    npx supabase stop
    SUPABASE_API_EXTERNAL_URL=http://${LAN_HOST}:54321 \\
    SUPABASE_AUTH_SITE_URL=http://${LAN_HOST}:${PORT} npx supabase start
  (Plain "npx supabase start" puts it back to 127.0.0.1 afterwards.)

EOF

exec next dev -H 0.0.0.0 -p "$PORT"
