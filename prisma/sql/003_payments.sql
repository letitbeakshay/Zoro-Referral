-- Money received, with the day it came in. Only adds a table, so it is safe to
-- run again and while the older version is live.
BEGIN;
CREATE TABLE IF NOT EXISTS payments (
  id            TEXT PRIMARY KEY,
  gym_id        TEXT NOT NULL REFERENCES gyms(id) ON DELETE CASCADE ON UPDATE CASCADE,
  member_id     TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE ON UPDATE CASCADE,
  membership_id TEXT REFERENCES memberships(id) ON DELETE CASCADE ON UPDATE CASCADE,
  kind          TEXT NOT NULL,
  amount        DECIMAL(10,2) NOT NULL,
  paid_on       DATE NOT NULL,
  created_at    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS payments_gym_id_paid_on_idx ON payments (gym_id, paid_on);
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
COMMIT;
