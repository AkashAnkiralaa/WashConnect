const vehicles = [
    "2 wheels · Bike",
    "3 wheels · Auto",
    "4 wheels · Car",
    "6 wheels · Truck",
  ],
  services = ["Exterior wash", "Deep clean", "Routine service"],
  stages = ["Waiting", "In progress", "Final checks", "Ready for pickup"];
function seed() {
  return {
    shops: [
      ["Aqua Auto Spa", "Cheggur", "Ravi Kumar", 4.8],
      ["Shine Garage", "Kothur", "Anita Rao", 4.6],
      ["Blue Bay Motors", "Shadnagar", "Imran Ali", 4.9],
    ].map(([name, area, owner, rating], id) => ({
      id,
      name,
      area,
      owner,
      rating,
      open: true,
    })),
    jobs: [],
  };
}
function quote(v, s, model) {
  let big =
    v === 2 && /innova|fortuner|scorpio|safari|xuv700|suv|ertiga/i.test(model);
  return {
    price: ([100, 180, 300, 650][v] + (big ? 100 : 0)) * [1, 2, 4][s],
    mins: ([15, 20, 30, 50][v] + (big ? 10 : 0)) * [1, 2, 3][s],
  };
}
function remaining(j) {
  return j.stage === 3
    ? 0
    : j.stage === 2
      ? 5
      : j.stage === 1
        ? Math.max(5, j.mins - Math.floor((Date.now() - j.start) / 60000))
        : j.mins;
}
function check(ok, msg = "Access denied") {
  if (!ok) throw Object.assign(Error(msg), { safe: true });
}
function field(x) {
  check(
    typeof x === "string" && x.trim() && x.length <= 80,
    "Complete all fields (up to 80 characters)",
  );
  return x.trim();
}
function change(db, u, a) {
  let shop = db.shops[a.id],
    j = db.jobs.find((x) => x.key === a.key);
  if (a.op === "add") {
    check(u.role === "admin");
    let id = db.shops.length;
    db.shops.push({
      id,
      name: field(a.name),
      area: field(a.area),
      owner: field(a.owner),
      rating: null,
      open: true,
    });
    return;
  }
  check(shop && shop.id === a.id);
  let manages = u.role === "owner" && u.shop === a.id;
  if (a.op === "toggle") {
    check(manages);
    shop.open = !shop.open;
    return;
  }
  if (a.op === "join") {
    check(u.role === "customer" && shop.open, "Shop unavailable");
    check(
      !db.jobs.some((x) => x.user === u.name && x.stage < 3),
      "You already have an active ticket",
    );
    check([0, 1, 2, 3].includes(a.v) && [0, 1, 2].includes(a.s));
    let plate = field(a.plate).toUpperCase().replace(/[ -]/g, "");
    check(/^[A-Z0-9]{4,16}$/.test(plate), "Enter a valid registration number");
    check(
      !db.jobs.some((x) => x.plate === plate && x.stage < 3),
      "Vehicle already queued",
    );
    db.jobs.push({
      key: (db.next = (db.next || 100) + 1),
      id: a.id,
      user: u.name,
      model: field(a.model),
      plate,
      v: a.v,
      s: a.s,
      ...quote(a.v, a.s, a.model),
      stage: 0,
    });
    return;
  }
  check(
    j && j.id === a.id && j.stage === a.stage,
    "Ticket changed. Refresh and retry.",
  );
  if (a.op === "cancel") {
    check(
      j.stage === 0 &&
        (manages || (j.user === u.name && u.role === "customer")),
    );
    db.jobs.splice(db.jobs.indexOf(j), 1);
    return;
  }
  check(
    a.op === "advance" &&
      manages &&
      db.jobs.find((x) => x.id === a.id && x.stage < 3) === j,
    "Only the first vehicle can advance",
  );
  if (!j.stage) j.start = Date.now();
  j.stage++;
}
if (typeof module !== "undefined")
  module.exports = { seed, change, field, check, remaining };
