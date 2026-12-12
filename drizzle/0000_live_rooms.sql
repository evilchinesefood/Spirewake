CREATE TABLE arena_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  style INTEGER NOT NULL,
  seen INTEGER NOT NULL,
  inputs TEXT NOT NULL DEFAULT '[]'
);
--> statement-breakpoint
CREATE INDEX arena_room_seats ON arena_links(code,id);
--> statement-breakpoint
CREATE INDEX arena_last_seen ON arena_links(seen);
--> statement-breakpoint
CREATE TABLE arena_frames (
  code TEXT PRIMARY KEY,
  updated INTEGER NOT NULL,
  frame TEXT NOT NULL
);
