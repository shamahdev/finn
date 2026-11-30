CREATE TYPE "public"."transaction_kind" AS ENUM('expense', 'income', 'transfer', 'adjustment');--> statement-breakpoint
CREATE TABLE "transaction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" "transaction_kind" NOT NULL,
	"date" date NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"account_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"category_id" uuid,
	"transfer_id" uuid,
	"to_account_id" uuid,
	"to_amount" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transaction_kind_columns" CHECK (case "transaction"."kind"
        when 'transfer' then "transaction"."to_account_id" is not null and "transaction"."to_amount" is not null and "transaction"."category_id" is null
        when 'adjustment' then "transaction"."category_id" is null and "transaction"."to_account_id" is null
        else "transaction"."category_id" is not null and "transaction"."to_account_id" is null
      end)
);
--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_account_id_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_category_id_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."category"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_transfer_id_transaction_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transaction"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_to_account_id_account_id_fk" FOREIGN KEY ("to_account_id") REFERENCES "public"."account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transaction_user_id_date_index" ON "transaction" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "transaction_account_id_index" ON "transaction" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "transaction_to_account_id_index" ON "transaction" USING btree ("to_account_id");--> statement-breakpoint
CREATE INDEX "transaction_category_id_index" ON "transaction" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "transaction_transfer_id_index" ON "transaction" USING btree ("transfer_id");