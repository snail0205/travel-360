CREATE TABLE `sync_api_states` (
	`source_id` char(36) NOT NULL,
	`updated_since` varchar(64),
	`last_full_at` datetime(3),
	`snapshot` json,
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `sync_api_states_source_id` PRIMARY KEY(`source_id`)
);
--> statement-breakpoint
-- API 增量狀態改存 sync_api_states：清掉舊寫在全局配置表裡的殘留記錄
-- （沒有舊記錄時等同無操作；下次同步會因無快照而自動走一次全量對賬）
DELETE FROM `system_settings` WHERE `key` LIKE 'sync_api_state:%';
