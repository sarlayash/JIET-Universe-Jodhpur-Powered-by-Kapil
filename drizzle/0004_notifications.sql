CREATE TABLE portal_notifications (
    id INTEGER PRIMARY KEY,
    uid TEXT NOT NULL REFERENCES portal_learners(uid),
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    read_at INTEGER
);
--> statement-breakpoint
CREATE UNIQUE INDEX portal_notifications_once ON portal_notifications(uid,kind);
--> statement-breakpoint
CREATE INDEX portal_notifications_recent ON portal_notifications(uid,created_at DESC);

