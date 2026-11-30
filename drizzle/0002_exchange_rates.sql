CREATE TABLE "exchange_rate" (
	"date" date PRIMARY KEY NOT NULL,
	"idr_per_usd" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
