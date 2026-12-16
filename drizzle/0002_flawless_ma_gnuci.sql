ALTER TABLE `account` ADD `is_default_expense` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `account` ADD `is_default_income` integer DEFAULT false NOT NULL;