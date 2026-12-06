CREATE TABLE lab_feedback (
    day TEXT NOT NULL,
    visitor TEXT NOT NULL,
    content INTEGER NOT NULL CHECK (content BETWEEN 1 AND 5),
    delivery INTEGER NOT NULL CHECK (delivery BETWEEN 1 AND 5),
    comment TEXT,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (day, visitor)
);
--> statement-breakpoint
CREATE INDEX lab_feedback_daily_comments ON lab_feedback (day, created_at DESC);
