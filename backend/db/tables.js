const pool = require("../config/db");

// Columns a request is allowed to write. Anything else in the body is ignored.
const PRODUCT = ["productId", "name", "brand", "price", "originalPrice", "rating", "reviewsCount", "category", "image", "stock"];

const TABLES = {
  laptops: [...PRODUCT, "processor", "processorSeries", "ram", "ramNum", "storage", "storageNum",
    "displaySize", "os", "badge", "description", "isActive"],
  accessories: PRODUCT,
  orders: ["orderId", "customerName", "email", "phone", "shippingAddress", "items",
    "paymentMethod", "totalAmount", "status", "notes"],
  contact_messages: ["name", "email", "phone", "subject", "message", "status"],
  repair_bookings: ["name", "phone", "laptopModel", "issueType", "description", "status"]
};

const JSON_COLUMNS = ["shippingAddress", "items"];

// Returns [quoted column names, values] for the allowed fields present in data
function pick(table, data = {}) {
  const keys = TABLES[table].filter(k => data[k] !== undefined);
  const values = keys.map(k => (JSON_COLUMNS.includes(k) && data[k] !== null ? JSON.stringify(data[k]) : data[k]));
  return [keys.map(k => `"${k}"`), values];
}

// The frontend identifies records by a string "_id"
const toJson = row => {
  if (!row) return null;
  const { id, ...rest } = row;
  return { _id: String(id), ...rest };
};

async function insert(table, data, db = pool) {
  const [cols, values] = pick(table, data);
  const sql = cols.length
    ? `INSERT INTO ${table} (${cols}) VALUES (${cols.map((_, i) => `$${i + 1}`)}) RETURNING *`
    : `INSERT INTO ${table} DEFAULT VALUES RETURNING *`;
  const { rows } = await db.query(sql, values);
  return toJson(rows[0]);
}

// `keyColumn` is always a constant from our own code, never user input
async function update(table, keyColumn, keyValue, data) {
  const [cols, values] = pick(table, data);
  const sets = [...cols.map((c, i) => `${c} = $${i + 2}`), `"updatedAt" = now()`];
  const { rows } = await pool.query(
    `UPDATE ${table} SET ${sets} WHERE "${keyColumn}" = $1 RETURNING *`, [keyValue, ...values]);
  return toJson(rows[0]);
}

async function remove(table, keyColumn, keyValue) {
  const { rowCount } = await pool.query(`DELETE FROM ${table} WHERE "${keyColumn}" = $1`, [keyValue]);
  return rowCount > 0;
}

module.exports = { insert, update, remove, toJson };
