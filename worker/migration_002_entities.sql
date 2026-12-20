-- FieldNote AI — Migration 002: Business -> Contacts (1..N) -> Visits hierarchy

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

ALTER TABLE visits ADD COLUMN business_id TEXT;
ALTER TABLE visits ADD COLUMN contact_id TEXT;
ALTER TABLE visits ADD COLUMN contact_name TEXT;
ALTER TABLE visits ADD COLUMN location_spoken TEXT;
ALTER TABLE visits ADD COLUMN phone_spoken TEXT;
