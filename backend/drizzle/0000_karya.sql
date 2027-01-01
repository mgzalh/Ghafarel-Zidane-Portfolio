CREATE TABLE IF NOT EXISTS settings (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  visible INTEGER NOT NULL CHECK(visible IN (0,1)),
  cover TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL
);
