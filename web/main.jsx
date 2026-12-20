import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
const vehicles = [
    "2 wheels · Bike",
    "3 wheels · Auto",
    "4 wheels · Car",
    "6 wheels · Truck",
  ],
  services = ["Exterior wash", "Deep clean", "Routine service"],
  stages = ["Waiting", "In progress", "Final checks", "Ready for pickup"];
const clock = (m) =>
  new Date(Date.now() + m * 60000).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
function Field({ name, label, type = "text", placeholder = "", max = 80 }) {
  return (
    <label>
      {label}
      <input
        required
        name={name}
        type={type}
        placeholder={placeholder}
        maxLength={max}
        minLength={type === "password" ? 10 : 1}
      />
    </label>
  );
}
function Credentials() {
  return (
    <>
      <Field
        label="Username"
        name="login"
        max={40}
        placeholder="3–40 characters"
      />
      <Field
        label="Password"
        type="password"
        name="password"
        max={128}
        placeholder="At least 10 characters"
      />
    </>
  );
}
function Stats({ pairs }) {
  return (
    <div className="stats row">
      {pairs.map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          <b>{v}</b>
        </div>
      ))}
    </div>
  );
}
function Info({ s }) {
  return (
    <>
      <div className="row">
        <h2>{s.name}</h2>
        <span className="tag">{s.rating ? "★ " + s.rating : "New"}</span>
      </div>
      <p>
        Owner · {s.owner}
        <br />
        <a
          href={
            "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(s.address)
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          {s.address} ↗
        </a>
      </p>
      <Stats
        pairs={[
          ["Queue", s.count + " active"],
          ["Est. wait", s.wait + " min"],
          ["Bookings", s.open ? "Open" : "Paused"],
        ]}
      />
    </>
  );
}
function Booking({ s, send, back, initialVehicle }) {
  const [v, V] = useState(initialVehicle),
    [svi, S] = useState(0),
    [model, M] = useState("");
  const big =
    v === 2 && /innova|fortuner|scorpio|safari|xuv700|suv|ertiga/i.test(model);
  const rules=(s.prices||[]).filter(r=>r.vehicle===v&&r.service===svi); const price=(rules.filter(r=>r.model.trim().toLowerCase()===model.trim().toLowerCase()).at(-1)||rules.filter(r=>!r.model.trim()).at(-1))?.amount; const
    mins = ([15, 20, 30, 50][v] + (big ? 10 : 0)) * [1, 2, 3][svi];
  return (
    <>
      <article>
        <Info s={s} />
        <button className="alt" onClick={back}>
          All centres
        </button>
      </article>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send("join", {
            shop: s.id,
            vehicle: v,
            service: svi,
            model,
            plate: e.target.elements.plate.value,
          });
        }}
      >
        <label>
          Vehicle
          <select value={v} onChange={(e) => V(+e.target.value)}>
            {vehicles.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label>
          Service
          <select value={svi} onChange={(e) => S(+e.target.value)}>
            {services.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label>
          Make and model
          <input
            required
            maxLength={80}
            value={model}
            placeholder="e.g. Maruti Swift"
            onChange={(e) => M(e.target.value)}
          />
        </label>
        <Field
          label="Registration number"
          name="plate"
          placeholder="TS 01 AB 1234"
        />
        <Stats
          pairs={[
            ["Arrive by", clock(Math.max(0, s.wait - 5))],
            ["Work", mins + " min"],
            ["Finish", clock(s.wait + mins)],
          ]}
        />
        <small>Estimated times for one service bay</small>
        <p>{price===undefined?"The owner has not set a price for this vehicle.": "₹"+price+" · Pay directly at the shop"}</p>
        <button disabled={!s.open||price===undefined}>
          {s.open ? "Join queue" : "Bookings paused"}
        </button>
      </form>
    </>
  );
}
function Job({ j, shop, send, owner }) {
  const action = (op, extra = {}) =>
    send(op, { id: j.id, stage: j.stage, shop: j.shop, ...extra });
  return (
    <article>
      <div className="row">
        <b>
          #{j.id} · {j.model}
        </b>
        <span className="tag">{stages[j.stage]}</span>
      </div>
      <p>
        {shop.name} · {j.plate}
        <br />
        {vehicles[j.vehicle]} · {services[j.service]}
        <br />₹{j.price} · Pay at shop
      </p>
      <progress max={3} value={j.stage} />
      {j.stage === 3 ? (
        <>
          <p>Your vehicle is ready. Pay the owner directly.</p>
          {j.rating ? (
            <b>Your rating · {j.rating} ★</b>
          ) : (
            <>
              <small>Rate your visit</small>
              <div className="row">
                {[1, 2, 3, 4, 5].map((x) => (
                  <button
                    className="alt"
                    key={x}
                    onClick={() => action("rate", { rating: x })}
                  >
                    {x}★
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <Stats
            pairs={[
              ["Ahead", j.ahead],
              ["Est. wait", j.wait + " min"],
              ["Est. finish", clock(j.wait + j.work)],
            ]}
          />
          {!j.stage && <p>Arrive by {clock(Math.max(0, j.wait - 5))}</p>}
          {owner && !j.ahead && (
            <button onClick={() => action("advance")}>
              {["Start work", "Begin final checks", "Mark ready"][j.stage]}
            </button>
          )}
          {!j.stage && (
            <button
              className="alt"
              onClick={() =>
                confirm("Cancel this booking?") && action("cancel")
              }
            >
              Cancel booking
            </button>
          )}
        </>
      )}
    </article>
  );
}
function Google({ send }) {
  const ref = useRef(null);
  useEffect(() => {
    let alive = true;
    fetch(API + "/health")
      .then((r) => r.json())
      .then(({ google }) => {
        if (!alive || !google || location.protocol === "capacitor:") return;
        if (/; wv\)/.test(navigator.userAgent)) {
          ref.current.innerText =
            "Open WashConnect in Chrome for Google sign-in.";
          return;
        }
        const load = () => {
          if (!alive) return;
          window.google.accounts.id.initialize({
            client_id: google,
            callback: ({ credential }) => send("google", { credential }),
          });
          window.google.accounts.id.renderButton(ref.current, {
            theme: "outline",
            size: "large",
          });
        };
        if (window.google?.accounts) return load();
        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.onload = load;
        document.head.append(script);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return <div ref={ref} style={{ marginTop: 12 }} />;
}
import {
  CarFront,
  Store,
  ShieldCheck,
  ChevronRight,
  House,
  UserRound,
  Ticket,
  Clock3,
  Plus,
  History,
  Users,
  MapPin,
  RefreshCw,
  Smartphone,
  Droplets,
  Sparkles,
  Wrench,
  ArrowLeft,
  LogOut,
  Search,
  LayoutDashboard,
  ClipboardList,
} from "lucide-react";
const portals = {
  customer: ["Customer", "Find a centre and join a queue", CarFront],
  owner: ["Owner login", "Manage your shop and vehicle queue", Store],
  admin: ["Admin login", "Add centres and manage owners", ShieldCheck],
};
function CarArt() {
  return (
    <svg className="car" aria-hidden="true" viewBox="0 0 290 140">
      <defs>
        <linearGradient id="metal" x2="0.25" y2="1">
          <stop stopColor="#ffffff" />
          <stop offset=".55" stopColor="#c2f6ff" />
          <stop offset="1" stopColor="#44a3de" />
        </linearGradient>
      </defs>
      <ellipse cx="150" cy="119" rx="126" ry="9" fill="#031e35" opacity=".5" />
      <path
        d="M24 94 L30 64 Q32 54 51 52 L83 28 Q95 20 132 20 L164 21 Q179 22 192 35 L220 59 L251 66 Q276 71 276 100 L270 110 L29 109 Q18 105 24 94"
        fill="url(#metal)"
      />
      <path
        d="M54 57 L90 31 Q100 27 123 27 L125 57Z M133 27 L165 28 Q177 29 189 42 L204 59 L132 57Z"
        fill="#10456c"
      />
      <path d="M141 29h20l-18 27h-9zM90 33l10-3-18 25H65Z" fill="#2b779e" />
      <path
        d="M33 86 Q140 75 263 84 M96 98H193"
        fill="none"
        stroke="#4599c3"
        strokeWidth="3"
      />
      <path d="M24 93 L272 97 L270 110 L27 109Z" fill="#126699" />
      <path d="M243 73l23 3 6 10-24-4z" fill="#fff" />
      <path d="M29 67h18l-5 11H27z" fill="#ff7157" />
      <path
        d="M103 67h12m26 1h12"
        stroke="#17527f"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {[68, 224].map((x) => (
        <g key={x}>
          <circle cx={x} cy="103" r="23" fill="#071f37" />
          <circle
            cx={x}
            cy="103"
            r="13"
            fill="#96c9df"
            stroke="#f9ffff"
            strokeWidth="3"
          />
          <circle cx={x} cy="103" r="6" fill="#174872" />
        </g>
      ))}
      <path
        fill="#63f8da"
        d="M40 5l4 15 14 4-14 4-4 15-4-15-15-4 15-4zM241 17l4 14 14 4-14 4-4 14-4-14-14-4 14-4zM214 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z"
      />
    </svg>
  );
}
function Guide({ vehicle, change }) {
  const [own, setOwn] = useState(2);
  const v = vehicle ?? own,
    V = change ?? setOwn;
  return (
    <article>
      <h2>Service guide</h2>
      <label>
        Vehicle type
        <select value={v} onChange={(e) => V(+e.target.value)}>
          {vehicles.map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
      </label>
      {services.map((x, i) => {
        const Icon = [Droplets, Sparkles, Wrench][i];
        return (
          <div className="item" key={x}>
            <Icon />
            <div>
              <b>{x}</b>
              <small>{[15, 20, 30, 50][v] * [1, 2, 3][i]} min</small>
            </div>
            <strong>₹{[100, 180, 300, 650][v] * [1, 2, 4][i]}</strong>
          </div>
        );
      })}
      <p>
        Base estimates. Larger cars may cost more. Pay the owner at the shop.
      </p>
    </article>
  );
}
function Install() {
  if (location.protocol === "capacitor:") return null;
  return (
    <details>
      <summary>
        <Smartphone />
        Install on iPhone
      </summary>
      <p>
        Open washconnect-akash.vercel.app in Safari. Tap Share, then Add to Home
        Screen. Turn on Open as Web App if available and tap Add.
      </p>
    </details>
  );
}
function PortalPicker({ choose }) {
  return (
    <>
      <div className="eyebrow">Choose your portal</div>
      {Object.entries(portals).filter(([key])=>key!=="admin").map(([key, [title, caption, Icon]]) => (
        <button
          className={"portal " + key}
          key={key}
          onClick={() => choose(key)}
        >
          <i>
            <Icon />
          </i>
          <div>
            {title}
            <small>{caption}</small>
          </div>
          <ChevronRight />
        </button>
      ))}
      
      
    </>
  );
}
function Recent({ data }) {
  return (
    <>
      <h2>Recent visits</h2>
      {!data.history?.length ? (
        <article>
          <History />
          <h3>No completed visits yet</h3>
          <p>
            Completed bookings will appear here with the vehicle, service and
            price.
          </p>
        </article>
      ) : (
        data.history.map((j) => (
          <article key={j.id}>
            <div className="row">
              <b>
                #{j.id} · {j.model}
              </b>
              <b>₹{j.price}</b>
            </div>
            <p>
              {data.shops.find((x) => x.id === j.shop_id)?.name} · {j.plate}
              <br />
              {services[j.service]} · {j.rating ? j.rating + " ★" : "Completed"}
            </p>
          </article>
        ))
      )}
    </>
  );
}

function Pricing({shop,send}){
 const [rows,set]=useState(shop.prices||[])
 return <article><h2>Vehicle prices</h2><p>Choose a vehicle and service. Leave model empty for all models.</p>{rows.map((r,i)=><div key={i} className="stats">
 <select aria-label="Vehicle" value={r.vehicle} onChange={e=>set(rows.map((x,k)=>k===i?{...x,vehicle:+e.target.value}:x))}>{vehicles.map((x,k)=><option value={k} key={k}>{x}</option>)}</select>
 <select aria-label="Service" value={r.service} onChange={e=>set(rows.map((x,k)=>k===i?{...x,service:+e.target.value}:x))}>{services.map((x,k)=><option value={k} key={k}>{x}</option>)}</select>
 <input placeholder="Model or leave empty" value={r.model} onChange={e=>set(rows.map((x,k)=>k===i?{...x,model:e.target.value}:x))}/>
 <input aria-label="Price in rupees" type="number" min="0" value={r.amount} onChange={e=>set(rows.map((x,k)=>k===i?{...x,amount:+e.target.value}:x))}/>
 <button onClick={()=>set(rows.filter((_,k)=>k!==i))}>Remove</button></div>)}
 <button onClick={()=>set([...rows,{vehicle:2,service:0,model:"",amount:0}])}>Add price</button><button onClick={()=>send("prices",{shop:shop.id,prices:rows})}>Save prices</button></article>
}
function App() {
 const [intro,endIntro]=useState(!sessionStorage.washIntro);
 useEffect(()=>{const t=setTimeout(()=>{endIntro(false);sessionStorage.washIntro="1"},2600);return()=>clearTimeout(t)},[]);

  const initial = location.pathname.replace(/\/$/,"")==="/admin" ? "admin" : new URLSearchParams(location.search).get("portal")==="owner"?"owner":null;
  const [portal, R] = useState(
      Object.prototype.hasOwnProperty.call(portals, initial) ? initial : null,
    ),
    [tab, N] = useState("Home"),
    [query, Q] = useState(""),
    [vehicle, V] = useState(2);
  function nav(next) {
    N(next);
    T(false);
    P(null);
    E("");
    Q("");
    window.scrollTo(0, 0);
  }
  function choose(k) {
    R(k);
    S(false);
    nav("Home");
    history.replaceState(null, "", k ? "?portal=" + k : location.pathname);
  }

  const [data, D] = useState(null),
    [signup, S] = useState(false),
    [shop, P] = useState(null),
    [msg, E] = useState(""),
    [busy, B] = useState(false),
    [settings, T] = useState(false);
  const seq = useRef(0),
    pending = useRef(false);
  const role = data?.role,
    owner = role === "owner",
    admin = role === "admin";
  async function send(op, body = {}, quiet = false) {
    if (pending.current) return false;
    const id = ++seq.current;
    if (!quiet) {
      pending.current = true;
      B(true);
      E("");
    }
    try {
      const r = await fetch(API + "/api", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + (localStorage.token || ""),
        },
        body: JSON.stringify({ op, ...body }),
      });
      if (seq.current !== id) return false;
      if (r.status === 401 || op === "logout") {
        delete localStorage.token;
        D(null);
        T(false);
        P(null);
        S(false);
        choose(null);
        if (op === "password") E("Password saved. Sign in again.");
        return true;
      }
      const result = await r.json();
      if (seq.current !== id) return false;
      if (!r.ok) throw Error(result.error || "Please retry.");
      if (op === "login" && portal && result.role !== portal) {
        await fetch(API + "/api", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + result.token,
          },
          body: JSON.stringify({ op: "logout" }),
        });
        E(
          "This login belongs to a different portal. Choose " +
            portals[result.role][0] +
            ".",
        );
        return false;
      }
      localStorage.token = result.token;
      D(result);
      if (op === "join") nav("Bookings");
      if (op === "add") {
        nav("Owners");
        E("Shop and owner account created.");
        window.scrollTo(0, 0);
      }
      if (!quiet && op !== "add") E("");
      if (quiet) E((old) => (old.startsWith("Connection lost") ? "" : old));
      return true;
    } catch (e) {
      E(quiet ? "Connection lost. Retrying…" : e.message);
      return false;
    } finally {
      if (!quiet) {
        pending.current = false;
        B(false);
      }
    }
  }
  useEffect(() => {
    if (localStorage.token) send("read");
    const timer = setInterval(() => {
      if (localStorage.token && !document.hidden) send("read", {}, true);
    }, 8000);
    return () => clearInterval(timer);
  }, []);
  const submit = (op) => async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    if ((await send(op, Object.fromEntries(new FormData(f)))) && op === "add")
      f.reset();
  };
  const selected = data?.shops.find((x) => x.id === shop);
  const active = data?.jobs.some((x) => x.stage < 3);
  const home = tab === "Home",
    shops = data?.shops || [],
    jobs = data?.jobs || [],
    main = shops[0];
  const tabs = admin
    ? [
        ["Home", LayoutDashboard],
        ["Owners", Users],
        ["Add shop", Plus],
      ]
    : owner
      ? [
          ["Home", House],
          ["Queue", ClipboardList],
          ["History", History],
        ]
      : [
          ["Home", House],
          ["Centres", MapPin],
          ["Bookings", Ticket],
        ];
  const title = !data
    ? signup
      ? "Customer registration"
      : portal
        ? portals[portal][0] + " " + (portal === "customer" ? "login" : "")
        : "Vehicle care, made easy."
    : selected
      ? "Join the queue"
      : settings
        ? "Change password"
        : home
          ? admin
            ? "Admin dashboard"
            : owner
              ? main.name
              : "Hello, " + data.username
          : tab;
  const search = query.trim().toLowerCase();
  const matches = shops
    .filter((s) =>
      [s.name, s.address, s.owner, s.ownerLogin]
        .join(" ")
        .toLowerCase()
        .includes(search),
    )
    .sort((a, b) => Number(b.open) - Number(a.open) || a.wait - b.wait);
  const list = (
    <>
      {shops.length > 0 && (
        <div className="search">
          <Search />
          <input
            aria-label="Search centres"
            placeholder="Search shops, areas or owners"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
        </div>
      )}
      {!matches.length && (
        <article className="empty">
          <Store />
          <h2>
            {shops.length
              ? "No matching centres"
              : admin
                ? "Add your first centre"
                : "No centres listed yet"}
          </h2>
          <p>
            {shops.length
              ? "Try a different shop or area."
              : admin
                ? "Create a shop and give its owner a login."
                : "Shops will appear here when the administrator adds them. You can explore services and prices now."}
          </p>
          {admin && !shops.length ? (
            <button onClick={() => nav("Add shop")}>Add shop and owner</button>
          ) : (
            <button
              className="alt"
              onClick={() => {
                Q("");
                send("read");
              }}
            >
              <RefreshCw /> Refresh centres
            </button>
          )}
        </article>
      )}
      {matches.map((s) => (
        <article key={s.id}>
          <Info s={s} />
          {admin ? (
            <div className="item">
              <UserRound />
              <div>
                <small>Owner username</small>
                <b>{s.ownerLogin}</b>
              </div>
            </div>
          ) : (
            <button
              disabled={active || !s.open}
              onClick={() => {
                P(s.id);
                window.scrollTo(0, 0);
              }}
            >
              {active
                ? "Already queued"
                : s.open
                  ? "View services"
                  : "Bookings paused"}
            </button>
          )}
        </article>
      ))}
    </>
  );
  const tickets = jobs.map((j) => (
    <Job
      key={j.id}
      j={j}
      shop={shops.find((x) => x.id === j.shop)}
      send={send}
      owner={owner}
    />
  ));
  const summary = (
    <Stats
      pairs={
        admin
          ? [
              ["Centres", shops.length],
              ["Open", shops.filter((x) => x.open).length],
              ["In queue", shops.reduce((n, s) => n + s.count, 0)],
            ]
          : owner
            ? [
                ["Waiting", jobs.filter((j) => j.stage === 0).length],
                ["In service", jobs.filter((j) => j.stage > 0).length],
                ["Est. wait", main.wait + " min"],
              ]
            : [
                ["Centres", shops.length],
                ["Open", shops.filter((x) => x.open).length],
                ["Active ticket", active ? "1" : "0"],
              ]
      }
    />
  );
  return (
    <>
      {intro&&<div className="intro" onClick={()=>endIntro(false)}><h1>WashConnect</h1><CarArt/><p>A fresh start for every journey</p><small>Tap to skip</small></div>}
      <header className={!data && !portal ? "welcome" : ""}>
        <div className="row">
          <b>
            <img src="/icon.png" width="36" alt="" />
            Wash<em>Connect</em>
          </b>
          {data ? (
            <button onClick={() => nav("Account")}>
              <UserRound />
              {admin ? "Admin" : owner ? "Owner" : "Customer"}
            </button>
          ) : portal ? (
            <button onClick={() => choose(null)}>
              <ArrowLeft />
              Portals
            </button>
          ) : null}
        </div>
        <h1>{title}</h1><small>{new Date().toLocaleString([], {dateStyle:"medium",timeStyle:"short"})}</small>
        {!data && !portal ? (
          <>
            <small>Compare wait times and join a queue before you leave.</small>
            <CarArt />
          </>
        ) : (
          <small>
            {data
              ? owner
                ? "Owner · " + data.username
                : admin
                  ? "Manage shops and owner access"
                  : "Customer · Vehicle care"
              : signup
                ? "Create your own login"
                : portals[portal][1]}
          </small>
        )}
      </header>
      <section>
        {msg && (
          <article className="notice" role="status" onClick={() => E("")}>
            {msg}
          </article>
        )}
        {data && portal && portal !== role && (
          <article>
            <h2>Switch accounts?</h2>
            <p>
              You are signed in as {data.username} ({role}).
            </p>
            <button
              onClick={async () => {
                const target = portal;
                if (await send("logout")) choose(target);
              }}
            >
              Sign out and open {portals[portal][0]}
            </button>
            <button className="alt" onClick={() => choose(null)}>
              Stay signed in
            </button>
          </article>
        )}
        {busy && (
          <article role="status">
            Connecting… The first request can take a minute.
          </article>
        )}
        {!data ? (
          !portal ? (
            <PortalPicker choose={choose} />
          ) : (
            <form
              key={portal + signup}
              onSubmit={submit(signup ? "signup" : "login")}
            >
              <h2>
                {signup
                  ? "New customer"
                  : portal === "owner"
                    ? "Shop owner sign-in"
                    : portal === "admin"
                      ? "Administrator sign-in"
                      : "Customer sign-in"}
              </h2>
              <p>
                {portal === "owner"
                  ? "Use the owner username and password your administrator created for your shop."
                  : portal === "admin"
                    ? "Sign in to create shops and assign owner accounts."
                    : signup
                      ? "Use letters, numbers, dots, dashes or underscores."
                      : "Book a service and track your vehicle."}
              </p>
              <Credentials />
              <button disabled={busy}>
                {signup ? "Create account" : "Sign in"}
              </button>
              {portal === "customer" && (
                <>
                  <button
                    type="button"
                    className="alt"
                    onClick={() => {
                      S(!signup);
                      E("");
                    }}
                  >
                    {signup ? "Back to sign in" : "Register as customer"}
                  </button>
                  <Google send={send} />
                </>
              )}
            </form>
          )
        ) : selected ? (
          <Booking
            s={selected}
            initialVehicle={vehicle}
            send={send}
            back={() => P(null)}
          />
        ) : settings ? (
          <form onSubmit={submit("password")}>
            <Field
              name="old"
              label="Current password"
              type="password"
              max={128}
            />
            <Field
              name="password"
              label="New password"
              type="password"
              max={128}
            />
            <button>Save password</button>
            <button type="button" className="alt" onClick={() => T(false)}>
              Back
            </button>
          </form>
        ) : tab === "Account" ? (
          <>
            <article>
              <h2>{data.username}</h2>
              <span className="tag">
                {admin ? "Administrator" : owner ? "Shop owner" : "Customer"}
              </span>
              <p>
                {admin
                  ? "Create shops and assign logins in Add shop."
                  : owner
                    ? main.name + " · " + main.address
                    : "View your queue and service history in Bookings."}
              </p>
              {data.hasPassword !== false && (
                <button className="alt" onClick={() => T(true)}>
                  Change password
                </button>
              )}
              <button onClick={() => send("logout")}>
                <LogOut />
                Sign out
              </button>
            </article>
            
          </>
        ) : admin ? (
          tab === "Add shop" ? (
            <form onSubmit={submit("add")}>
              <h2>Add shop and owner</h2>
              <p>The owner will use these credentials under Owner login.</p>
              <Field label="Shop name" name="name" />
              <Field label="Address" name="address" max={160} />
              <Field label="Owner name" name="owner" />
              <Credentials />
              <button disabled={busy}>Create shop and owner</button>
            </form>
          ) : (
            <>
              {home && (
                <article>
                  {summary}
                  <button onClick={() => nav("Add shop")}>
                    <Plus /> Add shop and owner
                  </button>
                </article>
              )}
              <h2>{home ? "Centre overview" : "Owner directory"}</h2>
              {!home && (
                <p>
                  Owners sign in at{" "}
                  <a href="/?portal=owner" target="_blank" rel="noopener">
                    Owner login
                  </a>{" "}
                  with the username shown below.
                </p>
              )}
              {list}
            </>
          )
        ) : owner ? (
          tab === "History" ? (
            <Recent data={data} />
          ) : (
            <>
              {home && (
                <article>
                  <span className="tag">
                    {main.open ? "Accepting bookings" : "Bookings paused"}
                  </span>
                  {summary}
                  <button onClick={() => nav("Queue")}>
                    Manage queue <ChevronRight />
                  </button>
                  <button
                    className="alt"
                    onClick={() => send("toggle", { shop: main.id })}
                  >
                    {main.open ? "Pause bookings" : "Resume bookings"}
                  </button>
                </article>
              )}
              {home&&<Pricing shop={main} send={send}/>}<h2>Live queue · {jobs.length}</h2>
              {jobs.length ? (
                tickets
              ) : (
                <article>
                  <Clock3 />
                  <h3>No vehicles waiting</h3>
                  <p>
                    New bookings appear here automatically. Start the first
                    vehicle to send a progress update.
                  </p>
                  <button className="alt" onClick={() => send("read")}>
                    Refresh queue
                  </button>
                </article>
              )}
              {home && (
                <article>
                  <Info s={main} />
                </article>
              )}
            </>
          )
        ) : tab === "Bookings" ? (
          <>
            {tickets}
            {!jobs.length && (
              <article>
                <h2>No active bookings</h2>
                <p>Choose a shop and service to get a ticket.</p>
                <button onClick={() => nav("Centres")}>Find a centre</button>
              </article>
            )}
            <Recent data={data} />
          </>
        ) : home ? (
          <>
            {active && tickets}
            <article className="drive">
              <CarArt />
              <h2>What do you drive?</h2>
              <p>Choose a vehicle to start booking.</p>
              <div className="grid">
                {vehicles.map((x, i) => (
                  <button
                    key={x}
                    aria-pressed={vehicle === i}
                    onClick={() => V(i)}
                  >
                    {x}
                  </button>
                ))}
              </div>
              <button onClick={() => nav(active ? "Bookings" : "Centres")}>
                {active ? "View booking" : "Find a centre"}
                <ChevronRight />
              </button>
            </article>
            {summary}
            
          </>
        ) : (
          <>
            {list}
            
          </>
        )}
      </section>
      {data && (
        <nav>
          {[...tabs, ["Account", UserRound]].map(([label, Icon]) => (
            <button
              key={label}
              aria-current={tab === label ? "page" : undefined}
              onClick={() => nav(label)}
            >
              <Icon />
              {label}
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
createRoot(document.querySelector("main")).render(<App />);
