CREATE TABLE `banners` (
	`id` char(36) NOT NULL,
	`position` varchar(32) NOT NULL,
	`sort` int NOT NULL DEFAULT 0,
	`enabled` boolean NOT NULL DEFAULT true,
	`start_at` datetime(3),
	`end_at` datetime(3),
	`draft` json NOT NULL,
	`published` json,
	`version` int NOT NULL DEFAULT 1,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`published_by` char(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`created_by` char(36),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_by` char(36),
	`archived_at` datetime(3),
	CONSTRAINT `banners_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `branches` (
	`id` char(36) NOT NULL,
	`code` varchar(64) NOT NULL,
	`sort` int NOT NULL DEFAULT 0,
	`draft` json NOT NULL,
	`published` json,
	`version` int NOT NULL DEFAULT 1,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`published_by` char(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`created_by` char(36),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_by` char(36),
	`archived_at` datetime(3),
	CONSTRAINT `branches_id` PRIMARY KEY(`id`),
	CONSTRAINT `branches_code_uniq` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `cache_tags` (
	`tag` varchar(64) NOT NULL,
	`version` bigint unsigned NOT NULL DEFAULT 0,
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `cache_tags_tag` PRIMARY KEY(`tag`)
);
--> statement-breakpoint
CREATE TABLE `cms_modules` (
	`key` varchar(32) NOT NULL,
	`draft` json NOT NULL,
	`published` json,
	`version` int NOT NULL DEFAULT 1,
	`published_at` datetime(3),
	`published_by` char(36),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_by` char(36),
	CONSTRAINT `cms_modules_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `destinations` (
	`id` char(36) NOT NULL,
	`slug` varchar(191) NOT NULL,
	`published_slug` varchar(191),
	`category` varchar(32),
	`sort` int NOT NULL DEFAULT 0,
	`draft` json NOT NULL,
	`published` json,
	`version` int NOT NULL DEFAULT 1,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`published_by` char(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`created_by` char(36),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_by` char(36),
	`archived_at` datetime(3),
	CONSTRAINT `destinations_id` PRIMARY KEY(`id`),
	CONSTRAINT `destinations_published_slug_uniq` UNIQUE(`published_slug`)
);
--> statement-breakpoint
CREATE TABLE `faq_groups` (
	`id` char(36) NOT NULL,
	`code` varchar(64) NOT NULL,
	`scope` varchar(16) NOT NULL DEFAULT 'all',
	`sort` int NOT NULL DEFAULT 0,
	`draft` json NOT NULL,
	`published` json,
	`version` int NOT NULL DEFAULT 1,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`published_by` char(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`created_by` char(36),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_by` char(36),
	`archived_at` datetime(3),
	CONSTRAINT `faq_groups_id` PRIMARY KEY(`id`),
	CONSTRAINT `faq_groups_code_uniq` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `guides` (
	`id` char(36) NOT NULL,
	`slug` varchar(191) NOT NULL,
	`published_slug` varchar(191),
	`published_date` date,
	`sort` int NOT NULL DEFAULT 0,
	`draft` json NOT NULL,
	`published` json,
	`version` int NOT NULL DEFAULT 1,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`published_by` char(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`created_by` char(36),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_by` char(36),
	`archived_at` datetime(3),
	CONSTRAINT `guides_id` PRIMARY KEY(`id`),
	CONSTRAINT `guides_published_slug_uniq` UNIQUE(`published_slug`)
);
--> statement-breakpoint
CREATE TABLE `media` (
	`id` char(36) NOT NULL,
	`original_name` varchar(255),
	`storage_key` varchar(512) NOT NULL,
	`mime` varchar(64),
	`size` int,
	`width` int,
	`height` int,
	`alt` varchar(255),
	`title` varchar(255),
	`is_decorative` boolean NOT NULL DEFAULT false,
	`source` varchar(16) NOT NULL DEFAULT 'upload',
	`status` varchar(16) NOT NULL DEFAULT 'active',
	`uploaded_by` char(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `media_id` PRIMARY KEY(`id`),
	CONSTRAINT `media_storage_key_uniq` UNIQUE(`storage_key`)
);
--> statement-breakpoint
CREATE TABLE `media_refs` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`media_id` char(36) NOT NULL,
	`domain` varchar(32) NOT NULL,
	`entity_id` varchar(128) NOT NULL,
	`field` varchar(64) NOT NULL,
	CONSTRAINT `media_refs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `operation_logs` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` char(36),
	`ip` varchar(64),
	`action` varchar(64) NOT NULL,
	`domain` varchar(32),
	`entity_id` varchar(128),
	`summary_before` json,
	`summary_after` json,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `operation_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pages` (
	`id` char(36) NOT NULL,
	`code` varchar(64) NOT NULL,
	`slug` varchar(191) NOT NULL,
	`published_slug` varchar(191),
	`template` varchar(32) NOT NULL,
	`draft` json NOT NULL,
	`published` json,
	`version` int NOT NULL DEFAULT 1,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`published_by` char(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`created_by` char(36),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_by` char(36),
	`archived_at` datetime(3),
	CONSTRAINT `pages_id` PRIMARY KEY(`id`),
	CONSTRAINT `pages_code_uniq` UNIQUE(`code`),
	CONSTRAINT `pages_published_slug_uniq` UNIQUE(`published_slug`)
);
--> statement-breakpoint
CREATE TABLE `product_type_mappings` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`source_value` varchar(128) NOT NULL,
	`website_category_key` varchar(64) NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	`note` varchar(255),
	`updated_by` char(36),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `product_type_mappings_id` PRIMARY KEY(`id`),
	CONSTRAINT `product_type_mappings_source_value_uniq` UNIQUE(`source_value`)
);
--> statement-breakpoint
CREATE TABLE `publish_revisions` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`domain` varchar(32) NOT NULL,
	`entity_id` char(36) NOT NULL,
	`version` int NOT NULL,
	`action` varchar(16) NOT NULL,
	`snapshot` json,
	`operator_id` char(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `publish_revisions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `redirects` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`source_path` varchar(512) NOT NULL,
	`target_path` varchar(512) NOT NULL,
	`status_code` int NOT NULL DEFAULT 301,
	`note` varchar(255),
	`origin` varchar(16) NOT NULL DEFAULT 'manual',
	`enabled` boolean NOT NULL DEFAULT true,
	`created_by` char(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `redirects_id` PRIMARY KEY(`id`),
	CONSTRAINT `redirects_source_path_uniq` UNIQUE(`source_path`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` varchar(64) NOT NULL,
	`user_id` char(36) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`last_seen_at` datetime(3) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`ip` varchar(64),
	`ua` varchar(255),
	CONSTRAINT `sessions_token_hash` PRIMARY KEY(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `status_dictionaries` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`kind` varchar(32) NOT NULL,
	`source_code` varchar(64) NOT NULL,
	`source_label` varchar(128),
	`frontend_label` varchar(128),
	`is_visible` boolean NOT NULL DEFAULT false,
	`enabled` boolean NOT NULL DEFAULT true,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `status_dictionaries_id` PRIMARY KEY(`id`),
	CONSTRAINT `status_dictionaries_kind_code_uniq` UNIQUE(`kind`,`source_code`)
);
--> statement-breakpoint
CREATE TABLE `sync_imports` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`source_id` char(36),
	`run_id` bigint unsigned,
	`filename` varchar(255),
	`file_key` varchar(512),
	`columns` json,
	`row_count` int NOT NULL DEFAULT 0,
	`status` varchar(16) NOT NULL DEFAULT 'previewed',
	`uploaded_by` char(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `sync_imports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sync_runs` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`source_id` char(36),
	`trigger_mode` varchar(16) NOT NULL,
	`status` varchar(16) NOT NULL,
	`started_at` datetime(3) NOT NULL,
	`finished_at` datetime(3),
	`duration_ms` int,
	`read_count` int NOT NULL DEFAULT 0,
	`inserted` int NOT NULL DEFAULT 0,
	`updated` int NOT NULL DEFAULT 0,
	`removed` int NOT NULL DEFAULT 0,
	`failed` int NOT NULL DEFAULT 0,
	`error_summary` text,
	`error_detail` json,
	`operator_id` char(36),
	CONSTRAINT `sync_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sync_sources` (
	`id` char(36) NOT NULL,
	`name` varchar(128) NOT NULL,
	`type` varchar(16) NOT NULL,
	`config` json,
	`frequency_minutes` int,
	`stale_threshold_minutes` int,
	`enabled` boolean NOT NULL DEFAULT true,
	`last_success_at` datetime(3),
	`last_status` varchar(16),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `sync_sources_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sync_stage_rows` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`import_id` bigint unsigned NOT NULL,
	`entity` varchar(16) NOT NULL,
	`row_no` int NOT NULL,
	`payload` json,
	`status` varchar(16) NOT NULL DEFAULT 'pending',
	`errors` json,
	CONSTRAINT `sync_stage_rows_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `system_settings` (
	`key` varchar(64) NOT NULL,
	`value` json NOT NULL,
	`updated_by` char(36),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `system_settings_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `taxonomies` (
	`id` char(36) NOT NULL,
	`type` varchar(32) NOT NULL,
	`key` varchar(64) NOT NULL,
	`name` varchar(128) NOT NULL,
	`name_en` varchar(128),
	`sort` int NOT NULL DEFAULT 0,
	`enabled` boolean NOT NULL DEFAULT true,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `taxonomies_id` PRIMARY KEY(`id`),
	CONSTRAINT `taxonomies_type_key_uniq` UNIQUE(`type`,`key`)
);
--> statement-breakpoint
CREATE TABLE `tour_departures` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`tour_code` varchar(64) NOT NULL,
	`depart_date` date NOT NULL,
	`currency` varchar(8),
	`adult_cents` int,
	`child_cents` int,
	`infant_cents` int,
	`display_price_cents` int,
	`display_price_note` varchar(255),
	`min_pax` int,
	`booked_pax` int,
	`status_code` varchar(32),
	`status_label` varchar(64),
	`source_updated_at` datetime(3),
	`synced_at` datetime(3),
	`removed_at` datetime(3),
	CONSTRAINT `tour_departures_id` PRIMARY KEY(`id`),
	CONSTRAINT `tour_departures_tour_date_uniq` UNIQUE(`tour_code`,`depart_date`)
);
--> statement-breakpoint
CREATE TABLE `tour_marketing` (
	`tour_code` varchar(64) NOT NULL,
	`title_override` varchar(255),
	`subtitle` varchar(255),
	`is_featured` boolean NOT NULL DEFAULT false,
	`recommend_weight` int NOT NULL DEFAULT 0,
	`sort` int NOT NULL DEFAULT 0,
	`badge` varchar(64),
	`seo_title` varchar(191),
	`seo_desc` varchar(500),
	`og_media_id` char(36),
	`content_source` json,
	`related_guide_ids` json,
	`updated_by` char(36),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `tour_marketing_tour_code` PRIMARY KEY(`tour_code`)
);
--> statement-breakpoint
CREATE TABLE `tour_marketing_tags` (
	`tour_code` varchar(64) NOT NULL,
	`tag_id` char(36) NOT NULL,
	CONSTRAINT `tour_marketing_tags_tour_code_tag_id_pk` PRIMARY KEY(`tour_code`,`tag_id`)
);
--> statement-breakpoint
CREATE TABLE `tours` (
	`tour_code` varchar(64) NOT NULL,
	`product_no` varchar(64),
	`name` varchar(255) NOT NULL DEFAULT '',
	`product_type` varchar(64),
	`product_nature` varchar(64),
	`product_status_code` varchar(32),
	`audit_status_code` varchar(32),
	`sale_status_code` varchar(32),
	`operate_status_code` varchar(32),
	`category_key` varchar(64),
	`portal` json,
	`portal_complete` boolean NOT NULL DEFAULT false,
	`is_visible` boolean NOT NULL DEFAULT false,
	`source_updated_at` datetime(3),
	`first_seen_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`synced_at` datetime(3),
	`removed_at` datetime(3),
	`raw` json,
	CONSTRAINT `tours_tour_code` PRIMARY KEY(`tour_code`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` char(36) NOT NULL,
	`username` varchar(64) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`display_name` varchar(128),
	`role` varchar(32) NOT NULL,
	`status` varchar(16) NOT NULL DEFAULT 'active',
	`failed_attempts` int NOT NULL DEFAULT 0,
	`locked_until` datetime(3),
	`last_login_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`created_by` char(36),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_by` char(36),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_username_uniq` UNIQUE(`username`)
);
--> statement-breakpoint
CREATE INDEX `banners_position_idx` ON `banners` (`position`,`sort`);--> statement-breakpoint
CREATE INDEX `banners_status_idx` ON `banners` (`status`);--> statement-breakpoint
CREATE INDEX `branches_sort_idx` ON `branches` (`sort`);--> statement-breakpoint
CREATE INDEX `destinations_slug_idx` ON `destinations` (`slug`);--> statement-breakpoint
CREATE INDEX `destinations_category_idx` ON `destinations` (`category`);--> statement-breakpoint
CREATE INDEX `faq_groups_sort_idx` ON `faq_groups` (`sort`);--> statement-breakpoint
CREATE INDEX `guides_slug_idx` ON `guides` (`slug`);--> statement-breakpoint
CREATE INDEX `guides_published_date_idx` ON `guides` (`published_date`);--> statement-breakpoint
CREATE INDEX `media_created_idx` ON `media` (`created_at`);--> statement-breakpoint
CREATE INDEX `media_refs_media_idx` ON `media_refs` (`media_id`);--> statement-breakpoint
CREATE INDEX `media_refs_entity_idx` ON `media_refs` (`domain`,`entity_id`);--> statement-breakpoint
CREATE INDEX `operation_logs_created_idx` ON `operation_logs` (`created_at`);--> statement-breakpoint
CREATE INDEX `operation_logs_entity_idx` ON `operation_logs` (`domain`,`entity_id`);--> statement-breakpoint
CREATE INDEX `operation_logs_user_idx` ON `operation_logs` (`user_id`);--> statement-breakpoint
CREATE INDEX `pages_slug_idx` ON `pages` (`slug`);--> statement-breakpoint
CREATE INDEX `publish_revisions_entity_idx` ON `publish_revisions` (`domain`,`entity_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_expires_idx` ON `sessions` (`expires_at`);--> statement-breakpoint
CREATE INDEX `sync_imports_source_idx` ON `sync_imports` (`source_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `sync_runs_source_idx` ON `sync_runs` (`source_id`,`started_at`);--> statement-breakpoint
CREATE INDEX `sync_runs_started_idx` ON `sync_runs` (`started_at`);--> statement-breakpoint
CREATE INDEX `sync_stage_rows_import_idx` ON `sync_stage_rows` (`import_id`);--> statement-breakpoint
CREATE INDEX `tour_departures_date_idx` ON `tour_departures` (`depart_date`);--> statement-breakpoint
CREATE INDEX `tour_marketing_tags_tag_idx` ON `tour_marketing_tags` (`tag_id`);--> statement-breakpoint
CREATE INDEX `tours_product_no_idx` ON `tours` (`product_no`);--> statement-breakpoint
CREATE INDEX `tours_category_idx` ON `tours` (`category_key`);--> statement-breakpoint
CREATE INDEX `tours_visible_idx` ON `tours` (`is_visible`);--> statement-breakpoint
CREATE INDEX `tours_name_idx` ON `tours` (`name`);