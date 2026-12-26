ALTER TABLE `transaction` ADD `generated` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Marks what Finn already recorded. `scheduled_for` stays when a Subscription or
-- Salary is deleted. Payments of deleted Debts are found by the note Finn wrote.
UPDATE `transaction` SET `generated` = 1 WHERE `kind` IN ('expense', 'income') AND (
	`scheduled_for` IS NOT NULL
	OR `transfer_id` IS NOT NULL
	OR `id` IN (SELECT `paid_by` FROM `installment` WHERE `paid_by` IS NOT NULL)
	OR (
		(`note` LIKE '% repayment' OR `note` LIKE '% installment % of %')
		AND `category_id` IN (SELECT `id` FROM `category` WHERE `system` = 1 AND `name` = 'Debt Payment')
	)
	OR (
		`note` LIKE 'Loan from %'
		AND `category_id` IN (SELECT `id` FROM `category` WHERE `system` = 1 AND `name` = 'Loan Disbursement')
	)
);
