CREATE TABLE "vehicle_holdings" (
	"id" text PRIMARY KEY NOT NULL,
	"deal_id" text NOT NULL,
	"vehicle_key" text NOT NULL,
	"invested_meur" double precision NOT NULL,
	"ownership_pct" double precision,
	"date" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "deals" ADD COLUMN "vehicle_key" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicle_holdings" ADD CONSTRAINT "vehicle_holdings_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "vehicle_holdings_deal_idx" ON "vehicle_holdings" USING btree ("deal_id");