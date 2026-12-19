PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_deadlines` (
	`id` text NOT NULL,
	`user_email` text NOT NULL,
	`source` text NOT NULL,
	`course_name` text NOT NULL,
	`title` text NOT NULL,
	`kind` text NOT NULL,
	`due_at` integer NOT NULL,
	`link` text,
	`state` text DEFAULT 'pending' NOT NULL,
	`calendar_event_id` text,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_email`, `id`)
);
--> statement-breakpoint
INSERT OR IGNORE INTO `__new_deadlines`("id", "user_email", "source", "course_name", "title", "kind", "due_at", "link", "state", "calendar_event_id", "updated_at") SELECT "id", "user_email", "source", "course_name", "title", "kind", "due_at", "link", "state", "calendar_event_id", "updated_at" FROM `deadlines`;--> statement-breakpoint
DROP TABLE `deadlines`;--> statement-breakpoint
ALTER TABLE `__new_deadlines` RENAME TO `deadlines`;--> statement-breakpoint
PRAGMA foreign_keys=ON;