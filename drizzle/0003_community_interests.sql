CREATE TABLE `community_interests` (
	`user_email` text NOT NULL,
	`community_id` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_email`, `community_id`)
);
