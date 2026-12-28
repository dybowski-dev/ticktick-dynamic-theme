#!/usr/bin/env bash
# sudo ./install.sh            theme TickTick
# sudo ./install.sh uninstall  put the original TickTick back and remove everything
set -euo pipefail
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
name=ticktick-dynamic-theme
lib=/usr/local/lib/$name
hook=/etc/pacman.d/hooks/zz-$name.hook
[[ $EUID -eq 0 ]] || { echo "Run it with sudo." >&2; exit 1; }

case "${1:-install}" in
install)
    [[ -x /opt/TickTick/ticktick ]] || { echo "TickTick was not found in /opt/TickTick." >&2; exit 1; }
    install -Dm755 -o root -g root "$src/$name" "$lib/$name"
    install -Dm644 -o root -g root -t "$lib/shim" "$src"/shim/*.js
    install -Dm644 -o root -g root "$src/matugen.json" "$lib/matugen.json"
    "$lib/$name" apply
    if command -v pacman >/dev/null; then
        install -Dm644 -o root -g root "$src/zz-$name.hook" "$hook"
    else
        echo "Run this again after each TickTick update."
    fi
    echo "Quit TickTick from its tray icon if it is running, then start it again."
    ;;
uninstall)
    if [[ -x $lib/$name ]]; then "$lib/$name" restore; fi
    rm -f "$hook"
    rm -rf "$lib"
    echo "TickTick is back to normal. Restart it to see the change."
    ;;
*) echo "Usage: sudo $0 [install|uninstall]" >&2; exit 2 ;;
esac
