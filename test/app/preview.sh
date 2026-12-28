#!/usr/bin/env bash
# Rebuilds the pictures in docs/ from the demo account. Needs what run.sh needs, plus ImageMagick and ffmpeg.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
file=.config/ticktick-dynamic-theme/colors.json
shots() { # OUTDIR PALETTE...
    local dir=$1; shift
    {
        printf '%s\n' "palette $1 $file" 'text ^Skip$' 'wait 1500' 'text ^Reply to the landlord$' 'wait 1500' 'hide 38 609'
        for p in "$@"; do printf '%s\n' "palette $p $file" "shot list-$p"; done
        printf '%s\n' 'click [class*=icon-calendar-sidebar]' 'wait 1500' 'hide 38 609' 'shot calendar' 'go #focus' 'wait 1500' 'hide 38 609' 'shot focus'
    } | "$here/test/app/run.sh" "$dir"
}
TT_THEME=darkcustom shots "$tmp/dark" ocean forest plum
TT_THEME=white shots "$tmp/light" sand

# frame SHOT COLOUR COLOUR OUT: the window over a generated wallpaper in the palette's colours
frame() {
    magick -size 1240x880 -define gradient:angle=135 "gradient:$2-$3" \
        \( "$1" \( +clone -alpha extract -fill white -colorize 100 -fill black -draw 'color 0,0 reset' \
            -fill white -draw 'roundrectangle 0,0,1099,759,14,14' \) -alpha off -compose CopyOpacity -composite \) \
        \( +clone -background black -shadow 55x22+0+14 \) +swap -background none -compose over -gravity center \
        \( -clone 1,2 -layers merge +repage \) -delete 1,2 -composite -strip "$4"
}
frame "$tmp/dark/list-ocean.png" '#6fa8e8' '#16324f' "$tmp/1.png"
frame "$tmp/dark/list-forest.png" '#7cc08a' '#173a24' "$tmp/2.png"
frame "$tmp/dark/list-plum.png" '#e59ac6' '#4a1c3c' "$tmp/3.png"
frame "$tmp/light/list-sand.png" '#f3d3ad' '#b98350' "$tmp/4.png"
cp "$tmp/1.png" "$tmp/5.png"
inputs=(); for i in 1 2 3 4 5; do inputs+=(-loop 1 -t 2 -framerate 15 -i "$tmp/$i.png"); done
ffmpeg -v error -y "${inputs[@]}" -filter_complex "
    [0][1]xfade=duration=0.4:offset=1.6[a]; [a][2]xfade=duration=0.4:offset=3.2[b]; [b][3]xfade=duration=0.4:offset=4.8[c];
    [c][4]xfade=duration=0.4:offset=6.4,trim=end=6.8,scale=900:-1:flags=lanczos,split[d][e];
    [d]palettegen=stats_mode=full[p]; [e][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" \
    -map_metadata -1 "$here/docs/preview.gif"
magick montage "$tmp/dark/calendar.png" "$tmp/light/calendar.png" "$tmp/dark/focus.png" "$tmp/light/focus.png" \
    -tile 2x2 -geometry 800x+8+8 -background none -strip "$here/docs/screens.png"
