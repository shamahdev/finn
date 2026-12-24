PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_budget` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`category_id` text,
	`effective_from` text NOT NULL,
	`currency` text,
	`amount` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `category`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "budget_amount_and_currency" CHECK(("__new_budget"."amount" is null and "__new_budget"."currency" is null) or ("__new_budget"."amount" is not null and "__new_budget"."amount" > 0 and "__new_budget"."currency" is not null))
);
--> statement-breakpoint
-- Existing Budgets take the name of their Category.
INSERT INTO `__new_budget`("id", "user_id", "name", "category_id", "effective_from", "currency", "amount", "created_at", "updated_at") SELECT "budget"."id", "budget"."user_id", "category"."name", "budget"."category_id", "budget"."effective_from", "budget"."currency", "budget"."amount", "budget"."created_at", "budget"."updated_at" FROM `budget` INNER JOIN `category` ON "category"."id" = "budget"."category_id";--> statement-breakpoint
DROP TABLE `budget`;--> statement-breakpoint
ALTER TABLE `__new_budget` RENAME TO `budget`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `budget_category_effective_from` ON `budget` (`category_id`,`effective_from`);--> statement-breakpoint
CREATE UNIQUE INDEX `budget_all_spending_effective_from` ON `budget` (`user_id`,`effective_from`) WHERE "budget"."category_id" is null;--> statement-breakpoint
CREATE INDEX `budget_user_id_idx` ON `budget` (`user_id`);--> statement-breakpoint
ALTER TABLE `debt` ADD `label` text;