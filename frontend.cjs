const fs = require("node:fs");
const url = new URL(process.env.RENDER_URL);
if (url.protocol !== "https:" || !url.hostname.endsWith(".onrender.com"))
  throw Error("Expected Render HTTPS origin");
fs.cpSync("web", "dist", { recursive: true });
fs.writeFileSync(
  "dist/config.js",
  "window.apiOrigin=" + JSON.stringify(url.origin),
);
