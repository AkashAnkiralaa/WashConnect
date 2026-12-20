const local = window.demoMode || location.protocol === "file:" || location.search === "?demo",
  root = document.querySelector("main"),
  $ = (id) => document.getElementById(id);
let db = JSON.parse(localStorage.demo || "null") || seed(),
  u,
  selected = null,
  signup = false,
  busy = false,
  timer;
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const queue = (id) => db.jobs.filter((j) => j.id === id && j.stage < 3),
  wait = (q) => q.reduce((t, j) => t + remaining(j), 0),
  clock = (m) =>
    new Date(Date.now() + 60000 * m).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
const btn = (title, action, alt = false) =>
  `<button type=button class="${alt ? "alt" : ""}" onclick="${action}">${title}</button>`;
const input = (label, id, ph = "", type = "text") =>
  `<label>${label}<input required maxlength=80 name="${id}" type="${type}" placeholder="${ph}"></label>`;
const select = (label, id, list, idx = 0) =>
  `<label>${label}<select id="${id}" name="${id}" onchange="estimate()">${list.map((x, i) => `<option value="${i}" ${i === idx ? "selected" : ""}>${x}</option>`).join("")}</select></label>`;
const stats = (...pairs) =>
  '<div class="stats row">' +
  pairs.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join("") +
  "</div>";
