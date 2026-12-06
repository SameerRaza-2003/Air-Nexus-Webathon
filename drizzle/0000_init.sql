CREATE TABLE IF NOT EXISTS `agent_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_email` text NOT NULL,
	`agent` text NOT NULL,
	`summary` text NOT NULL,
	`tone` text DEFAULT 'plain' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `connections` (
	`from_email` text NOT NULL,
	`to_email` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`note` text,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`from_email`, `to_email`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `courses` (
	`user_email` text NOT NULL,
	`code` text NOT NULL,
	`title` text NOT NULL,
	`credit_hours` real DEFAULT 3 NOT NULL,
	`assessments` text DEFAULT '[]' NOT NULL,
	`percent` real,
	`grade` text,
	`attendance` real,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_email`, `code`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `deadlines` (
	`id` text PRIMARY KEY NOT NULL,
	`user_email` text NOT NULL,
	`source` text NOT NULL,
	`course_name` text NOT NULL,
	`title` text NOT NULL,
	`kind` text NOT NULL,
	`due_at` integer NOT NULL,
	`link` text,
	`state` text DEFAULT 'pending' NOT NULL,
	`calendar_event_id` text,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `internships` (
	`id` text PRIMARY KEY NOT NULL,
	`user_email` text NOT NULL,
	`gmail_id` text NOT NULL,
	`thread_id` text,
	`received_at` integer NOT NULL,
	`from_addr` text NOT NULL,
	`subject` text NOT NULL,
	`company` text NOT NULL,
	`role` text NOT NULL,
	`apply_method` text NOT NULL,
	`apply_to` text,
	`apply_link` text,
	`deadline` integer,
	`requirements` text DEFAULT '[]' NOT NULL,
	`score` integer,
	`reasons` text DEFAULT '[]' NOT NULL,
	`draft_subject` text,
	`draft_body` text,
	`status` text NOT NULL,
	`applied_at` integer
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `profiles` (
	`user_email` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`domain` text NOT NULL,
	`program` text,
	`semester` integer,
	`bio` text,
	`taste` text NOT NULL,
	`links` text DEFAULT '{}' NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `study_blocks` (
	`id` text PRIMARY KEY NOT NULL,
	`user_email` text NOT NULL,
	`course_code` text NOT NULL,
	`course_title` text NOT NULL,
	`start` integer NOT NULL,
	`end` integer NOT NULL,
	`reason` text NOT NULL,
	`calendar_event_id` text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `users` (
	`email` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`image` text,
	`domain` text NOT NULL,
	`access_token` text,
	`access_expires` integer,
	`refresh_token` text,
	`sync_token` text NOT NULL,
	`cv_name` text,
	`cv_text` text,
	`cv_pdf` text,
	`autopilot` integer DEFAULT false NOT NULL,
	`autopilot_threshold` integer DEFAULT 70 NOT NULL,
	`target_grade` real DEFAULT 80 NOT NULL,
	`last_digest_at` integer,
	`created_at` integer NOT NULL
);
