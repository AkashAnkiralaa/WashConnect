const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const origin = "http://127.0.0.1:8139";
const pw = require("node:crypto").randomUUID();
const child = spawn(process.execPath, ["server.cjs"], {
  env: {
    ...process.env,
    NODE_ENV: "test",
    PORT: 8139,
    ADMIN_PASSWORD: pw,
    OWNER1_PASSWORD: pw,
    OWNER2_PASSWORD: pw,
    OWNER3_PASSWORD: pw,
  },
  stdio: "inherit",
});
async function api(body, token = "", expected = 200) {
  const r = await fetch(origin + "/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: token },
    body: JSON.stringify(body),
  });
  assert.equal(r.status, expected);
  return r.json();
}
async function test() {
  for (let i = 0; i < 100; i++) {
    if (
      await fetch(origin + "/health")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  const login = async (login, op = "login") =>
    (await api({ op, login, pw })).token;
  const user = await login("driver", "signup"),
    other = await login("another", "signup"),
    owner = await login("owner1"),
    admin = await login("admin");
  const join = {
    op: "join",
    v: 2,
    s: 0,
    id: 0,
    model: "Swift",
    plate: "TS01AB1234",
  };
  const j = (await api(join, user)).db.jobs[0];
  await api(join, other, 400);
  assert(
    !JSON.stringify(await api({ op: "read" }, other)).includes(join.plate),
  );
  const advance = { op: "advance", id: 0, key: j.key, stage: 0 };
  await api(advance, user, 400);
  await api(advance, await login("owner2"), 400);
  for (let stage = 0; stage < 3; stage++)
    await api({ ...advance, stage }, owner);
  assert.equal((await api({ op: "read" }, user)).db.jobs[0].stage, 3);
  const add = {
    op: "add",
    name: "Test",
    owner: "Owner",
    area: "Test area",
    login: "owner4",
    pw,
  };
  await api(add, user, 400);
  await api({ ...add, login: "owner1" }, admin, 400);
  assert.equal((await api(add, admin)).db.shops.length, 4);
  await login("owner4");
  console.log("Queue, privacy, permissions and transaction tests passed");
}
test().finally(() => child.kill());
