CREATE TABLE `scheduled_publishes` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`domain` varchar(32) NOT NULL,
	`entity_id` varchar(128) NOT NULL,
	`scheduled_at` datetime(3) NOT NULL,
	`status` varchar(16) NOT NULL DEFAULT 'pending',
	`operator_id` char(36) NOT NULL,
	`published_version` int,
	`error_message` text,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `scheduled_publishes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `scheduled_publishes_due_idx` ON `scheduled_publishes` (`status`,`scheduled_at`);--> statement-breakpoint
CREATE INDEX `scheduled_publishes_entity_idx` ON `scheduled_publishes` (`domain`,`entity_id`,`status`);