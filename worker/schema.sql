-- FieldNote AI — Cloudflare D1 Schema (Zero mock data)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('visitor', 'manager')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS businesses (
  id TEXT PRIMARY KEY,
  business_key TEXT NOT NULL,
  name TEXT NOT NULL,
  location TEXT,
  industry TEXT NOT NULL DEFAULT 'general',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_businesses_key ON businesses(business_key);

CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  name TEXT NOT NULL,
  designation TEXT,
  phones_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  FOREIGN KEY (business_id) REFERENCES businesses(id)
);

CREATE INDEX IF NOT EXISTS idx_contacts_business ON contacts(business_id);

CREATE TABLE IF NOT EXISTS visits (
  id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  visitor_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  business_id TEXT,
  contact_id TEXT,
  contact_name TEXT,
  location_spoken TEXT,
  phone_spoken TEXT,
  host_key TEXT,
  client_name TEXT,
  role TEXT NOT NULL DEFAULT 'general',
  visit_type TEXT,
  language_detected TEXT DEFAULT 'hinglish',
  transcript TEXT NOT NULL,
  summary TEXT NOT NULL,
  promises_json TEXT NOT NULL DEFAULT '[]',
  host_promises_json TEXT NOT NULL DEFAULT '[]',
  visitor_promises_json TEXT NOT NULL DEFAULT '[]',
  speaker_turns_json TEXT NOT NULL DEFAULT '[]',
  speaker_mode TEXT DEFAULT 'single',
  duration_seconds REAL,
  order_items_json TEXT NOT NULL DEFAULT '[]',
  risks_json TEXT NOT NULL DEFAULT '[]',
  next_action TEXT,
  due_date TEXT,
  sentiment TEXT NOT NULL DEFAULT 'neutral',
  confidence_flags_json TEXT NOT NULL DEFAULT '[]',
  follow_up_message_hi_en TEXT DEFAULT '',
  follow_up_message_en TEXT DEFAULT '',
  previous_visit_context_json TEXT,
  FOREIGN KEY (visitor_id) REFERENCES users(id),
  FOREIGN KEY (business_id) REFERENCES businesses(id),
  FOREIGN KEY (contact_id) REFERENCES contacts(id)
);

CREATE INDEX IF NOT EXISTS idx_visits_visitor_created ON visits(visitor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_visits_host_created ON visits(host_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_visits_business_created ON visits(business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_visits_created ON visits(created_at DESC);
