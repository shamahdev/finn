CREATE TABLE "budget" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"category_id" uuid NOT NULL,
	"effective_from" text NOT NULL,
	"currency" "currency",
	"amount" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "budget_amount_and_currency" CHECK (("budget"."amount" is null and "budget"."currency" is null) or ("budget"."amount" is not null and "budget"."amount" > 0 and "budget"."currency" is not null))
);
--> statement-breakpoint
ALTER TABLE "category" ADD COLUMN "parent_id" uuid;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "budget_warning_threshold" smallint DEFAULT 80 NOT NULL;--> statement-breakpoint
ALTER TABLE "budget" ADD CONSTRAINT "budget_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget" ADD CONSTRAINT "budget_category_id_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."category"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "budget_category_effective_from" ON "budget" USING btree ("category_id","effective_from");--> statement-breakpoint
CREATE INDEX "budget_user_id_index" ON "budget" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "category" ADD CONSTRAINT "category_parent_id_category_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."category"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "category_parent_id_index" ON "category" USING btree ("parent_id");--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "budget_warning_threshold_range" CHECK ("user_settings"."budget_warning_threshold" between 1 and 100);