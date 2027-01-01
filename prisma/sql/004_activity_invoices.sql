-- Activity log and invoices. Only adds tables and columns, so it is safe to
-- run again and while the older version is live.
BEGIN;
ALTER TABLE gyms ADD COLUMN IF NOT EXISTS invoice_name TEXT;
ALTER TABLE gyms ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE gyms ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS method TEXT;

CREATE TABLE IF NOT EXISTS activities (
  id         TEXT PRIMARY KEY,
  gym_id     TEXT NOT NULL REFERENCES gyms(id) ON DELETE CASCADE ON UPDATE CASCADE,
  lead_id    TEXT REFERENCES leads(id) ON DELETE CASCADE ON UPDATE CASCADE,
  member_id  TEXT REFERENCES members(id) ON DELETE CASCADE ON UPDATE CASCADE,
  kind       TEXT NOT NULL,
  body       TEXT,
  created_by TEXT NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS activities_lead_id_created_at_idx ON activities (lead_id, created_at);
CREATE INDEX IF NOT EXISTS activities_member_id_created_at_idx ON activities (member_id, created_at);
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS invoices (
  id             TEXT PRIMARY KEY,
  gym_id         TEXT NOT NULL REFERENCES gyms(id) ON DELETE CASCADE ON UPDATE CASCADE,
  number         INTEGER NOT NULL,
  member_id      TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE ON UPDATE CASCADE,
  membership_id  TEXT REFERENCES memberships(id) ON DELETE SET NULL ON UPDATE CASCADE,
  bill_name      TEXT NOT NULL,
  bill_phone     TEXT NOT NULL,
  bill_member_id TEXT,
  plan_name      TEXT NOT NULL,
  starts_on      DATE NOT NULL,
  ends_on        DATE NOT NULL,
  total          DECIMAL(10,2) NOT NULL,
  due            DECIMAL(10,2) NOT NULL DEFAULT 0,
  method         TEXT,
  issued_on      DATE NOT NULL,
  cancelled_at   TIMESTAMP(3),
  created_at     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS invoices_gym_id_number_key ON invoices (gym_id, number);
CREATE UNIQUE INDEX IF NOT EXISTS invoices_membership_id_key ON invoices (membership_id);
CREATE INDEX IF NOT EXISTS invoices_member_id_idx ON invoices (member_id);
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
COMMIT;
