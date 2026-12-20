const fs = require("node:fs");
const api = new URL(
  process.env.RENDER_URL || "https://washconnect-django.onrender.com",
);
if (
  api.protocol !== "https:" &&
  !["localhost", "127.0.0.1"].includes(api.hostname)
)
  throw Error("HTTPS required");
fs.mkdirSync("dist", { recursive: true });
for (const name of ["index.html", "icon.png", "manifest.webmanifest"])
  fs.copyFileSync("web/" + name, "dist/" + name);
require("esbuild").buildSync({
  entryPoints: ["web/main.jsx"],
  bundle: true,
  minify: true,
  outfile: "dist/app.js",
  define: {
    API: JSON.stringify(api.origin),
    "process.env.NODE_ENV": '"production"',
  },
});

fs.mkdirSync("dist/admin",{recursive:true});fs.copyFileSync("web/index.html","dist/admin/index.html");
