// Test only. Answers TickTick's API locally with a fake account and made-up tasks.
const { app, session } = require("electron");
const LIST = (n) => `6b324fb1ee82227ff4ad300${n}`;
const day = (n, h) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(h ?? 0, 0, 0, 0);
  return d.toISOString().replace("Z", "+0000");
};
let count = 0;
const task = (title, projectId, priority = 0, date, hour, tags = [], content = "") => {
  const i = count++;
  const when = date === undefined ? {} : { startDate: day(date, hour), dueDate: day(date, hour === undefined ? undefined : hour + 1) };
  return {
    id: `6b324fb1ee82227ff4ad20${10 + i}`, projectId, title, priority, tags, ...when,
    content, desc: "", sortOrder: i * 1000, status: 0, progress: 0, items: [], reminders: [],
    timeZone: process.env.TZ, isAllDay: hour === undefined, isFloating: false, deleted: 0, etag: `e${i}`,
    creator: 1, kind: "TEXT", createdTime: day(-2), modifiedTime: day(-1),
  };
};
const list = (n, name, color) => ({
  id: LIST(n), name, color, sortOrder: n, inAll: true, closed: null, etag: `p${n}`, kind: "TASK",
  viewMode: "list", userCount: 1, modifiedTime: day(-1),
});
const data = {
  "/user/status": {
    userId: "1", id: 1, username: "demo@example.invalid", userCode: "demo", inboxId: "inbox1", pro: true,
    proEndDate: "2099-01-01T00:00:00.000+0000", activeTeamUser: false, needSubscribe: false, freeTrial: false, ds: false,
  },
  "/user/profile": { username: "demo@example.invalid", name: "Demo", locale: "en_US", userCode: "demo", verifiedEmail: true, createdDate: day(-400) },
  "/preferences/settings": { theme: process.env.TT_THEME, id: "1", timeZone: process.env.TZ, isTimeZoneOptionEnabled: false },
  "/batch/check/0": {
    checkPoint: 1, inboxId: "inbox1", projectGroups: [], filters: [],
    tags: [{ name: "errand", label: "errand", sortOrder: 1, etag: "t1" }, { name: "reading", label: "reading", sortOrder: 2, etag: "t2" }],
    projectProfiles: [list(1, "Home", "#4CA1FF"), list(2, "Garden", "#35D870"), list(3, "Reading", "#FFD324")],
    syncTaskBean: {
      update: [
        task("Book train tickets", "inbox1", 5, 0),
        task("Reply to the landlord", "inbox1", 5, 0, 16, [], "Ask about the boiler and the spare key."),
        task("Buy coffee beans", "inbox1", 3, 0, undefined, ["errand"]),
        task("Plan the weekend hike", "inbox1", 3, 1, 10),
        task("Back up the photo library", "inbox1", 1, 2),
        task("Return library books", "inbox1", 0, -1, undefined, ["errand"]),
        task("Find a birthday present", "inbox1"),
        task("Fix the kitchen tap", LIST(1), 3, 1),
        task("Sow tomatoes", LIST(2), 0, 2, 9),
        task("Finish the novel", LIST(3), 1, 3, 19, ["reading"]),
      ],
      delete: [], add: [], empty: false,
    },
    syncOrderBean: {}, syncTaskOrderBean: {}, syncOrderBeanV3: {}, remindChanges: [],
  },
};
app.whenReady().then(() =>
  session.defaultSession.protocol.handle("https", (req) => {
    const { pathname } = new URL(req.url);
    const headers = {
      "content-type": "application/json",
      "access-control-allow-origin": req.headers.get("origin") || "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": req.headers.get("access-control-request-headers") || "*",
      "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
    };
    if (process.env.TT_TRACE) console.error("[api]", req.method, pathname);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const hit = Object.keys(data).find((k) => pathname.endsWith(k));
    const empty = /completed|templates|column|unread|subscription$|habits|habitSections/.test(pathname) ? [] : req.method === "POST" && pathname.includes("/batch/") ? { id2etag: {}, id2error: {} } : {};
    return new Response(JSON.stringify(hit ? data[hit] : empty), { headers });
  }),
);
