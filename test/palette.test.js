const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const { contrast, normalise } = require("../shim/palette.js");

const wal = (background, foreground, color4) => ({
  wallpaper: "/x.png",
  special: { background, foreground, cursor: foreground },
  colors: { color0: background, color4 },
});

test("snake_case and camelCase roles give the same palette", () => {
  const base = { surface: "#101010", primary: "#aabbcc" };
  const a = normalise({ ...base, on_surface: "#eeeeee", surface_container: "#202020" });
  const b = normalise({ ...base, onSurface: "#eeeeee", surfaceContainer: "#202020" });
  assert.deepEqual(a, b);
  assert.deepEqual(a.surfaceContainer, [32, 32, 32]);
});

test("three colours are enough", () => {
  const p = normalise({ background: "#fafafa", foreground: "#111111", primary: "#1e66f5" });
  assert.equal(p.dark, false);
  for (const v of Object.values(p)) if (Array.isArray(v)) assert.ok(v.every((n) => Number.isInteger(n) && n >= 0 && n <= 255));
  assert.ok(contrast(p.primary, p.onPrimary) >= 4.5);
});

test("a dim pywal accent is made readable", () => {
  const p = normalise(wal("#0b0b12", "#d8d8e0", "#1b1b3a"));
  assert.equal(p.dark, true);
  assert.ok(contrast(p.primary, p.surface) >= 4.5);
});

test("bad input is rejected with the colour's name", () => {
  assert.throws(() => normalise({ background: "#000000", foreground: "#ffffff" }), /primary/);
  assert.throws(() => normalise({ background: "red", foreground: "#ffffff", primary: "#ffffff" }), /background/);
});

test("the first palette file that exists wins, and none is fine", (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "ttdt-"));
  t.after(() => fs.rmSync(home, { recursive: true }));
  const load = () =>
    JSON.parse(
      execFileSync(process.execPath, ["-p", "JSON.stringify(require('./shim/palette.js').load())"], {
        cwd: path.join(__dirname, ".."),
        env: { PATH: process.env.PATH, XDG_CONFIG_HOME: `${home}/config`, XDG_CACHE_HOME: `${home}/cache` },
      }),
    );
  const put = (file, json) => {
    fs.mkdirSync(path.dirname(`${home}/${file}`), { recursive: true });
    fs.writeFileSync(`${home}/${file}`, JSON.stringify(json));
  };
  assert.equal(load(), null);
  put("cache/wal/colors.json", wal("#010101", "#ffffff", "#ffffff"));
  assert.deepEqual(load().surface, [1, 1, 1]);
  put("cache/ryoku/colors.json", { surface: "#020202", onSurface: "#ffffff", primary: "#ffffff" });
  assert.deepEqual(load().surface, [2, 2, 2]);
  put("config/ticktick-dynamic-theme/colors.json", { background: "#030303", foreground: "#ffffff", primary: "#ffffff" });
  assert.deepEqual(load().surface, [3, 3, 3]);
});
