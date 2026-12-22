-- TechNest database schema (PostgreSQL / Neon). Safe to run more than once.
-- Column names are quoted camelCase so rows match the JSON the frontend expects.

CREATE TABLE IF NOT EXISTS laptops (
  id              SERIAL PRIMARY KEY,
  "productId"     INTEGER NOT NULL UNIQUE,          -- numeric id used by the storefront
  name            TEXT NOT NULL CHECK (btrim(name) <> ''),
  brand           TEXT NOT NULL CHECK (btrim(brand) <> ''),
  processor       TEXT NOT NULL,
  "processorSeries" TEXT NOT NULL,
  ram             TEXT NOT NULL,                    -- display label, e.g. "16GB RAM"
  "ramNum"        INTEGER NOT NULL,                 -- numeric GB, used for filtering
  storage         TEXT NOT NULL,
  "storageNum"    INTEGER NOT NULL,
  price           DOUBLE PRECISION NOT NULL CHECK (price >= 0),
  "originalPrice" DOUBLE PRECISION NOT NULL CHECK ("originalPrice" >= 0),
  rating          DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (rating BETWEEN 0 AND 5),
  "reviewsCount"  INTEGER NOT NULL DEFAULT 0,
  category        TEXT NOT NULL CHECK (category IN ('Ultrabook','Professional','Business','Gaming','Student')),
  "displaySize"   TEXT NOT NULL,
  os              TEXT NOT NULL,
  badge           TEXT,
  description     TEXT,
  image           TEXT,
  stock           INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  "isActive"      BOOLEAN NOT NULL DEFAULT TRUE,    -- false = removed from storefront
  "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS accessories (
  id              SERIAL PRIMARY KEY,
  "productId"     INTEGER NOT NULL UNIQUE,
  name            TEXT NOT NULL CHECK (btrim(name) <> ''),
  price           DOUBLE PRECISION NOT NULL CHECK (price >= 0),
  "originalPrice" DOUBLE PRECISION NOT NULL CHECK ("originalPrice" >= 0),
  category        TEXT NOT NULL CHECK (category IN ('Peripherals','Adapters','Storage','Stands','Audio','Cooling','Bags')),
  brand           TEXT NOT NULL CHECK (btrim(brand) <> ''),
  rating          DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (rating BETWEEN 0 AND 5),
  "reviewsCount"  INTEGER NOT NULL DEFAULT 0,
  image           TEXT,
  stock           INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE,
  password    TEXT NOT NULL,                        -- bcrypt hash only
  phone       TEXT,
  addresses   JSONB NOT NULL DEFAULT '[]',
  role        TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS carts (
  id          SERIAL PRIMARY KEY,
  "userId"    INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  items       JSONB NOT NULL DEFAULT '[]',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id                SERIAL PRIMARY KEY,
  "orderId"         TEXT NOT NULL UNIQUE,           -- e.g. "TN-894201"
  "userId"          INTEGER REFERENCES users(id) ON DELETE SET NULL,  -- null for guest checkout
  "customerName"    TEXT NOT NULL CHECK (btrim("customerName") <> ''),
  email             TEXT NOT NULL CHECK (btrim(email) <> ''),
  phone             TEXT NOT NULL CHECK (btrim(phone) <> ''),
  "shippingAddress" JSONB NOT NULL,
  items             JSONB NOT NULL CHECK (jsonb_typeof(items) = 'array' AND items <> '[]'::jsonb),
  "paymentMethod"   TEXT NOT NULL CHECK ("paymentMethod" IN ('UPI / QR Code','Credit / Debit Card','Net Banking','Cash on Delivery')),
  "totalAmount"     DOUBLE PRECISION NOT NULL CHECK ("totalAmount" >= 0),
  status            TEXT NOT NULL DEFAULT 'Processing' CHECK (status IN ('Processing','Shipped','Delivered','Cancelled')),
  notes             TEXT,
  "createdAt"       TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt"       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL CHECK (btrim(name) <> ''),
  email       TEXT NOT NULL CHECK (btrim(email) <> ''),
  phone       TEXT NOT NULL CHECK (btrim(phone) <> ''),
  subject     TEXT,
  message     TEXT NOT NULL CHECK (btrim(message) <> ''),
  status      TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New','Responded')),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS repair_bookings (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL CHECK (btrim(name) <> ''),
  phone         TEXT NOT NULL CHECK (btrim(phone) <> ''),
  "laptopModel" TEXT NOT NULL CHECK (btrim("laptopModel") <> ''),
  "issueType"   TEXT NOT NULL CHECK (btrim("issueType") <> ''),
  description   TEXT,
  status        TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','In Progress','Completed')),
  "createdAt"   TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt"   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admins (
  id          SERIAL PRIMARY KEY,
  username    TEXT NOT NULL UNIQUE,
  password    TEXT NOT NULL,                        -- bcrypt hash only
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
