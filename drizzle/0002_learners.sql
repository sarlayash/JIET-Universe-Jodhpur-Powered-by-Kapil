CREATE TABLE portal_learners (
    uid TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    joined_at INTEGER NOT NULL,
    last_seen INTEGER NOT NULL,
    locked INTEGER NOT NULL DEFAULT 0 CHECK (locked IN (0,1))
);
--> statement-breakpoint
CREATE TABLE portal_completions (
    uid TEXT NOT NULL REFERENCES portal_learners(uid),
    session INTEGER NOT NULL CHECK (session BETWEEN 0 AND 11),
    completed_at INTEGER NOT NULL,
    PRIMARY KEY (uid,session)
);
--> statement-breakpoint
CREATE TABLE portal_account_events (
    id INTEGER PRIMARY KEY,
    actor TEXT NOT NULL,
    target TEXT NOT NULL,
    locked INTEGER NOT NULL,
    created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX portal_learners_recent ON portal_learners(last_seen DESC);
