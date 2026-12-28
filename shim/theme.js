"use strict";
// Paints every local TickTick window with the desktop's palette, and again whenever it changes.
// Reads the palette file only: no network, no account data.
const { app } = require("electron");
const fs = require("fs");
const path = require("path");
const { SOURCES, load, mix } = require("./palette.js");

// TickTick variable (without --color-) -> palette role. Edit this to change what goes where.
const MAP = {
  "main-background": "surface",
  "screen-background": "surface",
  "sidebar-bg-color": "surfaceContainerLow",
  "left-sidebar-bg-color": "surfaceContainer",
  "sidebar-icon-number-color": "surfaceContainer",
  "card-mode-color": "surfaceContainerLow",
  "dark-card-bg": "surfaceContainer",
  "light-black": "surfaceContainerHighest",
  "cancel-btn-hover": "surfaceContainerHigh",
  "cancel-btn-active": "surfaceContainerHighest",
  grey: "onSurface",
  "sidebar-color": "onSurface",
  "left-sidebar-color": "onSurface",
  "primary-front": "onSurface",
  primary: "primary",
  "menu-primary": "primary",
  "brand-primary": "primary",
  "priority-low": "primary",
  "on-primary": "onPrimary",
  "btn-disable-color": "surfaceVariant",
  "priority-high": "error",
  "warn-red": "error",
  "dark-red": "error",
};

function stylesheet(c) {
  const hover = mix(c.primary, c.surface, 0.12);
  const active = mix(c.primary, c.surface, 0.22);
  const vars = Object.entries(MAP).map(([name, role]) => [name, c[role]]);
  vars.push(["btn-hover-color", hover], ["btn-active-color", active]);
  return `
    body[data-theme] { ${vars.map(([name, rgb]) => `--color-${name}: ${rgb} !important;`).join(" ")} }
    :root, body {
      --primary-color: rgb(${c.primary}) !important;
      --primary-hover-color: rgb(${hover}) !important;
      --primary-active-color: rgb(${active}) !important;
      --primary-disable-color: rgb(${c.surfaceVariant}) !important;
      --on-primary-color: rgb(${c.onPrimary}) !important;
    }
    body .loading-view { background-color: rgb(${c.surface}) !important; }
    /* The list sidebar's backdrop is hard-coded white in TickTick's light themes. */
    body[data-theme] .absolute.inset-0:is(.bg-white, .bg-white-80) {
      background-color: rgb(${c.surfaceContainerLow}) !important;
    }
    /* So is the settings menu. */
    body[data-theme] [class*="bg-[#f8f8f8]"] { background-color: rgb(${c.surfaceContainerLow}) !important; }
    /* Icons in the left rail are hard-coded white in its dark themes. */
    body[data-theme] [class*="bg-left-sidebar-bg-color"] { --color-white: ${c.onSurface}; }
  `;
}

// Runs inside the page. TickTick resets these body classes when its own theme changes, so hold them.
function holdClasses(dark) {
  window.__dynamicTheme ||= {};
  const state = window.__dynamicTheme;
  state.dark = dark;
  state.sync ||= () => {
    const cl = document.body.classList;
    if (!document.body.dataset.theme) return;
    if (!cl.contains("on-primary-contrast")) cl.add("on-primary-contrast");
    if (cl.contains("dark") !== state.dark) cl.toggle("dark", state.dark);
  };
  if (!state.observer) {
    state.observer = new MutationObserver(state.sync);
    state.observer.observe(document.body, { attributes: true, attributeFilter: ["class", "data-theme"] });
  }
  state.sync();
}

const warn = (e) => console.error("[dynamic-theme]", e.message);
// webContents -> { key: its inserted stylesheet, queue }. Each page has its own queue, because
// insertCSS never answers if the page dies first.
const pages = new Map();

function paint(wc) {
  const page = pages.get(wc);
  if (!page) return;
  page.queue = page.queue
    .then(async () => {
      if (wc.isDestroyed() || pages.get(wc) !== page) return;
      const palette = load();
      if (!palette) return;
      const key = await wc.insertCSS(stylesheet(palette));
      const old = page.key;
      page.key = key;
      if (old) await wc.removeInsertedCSS(old).catch(() => {});
      // Not awaited: a busy page must not hold up its next colours.
      wc.executeJavaScript(`(${holdClasses})(${palette.dark})`).catch(() => {});
    })
    .catch(warn);
}

app.on("web-contents-created", (_event, wc) => {
  wc.on("dom-ready", () => {
    pages.delete(wc); // a navigation drops inserted styles
    if (!wc.getURL().startsWith("file:")) return;
    pages.set(wc, { key: null, queue: Promise.resolve() });
    paint(wc);
  });
  wc.on("destroyed", () => pages.delete(wc));
});

let timer;
function repaint() {
  clearTimeout(timer);
  timer = setTimeout(() => [...pages.keys()].forEach(paint), 150);
}

// Watches the folder, because palette tools replace the file. If the folder doesn't exist yet,
// watches its parent until it does.
function watch(file) {
  const dir = path.dirname(file);
  const exists = fs.existsSync(dir);
  const target = exists ? dir : path.dirname(dir);
  try {
    const watcher = fs.watch(target, (_event, name) => {
      if (fs.existsSync(dir) !== exists) {
        watcher.close();
        watch(file);
        repaint();
      } else if (exists && (!name || name === path.basename(file))) repaint();
    });
    watcher.on("error", warn);
  } catch (e) {
    warn(e);
  }
}
SOURCES.forEach(watch);
