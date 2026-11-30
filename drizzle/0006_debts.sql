CREATE TABLE "debt" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"lender" jsonb NOT NULL,
	"name" text NOT NULL,
	"currency" "currency" NOT NULL,
	"principal" bigint NOT NULL,
	"monthly_rate_basis_points" integer NOT NULL,
	"admin_fee" jsonb NOT NULL,
	"monthly_fee" bigint NOT NULL,
	"tenor" integer NOT NULL,
	"due_day" smallint NOT NULL,
	"start" date NOT NULL,
	"disbursed_to" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "installment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"debt_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"due_date" date NOT NULL,
	"amount" bigint NOT NULL,
	"paid_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "debt" ADD CONSTRAINT "debt_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debt" ADD CONSTRAINT "debt_disbursed_to_account_id_fk" FOREIGN KEY ("disbursed_to") REFERENCES "public"."account"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "installment" ADD CONSTRAINT "installment_debt_id_debt_id_fk" FOREIGN KEY ("debt_id") REFERENCES "public"."debt"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "installment" ADD CONSTRAINT "installment_paid_by_transaction_id_fk" FOREIGN KEY ("paid_by") REFERENCES "public"."transaction"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "debt_user_id_index" ON "debt" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "installment_debt_id_index" ON "installment" USING btree ("debt_id");--> statement-breakpoint
CREATE UNIQUE INDEX "installment_paid_by_index" ON "installment" USING btree ("paid_by");