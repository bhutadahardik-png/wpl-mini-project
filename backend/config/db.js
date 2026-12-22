const { Pool } = require("pg");

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing. Copy .env.example to .env and paste your Neon connection string.");
  process.exit(1);
}

// Neon's strings say sslmode=require; pg treats that as verify-full and warns, so say it explicitly
const connectionString = process.env.DATABASE_URL.replace("sslmode=require", "sslmode=verify-full");

const pool = new Pool({ connectionString });

// Neon closes idle connections; without this handler that would crash the server
pool.on("error", err => console.error("Database connection dropped:", err.message));

module.exports = pool;