function error(e) {
  $("msg").hidden = false;
  $("msg").textContent = e.message;
  clearTimeout(timer);
  timer = setTimeout(() => ($("msg").hidden = true), 4000);
}
function demo(role, shop = 0) {
  u = { role, shop, name: role === "customer" ? "Guest" : role };
  render();
}
async function run(a = { op: "read" }, poll = false) {
  if (busy) return;
  busy = true;
  try {
    if (local) {
      if (a.op === "logout") u = null;
      else if (a.op !== "read") {
        change(db, u, a);
        localStorage.demo = JSON.stringify(db);
      }
    } else {
      let r = await fetch((window.apiOrigin || "") + "/api", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: localStorage.ticket || "",
        },
        body: JSON.stringify(a),
      });
      if (r.status === 401 || a.op === "logout") {
        delete localStorage.ticket;
        u = null;
      } else {
        let data = await r.json();
        if (!r.ok) throw Error(data.error);
        db = data.db;
        u = data.u;
        localStorage.ticket = data.token;
      }
    }
    if (a.op === "logout" || a.op === "join" || !u) selected = null;
    if (poll && u && document.forms.length) {
      if ($("estimate")) estimate();
      return;
    }
    render();
  } catch (e) {
    error(e);
  } finally {
    busy = false;
  }
}
function submitForm(f, op) {
  let a = Object.fromEntries(new FormData(f));
  run({ ...a, op, id: selected, v: +a.v, s: +a.s });
  return false;
}
function go(id) {
  selected = id;
  render();
  window.scrollTo(0, 0);
}
function estimate() {
  let f = document.forms[0].elements,
    q = queue(selected),
    w = wait(q),
    { price, mins } = quote(+f.v.value, +f.s.value, f.model.value);
  $("estimate").innerHTML =
    stats(["Ahead", q.length], ["Wait", w + " min"], ["Work", mins + " min"]) +
    `<p>Arrive by <b>${clock(Math.max(0, w - 5))}</b> · Estimated finish ${clock(w + mins)}<br>Approximate times based on service and vehicle size.</p><b>₹${price} · Pay at the shop</b>`;
}
function card(s) {
  let q = queue(s.id);
  return (
    `<div class=row><h2>${esc(s.name)}</h2><span class=tag>${s.rating ? "★ " + s.rating : "New"}</span></div><p>${esc(s.area)} · Owner ${esc(s.owner)}</p>` +
    stats(
      ["Queue", q.length + " active"],
      ["Est. wait", wait(q) + " min"],
      ["Bookings", s.open ? "Open" : "Paused"],
    )
  );
}
function ticket(j, owner) {
  let s = db.shops[j.id],
    q = queue(j.id),
    i = q.indexOf(j),
    w = wait(q.slice(0, i)),
    act = (op) => `run({op:'${op}',id:${j.id},key:${j.key},stage:${j.stage}})`;
  return (
    `<article><div class=row><b>#${j.key} · ${esc(j.model)}</b><span class=tag>${stages[j.stage]}</span></div><p>${esc(j.plate)} · ${services[j.s]}<br>${esc(owner ? j.user : s.name)} · ₹${j.price} payable at shop</p><progress max=3 value="${j.stage}"></progress>` +
    (j.stage === 3
      ? "<p>Service complete. Please pay the owner directly.</p>"
      : stats(
          ["Position", i + 1 + " / " + q.length],
          ["Est. finish", clock(w + remaining(j))],
        ) +
        (!j.stage
          ? `<p>Arrive by ${clock(Math.max(w - 5, 0))} · ${w} min estimated wait</p>`
          : "") +
        (owner && !i
          ? btn(
              ["Start work", "Begin final checks", "Mark ready"][j.stage],
              act("advance"),
            )
          : "") +
        (!j.stage
          ? btn(
              "Cancel ticket",
              `if(confirm('Leave the queue?'))${act("cancel")}`,
              true,
            )
          : "")) +
    "</article>"
  );
}
const art = `<svg viewBox="0 0 340 125" fill="none" stroke="#51e5d4" stroke-width="3" stroke-linecap="round"><ellipse cx="170" cy="110" rx="130" ry="6" fill="#071e34" stroke="none"/><path d="M60 69L95 59 127 30Q135 23 151 23H201Q215 23 225 32L253 60 281 68Q291 72 291 96H45Q45 75 60 69" fill="#30bfbd"/><path d="M110 58L138 31H172V58ZM181 31H206L238 58H181Z" fill="#123957"/><g fill="#092845" stroke="#cef8ff" stroke-width="6"><circle cx="96" cy="94" r="17"/><circle cx="243" cy="94" r="17"/></g><path d="M269 76h15M52 80h14M149 69h13" stroke="white" stroke-width="5"/><path d="M65 19v22M54 30h22M287 23v30M272 38h30M110 7v10M105 12h10"/><circle cx="28" cy="55" r="5"/><circle cx="253" cy="12" r="7"/></svg>`;
function render() {
  let title = "Your next wash",
    sub = local
      ? "Offline demo · This device only"
      : "One account for all your bookings",
    body = "";
  const credentials =
    input("Username", "login") +
    input("Password", "pw", "10 or more characters", "password");
  if (!u) {
    body = local
      ? `<article><h2>Choose a portal</h2>${btn("Customer", "demo('customer')")}${btn("Shop owner", "demo('owner')", true)}${btn("Administrator", "demo('admin')", true)}</article><article><h2>Demo only</h2><p>Use fictional details. Tickets stay on this device until you clear site data. Shared bookings are not connected yet.</p></article>`
      : `<form onsubmit="return submitForm(this,'${signup ? "signup" : "login"}')"><h2>${signup ? "Customer registration" : "Sign in"}</h2><p>Customers, shop owners and admins</p>${credentials}<button>${signup ? "Create account" : "Sign in"}</button>${btn(signup ? "Back to sign in" : "Register as customer", "signup=!signup;render()", true)}</form>`;
  } else {
    let mine = db.jobs.filter((j) => j.user === u.name).reverse(),
      active = mine.find((j) => j.stage < 3);
    sub = (local ? "Device demo" : "Shared queue") + " · " + esc(u.name);
    if (u.role === "customer") {
      title = selected === null ? "Find a centre" : "Join the queue";
      if (selected === null)
        body =
          (active
            ? ticket(active, false)
            : mine.length
              ? ticket(mine[0], false)
              : "") +
          db.shops
            .map(
              (s) =>
                `<article>${card(s)}${btn("View services →", "go(" + s.id + ")", !!active)}</article>`,
            )
            .join("");
      else {
        let s = db.shops[selected];
        body = `<article>${card(s)}<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.name + " " + s.area)}" target="_blank" rel="noopener">View location ↗</a>${btn("All centres", "go(null)", true)}</article><form oninput="estimate()" onsubmit="return submitForm(this,'join')">${select("Vehicle", "v", vehicles, 2) + select("Service", "s", services) + input("Make and model", "model", "e.g. Maruti Swift") + input("Registration number", "plate", "TS 01 AB 1234")}<div id=estimate></div>${active || !s.open ? "<p>Booking unavailable. Check your active ticket or shop status.</p>" : "<button>Join queue</button>"}</form>`;
      }
    } else if (u.role === "owner") {
      title = "Shop queue";
      let s = db.shops[u.shop],
        q = queue(s.id);
      body =
        `<article>${local ? "<select onchange=\"demo('owner',+this.value)\">".replace("demo('owner',", "demo(&quot;owner&quot;,") + db.shops.map((x) => `<option value="${x.id}" ${s.id === x.id ? "selected" : ""}>${esc(x.name)}</option>`).join("") + "</select>" : ""}${card(s)}${btn(s.open ? "Pause bookings" : "Resume bookings", `run({op:'toggle',id:${s.id}})`, true)}</article>` +
        (q.length
          ? q.map((j) => ticket(j, true)).join("")
          : "<article>No vehicles waiting</article>") +
        db.jobs
          .filter((j) => j.id === s.id && j.stage === 3)
          .slice(-3)
          .reverse()
          .map((j) => ticket(j, true))
          .join("");
    } else {
      title = "Manage centres";
      body =
        `<form onsubmit="return submitForm(this,'add')"><h2>Add a centre</h2>${input("Shop name", "name") + input("Address", "area") + input("Owner name", "owner") + (local ? "" : credentials)}<button>Add shop</button></form>` +
        db.shops.map((s) => "<article>" + card(s) + "</article>").join("");
    }
  }
  root.innerHTML = `<header><div class=row><b><img width=36 src=icon.png>Wash<em>Connect</em></b>${u ? btn(local ? "Portals" : "Sign out", "run({op:'logout'})") : ""}</div><h1>${title}</h1><small>${sub}</small>${!u ? art : ""}</header><section>${body}</section>`;
  if ($("estimate")) estimate();
}
function connect() {
  let url = prompt("WashConnect HTTPS server address");
  if (url && /^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(url))
    location.href = url;
}
if (local || !localStorage.ticket) render();
else run();
setInterval(() => {
  if (u && !document.hidden) run({ op: "read" }, true);
}, 8000);
