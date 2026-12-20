const { pool, account, initialize, hash } = require("./database.cjs"),
  crypto = require("node:crypto"),
  fs = require("fs"),
  { seed, change, field, check, remaining } = require("./web/core");
const sessions = new Map(),
  fails = new Map();
const server = require("http").createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.url === "/live") return res.end("WashConnect API");
  if (!pool)
    return res
      .writeHead(503, { "Content-Type": "application/json" })
      .end(JSON.stringify({ error: "Database not configured" }));
  if (req.url === "/health") {
    try {
      await pool.query("SELECT 1");
      return res.end("ok");
    } catch {
      return res.writeHead(503).end();
    }
  }
  if (req.url != "/api") {
    let file =
      req.url === "/?demo" || req.url === "/" ? "index.html" : req.url.slice(1);
    let type = new Map(
      Object.entries({
        "index.html": "text/html; charset=utf-8",
        "config.js": "text/javascript",
        "core.js": "text/javascript",
        "app.js": "text/javascript",
        "icon.png": "image/png",
        "manifest.webmanifest": "application/manifest+json",
      }),
    ).get(file);
    if (!type) return res.writeHead(404).end();
    return res
      .writeHead(200, { "Content-Type": type })
      .end(fs.readFileSync(__dirname + "/web/" + file));
  }
  const origin = req.headers.origin;
  if (
    origin === "https://washconnect-akash.vercel.app" ||
    process.env.NODE_ENV === "test"
  ) {
    res.setHeader("Access-Control-Allow-Origin", origin || "*");
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  res.setHeader("Content-Type", "application/json");
  try {
    check(
      req.method === "POST" &&
        req.headers["content-type"] === "application/json",
    );
    let raw = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      raw += chunk;
      check(raw.length < 4096);
    }
    let a = JSON.parse(raw),
      token = req.headers.authorization,
      u = sessions.get(token);
    if (a.op === "logout") {
      sessions.delete(token);
      return res.end("{}");
    }
    if (["login", "signup"].includes(a.op)) {
      let name = field(a.login),
        count = fails.get(name) || 0;
      check(count < 10, "Try again in a minute");
      fails.set(name, count + 1);
      if (a.op === "signup") await account(pool, name, a.pw, "customer");
      let row = (
        await pool.query("SELECT * FROM washconnect.users WHERE name=$1", [
          name,
        ])
      ).rows[0];
      check(
        row &&
          typeof a.pw === "string" &&
          crypto.timingSafeEqual(
            await hash(a.pw, row.pw.slice(0, 32), 32),
            Buffer.from(row.pw.slice(32), "hex"),
          ),
        "Invalid login",
      );
      token = crypto.randomBytes(32).toString("hex");
      u = {
        name,
        role: row.role,
        shop: row.shop,
        expires: Date.now() + 86400000,
      };
      sessions.set(token, u);
    }
    if (!u || Date.now() > u.expires) return res.writeHead(401).end("{}");
    const read = async (c, lock = false) =>
      (
        await c.query(
          "SELECT data FROM washconnect.state WHERE id=1" +
            (lock ? " FOR UPDATE" : ""),
        )
      ).rows[0].data;
    const db = ["login", "signup", "read"].includes(a.op)
      ? await read(pool)
      : await pool.transaction(async (c) => {
          const state = await read(c, true);
          change(state, u, a);
          if (a.op === "add")
            await account(c, a.login, a.pw, "owner", state.shops.length - 1);
          await c.query("UPDATE washconnect.state SET data=$1 WHERE id=1", [
            JSON.stringify(state),
          ]);
          return state;
        });
    db.jobs = db.jobs.flatMap((j) =>
      (u.role === "owner" && j.id === u.shop) ||
      (u.role === "customer" && j.user === u.name)
        ? [j]
        : j.stage === 3
          ? []
          : [{ id: j.id, stage: j.stage, mins: j.mins, start: j.start }],
    );
    res.end(JSON.stringify({ db, u, token }));
  } catch (e) {
    res.writeHead(400).end(
      JSON.stringify({
        error: e.safe ? e.message : "Request failed. Please retry.",
      }),
    );
  }
});
(pool ? initialize() : Promise.resolve())
  .then(() => server.listen(process.env.PORT || 8080, "0.0.0.0"))
  .catch((e) => {
    console.error("Initialization failed", e.code || "check settings");
    process.exit(1);
  });
setInterval(() => {
  fails.clear();
  for (let [k, u] of sessions) if (Date.now() > u.expires) sessions.delete(k);
}, 60000);
