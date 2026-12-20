const { seed, field, check } = require("./web/core");
const crypto = require("node:crypto");
const hash = require("node:util").promisify(crypto.scrypt);
let pool;
if (process.env.NODE_ENV === "test") {
  const db = new (require("@electric-sql/pglite").PGlite)();
  pool = {
    query: (...args) => db.query(...args),
    transaction: (fn) => db.transaction(fn),
  };
} else if (process.env.DATABASE_URL) {
  const url = new URL(process.env.DATABASE_URL);
  url.search = "";
  pool = new (require("pg").Pool)({
    connectionString: url.href,
    max: 4,
    connectionTimeoutMillis: 10000,
    ssl: {
      rejectUnauthorized: true,
      ...(process.env.DB_CA
        ? { ca: process.env.DB_CA.replace(/\\n/g, "\n") }
        : {}),
    },
  });
  pool.on("error", () => console.error("Database connection interrupted"));
  pool.transaction = async (fn) => {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      const data = await fn(c);
      await c.query("COMMIT");
      return data;
    } catch (err) {
      await c.query("ROLLBACK");
      throw err;
    } finally {
      c.release();
    }
  };
}
async function account(c, name, pw, role, shop = null) {
  name = field(name);
  check(
    typeof pw === "string" && pw.length >= 10 && pw.length <= 80,
    "Use 10–80 password characters",
  );
  const salt = crypto.randomBytes(16).toString("hex");
  const result = await c.query(
    "INSERT INTO washconnect.users VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING name",
    [name, salt + (await hash(pw, salt, 32)).toString("hex"), role, shop],
  );
  check(result.rows.length, "Username taken");
}
async function initialize() {
  await pool.transaction(async (c) => {
    // A scoped production role can use the pre-provisioned schema without database-wide CREATE.
    if (
      !(await c.query("SELECT 1 FROM pg_namespace WHERE nspname='washconnect'"))
        .rows.length
    ) {
      await c.query("CREATE SCHEMA washconnect");
      await c.query("REVOKE ALL ON SCHEMA washconnect FROM PUBLIC");
    }
    await c.query(
      "CREATE TABLE IF NOT EXISTS washconnect.users(name text PRIMARY KEY,pw text NOT NULL,role text NOT NULL,shop integer)",
    );
    await c.query(
      "CREATE TABLE IF NOT EXISTS washconnect.state(id integer PRIMARY KEY,data jsonb NOT NULL)",
    );
    const r = await c.query(
      "INSERT INTO washconnect.state VALUES(1,$1) ON CONFLICT DO NOTHING RETURNING id",
      [JSON.stringify(seed())],
    );
    if (r.rows.length) {
      await account(c, "admin", process.env.ADMIN_PASSWORD, "admin");
      for (let i = 1; i <= 3; i++)
        await account(
          c,
          "owner" + i,
          process.env["OWNER" + i + "_PASSWORD"],
          "owner",
          i - 1,
        );
    }
  });
}
module.exports = { pool, account, initialize, hash };
