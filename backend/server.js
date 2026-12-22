require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const pool = require("./config/db");
const { insert, update, remove, toJson } = require("./db/tables");

const app = express();
app.use(cors());
app.use(express.json({ limit: "5mb" }));

// Wraps async handlers so rejected promises reach the error middleware
const wrap = fn => (req, res, next) => fn(req, res, next).catch(next);

const badRequest = message => Object.assign(new Error(message), { status: 400 });
const notFound = res => res.status(404).json({ error: "Not found" });

// Rejects ids that are not whole numbers before they reach the database
function toId(value) {
  if (!/^\d{1,9}$/.test(value)) throw badRequest("Invalid id");
  return Number(value);
}

// Checks the nested parts of an order, which the database stores as JSON
function checkOrder({ shippingAddress, items }) {
  const filled = v => typeof v === "string" && v.trim() !== "";
  if (shippingAddress !== undefined &&
      !["fullName", "phone", "address", "city", "state", "pincode"].every(k => filled(shippingAddress?.[k]))) {
    throw badRequest("Shipping address is incomplete");
  }
  if (items !== undefined && !(Array.isArray(items) && items.length && items.every(i =>
      filled(i?.name) && ["Laptop", "Accessory"].includes(i.productType) &&
      Number.isFinite(i.price) && i.qty >= 1))) {
    throw badRequest("Order items are invalid");
  }
}

// Generic CRUD routes for a table, addressed by _id
function crud(table, check = () => {}) {
  const router = express.Router();
  router.get("/", wrap(async (req, res) => {
    const { rows } = await pool.query(`SELECT * FROM ${table} ORDER BY "createdAt" DESC, id DESC`);
    res.json(rows.map(toJson));
  }));
  router.get("/:id", wrap(async (req, res) => {
    const { rows } = await pool.query(`SELECT * FROM ${table} WHERE id = $1`, [toId(req.params.id)]);
    if (!rows.length) return notFound(res);
    res.json(toJson(rows[0]));
  }));
  router.post("/", wrap(async (req, res) => {
    check(req.body || {});
    res.status(201).json(await insert(table, req.body));
  }));
  router.patch("/:id", wrap(async (req, res) => {
    check(req.body || {});
    const row = await update(table, "id", toId(req.params.id), req.body);
    if (!row) return notFound(res);
    res.json(row);
  }));
  router.delete("/:id", wrap(async (req, res) => {
    if (!(await remove(table, "id", toId(req.params.id)))) return notFound(res);
    res.json({ deleted: true });
  }));
  return router;
}

// Catalogue routes, addressed by the numeric productId the storefront uses.
// Laptops with isActive=false are hidden unless ?all=1 is passed (admin "removed" list).
function catalogue(table) {
  const router = express.Router();
  router.get("/", wrap(async (req, res) => {
    const where = table === "laptops" && !req.query.all ? `WHERE "isActive"` : "";
    const { rows } = await pool.query(`SELECT * FROM ${table} ${where} ORDER BY "productId"`);
    res.json(rows.map(toJson));
  }));
  router.post("/", wrap(async (req, res) => {
    // Admin-added products get ids >= 1000 so they never collide with the seed catalogue
    const { rows } = await pool.query(
      `SELECT COALESCE(MAX("productId") + 1, 1000) AS next FROM ${table} WHERE "productId" >= 1000`);
    res.status(201).json(await insert(table, { ...req.body, productId: rows[0].next }));
  }));
  router.patch("/:productId", wrap(async (req, res) => {
    const { productId, ...fields } = req.body || {};
    const row = await update(table, "productId", toId(req.params.productId), fields);
    if (!row) return notFound(res);
    res.json(row);
  }));
  router.delete("/:productId", wrap(async (req, res) => {
    if (!(await remove(table, "productId", toId(req.params.productId)))) return notFound(res);
    res.json({ deleted: true });
  }));
  return router;
}

app.get("/api/health", wrap(async (req, res) => {
  await pool.query("SELECT 1");
  res.json({ status: "ok", database: "connected" });
}));

app.use("/api/laptops", catalogue("laptops"));
app.use("/api/accessories", catalogue("accessories"));
app.use("/api/orders", crud("orders", checkOrder));
app.use("/api/contact", crud("contact_messages"));
app.use("/api/repairs", crud("repair_bookings"));

app.post("/api/admin/login", wrap(async (req, res) => {
  const { username, password } = req.body || {};
  const { rows } = await pool.query("SELECT username, password FROM admins WHERE username = $1", [username]);
  const admin = rows[0];
  if (!admin || !(await bcrypt.compare(password || "", admin.password))) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  res.json({ success: true, username: admin.username });
}));

// Serve the static frontend from the project root
app.use(express.static(path.join(__dirname, "..")));

app.use((err, req, res, next) => {
  // Postgres codes 22xxx (bad value) and 23xxx (constraint broken) are the client's fault
  const status = err.status || (/^2[23]/.test(err.code) ? 400 : 500);
  if (status === 500) console.error(err);
  res.status(status).json({ error: err.message });
});

// Vercel imports the app (see /api/index.js); running this file directly starts a local server
if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  pool.query("SELECT 1")
    .then(() => app.listen(PORT, () => console.log(`Connected to database. Server running on http://localhost:${PORT}`)))
    .catch(err => {
      console.error("Failed to connect to the database:", err.message || err.code);
      process.exit(1);
    });
}

module.exports = app;
