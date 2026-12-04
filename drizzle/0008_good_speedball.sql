CREATE TABLE "vehicles" (
	"key" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"vintage" integer,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"status" text DEFAULT 'actif' NOT NULL,
	"committed_m" double precision,
	"period" text DEFAULT '' NOT NULL,
	"thesis" jsonb DEFAULT '{"stages":[],"ticketMin":null,"ticketMax":null,"geographies":[],"sectors":[]}'::jsonb NOT NULL,
	"thesis_published" boolean DEFAULT false NOT NULL,
	"source_url" text DEFAULT '' NOT NULL,
	"source_label" text DEFAULT '' NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "avatar_url" text DEFAULT '' NOT NULL;