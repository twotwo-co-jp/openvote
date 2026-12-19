-- Community polls (capability-URL scheduling polls). No accounts, no IP addresses stored.
-- polls.id is the public share token (128-bit, unguessable). The admin token is never stored,
-- only its SHA-256 hash. Everything is deleted once expires_at passes (see src/lib/poll/db.ts).
CREATE TABLE polls (
  id         TEXT PRIMARY KEY,
  admin_hash TEXT NOT NULL,
  title      TEXT NOT NULL,
  note       TEXT NOT NULL DEFAULT '',
  options    TEXT NOT NULL,            -- JSON array of strings
  created_at INTEGER NOT NULL,         -- unix ms
  expires_at INTEGER NOT NULL          -- unix ms; extended on each new response
);
CREATE INDEX polls_expires_at ON polls (expires_at);

CREATE TABLE responses (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  poll_id    TEXT NOT NULL REFERENCES polls (id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  votes      TEXT NOT NULL,            -- one char per option: 2 = ○, 1 = △, 0 = ×
  created_at INTEGER NOT NULL
);
CREATE INDEX responses_poll_id ON responses (poll_id);

-- Global daily cap on poll creation: an abuse brake that needs no per-user identifier.
CREATE TABLE daily_counter (
  day   TEXT PRIMARY KEY,              -- YYYY-MM-DD (UTC)
  count INTEGER NOT NULL
);
