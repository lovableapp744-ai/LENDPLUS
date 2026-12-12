require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: true }, max: 2, connectionTimeoutMillis: 10000 });
  try {
    const schema = fs.readFileSync(path.join(__dirname, "../database/schema.sql"), "utf8");
    await pool.query(schema);
    await pool.query("CREATE TABLE IF NOT EXISTS schema_migrations (migration_name VARCHAR(200) PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
    const dir = path.join(__dirname, "../database/migrations");
    const files = fs.readdirSync(dir).filter(name => name.endsWith(".sql") && name[0] >= "0" && name[0] <= "9").sort();
    for (const name of files) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const existing = await client.query("SELECT 1 FROM schema_migrations WHERE migration_name = $1", [name]);
        if (existing.rowCount) { await client.query("ROLLBACK"); console.log("Already applied:", name); continue; }
        await client.query(fs.readFileSync(path.join(dir, name), "utf8"));
        await client.query("INSERT INTO schema_migrations (migration_name) VALUES ($1)", [name]);
        await client.query("COMMIT"); console.log("Applied:", name);
      } catch (error) { await client.query("ROLLBACK"); throw new Error("Migration " + name + " failed: " + error.message); }
      finally { client.release(); }
    }
    console.log("FASTLEND database migrations complete.");
  } finally { await pool.end(); }
}
main().catch(error => { console.error(error.message); process.exit(1); });
