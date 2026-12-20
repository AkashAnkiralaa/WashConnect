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
function Booking({ s, send, back }) {
  const [v, V] = useState(2),
    [svi, S] = useState(0),
    [model, M] = useState("");
  const big =
    v === 2 && /innova|fortuner|scorpio|safari|xuv700|suv|ertiga/i.test(model);
  const price = ([100, 180, 300, 650][v] + (big ? 100 : 0)) * [1, 2, 4][svi],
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
        <p>₹{price} · Pay directly at the shop</p>
        <button disabled={!s.open}>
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
        if (!alive || !google) return;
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
function App() {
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
        if (op === "password") E("Password saved. Sign in again.");
        return true;
      }
      const result = await r.json();
      if (seq.current !== id) return false;
      if (!r.ok) throw Error(result.error || "Please retry.");
      localStorage.token = result.token;
      D(result);
      if (op === "join") P(null);
      if (op === "add") {
        E("Shop and owner account created.");
        window.scrollTo(0, 0);
      }
      if (!quiet && op !== "add") E("");
      if (quiet) E((old) => (old.startsWith("Connection lost") ? "" : old));
      return true;
    } catch (e) {
      E(
        quiet
          ? "Connection lost. Retrying…"
          : e.message + " Please check your connection.",
      );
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
  const title = settings
    ? "Change password"
    : admin
      ? "Manage centres"
      : owner
        ? "Shop queue"
        : selected
          ? "Join the queue"
          : data
            ? "Find a centre"
            : signup
              ? "Create an account"
              : "Welcome back";
  return (
    <>
      <header>
        <div className="row">
          <b>
            <img src="/icon.png" width="36" alt="" />
            Wash<em>Connect</em>
          </b>
          {data && <button onClick={() => send("logout")}>Sign out</button>}
        </div>
        <h1>{title}</h1>
        <small>
          {data ? data.username + " · " + role : "Vehicle care and live queues"}
        </small>
      </header>
      <section>
        {msg && (
          <article role="status" onClick={() => E("")}>
            {msg}
          </article>
        )}
        {busy && (
          <article>Connecting… The first request may take a minute.</article>
        )}
        {!data ? (
          <form
            key={signup ? "signup" : "login"}
            onSubmit={submit(signup ? "signup" : "login")}
          >
            <h2>{signup ? "Customer registration" : "Sign in"}</h2>
            <p>
              {signup
                ? "Choose your customer login."
                : "Customers, shop owners and administrator"}
            </p>
            <Credentials />
            <button disabled={busy}>
              {signup ? "Create account" : "Sign in"}
            </button>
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
          </form>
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
          </form>
        ) : selected ? (
          <Booking s={selected} send={send} back={() => P(null)} />
        ) : (
          <>
            {admin && (
              <form onSubmit={submit("add")}>
                <h2>Add shop and owner</h2>
                <p>
                  Create a login for this shop. Share it privately with the
                  owner.
                </p>
                <Field name="name" label="Shop name" />
                <Field name="address" label="Address" max={160} />
                <Field name="owner" label="Owner name" />
                <Credentials />
                <button disabled={busy}>Add shop</button>
              </form>
            )}
            {owner && (
              <article>
                <Info s={data.shops[0]} />
                <button
                  className="alt"
                  onClick={() => send("toggle", { shop: data.shops[0].id })}
                >
                  {data.shops[0].open ? "Pause" : "Resume"} bookings
                </button>
              </article>
            )}
            {owner && !data.jobs.length && (
              <article>No vehicles waiting</article>
            )}
            {data.jobs.map((j) => (
              <Job
                key={j.id}
                j={j}
                shop={data.shops.find((s) => s.id === j.shop)}
                owner={owner}
                send={send}
              />
            ))}
            {!data.shops.length && (
              <article>
                {admin
                  ? "Your first centre will appear here."
                  : "No centres listed yet. Please check back soon."}
              </article>
            )}
            {!owner &&
              data.shops.map((s) => (
                <article key={s.id}>
                  <Info s={s} />
                  {!admin && (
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
                          ? "View services →"
                          : "Bookings paused"}
                    </button>
                  )}
                </article>
              ))}
          </>
        )}
        {data && !shop && !data.username.startsWith("google:") && (
          <button
            className="alt"
            onClick={() => {
              T(!settings);
              E("");
              window.scrollTo(0, 0);
            }}
          >
            {settings ? "Back" : "Change password"}
          </button>
        )}
      </section>
    </>
  );
}
createRoot(document.querySelector("main")).render(<App />);
