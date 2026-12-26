CREATE TABLE `statement_row` (
	`account_id` text NOT NULL,
	`key` text NOT NULL,
	`transaction_id` text NOT NULL,
	PRIMARY KEY(`account_id`, `key`),
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`transaction_id`) REFERENCES `transaction`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `statement_row_transaction_id_idx` ON `statement_row` (`transaction_id`);