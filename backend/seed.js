require("dotenv").config();
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const bcrypt = require("bcryptjs");
const pool = require("./config/db");
const { insert } = require("./db/tables");

// Load the catalogue from the frontend's js/data.js so there's a single source of truth
function loadFrontendCatalogue() {
  const code = fs.readFileSync(path.join(__dirname, "..", "js", "data.js"), "utf8");
  const sandbox = { localStorage: { getItem: () => null }, console };
  vm.runInNewContext(`${code}\nthis.__out = { LAPTOPS: LAPTOPS_SEED, ACCESSORIES };`, sandbox);
  return sandbox.__out;
}

async function seed() {
  await pool.query(fs.readFileSync(path.join(__dirname, "db", "schema.sql"), "utf8"));

  const { LAPTOPS, ACCESSORIES } = loadFrontendCatalogue();
  const toRow = ({ id, ...rest }) => ({ ...rest, productId: id, stock: 10 });
  const hash = await bcrypt.hash("admin123", 10);

  // One transaction: a failed seed leaves the existing catalogue untouched
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM laptops");
    await client.query("DELETE FROM accessories");
    for (const laptop of LAPTOPS) await insert("laptops", toRow(laptop), client);
    for (const accessory of ACCESSORIES) await insert("accessories", toRow(accessory), client);
    await client.query(
      `INSERT INTO admins (username, password) VALUES ('admin', $1)
       ON CONFLICT (username) DO UPDATE SET password = EXCLUDED.password, "updatedAt" = now()`, [hash]);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  console.log(`Seeded ${LAPTOPS.length} laptops, ${ACCESSORIES.length} accessories, admin user "admin"`);
  await pool.end();
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
