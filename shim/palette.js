"use strict";
// Finds the desktop's palette and turns it into the colour roles theme.js needs.
const fs = require("fs");
const os = require("os");
const path = require("path");

const config = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
const cache = process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache");

// The first file that exists wins.
const SOURCES = [
  path.join(config, "ticktick-dynamic-theme", "colors.json"), // matugen, or written by hand
  path.join(cache, "ryoku", "colors.json"),
  path.join(cache, "wal", "colors.json"), // pywal, pywal16
];

const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

function parse(name, hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`"${name}" is not a #rrggbb colour`);
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
}

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const isDark = (rgb) => contrast(rgb, WHITE) > contrast(rgb, BLACK);

// Accepts pywal's layout, or a flat list of Material roles in camelCase or snake_case.
// Only background, foreground and primary are required; missing roles are derived.
function normalise(json) {
  const wal = json.special && json.colors;
  const flat = wal ? { ...json.special, primary: json.colors.color4 } : json;
  const given = {};
  for (const [key, value] of Object.entries(flat)) {
    given[key.replace(/_([a-z])/g, (_, c) => c.toUpperCase())] = value;
  }
  const get = (...names) => {
    const name = names.find((n) => given[n] !== undefined);
    return name && parse(name, given[name]);
  };
  const need = (...names) => {
    const rgb = get(...names);
    if (!rgb) throw new Error(`missing colour "${names.at(-1)}"`);
    return rgb;
  };

  const surface = need("surface", "background");
  const onSurface = need("onSurface", "foreground");
  const dark = isDark(surface);
  const step = (t) => mix(surface, onSurface, t);

  let primary = need("primary");
  // Terminal colours can be too close to the background to read.
  if (wal) for (let i = 0; i < 10 && contrast(primary, surface) < 4.5; i++) primary = mix(primary, onSurface, 0.2);

  return {
    dark,
    surface,
    onSurface,
    primary,
    onPrimary: get("onPrimary") || (isDark(primary) ? WHITE : BLACK),
    surfaceContainerLow: get("surfaceContainerLow") || step(0.03),
    surfaceContainer: get("surfaceContainer") || step(0.06),
    surfaceContainerHigh: get("surfaceContainerHigh") || step(0.1),
    surfaceContainerHighest: get("surfaceContainerHighest") || step(0.15),
    surfaceVariant: get("surfaceVariant") || step(0.2),
    error: get("error") || (dark ? [255, 180, 171] : [186, 26, 26]),
  };
}

function load() {
  for (const file of SOURCES) {
    let text;
    try {
      text = fs.readFileSync(file, "utf8");
    } catch (e) {
      if (e.code === "ENOENT" || e.code === "ENOTDIR") continue;
      throw e;
    }
    try {
      return normalise(JSON.parse(text));
    } catch (e) {
      throw new Error(`${file}: ${e.message}`);
    }
  }
  return null;
}

module.exports = { SOURCES, contrast, load, mix, normalise };
