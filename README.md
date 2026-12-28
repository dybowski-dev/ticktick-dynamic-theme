# TickTick Dynamic Theme

Makes the TickTick desktop app on Linux follow your system colours. Change your wallpaper and TickTick recolours live, light or dark.

![TickTick changing colours with the wallpaper](docs/preview.gif)

## Install

You need TickTick in `/opt/TickTick`, which is where the official `.deb` and the AUR package `ticktick` put it.

```sh
git clone https://github.com/dybowski-dev/ticktick-dynamic-theme
cd ticktick-dynamic-theme
sudo ./install.sh
```

Quit TickTick from its tray icon and start it again. To undo everything: `sudo ./install.sh uninstall`.

On Arch, a pacman hook re-applies the theme after TickTick updates. On other distributions, run `sudo ./install.sh` again after each update.

## Where the colours come from

The first file that exists is used:

| File | Made by |
|---|---|
| `~/.config/ticktick-dynamic-theme/colors.json` | matugen, or you |
| `~/.cache/ryoku/colors.json` | Ryoku, nothing to set up |
| `~/.cache/wal/colors.json` | pywal and pywal16, nothing to set up |

**matugen:** add this to `~/.config/matugen/config.toml`:

```toml
[templates.ticktick]
input_path = "/usr/local/lib/ticktick-dynamic-theme/matugen.json"
output_path = "~/.config/ticktick-dynamic-theme/colors.json"
```

If that file is new, put an empty `[config]` line above it.

**Your own colours:** three are enough, the rest are worked out from them:

```json
{ "background": "#1d2021", "foreground": "#ebdbb2", "primary": "#83a598" }
```

With no palette file, TickTick keeps its normal look.

## Good to know

- Tested with TickTick 8.0.30 on Arch Linux. Debian, Ubuntu and Fedora should work but haven't been tried.
- Tasks in the calendar keep their TickTick colours.
- If an update changes TickTick too much, the theme steps aside and TickTick starts as usual.
- It adds a small loader next to TickTick's own code, which stays unmodified. It only reads the palette file: no network, no account data.
- This is an unofficial project, not connected to TickTick. TickTick's [terms](https://ticktick.com/about/tos) don't allow modifying the app, so use it at your own risk.

![Calendar and Pomodoro in a dark and a light palette](docs/screens.png)

## Changing it

`MAP` at the top of [`shim/theme.js`](shim/theme.js) says which colour goes where. Run `sudo ./install.sh` again after editing.

Tests: `node --test test/`, `test/install.sh`, and `test/app/run.sh OUTDIR < steps` for the real app with a demo account (steps are described in `test/app/play.js`). The pictures come from `test/app/preview.sh`.

[MIT](LICENSE)
