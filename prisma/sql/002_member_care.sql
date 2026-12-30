-- Money owed, blood group and when a member was last messaged.
-- Only adds columns, so it is safe to run again and while the older version is live.
ALTER TABLE members ADD COLUMN IF NOT EXISTS balance_due DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE members ADD COLUMN IF NOT EXISTS blood_group TEXT;
ALTER TABLE members ADD COLUMN IF NOT EXISTS last_contacted_on DATE;
