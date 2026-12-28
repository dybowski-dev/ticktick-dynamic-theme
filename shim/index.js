"use strict";
// Loads the theme, then hands over to the untouched TickTick archive.
// Nothing in the theme may ever stop TickTick from starting.
const path = require("path");
const asar = path.join(process.resourcesPath, "ticktick.asar");
try {
  require("./theme.js");
} catch (e) {
  console.error("[dynamic-theme] disabled:", e);
}
require("electron").app.setAppPath(asar);
require(path.join(asar, require(path.join(asar, "package.json")).main || "index.js"));
