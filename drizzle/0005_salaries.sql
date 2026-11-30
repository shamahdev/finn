CREATE TABLE "salary" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"account_id" uuid NOT NULL,
	"currency" "currency" NOT NULL,
	"amount" bigint NOT NULL,
	"frequency_unit" "frequency_unit" NOT NULL,
	"frequency_every" integer NOT NULL,
	"start" date NOT NULL,
	"end" date,
	"move_weekend_to_friday" boolean DEFAULT true NOT NULL,
	"posted_through" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "transaction" ADD COLUMN "salary_id" uuid;--> statement-breakpoint
ALTER TABLE "salary" ADD CONSTRAINT "salary_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "salary" ADD CONSTRAINT "salary_account_id_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "salary_user_id_index" ON "salary" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "salary_posted_through_index" ON "salary" USING btree ("posted_through");--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_salary_id_salary_id_fk" FOREIGN KEY ("salary_id") REFERENCES "public"."salary"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "transaction_salary_posting" ON "transaction" USING btree ("salary_id","scheduled_for");