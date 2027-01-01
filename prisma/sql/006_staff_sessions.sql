-- One row per signed-in phone or browser. Only adds, so it is safe to run
-- again and while the older version is live.
BEGIN;
CREATE TABLE IF NOT EXISTS staff_sessions (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES gym_staff(user_id) ON DELETE CASCADE ON UPDATE CASCADE,
  created_at   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS staff_sessions_user_id_idx ON staff_sessions (user_id);
ALTER TABLE staff_sessions ENABLE ROW LEVEL SECURITY;
COMMIT;
