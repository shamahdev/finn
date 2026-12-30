ALTER TABLE `account` ADD `sort_order` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
UPDATE `account`
SET `sort_order` = (
  SELECT count(*)
  FROM `account` AS other
  WHERE other.`user_id` = `account`.`user_id`
    AND (
      other.`is_default_expense` > `account`.`is_default_expense`
      OR (
        other.`is_default_expense` = `account`.`is_default_expense`
        AND other.`is_default_income` > `account`.`is_default_income`
      )
      OR (
        other.`is_default_expense` = `account`.`is_default_expense`
        AND other.`is_default_income` = `account`.`is_default_income`
        AND (
          other.`created_at` < `account`.`created_at`
          OR (other.`created_at` = `account`.`created_at` AND other.`id` < `account`.`id`)
        )
      )
    )
);