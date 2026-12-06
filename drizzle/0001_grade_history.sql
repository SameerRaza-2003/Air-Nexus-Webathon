CREATE TABLE `transcripts` (
	`user_email` text PRIMARY KEY NOT NULL,
	`semesters` text DEFAULT '[]' NOT NULL,
	`updated_at` integer NOT NULL
);
