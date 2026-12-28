#!/usr/bin/env bash
# Runs the installer as a pretend root on copies of the system folders, and checks each step.
# Needs bwrap and an installed TickTick; the real one isn't touched.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/opt" "$tmp/local" "$tmp/hooks"
cp -r --reflink=auto /opt/TickTick "$tmp/opt/"
res=$tmp/opt/TickTick/resources
# If TickTick is already themed, start from stock.
if [[ -e $res/ticktick.asar ]]; then rm -rf "$res/app"; mv -f "$res/ticktick.asar" "$res/app.asar"; fi
sum() { (cd "$tmp/opt" && find . -type f -print0 | sort -z | xargs -0 sha256sum | sha256sum); }
root() {
    bwrap --unshare-user --uid 0 --gid 0 --ro-bind / / --dev /dev --bind "$tmp/opt" /opt \
        --bind "$tmp/local" /usr/local --bind "$tmp/hooks" /etc/pacman.d/hooks "$@"
}
cli=/usr/local/lib/ticktick-dynamic-theme/ticktick-dynamic-theme
is() { [[ $(root "$cli" status) == "$1" ]] || { echo "FAIL: $2"; exit 1; }; echo "ok: $2"; }

before=$(sum)
root "$here/install.sh" >/dev/null; is themed "install"
root "$here/install.sh" >/dev/null; is themed "install again"
cp "$res/ticktick.asar" "$res/app.asar"; is stock "an upgrade puts app.asar back"
hook=$(sed -n 's/^Exec = //p' "$tmp"/hooks/*.hook)
# shellcheck disable=SC2086
root $hook >/dev/null; is themed "the pacman hook themes it again"
cp "$res/ticktick.asar" "$tmp/good"; head -c 1000 "$tmp/good" > "$res/app.asar"
if root "$cli" apply 2>/dev/null; then echo "FAIL: accepted a damaged archive"; exit 1; fi
is stock "an unknown archive is left stock"
mv "$tmp/good" "$res/app.asar"
root "$here/install.sh" >/dev/null
root "$here/install.sh" uninstall >/dev/null
[[ $(sum) == "$before" && -z $(find "$tmp/local" "$tmp/hooks" -type f) ]] || { echo "FAIL: uninstall left something"; exit 1; }
echo "ok: uninstall restores every byte"
root "$here/install.sh" >/dev/null
find "$tmp/opt/TickTick" -mindepth 1 -maxdepth 1 ! -name resources -exec rm -r {} +
find "$res" -mindepth 1 -maxdepth 1 ! -name ticktick.asar ! -name app -exec rm -r {} +
root "$here/install.sh" uninstall >/dev/null
[[ ! -e $tmp/opt/TickTick ]] || { echo "FAIL: left files after TickTick was removed"; exit 1; }
echo "ok: uninstall after TickTick was removed leaves nothing"
