-- Moves existing Users to the new system Category tree. Ids stay the same, so
-- Transactions, Subscriptions and Budgets keep pointing at their Category.
UPDATE `category` SET `name` = 'Bills & Utilities' WHERE `system` = 1 AND `parent_id` IS NULL AND `kind` = 'expense' AND `name` = 'Bills';--> statement-breakpoint
UPDATE `category` SET `name` = 'Family & Pets' WHERE `system` = 1 AND `parent_id` IS NULL AND `kind` = 'expense' AND `name` = 'Family';--> statement-breakpoint
UPDATE `category` SET `name` = 'Freelance & Business' WHERE `system` = 1 AND `parent_id` IS NULL AND `kind` = 'income' AND `name` = 'Freelance';--> statement-breakpoint
UPDATE `category` SET `name` = 'Investment Returns' WHERE `system` = 1 AND `parent_id` IS NULL AND `kind` = 'income' AND `name` = 'Investments';--> statement-breakpoint
-- The tree is two levels deep, so Subcategories of Subscriptions move up with it.
UPDATE `category` SET `parent_id` = (
  SELECT `bills`.`id` FROM `category` AS `bills`
  WHERE `bills`.`user_id` = `category`.`user_id` AND `bills`.`system` = 1 AND `bills`.`parent_id` IS NULL AND `bills`.`kind` = 'expense' AND `bills`.`name` = 'Bills & Utilities'
  LIMIT 1
)
WHERE `parent_id` IN (
  SELECT `subs`.`id` FROM `category` AS `subs`
  WHERE `subs`.`system` = 1 AND `subs`.`parent_id` IS NULL AND `subs`.`kind` = 'expense' AND `subs`.`name` = 'Subscriptions'
) AND EXISTS (
  SELECT 1 FROM `category` AS `bills`
  WHERE `bills`.`user_id` = `category`.`user_id` AND `bills`.`system` = 1 AND `bills`.`parent_id` IS NULL AND `bills`.`kind` = 'expense' AND `bills`.`name` = 'Bills & Utilities'
);--> statement-breakpoint
UPDATE `category` SET `system` = 0, `parent_id` = (
  SELECT `bills`.`id` FROM `category` AS `bills`
  WHERE `bills`.`user_id` = `category`.`user_id` AND `bills`.`system` = 1 AND `bills`.`parent_id` IS NULL AND `bills`.`kind` = 'expense' AND `bills`.`name` = 'Bills & Utilities'
  LIMIT 1
)
WHERE `system` = 1 AND `parent_id` IS NULL AND `kind` = 'expense' AND `name` = 'Subscriptions';--> statement-breakpoint
-- Buying an investment is a Transfer. Users who recorded Expenses here keep the
-- Category as their own; an unused one goes.
DELETE FROM `category`
WHERE `system` = 1 AND `parent_id` IS NULL AND `kind` = 'expense' AND `name` = 'Investments'
  AND NOT EXISTS (SELECT 1 FROM `transaction` WHERE `transaction`.`category_id` = `category`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `subscription` WHERE `subscription`.`category_id` = `category`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `budget` WHERE `budget`.`category_id` = `category`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `category` AS `child` WHERE `child`.`parent_id` = `category`.`id`);--> statement-breakpoint
UPDATE `category` SET `system` = 0 WHERE `system` = 1 AND `parent_id` IS NULL AND `kind` = 'expense' AND `name` = 'Investments';
