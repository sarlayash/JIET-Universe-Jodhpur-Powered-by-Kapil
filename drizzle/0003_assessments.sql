
ALTER TABLE portal_learners ADD COLUMN award_name TEXT;
--> statement-breakpoint
ALTER TABLE portal_learners ADD COLUMN linkedin TEXT;
--> statement-breakpoint
ALTER TABLE portal_learners ADD COLUMN hackerrank TEXT;
--> statement-breakpoint
CREATE TABLE portal_quizzes (
    uid TEXT NOT NULL REFERENCES portal_learners(uid),
    kind TEXT NOT NULL CHECK(kind IN ('daily','pre','post')),
    scope TEXT NOT NULL,
    score INTEGER NOT NULL,
    xp INTEGER NOT NULL,
    answers TEXT NOT NULL,
    completed_at INTEGER NOT NULL,
    PRIMARY KEY (uid,kind,scope)
);

