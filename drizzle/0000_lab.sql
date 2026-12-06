CREATE TABLE lab_visitors (id TEXT PRIMARY KEY NOT NULL);
--> statement-breakpoint
CREATE TABLE lab_runs (ip TEXT PRIMARY KEY NOT NULL, bucket INTEGER NOT NULL, count INTEGER NOT NULL);
