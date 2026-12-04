DROP TABLE "scores" CASCADE;--> statement-breakpoint
ALTER TABLE "extractions" DROP COLUMN "verdict";--> statement-breakpoint
ALTER TABLE "memos" DROP COLUMN "contradictor";--> statement-breakpoint
ALTER TABLE "versions" DROP COLUMN "fit_score";