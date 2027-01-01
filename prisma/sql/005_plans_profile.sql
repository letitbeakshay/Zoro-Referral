-- The gym's plans, and a name and picture for each staff login. Only adds, so
-- it is safe to run again and while the older version is live.
BEGIN;
ALTER TABLE gym_staff ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE gym_staff ADD COLUMN IF NOT EXISTS avatar TEXT;

CREATE TABLE IF NOT EXISTS plans (
  id         TEXT PRIMARY KEY,
  gym_id     TEXT NOT NULL REFERENCES gyms(id) ON DELETE CASCADE ON UPDATE CASCADE,
  name       TEXT NOT NULL,
  days       INTEGER NOT NULL,
  amount     DECIMAL(10,2),
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS plans_gym_id_name_key ON plans (gym_id, name);
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;

-- Gyms with no plans yet start with the ones they have sold, at the usual
-- length and price. On a tie the longer and dearer one wins.
INSERT INTO plans (id, gym_id, name, days, amount)
SELECT gen_random_uuid()::text, m.gym_id, m.plan_name,
       mode() WITHIN GROUP (ORDER BY m.ends_on - m.starts_on + 1 DESC),
       mode() WITHIN GROUP (ORDER BY m.amount DESC) FILTER (WHERE m.amount > 0)
FROM memberships m
WHERE NOT EXISTS (SELECT 1 FROM plans p WHERE p.gym_id = m.gym_id)
GROUP BY m.gym_id, m.plan_name;
COMMIT;
