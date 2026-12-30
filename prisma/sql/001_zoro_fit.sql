-- Zoro Fit: adds gyms, staff, leads and memberships next to the referral tables.
-- Additive: no existing row is deleted. Safe to run more than once.
--
--   npx prisma db execute --schema prisma/schema.prisma --file prisma/sql/001_zoro_fit.sql
--
-- On a brand new, empty database run `npx prisma db push` first.
BEGIN;

DO $$
BEGIN
  IF (SELECT data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'members' AND column_name = 'id') IS DISTINCT FROM 'text' THEN
    RAISE EXCEPTION 'members.id must exist and be text. Create the tables with "npx prisma db push", not supabase_schema.sql.';
  END IF;
END $$;

-- Gyms ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gyms (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  timezone    TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  created_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO gyms (id, name)
VALUES ('default', COALESCE((SELECT gym_name FROM settings WHERE id = 'default'), 'Zoro Gym'))
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS gym_staff (
  user_id     TEXT PRIMARY KEY,
  gym_id      TEXT NOT NULL REFERENCES gyms(id) ON DELETE CASCADE ON UPDATE CASCADE,
  email       TEXT NOT NULL,
  created_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS gym_staff_gym_id_idx ON gym_staff(gym_id);

-- Members ------------------------------------------------------------------
ALTER TABLE members
  ADD COLUMN IF NOT EXISTS avatar        TEXT,
  ADD COLUMN IF NOT EXISTS gym_id        TEXT,
  ADD COLUMN IF NOT EXISTS gender        TEXT,
  ADD COLUMN IF NOT EXISTS date_of_birth DATE,
  ADD COLUMN IF NOT EXISTS joined_on     DATE,
  ADD COLUMN IF NOT EXISTS notes         TEXT,
  ADD COLUMN IF NOT EXISTS plan_name     TEXT,
  ADD COLUMN IF NOT EXISTS expires_on    DATE;
UPDATE members SET gym_id = 'default' WHERE gym_id IS NULL;
ALTER TABLE members ALTER COLUMN gym_id SET NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'members_gym_id_fkey') THEN
    ALTER TABLE members ADD CONSTRAINT members_gym_id_fkey
      FOREIGN KEY (gym_id) REFERENCES gyms(id) ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- Store Indian mobiles as 10 digits, as the app now does on every save.
UPDATE members m SET phone = RIGHT(m.phone, 10)
WHERE m.phone ~ '^[+]?91[6-9][0-9]{9}$'
  AND NOT EXISTS (SELECT 1 FROM members o WHERE o.phone = RIGHT(m.phone, 10));

-- A phone number is unique within a gym, no longer across every gym.
CREATE UNIQUE INDEX IF NOT EXISTS members_gym_id_phone_key ON members(gym_id, phone);
ALTER TABLE members DROP CONSTRAINT IF EXISTS members_phone_key;
DROP INDEX IF EXISTS members_phone_key;
CREATE INDEX IF NOT EXISTS members_gym_id_expires_on_idx ON members(gym_id, expires_on);

-- Memberships --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS memberships (
  id          TEXT PRIMARY KEY,
  gym_id      TEXT NOT NULL REFERENCES gyms(id) ON DELETE CASCADE ON UPDATE CASCADE,
  member_id   TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE ON UPDATE CASCADE,
  plan_name   TEXT NOT NULL,
  starts_on   DATE NOT NULL,
  ends_on     DATE NOT NULL,
  amount      DECIMAL(10, 2),
  created_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS memberships_member_id_ends_on_idx ON memberships(member_id, ends_on);
CREATE INDEX IF NOT EXISTS memberships_gym_id_idx ON memberships(gym_id);

-- Leads --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS leads (
  id                   TEXT PRIMARY KEY,
  gym_id               TEXT NOT NULL REFERENCES gyms(id) ON DELETE CASCADE ON UPDATE CASCADE,
  name                 TEXT NOT NULL,
  phone                TEXT NOT NULL,
  source               TEXT NOT NULL DEFAULT 'Walk-in',
  interest             TEXT NOT NULL DEFAULT 'medium',
  status               TEXT NOT NULL DEFAULT 'open',
  notes                TEXT,
  follow_up_on         DATE,
  converted_member_id  TEXT REFERENCES members(id) ON DELETE SET NULL ON UPDATE CASCADE,
  created_at           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS leads_gym_id_status_follow_up_on_idx ON leads(gym_id, status, follow_up_on);

-- Notifications and audit log ----------------------------------------------
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS gym_id TEXT;
UPDATE notifications SET gym_id = 'default' WHERE gym_id IS NULL;
ALTER TABLE notifications ALTER COLUMN gym_id SET NOT NULL;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS gym_id TEXT;
UPDATE audit_logs SET gym_id = 'default' WHERE gym_id IS NULL;
ALTER TABLE audit_logs ALTER COLUMN gym_id SET NOT NULL;

-- Everyone who can already sign in works at the first gym. This only happens
-- while gym_staff is empty, so a later re-run never grants anyone access.
DO $$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gym_staff) THEN
    INSERT INTO gym_staff (user_id, gym_id, email)
    SELECT id::text, 'default', COALESCE(email, '') FROM auth.users;
  END IF;
END $$;

-- The app reads these tables through Prisma on the server only. Row level
-- security with no policies closes them to the public Supabase API key.
ALTER TABLE gyms          ENABLE ROW LEVEL SECURITY;
ALTER TABLE gym_staff     ENABLE ROW LEVEL SECURITY;
ALTER TABLE members       ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships   ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads         ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals     ENABLE ROW LEVEL SECURITY;
ALTER TABLE rewards       ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings      ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs    ENABLE ROW LEVEL SECURITY;

-- Lets the previously deployed version, which doesn't know about gyms, keep
-- inserting rows until the new one is live. Drop these before adding a second gym.
ALTER TABLE members       ALTER COLUMN gym_id SET DEFAULT 'default';
ALTER TABLE notifications ALTER COLUMN gym_id SET DEFAULT 'default';
ALTER TABLE audit_logs    ALTER COLUMN gym_id SET DEFAULT 'default';

COMMIT;
