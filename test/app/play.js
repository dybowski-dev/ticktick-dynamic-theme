// Test only. Plays TT_STEPS in the real window, one step per line:
//   palette NAME FILE   put test/palettes/NAME.json at FILE (inside the fake home)
//   write TEXT FILE     write TEXT to FILE
//   click SELECTOR | text REGEX | rclick REGEX | key KEY | go HASH | wait MS
//   hide X Y            hide the element at that point
//   inspect REGEX       log what colours the element with that text, and its parents
//   shot NAME           save NAME.png and log the colours in use
const { app, BrowserWindow } = require("electron");
const fs = require("fs");
const path = require("path");
const { TT_OUT: out, TT_HOME: home, TT_PALETTES: palettes, TT_STEPS: steps } = process.env;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => fs.appendFileSync(`${out}/log.txt`, `${a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ")}\n`);
const STATE = `(() => { const s = getComputedStyle(document.body), v = (n) => s.getPropertyValue(n).trim(); return {
  theme: document.body.dataset.theme, dark: document.body.classList.contains("dark"),
  background: v("--color-main-background"), primary: v("--color-primary") } })()`;

function put(file, text) {
  const target = path.join(home, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(`${target}.tmp`, text);
  fs.renameSync(`${target}.tmp`, target);
}

app.whenReady().then(async () => {
  let w;
  for (let i = 0; i < 40 && !w; i++) {
    await wait(500);
    w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes("/react/index.html"));
  }
  const limit = (p) => Promise.race([p, wait(4000).then(() => "timeout")]);
  const js = (code) => limit(w.webContents.executeJavaScript(code));
  const find = (what, arg) => js(`(() => {
    const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top >= 0 && r.top < innerHeight; };
    const e = ${what === "click" ? `[...document.querySelectorAll(${JSON.stringify(arg)})].find(seen)`
      : `[...document.querySelectorAll("*")].filter((x) => !x.children.length && seen(x) && new RegExp(${JSON.stringify(arg)}).test(x.textContent.trim())).pop()`};
    if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })()`);
  await wait(6000);
  for (const step of steps.split("\n").map((s) => s.trim()).filter(Boolean)) {
    const [, verb, arg] = step.match(/^(\S+)\s*(.*)$/);
    if (verb === "wait") await wait(+arg);
    else if (verb === "go") await js(`location.hash = ${JSON.stringify(arg)}`);
    else if (verb === "key") for (const type of ["keyDown", "keyUp"]) w.webContents.sendInputEvent({ type, keyCode: arg });
    else if (verb === "palette") { const [name, file] = arg.split(" "); put(file, fs.readFileSync(`${palettes}/${name}.json`)); }
    else if (verb === "write") { const [text, file] = arg.split(" "); put(file, text); }
    else if (verb === "hide") await js(`document.elementFromPoint(${arg.split(" ").map(Number)}).style.visibility = "hidden"`);
    else if (verb === "inspect") log(step, await js(`(() => { let e = [...document.querySelectorAll("*")].filter((x) => !x.children.length && new RegExp(${JSON.stringify(arg)}).test(x.textContent.trim())).pop(); const rows = [];
      for (; e && rows.length < 8; e = e.parentElement) { const s = getComputedStyle(e); rows.push([e.tagName, e.className, s.color, s.backgroundColor, e.getAttribute("style")].join(" | ")); } return rows; })()`));
    else if (verb === "shot") {
      log(`shot ${arg}`, await js(STATE));
      const image = await limit(w.webContents.capturePage());
      if (image.toPNG) fs.writeFileSync(`${out}/${arg}.png`, image.toPNG());
    } else {
      const at = await find(verb === "click" ? "click" : "text", arg);
      if (!at?.x) log("NOT FOUND:", step);
      else for (const type of ["mouseMove", "mouseDown", "mouseUp"])
        w.webContents.sendInputEvent({ type, ...at, button: verb === "rclick" ? "right" : "left", clickCount: 1 });
    }
    await wait(verb === "palette" || verb === "write" ? 1200 : 700);
  }
  log("done");
  app.exit(0);
}).catch((e) => { log("FAIL", e.stack); app.exit(1); });
