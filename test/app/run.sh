#!/usr/bin/env bash
# Plays steps in the real TickTick, themed: fake account, fake API, no network, headless.
#   test/app/run.sh OUTDIR < steps       (steps are described in play.js)
# TT_THEME picks TickTick's own theme. Needs bwrap and weston. The installed TickTick isn't touched.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
mkdir -p "$1"; out=$(realpath "$1"); export TT_STEPS; TT_STEPS=$(cat)
res=/opt/TickTick/resources
asar=$res/app.asar; [[ -e $asar ]] || asar=$res/ticktick.asar
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
rm -f "$out/log.txt"
mkdir -p "$work/home/.config/ticktick" "$work/shim" "$work/run"; chmod 700 "$work/run"
cp "$here"/shim/{palette,theme}.js "$here"/test/app/{mock,play}.js "$work/shim/"
cp "$here/shim/index.js" "$work/shim/real.js"
echo 'require("./mock.js"); require("./play.js"); require("./real.js");' > "$work/shim/index.js"
echo '{"name":"ticktick","version":"8.0.30","main":"index.js"}' > "$work/shim/package.json"
echo '{"token":"demo","deviceId":"6b324fb1ee82227ff4ad1700","globalUser":{"userId":"1","username":"demo@example.invalid","inboxId":"inbox1"}}' \
    > "$work/home/.config/ticktick/config.json"
# shellcheck disable=SC2016 # the inner shell expands these
timeout -k 2 "${TT_TIMEOUT:-90}" bwrap --die-with-parent --unshare-pid --unshare-net --unshare-uts --hostname demo \
    --dev-bind / / --proc /proc --tmpfs "$res" --ro-bind "$asar" "$res/ticktick.asar" --bind "$work/shim" "$res/app" \
    --setenv HOME "$work/home" --setenv XDG_CONFIG_HOME "$work/home/.config" --setenv XDG_CACHE_HOME "$work/home/.cache" \
    --setenv XDG_DATA_HOME "$work/home/.local/share" --setenv XDG_RUNTIME_DIR "$work/run" \
    --setenv LC_ALL en_US.UTF-8 --setenv LANGUAGE en_US --setenv TZ Europe/London \
    --setenv TT_OUT "$out" --setenv TT_HOME "$work/home" --setenv TT_PALETTES "$here/test/palettes" --setenv TT_THEME "${TT_THEME:-white}" \
    --unsetenv DBUS_SESSION_BUS_ADDRESS --unsetenv DISPLAY --setenv GDK_BACKEND wayland \
    bash -c 'weston --backend=headless --width=1400 --height=900 --socket=tt --idle-time=0 >"$TT_OUT/weston.log" 2>&1 &
        sleep 1.5; WAYLAND_DISPLAY=tt exec /opt/TickTick/ticktick --no-sandbox --disable-gpu --lang=en-US --ozone-platform=wayland' \
    > "$out/app.log" 2>&1 || true
cat "$out/log.txt"
grep -q '^done$' "$out/log.txt"
