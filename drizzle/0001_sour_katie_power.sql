CREATE TABLE "inbound_emails" (
	"id" text PRIMARY KEY NOT NULL,
	"message_id" text NOT NULL,
	"source" text NOT NULL,
	"from_name" text DEFAULT '' NOT NULL,
	"from_email" text DEFAULT '' NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"attachments" jsonb NOT NULL,
	"status" text DEFAULT 'nouveau' NOT NULL,
	"suggested_deal_id" text,
	"suggestion" text DEFAULT '' NOT NULL,
	"deal_id" text,
	"handled_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inbound_emails_message_id_unique" UNIQUE("message_id")
);
